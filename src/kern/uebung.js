/* Übung: Fähigkeiten werden durch Training, Spiele und Ereignisse besser oder schlechter, gehen
   verloren oder entstehen neu. `p.ks` sagt von 0 bis 100, wie gut die Fähigkeit `p.t` sitzt; wie
   stark sie dadurch wirkt, rechnet `grad` in `spieler.js` aus. Welches Training zu welcher
   Fähigkeit gehört, steht in `eigenschaften.json`. Ohne `training` ist sie Charaktersache und bleibt.
   `macke`: Schwierige Fähigkeiten baut das Training ab statt auf. */
import { EIGENSCHAFTEN } from "../datenbank/index.js";
import { begrenze, waehle, zufall } from "./helfer.js";
import { NORMAL, spielerVon, uebungsstand } from "./spieler.js";

/** So viel vom Rest bis 100 bringt eine Woche passendes Training. */
const LERNEN = 0.2;
/** Verlust pro Woche ohne passendes Training. Wer nie übt, hält etwa eine Saison durch. */
const ROSTEN = 1.6;
/** So viel baut passendes Training von einer Macke ab. Ohne Training kommt sie langsam wieder. */
const ABGEWOEHNEN = 7,
  RUECKFALL = 0.5;
/** Darunter warnt die Zeitung. */
export const WACKELT = 25;
/** Computervereine trainieren unsichtbar: Alles pendelt um den Normalwert,
    und ganz selten geht eine Fähigkeit verloren, damit es mit den Jahren nicht immer mehr werden. */
const PENDEL = 0.05,
  VERGESSEN = 0.0015;

/** Womit eine neu gelernte Fähigkeit anfängt. */
const ANFANG = 40;
/** Chance je Spieler und Trainingswoche, etwas Passendes zu lernen; unter 24 doppelt. */
const ENTDECKEN = 0.01;
/** Je mehr Spieler schon eine Fähigkeit haben, desto seltener kommt eine dazu, ab diesem Anteil nie. */
const SAETTIGUNG = 0.6;
/** Mit etwas Glück wird aus einem geheilten Chancentod ein Knipser. */
const VOM_TOD_ZUM_KNIPSER = 0.2;
/** Zum Führungsspieler braucht es Erfahrung. */
const CHEF_AB = 26;

/** Was ein Erlebnis im Spiel an der Übung ändert. */
const ERLEBNIS = {
  frei: { freitor: 6, freidaneben: -4 },
  kopf: { kopftor: 4, kopfdaneben: -2 },
  flanke: { flanketor: 4, flankedaneben: -1.5 },
  knips: { tor: 3, daneben: -1.2 },
  zauber: { tor: 2, vorlage: 2, daneben: -1 },
  turbo: { kontertor: 5, konterdaneben: -2.5 },
  eis: { elfertor: 3, elferdaneben: -15 },
  ohr: { geholt: 4 },
  kil: { elfergehalten: 7, elferdrin: -5 },
  katze: { gehalten: 1, drin: -3 },
  raum: { kopfgehalten: 1, kopfdrin: -4 },
  wurf: { abwurftor: 4 },
  abr: { zunull: 3, packung: -4 },
  chef: { sieg: 1.5, niederlage: -1.5 },
  all: { ausgeholfen: 3 },
  tod: { tor: -5, daneben: 1 },
  heiss: { gelb: 3, rot: 6 },
  fliege: { zunull: -2, packung: 4 },
  glas: { verletzt: 8 },
};
/** Chance, dass ein Erlebnis eine Fähigkeit weckt. */
const WECKT = {
  freitor: { frei: 0.06 },
  kopftor: { kopf: 0.03 },
  flanketor: { flanke: 0.03 },
  tor: { knips: 0.012 },
  daneben: { tod: 0.004 },
  kontertor: { turbo: 0.04 },
  elfertor: { eis: 0.03 },
  elfergehalten: { kil: 0.08 },
  jokertor: { joker: 0.08 },
  zunull: { katze: 0.01, abr: 0.004 },
  packung: { fliege: 0.02 },
  rot: { heiss: 0.08 },
  verletzt: { glas: 0.04 },
};
/** Ab so vielen Gegentoren ist es eine Packung. */
const PACKUNG = 4;

/** Kann man die Fähigkeit dieses Spielers üben? */
export const uebbar = (p) => !!EIGENSCHAFTEN[p.t]?.training;

const meldung = (p, t, art) => EIGENSCHAFTEN[t][art].replace("{n}", p.n);

/** Gibt einem Spieler ohne Fähigkeit eine neue, wenn sie zu seiner Position passt. */
export function lerneFaehigkeit(p, t) {
  if (p.t || !EIGENSCHAFTEN[t].positionen.includes(p.pos)) return "";
  p.t = t;
  delete p.ks;
  if (uebbar(p)) p.ks = ANFANG;
  return meldung(p, t, "neu");
}

