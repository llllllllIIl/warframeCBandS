import { build as viteBuild } from "vite";
import { build, Platform } from "electron-builder";
import { signingConfiguration } from "./signing.mjs";
import "./make-icon.mjs";

const signing = signingConfiguration(process.argv.includes("--signed"));
await viteBuild();
await build({
  config: signing,
  targets: Platform.WINDOWS.createTarget(
    process.argv.includes("--dir") ? "dir" : "portable",
  ),
});
