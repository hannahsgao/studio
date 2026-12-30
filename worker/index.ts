import handler from "vinext/server/app-router-entry";
import { reelResponse } from "./reel-range";

declare const __REEL_SIZES__: Record<string, number>;

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    const size = __REEL_SIZES__[path];
    if (env?.ASSETS && size && (request.method === "GET" || request.method === "HEAD")) {
      const response = reelResponse(request, await env.ASSETS.fetch(request), size);
      // Versioned stream encodes are immutable; old direct links remain valid.
      if (/\-stream-v\d+\.mp4$/.test(path) && (response.status === 200 || response.status === 206)) {
        const headers = new Headers(response.headers);
        headers.set("Cache-Control", "public, max-age=31536000, immutable");
        return new Response(response.body, { status: response.status, headers });
      }
      return response;
    }
    return handler.fetch(request, env, ctx);
  },
} satisfies typeof handler;