export function verlerneFaehigkeit(p) {
  const { t } = p;
  if (!t) return "";
  p.t = "";
  delete p.ks;
  return meldung(p, t, "weg");
}

/** Ändert, wie gut die Fähigkeit sitzt. Bei 0 ist sie weg. Liefert Meldungen für die Zeitung. */
export function aendereUebung(p, v) {
  if (!v || !uebbar(p)) return [];
  const vorher = uebungsstand(p),
    { macke, name } = EIGENSCHAFTEN[p.t],
    warTod = p.t === "tod";
  p.ks = +begrenze(vorher + v, 0, 100).toFixed(1);
  if (p.ks > 0) {
    return !macke && vorher >= WACKELT && p.ks < WACKELT
      ? [`${p.n} lässt nach: ${name} nur noch zu ${Math.round(p.ks)} %. Da hilft nur Training.`]
      : [];
  }
  const texte = [verlerneFaehigkeit(p)];
  if (warTod && zufall() < VOM_TOD_ZUM_KNIPSER) texte.push(lerneFaehigkeit(p, "knips"));
  return texte;
}

/** Wie leicht in diesem Kader noch neue Fähigkeiten entstehen, von 0 bis 1. */
const platzFuerNeue = (c) =>
  Math.max(0, 1 - c.pl.filter((p) => p.t).length / c.pl.length / SAETTIGUNG);

/** Fähigkeiten, die sich mit diesem Training lernen lassen. */
const lernbar = (p, training) =>
  Object.keys(EIGENSCHAFTEN).filter((t) => {
    const e = EIGENSCHAFTEN[t];
    return (
      e.training === training && !e.macke && e.positionen.includes(p.pos) && (t !== "chef" || p.age >= CHEF_AB)
    );
  });

/** Eine Trainingswoche für die Fähigkeiten einer Managermannschaft. Verletzte setzen aus. Eine Pokalwoche
    (`kraft` unter 1) kommt zur normalen Woche dazu: Sie bringt weniger, und nichts rostet zweimal. */
export function uebeFaehigkeiten(c, training, kraft = 1) {
  const news = [],
    platz = platzFuerNeue(c);
  for (const p of c.pl) {
    if (p.inj && EIGENSCHAFTEN[p.t]?.training !== "erholung") continue;
    if (uebbar(p)) {
      const { macke, training: passend } = EIGENSCHAFTEN[p.t],
        ks = uebungsstand(p);
      if (macke) {
        if (training === passend) news.push(...aendereUebung(p, -ABGEWOEHNEN * kraft));
        else if (ks < NORMAL && kraft === 1) aendereUebung(p, RUECKFALL);
      } else if (training === passend) news.push(...aendereUebung(p, (100 - ks) * LERNEN * kraft));
      else if (kraft === 1) news.push(...aendereUebung(p, -ROSTEN));
    } else if (!p.t && zufall() < ENTDECKEN * kraft * platz * (p.age < 24 ? 2 : 1)) {
      const t = waehle(lernbar(p, training));
      if (t) news.push(lerneFaehigkeit(p, t));
    }
  }
  return news;
}

/** Computervereine: Übung pendelt sich ein, damit ihre Fähigkeiten nicht aussterben. */
export function pendleUebung(c) {
  for (const p of c.pl) {
    if (!uebbar(p)) continue;
    if (zufall() < VERGESSEN) verlerneFaehigkeit(p);
    else aendereUebung(p, (NORMAL - uebungsstand(p)) * PENDEL);
  }
}

/** Merkt sich während eines Spiels, was ein Spieler erlebt hat. */
export const merke = (x, p, was) => p && (x.erl ??= []).push([p.id, was]);

/** Was die Fähigkeiten der Mannschaft `x` aus einem Pflichtspiel mitnehmen. `d` ist die Tordifferenz,
    `gegentore` die Zahl der Gegentore. */
export function verarbeiteErlebnisse(x, d, gegentore) {
  const news = [],
    { c } = x,
    platz = platzFuerNeue(c);
  for (const id of x.played || []) {
    const p = spielerVon(c, id);
    if (!p) continue;
    if (d) merke(x, p, d > 0 ? "sieg" : "niederlage");
    if ("TA".includes(p.pos)) {
      if (!gegentore) merke(x, p, "zunull");
      if (gegentore >= PACKUNG) merke(x, p, "packung");
    }
    const platzNr = x.xi.indexOf(id);
    if (platzNr >= 0 && x.sl[platzNr] !== p.pos) merke(x, p, "ausgeholfen");
  }
  for (const [id, was] of x.erl || []) {
    const p = spielerVon(c, id);
    if (!p) continue;
    if (p.t) news.push(...aendereUebung(p, ERLEBNIS[p.t]?.[was]));
    else
      for (const [t, chance] of Object.entries(WECKT[was] || {})) {
        if (p.t || zufall() >= chance * platz) continue;
        const text = lerneFaehigkeit(p, t);
        if (text) news.push(text);
      }
  }
  x.erl = [];
  return news;
}
