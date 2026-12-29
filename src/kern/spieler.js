/* Ein einzelner Spieler: anlegen, finden, Stärke berechnen */
import { EIGENSCHAFTEN, NACHNAMEN } from "../datenbank/index.js";
import { begrenze, neueId, waehle, zufall, zufallszahl } from "./helfer.js";
import { sperreVon } from "./karten.js";
import { gibTalent, lernzuwachs } from "./talent.js";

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

/** So gut sitzt eine Fähigkeit normalerweise. Dann wirkt sie genau wie in `eigenschaften.js` angegeben. */
export const NORMAL = 60;

/** Wie gut die Fähigkeit sitzt, von 0 bis 100. Ältere Spielstände kennen den Wert nicht. */
export const uebungsstand = (p) => p.ks ?? NORMAL;

/** Faktor auf die Wirkung der Fähigkeit: 0,4 kurz vor dem Verlernen, 1 normal, 1,4 bei 100 %. */
export const grad = (p) => 1 + (uebungsstand(p) - NORMAL) / 100;

/** Zu Beginn sitzt jede Fähigkeit unterschiedlich gut. Charaktersache wird nicht geübt. */
function gibUebung(p) {
  if (EIGENSCHAFTEN[p.t]?.training) p.ks = zufallszahl(45, 75);
  return p;
}

/** Zufälliger Spieler: Nachwuchs am Saisonende oder Kader eines ausländischen Vereins.
    Nachnamen aus `kader` sind vergeben, damit im Ticker klar ist, wer gemeint ist.
    `niveau` ist die Grundstärke des Vereins, danach richtet sich das Talent. */
export function neuerSpieler(pos, base, age, namen = NACHNAMEN, kader = [], niveau = base) {
  age ||= zufallszahl(18, 34);
  const ts = Object.keys(EIGENSCHAFTEN).filter(
    (k) => EIGENSCHAFTEN[k].positionen.includes(pos) && (k !== "stein" || age >= URGESTEIN_AB),
  );
  const vergeben = new Set(kader.map(nachname)),
    frei = namen.filter((n) => !vergeben.has(n));
  return gibUebung(gibTalent({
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
  }, niveau));
}

/** Spieler aus der Datenbank; Form und Fitness sind bei jedem neuen Spiel anders. */
export function spielerAusDatenbank(d, niveau) {
  return gibUebung(gibTalent({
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
  }, niveau));
}

/** Ein ganzer Zufallskader, jeder Nachname nur einmal. */
export const zufallskader = (base, namen) =>
  [..."TTAAAAAAMMMMMMSSSS"].reduce((pl, pos) => [...pl, neuerSpieler(pos, base, 0, namen, pl)], []);

export const spielerVon = (c, id) => c.pl.find((p) => p.id === id);

/** Gesund und in diesem Wettbewerb nicht gesperrt? `konto` siehe karten.js. */
export const einsatzbereit = (p, konto) => p && !p.inj && !sperreVon(p, konto);

/** Vereinsurgestein ist man nur beim eigenen Verein, ein Wechsel beendet es. */
export const istUrgestein = (p) => p.t === "stein";

/** So viel mehr lernt, wer ein Vereinsurgestein im Kader hat. */
const LEHRMEISTER = 0.1;

/** Was ein Spieler unter 24 im Sommer dazulernt, je nach Talent. */
export const sommerwachstum = (p, lehrmeister) => lernzuwachs(p) + (lehrmeister ? LEHRMEISTER : 0);

/** Wochengehalt in Tausend Mark. Ein Vereinsurgestein bleibt auch für weniger. */
export const gehaltVon = (p) => p.s * p.s * 0.35 * (p.t === "stein" ? 0.7 : 1);

/** Hat der Spieler diese Position gelernt? Allrounder können alles außer Tor. */
export const kannPosition = (p, slot) =>
  slot === p.pos || (p.t === "all" && slot !== "T" && p.pos !== "T");

/** Gläserne Knochen: So viel stärker ist, wer mindestens so fit ist. */
const EDELTECHNIKER = 1,
  TOPFIT = 80;

/** Abzug für Feldspieler auf einer fremden Position. */
const FREMD = 1.6;

/** Stärke mit Form, Fitness und Abzug für fremde Positionen. */
export function effektiveStaerke(p, slot) {
  let e = p.s + p.form * 0.35 + (p.fit - 85) / 22;
  if (p.t === "glas" && p.fit >= TOPFIT) e += EDELTECHNIKER * grad(p);
  if (slot && slot !== p.pos)
    e -= !kannPosition(p, slot)
      ? slot === "T" || p.pos === "T"
        ? 4
        : FREMD
      : /* Ein Allrounder aus der Übung verliert einen Teil davon doch */
        FREMD * Math.max(0, 1 - grad(p));
  if (p.inj) e -= 3;
  return Math.max(0.5, e);
}

export const aendereForm = (p, v) => (p.form = begrenze(p.form + v, -3, 3));
