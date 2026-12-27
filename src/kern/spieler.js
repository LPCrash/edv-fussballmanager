/* Ein einzelner Spieler: anlegen, finden, Stärke berechnen */
import { EIGENSCHAFTEN, NACHNAMEN } from "../datenbank/index.js";
import { begrenze, neueId, waehle, zufall, zufallszahl } from "./helfer.js";

export const POSITIONEN = {
  T: "TW",
  A: "AB",
  M: "MF",
  S: "ST",
};

export const MANNSCHAFTSTEILE = {
  T: "Tor",
  A: "Abwehr",
  M: "Mittelfeld",
  S: "Sturm",
};

/** „U. Wuttke“ → „Wuttke“, auch bei mehrteiligen Namen wie „J. de Vries“ */
export const nachname = (p) => p.n.slice(p.n.indexOf(" ") + 1);

/** Mit 18 ist niemand ein Vereinsurgestein. */
export const URGESTEIN_AB = 30;

/** Zufälliger Spieler: Nachwuchs am Saisonende oder Kader eines ausländischen Vereins.
    Nachnamen aus `kader` sind vergeben, damit im Ticker klar ist, wer gemeint ist. */
export function neuerSpieler(pos, base, age, namen = NACHNAMEN, kader = []) {
  age ||= zufallszahl(18, 34);
  const ts = Object.keys(EIGENSCHAFTEN).filter(
    (k) => EIGENSCHAFTEN[k].positionen.includes(pos) && (k !== "stein" || age >= URGESTEIN_AB),
  );
  const vergeben = new Set(kader.map(nachname)),
    frei = namen.filter((n) => !vergeben.has(n));
  return {
    id: neueId(),
    n: waehle("ABCDEFGHJKLMNPRSTUW") + ". " + waehle(frei.length ? frei : namen),
    pos,
    age,
    s: +begrenze(base + (zufall() + zufall() - 1) * 1.8, 1.5, 9.9).toFixed(1),
    form: zufallszahl(-1, 1),
    fit: zufallszahl(82, 100),
    t: zufall() < 0.4 ? waehle(ts) : "",
    inj: 0,
    sus: 0,
    yel: 0,
    g: 0,
  };
}

/** Spieler aus der Datenbank; Form und Fitness sind bei jedem neuen Spiel anders. */
export function spielerAusDatenbank(d) {
  return {
    id: neueId(),
    n: d.name,
    pos: d.pos,
    age: d.alter,
    s: d.staerke,
    form: zufallszahl(-1, 1),
    fit: zufallszahl(82, 100),
    t: d.eigenschaft,
    inj: 0,
    sus: 0,
    yel: 0,
    g: 0,
  };
}

/** Ein ganzer Zufallskader, jeder Nachname nur einmal. */
export const zufallskader = (base, namen) =>
  [..."TTAAAAAAMMMMMMSSSS"].reduce((pl, pos) => [...pl, neuerSpieler(pos, base, 0, namen, pl)], []);

export const spielerVon = (c, id) => c.pl.find((p) => p.id === id);

export const einsatzbereit = (p) => p && !p.inj && !p.sus;

/** Was ein Spieler unter 24 im Sommer dazulernt, je nach Talent. Ohne Angabe gilt der Durchschnitt. */
const TALENT_WACHSTUM = { 1: [0, 0.15], 2: [0, 0.3], 3: [0.2, 0.6] };

/** So viel mehr lernt, wer ein Vereinsurgestein im Kader hat. */
const LEHRMEISTER = 0.1;

export function sommerwachstum(p, lehrmeister) {
  const [a, b] = TALENT_WACHSTUM[p.tal || 2];
  return a + zufall() * (b - a) + (lehrmeister ? LEHRMEISTER : 0);
}

/** Wochengehalt in Tausend Mark. Ein Vereinsurgestein bleibt auch für weniger. */
export const gehaltVon = (p) => p.s * p.s * 0.35 * (p.t === "stein" ? 0.7 : 1);

/** Hat der Spieler diese Position gelernt? Allrounder können alles außer Tor. */
export const kannPosition = (p, slot) =>
  slot === p.pos || (p.t === "all" && slot !== "T" && p.pos !== "T");

/** Gläserne Knochen: So viel stärker ist, wer mindestens so fit ist. */
const EDELTECHNIKER = 1,
  TOPFIT = 80;

/** Talent in Sternen, solange es noch etwas zu lernen gibt, sonst 0. */
export const talentVon = (p) => (p.age < 24 && p.tal) || 0;

/** Stärke mit Form, Fitness und Abzug für fremde Positionen. */
export function effektiveStaerke(p, slot) {
  let e = p.s + p.form * 0.35 + (p.fit - 85) / 22;
  if (p.t === "glas" && p.fit >= TOPFIT) e += EDELTECHNIKER;
  if (slot && !kannPosition(p, slot)) e -= slot === "T" || p.pos === "T" ? 4 : 1.6;
  if (p.inj) e -= 3;
  return Math.max(0.5, e);
}

export const aendereForm = (p, v) => (p.form = begrenze(p.form + v, -3, 3));
