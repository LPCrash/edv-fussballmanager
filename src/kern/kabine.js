/* „Aus der Kabine“: Was Co-Trainer, Physio und Scout erzählen, und die Vorschau der Zeitung. Kurz fürs Büro, ausführlich
   unter „Team“. Nirgends Zahlen, nur Worte und Tendenzen (Wunsch von Gernot); Spielsysteme sind Namen. Alles ist
   reiner Text. Die Sprüche stehen in `berichte.json` und bleiben einen Tag lang dieselben. */
import { BERICHTE } from "../datenbank/index.js";
import { bericht } from "./beobachtung.js";
import { naechstePartie } from "./europa.js";
import { EINTOENIG_AB } from "./lernen.js";
import { mitarbeiterAuf } from "./mitarbeiter.js";
import { spielerVon } from "./spieler.js";

/** Darunter ist ein Spieler müde, in der Liste hat er dann höchstens zwei Kästchen. */
export const MUEDE = 65;
/** Ab hier zeigt der Pfeil in der Liste nach unten. */
const AUSSER_FORM = -1;
/** So viele Spieler bekommen im Büro einen eigenen Satz. */
const EINZELN = 2;
/** Ab so vielen Müden in der Elf zählt niemand mehr die Namen auf. */
const VIELE = 5;
/** Veränderung, ab der es „deutlich“ heißt: Fitness in Prozentpunkten, Stärke der Elf in Punkten. */
const DEUTLICH = { fit: 5, elf: 0.25 };
const SPUERBAR = { fit: 1, elf: 0.05 };

/** Immer derselbe Eintrag am selben Tag, auch nach dem Neuladen. */
const spruch = (S, h, liste, salz = 0) =>
  liste[(S.season * 17 + S.rd * 5 + h.club * 3 + (S.europawoche ? 1 : 0) + (h.trainiert ? 2 : 0) + salz) % liste.length];

/** „Huber, Brandt und Kowalski“ */
export const aufzaehlung = (namen) => [namen.slice(0, -1).join(", "), namen.at(-1)].filter(Boolean).join(" und ");

const mit = (text, namen) => text.replace("{n}", () => aufzaehlung([namen].flat()));
const namenVon = (l) => l.map((p) => p.n);

/** Wer müde, verletzt oder außer Form ist, der ganze Kader. */
export const befinden = (c) => ({
  muede: c.pl.filter((p) => !p.inj && p.fit < MUEDE),
  verletzt: c.pl.filter((p) => p.inj),
  ausserForm: c.pl.filter((p) => !p.inj && p.form <= AUSSER_FORM),
});

const inDerElf = (c, l) => l.filter((p) => c.xi.includes(p.id));

/* ---------- Co-Trainer ---------- */

/** Nach einem Spiel ein Satz dazu, ob die Taktik gepasst hat, null ohne Co-Trainer oder ohne neues Spiel. Was geholfen
    hätte, sagt er nicht. */
function planspruch(S, h) {
  const urteil = mitarbeiterAuf(h, "co") && istNeu(h) && h.kabine?.plan;
  return urteil ? spruch(S, h, BERICHTE.co.plan[urteil]) : null;
}

/** Was der Co-Trainer im Büro sagt: { wer, text }. Vor dem Training nur etwas zum letzten Spiel, sonst null. Danach zwei
    Sätze zum Training, nach einem Pokalspiel einer zur Taktik und einer zu den Beinen. Ohne Co-Trainer eine Zeile vom Zeugwart. */
export function trainingKurz(S, h) {
  const e = h.trainiert,
    co = mitarbeiterAuf(h, "co"),
    plan = planspruch(S, h),
    T = BERICHTE.co;
  if (!e) return plan && { wer: co.name, text: plan };
  if (!co) return { wer: "Zeugwart", text: spruch(S, h, BERICHTE.zeugwart.training) };
  const c = S.clubs[h.club],
    muede = namenVon(inDerElf(c, befinden(c).muede)),
    beine = !muede.length ? "munter" : muede.length === 1 ? "einer" : muede.length < VIELE ? "mehrere" : "viele",
    glanz = e.besser.slice(0, 3),
    lob =
      plan ||
      aufgefallen(S, h)[0] ||
      (glanz.length ? mit(spruch(S, h, glanz.length > 1 ? T.glaenzen : T.glanz), glanz) : spruch(S, h, T.training[e.t]));
  return { wer: co.name, text: [lob, langweilig(S, h) || mit(spruch(S, h, T[beine], 1), muede)].join(" ") };
}

/** Ab der dritten Woche mit demselben Training warnt der Co-Trainer, sonst null. */
const langweilig = (S, h) => (h.trainiert.serie >= EINTOENIG_AB ? spruch(S, h, BERICHTE.co.eintoenig, h.trainiert.serie) : null);

