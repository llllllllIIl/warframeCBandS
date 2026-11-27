import { build as viteBuild } from "vite";
import { build, Platform } from "electron-builder";
import "./make-icon.mjs";

await viteBuild();
await build({
  targets: Platform.WINDOWS.createTarget(
    process.argv.includes("--dir") ? "dir" : "portable",
  ),
});
