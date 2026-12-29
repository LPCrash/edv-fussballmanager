/* Das Pokalfinale: Einlauf mit Hymne, Siegerehrung und was die Zeitung schreibt. Texte in `finale.json`.
   `m.finale` heißt: Endspiel. Den Verlauf des Spiels ändert das nicht. */
import { FINALE, TROPHAEEN } from "../datenbank/index.js";
import { waehle, zufall } from "./helfer.js";
import { spielerVon } from "./spieler.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";

/** So oft fällt der Pokal bei der Übergabe herunter. */
const FAELLT = 0.4;

/** Zur Übergabe passt in der Hälfte der Fälle ein Spruch genau zu dieser Trophäe. */
export const uebergabe = (texte, id) => (zufall() < 0.5 ? TROPHAEEN[id].hoch : texte);

const elf = (x) => x.xi.map((id) => spielerVon(x.c, id)).filter(Boolean);

/** Kapitän ist der Leitwolf, sonst ein Vereinsurgestein, sonst der Älteste auf dem Platz. */
export function kapitaen(x) {
  const e = elf(x),
    aelteste = [...e].sort((a, b) => b.age - a.age)[0];
  return e.find((p) => p.t === "chef") || e.find((p) => p.t === "stein") || aelteste;
}

/** Namen für Texte aus Sicht der Seite `i`, `a` und `d` sind die Kapitäne. */
function namen(m, i) {
  const [x, y] = [m.s[i], m.s[1 - i]],
    a = kapitaen(x);
  return {
    v: x.c.s,
    g: y.c.s,
    a: a?.n || "Der Zeugwart",
    b: waehle(elf(x).filter((p) => p !== a))?.n || "Der Busfahrer",
    d: kapitaen(y)?.n || "Der Zeugwart",
  };
}

const zeile = (texte, m, i) => fuelle(waehleFrisch(texte), namen(m, i), i);

/** Vor dem Anpfiff: Kurven, Einlauf, Hymne vom Band und Händeschütteln. `bild` zeigt die Oberfläche dazu. */
export const einlauf = (m) =>
  [["kurven", "fans"], ["mannschaften"], ["hymne", "rekorder"], ["panne", "rekorder"], ["handschlag"]].map(
    ([k, bild]) => ({ ...zeile(FINALE.einlauf[k], m, 0), bild }),
  );

/** Nach dem Abpfiff vier Schritte bis zur Feier für den Sieger auf Seite `w`, dann die Rückkehr der Manager. Fällt der Pokal herunter,
    merkt sich `m.delle` den Kapitän für die Zeitung. */
export function siegerehrung(m, w) {
  const e = FINALE.ehrung,
    faellt = zufall() < FAELLT,
    schritt = (texte, bild, titel, seite = w) => ({ ...zeile(texte, m, seite), bild, titel }),
    /* Danach geht es heim, aber nur mit Managern */
    heimkehr = [w, 1 - w]
      .filter((i) => m.s[i].hu)
      .map((i) =>
        i === w
          ? schritt(FINALE.heimkehr.balkon, "balkon", "Empfang am Rathaus")
          : schritt(FINALE.heimkehr.trost, "bus", "Die Heimfahrt", i),
      );
  if (faellt) m.delle = namen(m, w).a;
  return [
    schritt(e.medaillen, "medaillen", "Siegerehrung"),
    schritt(e.podest, "kiste", "Gleich …"),
    schritt(faellt ? e.faellt : uebergabe(e.hoch, m.wb), faellt ? "delle" : "pokal", faellt ? "Oh nein!" : "Da ist das Ding!"),
    schritt(faellt ? e.feierdelle : e.feier, faellt ? "delle" : "pokal", "Pokalsieger!"),
    ...heimkehr,
  ];
}

/** Schlagzeile und erster Absatz nach dem Finale. `c` ist der Verein des Managers `h`, `o` der Gegner. */
export function finalbericht(m, { gewonnen, c, o, h, pokal }) {
  const z = FINALE.zeitung,
    setze = (texte) =>
      waehle(texte).replace(/{(\w)}/g, (_, k) => ({ c: c.s, o: o.s, m: h.n, p: pokal, a: m.delle })[k]);
  return gewonnen
    ? [setze(z.sieg), setze(z.siegtext), ...(m.delle ? [setze(z.delle)] : [])]
    : [setze(z.niederlage), setze(z.niederlagetext)];
}
