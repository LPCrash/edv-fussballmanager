/* Saisonvorbereitung: zwei Wochen mit Training und je einem Testspiel vor dem 1. Spieltag */
import { TESTSPIELE } from "../datenbank/index.js";
import {
  eingespieltheit,
  neueEingespieltheit,
  systemDesComputers,
  trainingDesComputers,
  uebeImSpiel,
} from "./eingespieltheit.js";
import { buche } from "./finanzen.js";
import { planeGegner } from "./beobachtung.js";
import { begrenze, waehle } from "./helfer.js";
import { DEUTSCHE_LIGEN, ligadaten, ligaVon } from "./liga.js";
import { zieheEreignis } from "./ereignisse.js";
import { schliesseJugend } from "./jugend.js";
import { arbeite } from "./mitarbeiter.js";
import { zufallskader } from "./spieler.js";
import { neueMarktwoche } from "./transfers.js";
import { neuePartie, spieleMinute } from "./spielberechnung.js";
import { aendereAlle, aendereStimmung, sorgeFuerKader, vereinsstaerke } from "./verein.js";
import { pendleUebung, uebeFaehigkeiten } from "./uebung.js";
import { trainiere } from "./woche.js";

export const WOCHEN = 2;
/** Fitness, die im Urlaub verloren geht. */
const SOMMERSPECK = 12;
/** Im Testspiel wird viel gewechselt, das kostet nur einen Teil der Kraft eines Pflichtspiels. */
const MUEDE = 0.5,
  MUEDE_COMPUTER = 7;
const LERNEN_COMPUTER = 3;
const DORFSTAERKE = 2;

const deutscheVereine = (S) => S.ligen.filter((l) => DEUTSCHE_LIGEN.includes(l.id)).flatMap((l) => l.cl);

const istMensch = (S, i) => S.hum.some((h) => h.club === i);

export function beginneVorbereitung(S) {
  S.vorb = 1;
  for (const i of deutscheVereine(S)) aendereAlle(S.clubs[i], "fit", -SOMMERSPECK);
  verabredeTestspiele(S);
}

/** Legt für jeden Manager die möglichen Testgegner der Woche fest. */
function verabredeTestspiele(S) {
  const gross = S.ligen
    .filter((l) => !DEUTSCHE_LIGEN.includes(l.id))
    .flatMap((l) => l.cl)
    .sort((a, b) => S.clubs[b].base - S.clubs[a].base)
    .slice(0, 15);
  for (const h of S.hum) {
    const s = vereinsstaerke(S.clubs[h.club]),
      abstand = (i) => Math.abs(vereinsstaerke(S.clubs[i]) - s),
      gleich = deutscheVereine(S)
        .filter((i) => !istMensch(S, i))
        .sort((a, b) => abstand(a) - abstand(b))
        .slice(0, 5);
    h.test = {
      wahl: "gleich",
      dorf: waehle(TESTSPIELE.doerfer),
      gleich: waehle(gleich),
      gross: waehle(gross),
    };
  }
}

/** Name des Testgegners, leer ohne Testspiel. */
export const testgegner = (S, h, art) =>
  art === "frei" ? "" : art === "dorf" ? h.test.dorf : S.clubs[h.test[art]].n;

/** Eine Kopie des Gegners, damit das Testspiel dort keine Spuren hinterlässt. */
function gegnerkopie(S, h, art) {
  if (art !== "dorf") {
    const c = structuredClone(S.clubs[h.test[art]]);
    sorgeFuerKader(c);
    return c;
  }
  const f = "4-4-2";
  return {
    n: h.test.dorf,
    s: h.test.dorf,
    base: DORFSTAERKE,
    tac: { f, aus: 0, ein: 0, sw: "lang" },
    eing: neueEingespieltheit(f, 50),
    xi: [],
    pl: zufallskader(DORFSTAERKE),
  };
}

/** Spielt ein Testspiel ohne Anzeige. Karten und Tore zählen nicht, Verletzungen leider schon. */
function spieleTest(S, h, art) {
  const c = S.clubs[h.club],
    vorher = new Map(c.pl.map((p) => [p.id, { fit: p.fit, yel: p.yel, g: p.g }])),
    klein = { clubs: [c, gegnerkopie(S, h, art)], hum: [{ club: 0 }] },
    m = neuePartie(klein, "test", 0, 1);
  m.neutral = true;
  /* Der Co-Trainer übernimmt die Wechsel */
  m.s[0].hu = false;
  for (let min = 1; min <= 90; min++) spieleMinute(klein, m, min);
  for (const p of c.pl) {
    const v = vorher.get(p.id);
    p.fit = v.fit - (v.fit - p.fit) * MUEDE;
    p.yel = v.yel;
    p.g = v.g;
    delete p.red;
  }
  return m;
}

