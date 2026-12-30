import handler from "vinext/server/app-router-entry";
import { reelResponse } from "./reel-range";

declare const __REEL_SIZES__: Record<string, number>;

export default {
  async fetch(request, env, ctx) {
    const size = __REEL_SIZES__[new URL(request.url).pathname];
    if (env?.ASSETS && size && (request.method === "GET" || request.method === "HEAD")) {
      return reelResponse(request, await env.ASSETS.fetch(request), size);
    }
    return handler.fetch(request, env, ctx);
  },
} satisfies typeof handler;
