import { readdirSync, statSync } from "node:fs";
import vinext from "vinext";
import { defineConfig } from "vite";

export default defineConfig(async () => {
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  const { cloudflare } = await import("@cloudflare/vite-plugin");

  // The asset binding can omit Content-Length inside the Worker, even when
  // the client sees it. Use the same files that Vite copies into this build.
  const reelSizes = Object.fromEntries(readdirSync("public/reels")
    .filter(file => file.endsWith(".mp4"))
    .map(file => ["/reels/" + file, statSync("public/reels/" + file).size]));
  return {
    define: { __REEL_SIZES__: JSON.stringify(reelSizes) },
    plugins: [
      vinext(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
      }),
    ],
  };
});
