import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import path from "node:path";

export class JsonStore {
  constructor(directory) {
    this.directory = directory;
    this.file = path.join(directory, "market-state.json");
    this.pending = Promise.resolve();
    this.warning = null;
  }
  async load() {
    try {
      const raw = await readFile(this.file, "utf8");
      if (raw.length > 80_000_000) throw new Error("Cache troppo grande.");
      const data = JSON.parse(raw);
      if (
        data.version !== 1 ||
        !data.settings ||
        !Array.isArray(data.catalog) ||
        !Array.isArray(data.analyses)
      )
        throw new Error("Cache non riconosciuta.");
      return data;
    } catch (error) {
      if (error.code !== "ENOENT") {
        this.warning =
          "Cache locale danneggiata o incompatibile: avvio con dati nuovi. Il file originale è conservato.";
        try {
          await rename(this.file, `${this.file}.corrupt-${Date.now()}`);
        } catch {
          /* preserve original if backup cannot be made */
        }
      }
      return null;
    }
  }
  save(data) {
    const serialized = JSON.stringify({ ...data, version: 1 });
    this.pending = this.pending
      .catch(() => {})
      .then(async () => {
        await mkdir(this.directory, { recursive: true });
        const temp = `${this.file}.tmp`;
        await writeFile(temp, serialized, { encoding: "utf8", mode: 0o600 });
        await rename(temp, this.file);
      });
    return this.pending;
  }
}
