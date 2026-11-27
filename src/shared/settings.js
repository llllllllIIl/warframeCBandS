export const APP_NAME = "warframeCB&S";
export const VERSION = "0.3.0";
export const PLATFORMS = ["pc", "ps4", "xbox", "switch", "mobile"];
export const DEFAULT_SETTINGS = Object.freeze({
  platform: "pc",
  crossplay: false,
  ingameOnly: false,
  minDiscount: 20,
  minSaving: 5,
  maxPrice: 10000,
  minVolume: 0,
  minValue: 20,
  scanMode: "focused",
  scanLimit: 80,
  legacyHistory: false,
  theme: "system",
  ownName: "",
  notifications: false,
  autoStart: true,
});

export function validateSettings(input, previous = DEFAULT_SETTINGS) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("Impostazioni non valide.");
  const out = { ...previous };
  for (const [key, value] of Object.entries(input)) {
    if (!(key in DEFAULT_SETTINGS))
      throw new Error(`Impostazione sconosciuta: ${key}`);
    if (
      [
        "crossplay",
        "ingameOnly",
        "notifications",
        "autoStart",
        "legacyHistory",
      ].includes(key)
    ) {
      if (typeof value !== "boolean")
        throw new Error(`Valore non valido: ${key}`);
    } else if (key === "platform") {
      if (!PLATFORMS.includes(value))
        throw new Error("Piattaforma non valida.");
    } else if (key === "scanMode") {
      if (!["focused", "all"].includes(value))
        throw new Error("Modalità di ricerca non valida.");
    } else if (key === "theme") {
      if (!["system", "light", "dark"].includes(value))
        throw new Error("Tema non valido.");
    } else if (key === "ownName") {
      if (
        typeof value !== "string" ||
        value.length > 64 ||
        /[\s/\\\r\n]/.test(value)
      )
        throw new Error("Nome giocatore non valido.");
    } else {
      const limits = {
        minDiscount: [0, 95],
        minSaving: [0, 900000],
        maxPrice: [1, 900000],
        minVolume: [0, 1000000],
        minValue: [0, 900000],
        scanLimit: [10, 300],
      };
      const [min, max] = limits[key];
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < min ||
        value > max ||
        (key === "scanLimit" && !Number.isInteger(value))
      )
        throw new Error(`Valore fuori intervallo: ${key}`);
    }
    out[key] = value;
  }
  return out;
}

export const contextKey = (s) =>
  `${s.platform}:${s.crossplay}:${s.ingameOnly}:${s.ownName.toLowerCase()}`;
export const FRESH_MS = 180_000;
