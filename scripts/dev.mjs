import { spawn } from "node:child_process";
import { createServer } from "vite";
import electron from "electron";

const server = await createServer();
await server.listen();
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(electron, [".", "--dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env,
});
child.on("exit", async (code) => {
  await server.close();
  process.exit(code || 0);
});
