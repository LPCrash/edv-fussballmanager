/* Training: einmal je Woche, am Montag. Es wirkt in allen Spielen dieser Woche, auch im Pokal am Mittwoch */
import { ergaenzeElf, staerkeDerElf } from "./aufstellung.js";
import { trainingDesComputers, uebeAnDerTafel } from "./eingespieltheit.js";
import { naechstesKonto, pokalpartien } from "./europa.js";
import { begrenze, zufall } from "./helfer.js";
import { deutscheVereine } from "./liga.js";
import { uebeFaehigkeiten } from "./uebung.js";

/** Trainings, die nebenbei ein wenig Form bringen. */
const ETWAS_FORM = ["elf", "schuss", "taktik", "standard", "zwei"];

/** Eine Trainingswoche. `pen`, `schuss`, `std` und `zwk` gelten bis zum Ligaspiel, siehe `vergissTraining`. */
export function trainiere(c, t) {
  const bonus = (art) => +(t === art);
  Object.assign(c, { pen: bonus("elf"), schuss: bonus("schuss"), std: bonus("standard"), zwk: bonus("zwei") });
  if (t === "taktik") uebeAnDerTafel(c, c.tac.f);
  for (const p of c.pl) {
    let form = 0,
      fit = 0;
    if (t === "ball") {
      form = 0.3;
      if (p.age < 24 && zufall() < 0.07) p.s = Math.min(9.9, +(p.s + 0.1).toFixed(1));
    }
    if (t === "lauf") {
      fit = 9;
      form = -0.2;
    }
    if (t === "erholung") fit = 5;
    if (ETWAS_FORM.includes(t)) form = 0.12;
    p.fit = begrenze(p.fit + fit, 30, 100);
    p.form = begrenze(p.form + form, -3, 3);
  }
}

export const vergissTraining = (c) => Object.assign(c, { pen: 0, schuss: 0, std: 0, zwk: 0 });

/** Rückkehrer nach einer längeren Verletzung (`praxis`) finden in ihren ersten Einsätzen schneller zur Form. */
const PRAXIS_FORM = 0.3;

/** Die Tage nach einem Ligaspiel: Beine erholen sich, die Form pendelt zurück. `gespielt` und
    `ausgang` (1, 0, -1) beschreiben das Spiel. */
export function erhole(c, gespielt = null, ausgang = 0) {
  for (const p of c.pl) {
    let f = p.form * 0.75 + (zufall() - 0.5) * (p.t === "diva" ? 2.6 : 1.3);
    if (gespielt) f += gespielt.has(p.id) ? ausgang * 0.35 : -0.1;
    if (p.praxis && gespielt?.has(p.id)) {
      f += PRAXIS_FORM;
      if (!--p.praxis) delete p.praxis;
    }
    p.form = begrenze(f, -3, 3);
    p.fit = begrenze(p.fit + 13, 30, 100);
  }
}

const fitness = (c) => Math.round(c.pl.reduce((s, p) => s + p.fit, 0) / c.pl.length);

/** Die Woche eines Managers beginnt: Die Mannschaft trainiert, das reicht bis zum Ligaspiel. So lange steht in
    `h.trainiert`, was es gebracht hat: `t` Training, `fit` und `elf` (Elf-Stärke) je vorher und nachher, `besser` die
    Namen der Spieler mit mehr Stärke, `geuebt` Meldungen zu ihren Fähigkeiten, `news` die Zahl der Meldungen, die schon
    am Montag in der Zeitung standen. Ein zweites Mal in derselben Woche geht nicht. */
export function trainiereJetzt(S, h) {
  if (h.trainiert || S.vorb) return;
  const c = S.clubs[h.club],
    /* Wer ausfällt, wird für den Vergleich ersetzt. Die echte Lücke in der Elf füllt der Manager selbst. */
    probe = { ...c };
  ergaenzeElf(probe, naechstesKonto(S, h.club));
  const fit = fitness(c),
    elf = staerkeDerElf(probe),
    staerke = new Map(c.pl.map((p) => [p.id, p.s]));
  trainiere(c, c.tr);
  const geuebt = uebeFaehigkeiten(c, c.tr);
  h.trainiert = {
    t: c.tr,
    fit: [fit, fitness(c)],
    elf: [elf, staerkeDerElf(probe)],
    besser: c.pl.filter((p) => p.s > staerke.get(p.id)).map((p) => p.n),
    geuebt,
    news: h.news?.length || 0,
  };
}

/** Training aller Mannschaften, die jetzt spielen, gleich vor dem Anpfiff. Wer in dieser Woche schon trainiert hat,
    kommt nicht noch einmal dran: Manager meist vom Montag, Computervereine (`c.trainiert`) vom Pokalspiel. */
export function trainiereVorDemSpiel(S) {
  const manager = (i) => S.hum.find((h) => h.club === i),
    dran = S.europawoche
      ? pokalpartien(S)
          .filter((p) => manager(p.h) || manager(p.a))
          .flatMap((p) => [p.h, p.a])
      : deutscheVereine(S);
  for (const i of dran) {
    const c = S.clubs[i],
      h = manager(i);
    if (h) trainiereJetzt(S, h);
    else if (!c.trainiert) {
      trainiere(c, trainingDesComputers(c, c.tac.f));
      if (S.europawoche) c.trainiert = 1;
    }
  }
}

/** Eine neue Woche: Alle dürfen wieder trainieren. */
export function neueTrainingswoche(S) {
  for (const c of S.clubs) {
    if (c.pl.length) vergissTraining(c);
    delete c.trainiert;
  }
  for (const h of S.hum) delete h.trainiert;
}
