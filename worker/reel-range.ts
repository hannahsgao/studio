// Workers uses a fixed-length stream to preserve Content-Length on a partial
// response. Only seek requests need slicing; normal playback streams directly.
declare const FixedLengthStream: new (length: number) => TransformStream<Uint8Array, Uint8Array>;

function sliceStream(body: ReadableStream<Uint8Array>, start: number, end: number) {
  const reader = body.getReader();
  let offset = 0;
  let cancelled = false;
  const part = new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (offset <= end) {
        const { done, value } = await reader.read();
        if (cancelled) return;
        if (done) throw new Error("Reel ended before the requested byte range");
        const base = offset;
        offset += value.byteLength;
        if (offset <= start) continue;
        controller.enqueue(value.subarray(Math.max(0, start - base), end + 1 - base));
        if (offset > end) {
          controller.close();
          await reader.cancel();
        }
        return;
      }
    },
    cancel() {
      cancelled = true;
      return reader.cancel();
    },
  });
  if (typeof FixedLengthStream === "undefined") return part;
  const { readable, writable } = new FixedLengthStream(end - start + 1);
  // pipeTo propagates source failures to the response and cancels the asset
  // when the viewer leaves mid-seek. Its promise also rejects in either case.
  void part.pipeTo(writable).catch(() => {});
  return readable;
}

// The static asset binding can return a complete MP4 even for a range request.
// Safari probes the first two bytes; a seek may request the tail before the
// rest has buffered. Never read a whole reel into Worker memory.
export function reelResponse(request: Request, asset: Response, size: number): Response {
  if (asset.status !== 200 || asset.headers.has("Content-Encoding")) return asset;

  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Length", String(size));
  const range = request.headers.get("Range")?.match(/^bytes=(\d*)-(\d*)$/i);
  const validator = request.headers.get("If-Range");
  if (!asset.body || request.method !== "GET" || !range || (!range[1] && !range[2]) ||
      (validator && validator !== headers.get("ETag") && validator !== headers.get("Last-Modified"))) {
    return new Response(asset.body, { headers });
  }

  const [, first, last] = range;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(size - 1, Number(last)) : size - 1;
  if (start > end) {
    void asset.body.cancel();
    return new Response(null, {
      status: 416, headers: { "Accept-Ranges": "bytes", "Content-Range": "bytes */" + size },
    });
  }

  headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
  headers.set("Content-Length", String(end - start + 1));
  const body = start === 0 && end === size - 1 ? asset.body : sliceStream(asset.body, start, end);
  return new Response(body, { status: 206, headers });
}
