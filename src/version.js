/* Versionsnummer des Spiels. Gepflegt wird sie nur in package.json. */
import paket from "../package.json" with { type: "json" };

export const VERSION = paket.version;
