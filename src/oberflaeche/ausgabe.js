/* Spielstand als Datei zum Herunterladen, zum Beispiel um ihn auszuwerten */
import { VERSION } from "../version.js";
import { SPEICHERNAMEN, UNLESBAR, standname, zustand } from "./zustand.js";

/* Im Claude-Artefakt darf die Seite selbst nichts herunterladen, das übernimmt die Umgebung. Danach gefragt wird
   schon beim Start, denn die Antwort kann dauern, und der Browser will den Download direkt nach dem Tippen. */
const artefakt = globalThis.claude?.use ? Promise.resolve(globalThis.claude.use("downloads")).catch(() => null) : null;

/** Name und Inhalt der Datei, null für einen freien Platz. `inhalt` ist der Text aus dem Browser, Zeichen für
    Zeichen: Auch ein nicht lesbarer Spielstand kommt so heil an. */
export function spielstandDatei(platz, jetzt = new Date()) {
  const inhalt = localStorage.getItem(SPEICHERNAMEN[platz]);
  if (inhalt == null) return null;
  const S = zustand.gespeichert[platz],
    name = !S || S === UNLESBAR ? "nicht lesbar" : `${standname(S)} Saison ${S.season}`,
    /* Umlaute dürfen bleiben, alles andere stört manche Geräte */
    sauber = name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  return {
    name: `EDV-Platz-${platz + 1}-${sauber}.json`,
    text: JSON.stringify({ spiel: "EDV", version: VERSION, platz: platz + 1, datum: jetzt.toISOString(), inhalt }),
  };
}

function ueberLink({ name, text }) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" })),
    a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  /* Manche Browser holen den Inhalt erst nach einer Rückfrage ab */
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Bietet die Datei an und liefert, was die Startseite dazu sagen soll. */
export async function ladeHerunter(platz) {
  try {
    const datei = spielstandDatei(platz);
    if (!datei) return "Auf diesem Platz liegt nichts mehr.";
    if (artefakt) {
      const downloads = await artefakt;
      if (!downloads) return "Hier lässt sich gerade nichts herunterladen.";
      await downloads.save({ filename: datei.name, data: datei.text });
    } else ueberLink(datei);
    return `Datei: ${datei.name}`;
  } catch (e) {
    if (e?.code === "declined") return "Nicht heruntergeladen.";
    if (e?.code === "rate_limited") return "Einen Moment bitte, dann noch einmal tippen.";
    /* Manche Claude-Apps können keine Dateien ablegen */
    if (e?.code === "host_unavailable") return "Diese App kann keine Dateien speichern. Öffne das Spiel im Browser.";
    return "Das Herunterladen hat nicht geklappt.";
  }
}
