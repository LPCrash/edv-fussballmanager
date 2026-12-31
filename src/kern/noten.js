/* Tagesform und Noten: Jeder erwischt in jedem Spiel einen guten, normalen oder schlechten Tag. Die Tagesform
   zählt zur Stärke, zu sehen ist aber nur die Schulnote. Sie rechnet Tagesform, müde Beine und die Szenen aus
   `x.erl` zusammen, siehe uebung.js. `x.tag` ist je Spieler [Tagesform, Eindruck], `x.dauer` seine Minuten. */
import { NOTEN, SPIELTEXTE } from "../datenbank/index.js";
import { begrenze, zufall } from "./helfer.js";
import { kartenIm } from "./karten.js";
import { blickDesCoTrainers, mitarbeiterAuf } from "./mitarbeiter.js";
import { spielerVon } from "./spieler.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";
import { torschuetzen } from "./spielbericht.js";
import { besuchsname } from "./zuschauer.js";

/** Größter Ausschlag der Tagesform in Punkten Stärke, meistens ist es viel weniger. Diven schwanken stärker. */
const AUSSCHLAG = 1.6,
  LAUNISCH = 1.4;

/** Ein Wurf zwischen -1 und 1, kleine Werte sind häufiger. */
const wurf = () => zufall() + zufall() - 1;

export const wuerfleTagesform = (pl) =>
  Object.fromEntries(pl.map((p) => [p.id, [AUSSCHLAG * wurf() * (p.t === "diva" ? LAUNISCH : 1), wurf()].map((v) => +v.toFixed(2))]));

/** Zuschlag auf die Stärke. Fehlt in Spielen, die vor 0.2.16 begonnen haben. */
export const tagesform = (x, p) => x.tag?.[p.id]?.[0] || 0;

/** Ab so vielen Minuten auf dem Platz gibt es eine Note. */
export const ERSTE_NOTE = 15;

/** Womit jeder anfängt, und was Tagesform, Eindruck, müde Beine und ein Tor Vorsprung ausmachen. Der Eindruck
    ist Glück: Er verschiebt nur die Note, nicht die Leistung. */
const START = 3.4,
  TAGESFORM = 0.85,
  EINDRUCK = 0.6,
  MUEDE_AB = 65,
  MUEDE = 25,
  VORSPRUNG = 0.15;

/** So viele Minuten dauert es, bis die Tagesform ganz in der Note steckt, am Anfang ist es die Hälfte. */
const SPIELT_SICH_EIN = 70;

/** Wer hinten steht, sammelt ohne Gegentor in 90 Minuten so viel. */
const DICHT = 0.6;

/** Was eine Szene an der Note verbessert. Kopf- und Kontertore stehen in `x.erl` zusätzlich als Tor. */
const WERT = {
  tor: 0.9,
  freitor: 1,
  elfertor: 0.6,
  vorlage: 0.5,
  geholt: 0.3,
  gehalten: 0.15,
  kopfgehalten: 0.15,
  elfergehalten: 1,
  daneben: -0.12,
  freidaneben: -0.05,
  elferdaneben: -0.8,
  drin: -0.35,
  kopfdrin: -0.35,
  elferdrin: -0.1,
  gegentor: -0.2,
  eigentor: -1,
  gelb: -0.2,
  rot: -1.6,
};

/** Was schon zu sehen war: Eine Minute ist fertig berechnet, bevor ihre Zeilen erscheinen. */
const erlebnisse = (x) => (x.erl || []).slice(0, x.gesehen ?? Infinity);
export const merkeNotenstand = (x) => (x.gesehen = x.erl?.length || 0);
export const zeigeNoten = (x) => delete x.gesehen;

/** Die genaue Note, bei Vorsprung `d` der eigenen Mannschaft, oder null, wenn er zu kurz gespielt hat. */
function rohnote(x, p, d) {
  const dauer = x.dauer?.[p.id] || 0;
  if (dauer < ERSTE_NOTE) return null;
  const [form, eindruck] = x.tag?.[p.id] || [0, 0],
    erlebt = erlebnisse(x).filter(([id]) => id === p.id),
    szenen = erlebt.reduce((s, [, was]) => s + (WERT[was] || 0), 0),
    dicht = "TA".includes(p.pos) && !erlebt.some(([, was]) => /drin$|gegentor/.test(was)) ? (DICHT * Math.min(90, dauer)) / 90 : 0;
  return (
    START -
    (0.5 + 0.5 * Math.min(1, dauer / SPIELT_SICH_EIN)) * (TAGESFORM * form + EINDRUCK * eindruck) -
    szenen -
    dicht +
    Math.max(0, MUEDE_AB - p.fit) / MUEDE -
    VORSPRUNG * begrenze(d, -3, 3)
  );
}

const gerundet = (n) => (n == null ? null : begrenze(Math.round(2 * n) / 2, 1, 6));

