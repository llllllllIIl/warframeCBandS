const { contextBridge, ipcRenderer } = require("electron");

const call = async (channel, payload) => {
  const result = await ipcRenderer.invoke(channel, payload);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

contextBridge.exposeInMainWorld(
  "market",
  Object.freeze({
    state: () => call("market:state"),
    rows: (filters) => call("market:rows", filters),
    search: (query) => call("market:search", query),
    detail: (request) => call("market:detail", request),
    settings: (patch) => call("market:settings", patch),
    control: (action) => call("market:control", action),
    mode: (mode) => call("market:mode", mode),
    watch: (slug) => call("market:watch", slug),
    prepareTrade: (request) => call("market:prepare", request),
    copyTrade: (token) => call("market:copy", token),
    openItem: (slug) => call("market:open", slug),
    exportCsv: (filters) => call("market:export", filters),
    subscribe: (callback) => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on("market:changed", listener);
      return () => ipcRenderer.removeListener("market:changed", listener);
    },
  }),
);
