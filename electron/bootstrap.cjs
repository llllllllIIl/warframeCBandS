// Keep startup synchronous for Electron tooling; initialize the ESM app asynchronously.
const { app, dialog } = require("electron");
import("./main.js").catch((error) => {
  console.error(error);
  if (process.env.WFM_TEST_MODE !== "1")
    dialog.showErrorBox("warframeCB&S — Avvio non riuscito", error.message);
  app.exit(1);
});
