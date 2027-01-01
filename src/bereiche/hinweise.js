/* Wo der Manager gerade etwas entscheiden kann. Daraus werden die Punkte an den Reitern und der Kasten „Hinweise“ im
   Büro. Ist nichts mehr zu entscheiden, verschwindet beides von selbst. */
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import { kuerzel, sicher } from "../oberflaeche/bausteine.js";
import { luecken } from "../kern/aufstellung.js";
import { naechstesKonto } from "../kern/europa.js";
import { halbserie } from "../kern/finanzen.js";
import { aufzaehlung } from "../kern/kabine.js";
import { fehlendeSpieler } from "../kern/kader.js";
import { spielerVon } from "../kern/spieler.js";
import { marktOffen, marktwoche } from "../kern/transfers.js";
import { istWinter } from "../kern/vorbereitung.js";
import { offeneAntworten } from "./markt.js";

/** Warnung in der Vorbereitung, wenn der Kader für die Saison zu klein ist. */
function kaderluecke(S, c) {
  const fehlen = S.vorb ? fehlendeSpieler(c) : [];
  if (!fehlen.length) return [];
  const liste = [...new Set(fehlen)].map((pos) => `${fehlen.filter((x) => x === pos).length} × ${kuerzel(pos)}`).join(", ");
  return [
    {
      ziel: "markt",
      titel: "Dein Kader ist zu klein",
      text: `Es fehlt: ${liste}. Von selbst rückt niemand nach. ${istWinter(S) ? "Hol noch in der Winterpause Ersatz, danach ist der Transfermarkt bis zum Sommer zu." : "Hol bis zum Ende der Vorbereitung Ersatz vom Transfermarkt oder aus der Jugend. Sonst hilft die Thekenmannschaft aus, und so spielt sie auch."}`,
      knopf: "Zum Transfermarkt",
    },
  ];
}

/** Der offene Transfermarkt ist einen Hinweis wert, einen Punkt am Reiter nur, wenn jemand auf Antwort wartet. */
function transfermarkt(S) {
  const { verkaufen: a, kollegen: g } = offeneAntworten();
  if (!marktOffen(S) && !a && !g) return [];
  const text = g
    ? `${g === 1 ? "Ein Gebot" : `${g} Gebote`} von Kollegen ${g === 1 ? "wartet" : "warten"} auf deine Antwort.`
    : a
      ? a === 1
        ? "Ein Verein möchte einen deiner Spieler kaufen."
        : `${a} Angebote: Man interessiert sich für deine Spieler.`
      : marktwoche(S) === 1
        ? "Zwei Wochen lang wird gefeilscht."
        : "Letzte Woche, danach ist erst einmal Schluss.";
  return [
    {
      ziel: "markt",
      titel: `Transfermarkt${marktOffen(S) ? " offen" : ""}`,
      text,
      knopf: "Zum Markt",
      aktion: ["mhin", g ? "kollegen" : a ? "verkaufen" : "kaufen"],
      ohnePunkt: !a && !g,
    },
  ];
}

/** Wer aus der Elf im nächsten Spiel ausfällt. */
function aufstellung(S, h, c) {
  const offen = S.vorb ? [] : luecken(c, naechstesKonto(S, h.club));
  if (!offen.length) return [];
  const namen = offen.map((id) => spielerVon(c, id)?.n).filter(Boolean);
  return [
    {
      ziel: "team/aufstellung",
      titel: "Lücke in der Elf",
      text: namen.length ? `${sicher(aufzaehlung(namen))} ${namen.length > 1 ? "fallen" : "fällt"} aus. Ersatz sitzt auf der Bank und winkt schon.` : "Da fehlt jemand.",
      knopf: "Zur Aufstellung",
    },
  ];
}

/** Alle Hinweise für den Kasten im Büro. `ziel` ist der Reiter, `ohnePunkt` heißt: gut zu wissen, aber nichts offen. */
export function hinweise() {
  const S = zustand.spiel,
    h = aktuellerManager(),
    c = aktuellerVerein();
  return [
    ...kaderluecke(S, c),
    ...aufstellung(S, h, c),
    ...(!c.sp && h.angebote
      ? [{ ziel: "verein/geld", titel: "Trikotsponsor fehlt", text: "Drei Firmen wollen auf eure Brust. Ohne Wahl nimmt der Zeugwart die erste.", knopf: "Angebote ansehen" }]
      : []),
    ...(h.banden
      ? [{ ziel: "verein/geld", titel: "Werbebanden frei", text: `Wer darf in der ${halbserie(S)} an den Spielfeldrand?`, knopf: "Angebote ansehen" }]
      : []),
    ...transfermarkt(S),
  ];
}

/** Liegt auf dem Schreibtisch etwas, das eine Antwort braucht? */
const amSchreibtisch = (h) => (h.ev && !h.ev.done) || h.chef?.art === "termin" || h.jugend?.some((a) => !a.done);

/** Reiter und Unterreiter („verein“, „verein/geld“), die einen Punkt bekommen. */
export function punkte() {
  const ziele = hinweise().flatMap((x) => (x.ohnePunkt ? [] : [x.ziel]));
  if (amSchreibtisch(aktuellerManager())) ziele.push("buero/woche");
  return new Set(ziele.flatMap((z) => [z, z.split("/")[0]]));
}
