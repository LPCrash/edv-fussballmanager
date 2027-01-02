/* Vorbereitung im Sommer und im Winter: je zwei Wochen mit Training und einem Testspiel. `S.vorb` ist die
   laufende Woche. Im Winter sind schon Spieltage gespielt, im Sommer noch keine. */
import { EREIGNISSE, TESTSPIELE } from "../datenbank/index.js";
import { spielbericht } from "./spielbericht.js";
import {
  eingespieltheit,
  neueEingespieltheit,
  systemDesComputers,
  trainingDesComputers,
  uebeImSpiel,
} from "./eingespieltheit.js";
import { buche } from "./finanzen.js";
import { naechsterDran, pruefeEuropawoche } from "./europa.js";
import { planeGegner } from "./beobachtung.js";
import { besteElf } from "./aufstellung.js";
import { begrenze, waehle, zufall, zufallszahl } from "./helfer.js";
import { fehlendeSpieler, frischeIds } from "./kader.js";
import { DEUTSCHE_LIGEN, deutscheVereine, ligadaten, ligaVon } from "./liga.js";
import { ignoriere, zieheEreignis } from "./ereignisse.js";
import { mentorenwoche } from "./mentor.js";
import { faehrtInsLager, fahreInsLager, trainingDerWoche } from "./trainingslager.js";
import { schliesseJugend } from "./jugend.js";
import { arbeite, behandle, milderung } from "./mitarbeiter.js";
import { MANNSCHAFTSTEILE, neuerSpieler, zufallskader } from "./spieler.js";
import { neueMarktwoche } from "./transfers.js";
import { neuePartie, spieleMinute } from "./spielberechnung.js";
import { aendereAlle, aendereStimmung, sorgeFuerKader, vereinsstaerke } from "./verein.js";
import { begruesseRueckkehrer, heileEineWoche } from "./verletzung.js";
import { pendleUebung, uebeFaehigkeiten } from "./uebung.js";
import { erhole, neueTrainingswoche, trainiere, vergissTraining } from "./training.js";
import { kabinenzettel } from "./kabine.js";

export const WOCHEN = 2;
/** Fitness, die im Urlaub verloren geht. */
const SOMMERSPECK = 12,
  WINTERSPECK = 6;
/** Im Testspiel wird viel gewechselt, das kostet nur einen Teil der Kraft eines Pflichtspiels. */
const MUEDE = 0.5,
  MUEDE_COMPUTER = 7;
const LERNEN_COMPUTER = 3;
const DORFSTAERKE = 2;

/** Läuft gerade die Vorbereitung auf die Rückrunde? */
export const istWinter = (S) => !!S.vorb && S.rd > 0;

const istMensch = (S, i) => S.hum.some((h) => h.club === i);

export function beginneVorbereitung(S) {
  S.vorb = 1;
  neueTrainingswoche(S);
  for (const i of deutscheVereine(S)) aendereAlle(S.clubs[i], "fit", -SOMMERSPECK);
  verabredeTestspiele(S);
}