const fitness = (c) => Math.round(c.pl.reduce((s, p) => s + p.fit, 0) / c.pl.length);

function wocheEinesManagers(S, h) {
  const c = S.clubs[h.club],
    art = h.test.wahl,
    t = TESTSPIELE.arten[art],
    f = c.tac.f,
    vor = { eing: eingespieltheit(c), fit: fitness(c) },
    m = art === "frei" ? null : spieleTest(S, h, art),
    d = m ? m.g[0] - m.g[1] : 0,
    geld = m ? Math.max(5, Math.round((t.geld * ligadaten(ligaVon(S, h.club).id).geld) / 5) * 5) : 0,
    neuVerletzt = c.pl.filter((p) => p.nu).map((p) => p.n);
  for (let i = 0; i < t.lernen; i++) uebeImSpiel(c, f);
  trainiere(c, c.tr);
  const geuebt = uebeFaehigkeiten(c, c.tr);
  arbeite(h, c);
  if (d) aendereAlle(c, "form", d > 0 ? t.sieg : t.niederlage);
  if (m) aendereStimmung(c, "fan", art === "dorf" && d < 0 ? -6 : t.fan);
  buche(S, h, "sonst", geld);
  for (const p of c.pl) {
    if (p.nu) delete p.nu;
    else if (p.inj) p.inj--;
  }
  h.ev = null;
  h.testergebnis = {
    gegner: testgegner(S, h, art),
    g: m ? m.g : null,
    tore: m ? m.sc.filter((t) => t[1] === 0).map(([min, , n]) => [min, n]) : [],
    geld,
    verletzt: neuVerletzt,
    f,
    eing: [vor.eing, eingespieltheit(c)].map(Math.round),
    fit: [vor.fit, fitness(c)],
  };
  h.news = [schlagzeile(c, h.testergebnis, art, d), ...geuebt];
}

function schlagzeile(c, e, art, d) {
  if (!e.g) return `Ruhe bei ${c.s}: Mannschaft übt das Liegen im Freibad`;
  const stand = e.g.join(":");
  if (art === "dorf")
    return d > 0
      ? `${stand} gegen ${e.gegner}: Danach gab es Kuchen vom Landfrauenverein`
      : `${stand} gegen ${e.gegner}! Das Dorf feiert, ${c.s} schweigt`;
  return d > 0
    ? `Testsieg! ${c.s} schlägt ${e.gegner} ${stand}, Fans buchen schon den Rathausbalkon`
    : d < 0
      ? `${stand} gegen ${e.gegner}: „Nur ein Test“, sagt der Trainer. Etwas zu laut`
      : `${stand} im Test gegen ${e.gegner}: Beide Trainer haben „viel gesehen“`;
}

/** Bucht eine Woche: Testspiele der Manager, Training für alle deutschen Vereine. */
export function spieleVorbereitungswoche(S) {
  for (const i of deutscheVereine(S)) {
    if (istMensch(S, i)) continue;
    const c = S.clubs[i],
      f = systemDesComputers(c);
    for (const p of c.pl) if (c.xi.includes(p.id)) p.fit = begrenze(p.fit - MUEDE_COMPUTER, 30, 100);
    for (let k = 0; k < LERNEN_COMPUTER; k++) uebeImSpiel(c, f);
    trainiere(c, trainingDesComputers(c, f), f);
    pendleUebung(c);
  }
  for (const h of S.hum) wocheEinesManagers(S, h);
  S.turn = 0;
  S.phase = "test";
}

/** Zur zweiten Woche oder zum 1. Spieltag. */
export function naechsteVorbereitungswoche(S) {
  S.phase = "office";
  if (S.vorb < WOCHEN) {
    S.vorb++;
    verabredeTestspiele(S);
    S.hum.forEach((h) => zieheEreignis(S, h));
    neueMarktwoche(S);
    return;
  }
  S.vorb = 0;
  for (const h of S.hum) {
    delete h.test;
    delete h.testergebnis;
    h.news.push("Die Vorbereitung ist vorbei. Ab jetzt zählt es.");
    schliesseJugend(h);
  }
  neueMarktwoche(S);
  planeGegner(S);
}
