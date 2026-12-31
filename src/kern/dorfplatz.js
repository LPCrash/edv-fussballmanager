/* Dorfplatz: Wer im deutschen Pokal bei einem Amateurverein antritt, spielt auf dessen Platz. Der Ball
   verspringt, jeder Platz hat eine eigene Macke, und manchmal steht eine Kuh im Weg. Texte und die Macke
   je Verein stehen in `dorfplatz.json`. In der Partie steht die Macke als `m.dorf`. */
import { DORFPLATZ, VEREINE } from "../datenbank/index.js";
import { begrenze, waehle, zufall } from "./helfer.js";
import { ligaVon } from "./liga.js";
import { spielerVon } from "./spieler.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";
import { VERLAENGERUNG } from "./spielzeit.js";

/** Chancen des Gastes je Spielweise. Die Amateure kennen ihren Platz, ihnen macht er nichts aus. */
const SPIELWEISE = { kurz: 0.88, lang: 1.08 },
  /** … auf Plätzen mit dieser Macke für beide Mannschaften */
  MACKE = {
    maulwurf: { kurz: 0.88 },
    enge: { flug: 0.85 },
    baum: { flug: 0.85 },
    pfuetzen: { kurz: 0.88, konter: 0.88 },
  };
/** Am Hang: Faktor auf die Chancen bergab, bergauf der Kehrwert. */
const GEFAELLE = 1.2;
/** Treffer vor dem Scheinwerfer (ohne Elfmeter) und nach Standards auf schmalem Platz. */
const GEBLENDET = 1.15,
  GEDRAENGE = 1.3;
/** Kopfbälle, wenn der Ball unten im Wasser liegen bleibt oder oben im Geäst hängt. */
const KOPFBALL = { pfuetzen: 1.1, baum: 0.7 };
/** Auf dem Acker zählt Technik weniger: Zuschlag auf die Stärke der Gäste je Fähigkeit. Die Amateure
    kennen es nicht anders. */
const TYPEN = { plus: ["heiss", "abr", "lunge", "kopf", "stein"], minus: ["zauber", "flanke", "turbo", "frei"] },
  UMSTELLUNG = 1;
/** So viel schneller macht tiefer Boden müde. */
const TIEFER_BODEN = 1.5;
/** Wie oft der Ball vor dem Tor verspringt. */
const HOLPERT = 0.22,
  HUEGELIG = 0.38;
/** Zwischenfälle: Chance je ruhiger Minute, Höchstzahl je Spiel und Wirkung. */
const ZWISCHENFALL = 0.035,
  HOECHSTENS = 3,
  VERSCHNAUFT = 4,
  ERSCHOEPFT = 12,
  MUT = { faktor: 1.35, minuten: 10 };

/** Die Macke des Platzes, auf dem `heim` spielt. Nur bei Amateuren im deutschen Pokal, sonst undefined. */
export const dorfplatzVon = (S, k, heim, neutral) =>
  k === "P" && !neutral && !ligaVon(S, heim) ? DORFPLATZ.plaetze[VEREINE[heim]?.id] : undefined;

/** Spielt Seite `i` gerade bergab? Der Gast beginnt oben, zur Pause werden die Seiten getauscht. */
function bergab(i, min) {
  const zweite = min > VERLAENGERUNG[0] ? min > VERLAENGERUNG[0] + 15 : min >= 46;
  return (i === 1) !== zweite;
}

/** Lagen für Szenentexte aus Sicht der Seite `i`. */
export const dorflagen = (m, i, min) =>
  m.dorf ? ["dorf", m.dorf === "hang" ? (bergab(i, min) ? "bergab" : "bergauf") : m.dorf] : [];

/** Faktor auf die Chancen der Seite `i`. */
export function dorfchancen(m, i, min) {
  if (!m.dorf) return 1;
  const { sw } = m.s[i].tac;
  return (
    ((i && SPIELWEISE[sw]) || 1) *
    (MACKE[m.dorf]?.[sw] || 1) *
    (m.dorf === "hang" ? (bergab(i, min) ? GEFAELLE : 1 / GEFAELLE) : 1) *
    (!i && min <= m.mut ? MUT.faktor : 1)
  );
}