/** Schulnote in halben Schritten, 1 ist die beste. */
export const noteVon = (x, p, d) => gerundet(rohnote(x, p, d));

/** Alle mit Note, erst die Elf nach Plätzen, dann die Ausgewechselten: { p, note, roh, raus }. Wessen Name in
    `auch` steht, ist auch ohne Note dabei. */
export const notenblatt = (x, d, auch = []) =>
  [...x.xi, ...x.off]
    .map((id, i) => ({ p: spielerVon(x.c, id), raus: i >= x.xi.length }))
    .filter(({ p }) => p)
    .map((z) => ({ ...z, roh: rohnote(x, z.p, d), note: noteVon(x, z.p, d) }))
    .filter((z) => z.note != null || auch.includes(z.p.n));

/** Zum Speichern und Anzeigen: [Position, Name, Note oder null, 1 für Ausgewechselte]. */
export const alsZeile = ({ p, note, raus }) => [p.pos, p.n, note, ...(raus ? [1] : [])];

export const bester = (blatt) => blatt.reduce((a, b) => (!a || b.roh < a.roh ? b : a), null);

/** Der Spieler des Spiels aus beiden Mannschaften: { p, note, seite }, null ohne Noten. */
export function spielerDesSpiels(m, [a, b] = m.g) {
  const beste = m.s.map((x, seite) => ({ ...bester(notenblatt(x, seite ? b - a : a - b)), seite })).filter((z) => z.p);
  return bester(beste);
}

/** Nach dem Abpfiff, solange noch alle müde sind: `m.noten` für die Zeitung und unter demselben Namen wie in
    `S.besuch` ein Eintrag in `S.noten` für die Saisonspiele: { t: Tore je Seite, h: [Name, Seite, Note] des
    Besten, e: Noten je Seite, 0 für Mannschaften ohne Manager, k: Karten je Seite, siehe `kartenIm`, fehlt in
    Spielen vor 0.2.16.5 }. Wer eine Karte sah, steht auch nach einem Kurzeinsatz ohne Note in `e`. */
export function vergibNoten(S, m) {
  if (!m.s.some((x) => x.hu)) return;
  m.s.forEach(zeigeNoten);
  const held = spielerDesSpiels(m);
  if (!held) return;
  const { p, note, seite } = held,
    tore = m.sc.filter(([, i, n]) => i === seite && n === p.n).length,
    sorte = p.pos === "T" ? "torwart" : tore > 1 ? "torjaeger" : tore ? "torschuetze" : p.pos === "A" ? "abwehr" : "sonst";
  m.noten = { n: p.n, seite, note, spruch: waehleFrisch(NOTEN.held[sorte]) };
  const karten = m.s.map((x) => kartenIm(x));
  (S.noten ??= {})[besuchsname(m.wb, m.s[0].ci, m.s[1].ci)] = {
    t: torschuetzen(m),
    h: [p.n, seite, note],
    e: m.s.map((x, i) => (x.hu ? notenblatt(x, m.g[i] - m.g[1 - i], karten[i].map(([n]) => n)).map(alsZeile) : 0)),
    k: karten,
  };
}

/* ---------- Der Co-Trainer meldet Ausfälle ---------- */

const NEBEN_SICH = 5,
  /** Früher wäre es vorschnell, später lohnt sich kein Wechsel mehr. */
  MELDEN_AB = 25,
  MELDEN_BIS = 82,
  MELDUNGEN = 2;

/** Steht beim Manager jemand völlig neben sich, sagt der Co-Trainer manchmal Bescheid. Im Duell zweier Manager
    schweigt er, der andere liest ja mit. Liefert Tickerzeilen. */
export function meldeAusfall(S, m, min) {
  const i = m.s.findIndex((x) => x.hu),
    x = m.s[i],
    h = S.hum.find((q) => q.club === x.ci);
  if (m.s[1 - i].hu || min < MELDEN_AB || min > MELDEN_BIS || !x.subs || x.gemeldet?.length >= MELDUNGEN) return [];
  if (zufall() >= blickDesCoTrainers(h)) return [];
  const wer = notenblatt(x, m.g[i] - m.g[1 - i]).filter(
    (z) => !z.raus && z.note >= NEBEN_SICH && !z.p.inj && !x.gemeldet?.includes(z.p.id) && !x.vor?.flat().includes(z.p.id),
  )[0]?.p;
  if (!wer) return [];
  (x.gemeldet ??= []).push(wer.id);
  const vorlage = waehleFrisch(SPIELTEXTE.coausfall).replace("{n}", mitarbeiterAuf(h, "co").name);
  return [
    {
      min,
      ci: x.ci,
      k: "c",
      w: 2600,
      dauer: 2,
      ...fuelle(vorlage, { a: wer.n }, i),
      kurz: { t: `Co-Trainer: ${wer.n} steht neben sich`, teile: null },
    },
  ];
}