/** Wer dem Co-Trainer im Training aufgefallen ist. Ob es stimmt, zeigt sich am Spieltag, danach ist es vorbei. */
const aufgefallen = (S, h) =>
  (h.trainiert.tag ? h.trainiert.tipp : []).flatMap(([id, art], i) => {
    const p = spielerVon(S.clubs[h.club], id);
    return p ? [mit(spruch(S, h, BERICHTE.co.tipp[art], id + i), p.n)] : [];
  });

/** Wie es insgesamt um die Beine steht, mit denselben Grenzen wie die Kästchen in der Liste. */
const zustandDerBeine = (fit) =>
  fit >= 90 ? "topfit" : fit >= 80 ? "gut bei Kräften" : fit >= 65 ? "ordentlich auf den Beinen" : fit >= 50 ? "ziemlich müde" : "platt";

/** Richtung einer Veränderung: −2 bis 2. */
function richtung([vor, nach], was) {
  const d = nach - vor,
    n = Math.abs(d) >= DEUTLICH[was] ? 2 : Math.abs(d) >= SPUERBAR[was] ? 1 : 0;
  return d < 0 ? -n : n;
}

const FRISCHE = { "-2": "deutlich müder", "-1": "etwas müder", 0: "wie vorher", 1: "etwas frischer", 2: "deutlich frischer" };

/** Die Fitness im Schnitt, `fit` ist [vorher, nachher]: { text, d }, `d` ist die Richtung. */
export function fitnessbericht(fit) {
  const d = richtung(fit, "fit");
  return { text: `${FRISCHE[d]}, die Mannschaft ist ${zustandDerBeine(fit[1])}`, d };
}

/** Alles zum Training dieser Woche: Zeilen aus { titel, text, d }, `d` ist die Richtung. Leer vor dem Training. */
export function trainingsbericht(S, h) {
  const e = h.trainiert;
  if (!e) return [];
  const c = S.clubs[h.club],
    { muede, ausserForm } = befinden(c),
    elf = richtung(e.elf, "elf"),
    wer = (titel, l, sonst) => (l.length ? { titel, text: aufzaehlung(l) } : sonst && { titel, text: sonst });
  return [
    { titel: "Fitness", ...fitnessbericht(e.fit) },
    {
      titel: "Deine Elf",
      text: { "-2": "klar schwächer als vor dem Training", "-1": "einen Hauch schwächer", 0: "so stark wie vorher", 1: "ein bisschen stärker", 2: "klar stärker als vor dem Training" }[elf],
      d: elf,
    },
    wer("Geglänzt", e.besser, "diesmal niemand"),
    ...(e.geuebt || []).map((text) => ({ text })),
    ...(e.verletzt?.length ? [{ text: mit(spruch(S, h, BERICHTE.co.verletzt), e.verletzt) }] : []),
    ...(mitarbeiterAuf(h, "co") ? [...aufgefallen(S, h), ...(langweilig(S, h) ? [langweilig(S, h)] : [])].map((text) => ({ text: `„${text}“` })) : []),
    wer("Müde Beine in der Elf", namenVon(inDerElf(c, muede)), "niemand"),
    wer("Außer Form in der Elf", namenVon(inDerElf(c, ausserForm)), "niemand"),
  ];
}

/* ---------- Physio ---------- */

/** Was seit dem letzten Spiel passiert ist, für `h.kabine`: Nummern der Verletzten und Rückkehrer, fertige Meldungen
    und ob die Taktik gepasst hat (`meinungZumPlan`). */
export const kabinenzettel = (neu = [], zurueck = [], texte = [], plan = null) => ({
  neu: neu.filter((p) => p.inj).map((p) => p.id),
  da: zurueck.map((p) => p.id),
  texte,
  plan,
});

const dauer = (p) => (p.inj < 2 ? "kurz" : p.inj < 5 ? "mittel" : "lang");

/** Am Montag und nach einem Pokalspiel gibt es Neues, sonst nur den Stand der Dinge. */
const istNeu = (h) => !h.trainiert || !h.trainiert.news;

function lage(S, h) {
  const c = S.clubs[h.club],
    k = h.kabine || { neu: [], da: [], texte: [] },
    da = (ids) => ids.map((id) => spielerVon(c, id)).filter(Boolean),
    verletzt = c.pl.filter((p) => p.inj),
    neu = istNeu(h) ? da(k.neu).filter((p) => p.inj) : [],
    zurueck = istNeu(h) ? da(k.da).filter((p) => !p.inj) : [];
  return {
    neu,
    zurueck,
    alt: verletzt.filter((p) => !neu.includes(p)),
    verletzt,
    wackelt: c.pl.filter((p) => !p.inj && p.praxis && !zurueck.includes(p)),
    texte: k.texte,
  };
}