/** Zwei Wochen Winterpause vor der Rückrunde. */
export function beginneWinter(S) {
  S.vorb = 1;
  neueTrainingswoche(S);
  for (const i of deutscheVereine(S)) aendereAlle(S.clubs[i], "fit", -WINTERSPECK);
  verabredeTestspiele(S);
  for (const h of S.hum) {
    h.news.push(waehle(TESTSPIELE.winterspeck));
    /* Was vor Weihnachten klopfte, ist vorbei. Nur späte Folgen früherer Antworten warten noch. */
    if (!h.ev || h.ev.done || !EREIGNISSE[h.ev.i].wenn?.folge) zieheEreignis(S, h);
  }
  neueMarktwoche(S);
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
    klein = {
      clubs: [c, gegnerkopie(S, h, art)],
      hum: [{ club: 0, mit: h.mit }],
      season: S.season,
      rd: S.rd,
      vorb: S.vorb,
    },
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
    tr = trainingDerWoche(S, h),
    gezerrt = trainiere(c, tr, { lager: faehrtInsLager(S, h) }),
    geuebt = uebeFaehigkeiten(c, tr),
    m = art === "frei" ? null : spieleTest(S, h, art),
    d = m ? m.g[0] - m.g[1] : 0,
    geld = m ? Math.max(5, Math.round((t.geld * ligadaten(ligaVon(S, h.club).id).geld) / 5) * 5) : 0,
    neuVerletzt = c.pl.filter((p) => p.nu || gezerrt.includes(p));
  /* Hart trainiert wird vor dem Testspiel, wer sich dabei verletzt, heilt erst ab nächster Woche */
  for (const p of gezerrt) p.nu = 1;
  mentorenwoche(S, h);
  for (let i = 0; i < t.lernen; i++) uebeImSpiel(c, f);
  vergissTraining(c);
  erhole(c);
  const lager = fahreInsLager(S, h);
  arbeite(h, c);
  if (tr === "erholung") for (const p of c.pl) if (p.inj > 1 && !p.nu) p.inj--;
  const versorgt = behandle(h, c);
  if (d) aendereAlle(c, "form", d > 0 ? t.sieg : t.niederlage);
  delete c.gruende;
  if (m) aendereStimmung(c, "fan", art === "dorf" && d < 0 ? -6 : t.fan, "Testspiel");
  buche(S, h, "sonst", geld);
  const gesund = c.pl.filter((p) => !p.nu && p.inj && heileEineWoche(p)),
    zurueck = begruesseRueckkehrer(gesund, milderung(h), versorgt);
  h.kabine = kabinenzettel(neuVerletzt, gesund, [...versorgt, ...zurueck]);
  for (const p of c.pl) delete p.nu;
  const uebergangen = ignoriere(S, h);
  h.ev = null;
  h.testergebnis = {
    gegner: testgegner(S, h, art),
    g: m ? m.g : null,
    tore: m ? m.sc.filter((t) => t[1] === 0).map(([min, , n]) => [min, n]) : [],
    geld,
    verletzt: neuVerletzt.map((p) => p.n),
    f,
    eing: [vor.eing, eingespieltheit(c)].map(Math.round),
    fit: [vor.fit, fitness(c)],
  };
  h.bericht = m && spielbericht(m, "Testspiel");
  h.news = [schlagzeile(c, h.testergebnis, art, d, istWinter(S)), ...lager, ...geuebt, ...uebergangen];
}

function schlagzeile(c, e, art, d, winter) {
  if (!e.g) return `Ruhe bei ${c.s}: Mannschaft übt das Liegen im ${winter ? "Thermalbad" : "Freibad"}`;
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
    trainiere(c, trainingDesComputers(c, f));
    erhole(c);
    pendleUebung(c);
  }
  /* Auch bei allen anderen heilt eine Woche ab. Die Vereine der Manager versorgt ihr Physio. */
  S.clubs.forEach((c, i) => {
    if (!istMensch(S, i)) begruesseRueckkehrer(c.pl.filter((p) => p.inj && heileEineWoche(p)));
  });
  for (const h of S.hum) wocheEinesManagers(S, h);
  S.turn = 0;
  S.phase = "test";
}

/** Stärke der Amateure, die einspringen. Wer seinen Kader selbst plant, fährt immer besser. */
const AUSHILFE = 2;

/** Notnagel: Fehlen am Ende der Vorbereitung Spieler, hilft je Lücke ein sehr schwacher Amateur aus. */
function holeAushilfen(S, h) {
  const c = S.clubs[h.club];
  frischeIds(S);
  for (const pos of fehlendeSpieler(c)) {
    const p = neuerSpieler(pos, AUSHILFE, zufallszahl(22, 31), undefined, c.pl);
    Object.assign(p, { s: +(AUSHILFE - 0.5 + zufall() * 0.5).toFixed(1), t: "" });
    delete p.ks;
    c.pl.push(p);
    h.news.push(
      `Notnagel: Im Kader fehlte jemand (${MANNSCHAFTSTEILE[pos]}). ${p.n} von der Thekenmannschaft hilft aus und bringt eigene Schuhe mit.`,
    );
  }
  c.xi = besteElf(c);
}

/** Zur zweiten Woche oder in die Saison: im Sommer zur 1. Runde im deutschen Pokal, im Winter zum
    18. Spieltag. */
export function naechsteVorbereitungswoche(S) {
  S.phase = "office";
  if (S.vorb < WOCHEN) {
    S.vorb++;
    verabredeTestspiele(S);
    S.hum.forEach((h) => zieheEreignis(S, h));
    neueMarktwoche(S);
    return;
  }
  const winter = istWinter(S);
  S.vorb = 0;
  for (const h of S.hum) {
    delete h.test;
    delete h.testergebnis;
    if (winter) {
      h.news.push("Die Winterpause ist vorbei. Der Platz ist hart, die Gegner sind es auch.");
      continue;
    }
    h.news.push("Die Vorbereitung ist vorbei. Ab jetzt zählt es.");
    schliesseJugend(h);
    holeAushilfen(S, h);
  }
  neueMarktwoche(S);
  if (!winter) pruefeEuropawoche(S);
  S.turn = naechsterDran(S, 0);
  planeGegner(S);
}
