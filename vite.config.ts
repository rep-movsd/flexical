import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { cloudflare } from "@cloudflare/vite-plugin";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  version?: string;
};

/**
 * The build's version tag: an explicit APP_VERSION, else the package.json
 * version, else the short git SHA.
 */
function appVersion(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  if (pkg.version) return pkg.version;
  try {
    return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "dev";
  }
}

// The Cloudflare plugin runs the Worker in workerd during `vite dev`, serves the
// client from Vite, and — on `vite build` — emits both the client assets and the
// Worker into `dist/`, wiring up `assets.directory` in a generated wrangler config.
export default defineConfig({
  plugins: [preact(), cloudflare()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __APP_BUILD__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
});