const satz = (S, h, art, p, salz) => mit(spruch(S, h, BERICHTE.physio[art][dauer(p)], salz), p.n);
const rueckkehr = (S, h, p, salz) => mit(spruch(S, h, BERICHTE.physio[p.praxis ? "zurueckMuehsam" : "zurueck"], salz), p.n);

/** Nur die Namen, mehr weiß der Zeugwart nicht. */
function vomZeugwart(S, h, { verletzt, zurueck }) {
  const T = BERICHTE.zeugwart;
  return [
    verletzt.length ? mit(spruch(S, h, T.verletzt), namenVon(verletzt)) : spruch(S, h, T.gesund),
    ...(zurueck.length ? [mit(T.zurueck, namenVon(zurueck))] : []),
  ];
}

/** Die Lage im Wartezimmer fürs Büro: { wer, text }. */
export function physioKurz(S, h) {
  const physio = mitarbeiterAuf(h, "physio"),
    l = lage(S, h);
  if (!physio) return { wer: "Zeugwart", text: vomZeugwart(S, h, l).join(" ") };
  /* Erst das Neue, dann wer weiter fehlt, zuletzt wer noch wackelt */
  const alle = [
      ...l.neu.map((p, i) => [p, () => satz(S, h, "neu", p, i)]),
      ...l.zurueck.map((p, i) => [null, () => rueckkehr(S, h, p, i)]),
      ...l.alt.map((p, i) => [p, () => satz(S, h, "fehlt", p, i)]),
      ...l.wackelt.slice(0, 1).map((p) => [null, () => mit(spruch(S, h, BERICHTE.physio.wackelt), p.n)]),
    ],
    rest = alle.slice(EINZELN).flatMap(([p]) => (p ? [p.n] : []));
  return {
    wer: physio.name,
    text: alle.length
      ? [...alle.slice(0, EINZELN).map(([, f]) => f()), ...(rest.length ? [mit(BERICHTE.physio.dazu, rest)] : [])].join(" ")
      : spruch(S, h, BERICHTE.physio.gesund),
  };
}

/** Jeder Verletzte, jeder Rückkehrer und wem der Physio helfen konnte: { wer, zeilen }. */
export function physioBericht(S, h) {
  const physio = mitarbeiterAuf(h, "physio"),
    l = lage(S, h);
  if (!physio) return { wer: "Zeugwart", zeilen: vomZeugwart(S, h, l) };
  const zeilen = [
    ...l.neu.map((p, i) => satz(S, h, "neu", p, i)),
    ...l.alt.map((p, i) => satz(S, h, "fehlt", p, i)),
    /* Die Meldungen nennen auch die Rückkehrer */
    ...(istNeu(h) ? l.texte : []),
    ...l.wackelt.map((p, i) => mit(spruch(S, h, BERICHTE.physio.wackelt, i), p.n)),
  ];
  return { wer: physio.name, zeilen: zeilen.length ? zeilen : [spruch(S, h, BERICHTE.physio.gesund)] };
}

/* ---------- Scout und Zeitung ---------- */

/** System und Schwachstelle des nächsten Gegners: { wer, text }, null ohne Scout. */
export function scoutKurz(S, h) {
  const b = bericht(S, h);
  return (
    b && {
      wer: mitarbeiterAuf(h, "scout").name,
      text: `${spruch(S, h, BERICHTE.scout.system).replace("{f}", b.system)} ${spruch(S, h, BERICHTE.scout[b.kennung], 1)}`,
    }
  );
}

/** Ausgabe am Spieltag, wenn seit Montag nichts gespielt wurde. */
export function vorschau(S, h) {
  const g = naechstePartie(S, h.club),
    heim = g.h === h.club,
    T = BERICHTE.vorschau,
    liste = !g.titel ? T.liga[heim ? "heim" : "gast"] : g.titel.endsWith("Finale") ? T.finale : T.pokal;
  return [
    spruch(S, h, liste).replaceAll("{v}", S.clubs[h.club].s).replaceAll("{g}", S.clubs[heim ? g.a : g.h].s),
    spruch(S, h, T.dazu, 1),
  ];
}

/** Was heute in der Zeitung steht: { bericht, news }. Das Ergebnis steht dort nur, solange es neu ist. */
export function zeitung(S, h) {
  const gelesen = h.trainiert?.news;
  return gelesen && !S.vorb
    ? { bericht: null, news: [...vorschau(S, h), ...h.news.slice(gelesen)] }
    : { bericht: h.bericht, news: h.news };
}