/** Blüht dieser Spieler auf dem Dorfplatz auf (`plus`) oder tut er sich schwer (`minus`)? */
export const dorftyp = (p) => Object.keys(TYPEN).find((k) => TYPEN[k].includes(p?.t));

/** Zuschlag auf die Stärke eines Gastes. */
export const dorfzuschlag = (p) => ({ plus: UMSTELLUNG, minus: -UMSTELLUNG })[dorftyp(p)] || 0;

/** Faktor auf die Trefferquote einer Chance der Art `art`. */
export const dorftreffer = (m, art, standard) =>
  m.dorf === "traktor" && art !== "elfer" ? GEBLENDET : m.dorf === "enge" && standard ? GEDRAENGE : (art === "kopf" && KOPFBALL[m.dorf]) || 1;

export const dorfmuede = (m) => (m.dorf === "acker" ? TIEFER_BODEN : 1);

/** Verspringt der Ball vor dem Tor? Dann ein Text mit passenden Ausgängen und `faktor` für die
    Trefferquote, `a` ist der Schütze. Anders als bei den Wendungen in `szenen.json` ändert er wirklich etwas. */
export function holperer(m, i, min, szene, a) {
  if (!m.dorf || zufall() >= (m.dorf === "maulwurf" ? HUEGELIG : HOLPERT)) return null;
  const lagen = dorflagen(m, i, min),
    /* Beim direkten Freistoß darf der Schütze nicht selbst nachsetzen */
    moeglich = DORFPLATZ.holperer.filter((h) => (!h.wo || lagen.includes(h.wo)) && (!h.typ || (i && h.typ === dorftyp(a))) && !(h.abstauber && szene === "frei")),
    text = waehleFrisch(moeglich.map((h) => h.text));
  return moeglich.find((h) => h.text === text);
}

/** In einer ruhigen Minute: vielleicht ein Zwischenfall mit Folgen, als Zeile für Szene und Ticker. */
export function zwischenfall(m, min) {
  if (!m.dorf || (m.vorfaelle?.length || 0) >= HOECHSTENS || zufall() >= ZWISCHENFALL) return null;
  const war = (m.vorfaelle ??= []),
    alle = DORFPLATZ.zwischenfaelle,
    offen = alle.filter((z, n) => !war.includes(n) && (!z.wo || z.wo === m.dorf) && !(z.art === "mut" && min <= m.mut)),
    text = waehleFrisch(offen.map((z) => z.text)),
    nr = alle.findIndex((z) => z.text === text),
    { art, kurz } = alle[nr],
    seite = art === "kraft" ? 1 : 0,
    x = m.s[seite],
    spieler = (q) => q.xi.map((id) => spielerVon(q.c, id)).filter(Boolean),
    a = waehle(spieler(x).filter((p) => p.pos !== "T" && !p.inj)),
    namen = { v: x.c.s, g: m.s[1 - seite].c.s, a: a?.n };
  if (art === "kraft" && !a) return null;
  war.push(nr);
  if (art === "pause") for (const p of m.s.flatMap(spieler)) p.fit = begrenze(p.fit + VERSCHNAUFT, 30, 100);
  if (art === "kraft") a.fit = begrenze(a.fit - ERSCHOEPFT, 30, 100);
  if (art === "mut") m.mut = min + MUT.minuten;
  return {
    min,
    ci: x.ci,
    k: art === "kraft" ? "r" : art === "mut" ? "g" : "y",
    w: 3200,
    ...fuelle(text, namen, seite),
    kurz: fuelle(kurz, namen, seite),
  };
}

/** Vor dem Anpfiff: was den Gast auf diesem Platz erwartet. */
export const platzansage = (m) =>
  fuelle(waehleFrisch(DORFPLATZ.macken[m.dorf].ansagen), { v: m.s[0].c.s, g: m.s[1].c.s }, 0);
