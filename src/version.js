/* Versionsnummer des Spiels. Gepflegt wird sie nur in package.json. */
import paket from "../package.json" with { type: "json" };

/** Angezeigte Version: aus 2.0.0 wird 2.0, aus 2.0.1 bleibt 2.0.1. */
export const VERSION = paket.version.replace(/\.0$/, "");
