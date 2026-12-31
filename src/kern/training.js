/* Training: Es findet in der Woche vor dem Spiel statt und wirkt genau in diesem Spiel */
import { elfStaerke, ergaenzeElf } from "./aufstellung.js";
import { trainingDesComputers, uebeAnDerTafel } from "./eingespieltheit.js";
import { naechstesKonto, pokalpartien } from "./europa.js";
import { begrenze, zufall } from "./helfer.js";
import { deutscheVereine } from "./liga.js";
import { uebeFaehigkeiten } from "./uebung.js";

/** In Pokalwochen bleibt zwischen zwei Spielen nur Zeit für halbe Sachen. */
export const POKALWOCHE = 0.5;

/** Trainings, die nebenbei ein wenig Form bringen. */
const ETWAS_FORM = ["elf", "schuss", "taktik", "standard", "zwei"];

/** Eine Trainingseinheit. `kraft` ist 1 in einer normalen und `POKALWOCHE` in einer Pokalwoche.
    `pen`, `schuss`, `std` und `zwk` gelten bis zum Abpfiff, siehe `vergissTraining`. */
export function trainiere(c, t, kraft = 1) {
  const bonus = (art) => (t === art ? kraft : 0);
  Object.assign(c, { pen: bonus("elf"), schuss: bonus("schuss"), std: bonus("standard"), zwk: bonus("zwei") });
  if (t === "taktik") uebeAnDerTafel(c, c.tac.f, kraft);
  for (const p of c.pl) {
    let form = 0,
      fit = 0;
    if (t === "ball") {
      form = 0.3;
      if (p.age < 24 && zufall() < 0.07 * kraft) p.s = Math.min(9.9, +(p.s + 0.1).toFixed(1));
    }
    if (t === "lauf") {
      fit = 9;
      form = -0.2;
    }
    if (t === "erholung") fit = 5;
    if (ETWAS_FORM.includes(t)) form = 0.12;
    p.fit = begrenze(p.fit + fit * kraft, 30, 100);
    p.form = begrenze(p.form + form * kraft, -3, 3);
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

/** In Pokalwochen wirkt alles nur halb. */
const kraftDerWoche = (S) => (S.europawoche ? POKALWOCHE : 1);

/** Was die Spieler eines Managers dabei lernen, steht bis zum Abpfiff in `h.geuebt`. */
function trainiereManager(S, h) {
  const c = S.clubs[h.club],
    kraft = kraftDerWoche(S);
  trainiere(c, c.tr, kraft);
  h.geuebt = uebeFaehigkeiten(c, c.tr, kraft);
}

const fitness = (c) => Math.round(c.pl.reduce((s, p) => s + p.fit, 0) / c.pl.length);

/** Der Manager trainiert schon vor der Aufstellung. Bis zum Anpfiff steht in `h.trainiert`, was es gebracht hat:
    `t` Training, `fit` und `elf` (Elf-Stärke) je vorher und nachher, `besser` die Namen der Spieler mit mehr Stärke.
    Ein zweites Mal in derselben Woche geht nicht. */
export function trainiereJetzt(S, h) {
  if (h.trainiert || S.vorb) return;
  const c = S.clubs[h.club];
  /* Wer ausfällt, wird vorher ersetzt, sonst vergleicht die Elf-Stärke zwei verschiedene Mannschaften */
  ergaenzeElf(c, naechstesKonto(S, h.club));
  const fit = fitness(c),
    elf = elfStaerke(c),
    staerke = new Map(c.pl.map((p) => [p.id, p.s]));
  trainiereManager(S, h);
  h.trainiert = {
    t: c.tr,
    fit: [fit, fitness(c)],
    elf: [elf, elfStaerke(c)],
    besser: c.pl.filter((p) => p.s > staerke.get(p.id)).map((p) => p.n),
  };
}

/** Trainingswoche aller Mannschaften, die jetzt spielen, gleich vor dem Anpfiff. Manager, die schon trainiert
    haben, kommen nicht noch einmal dran. */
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
    if (!h) trainiere(c, trainingDesComputers(c, c.tac.f), kraftDerWoche(S));
    else if (!h.trainiert) trainiereManager(S, h);
  }
  for (const h of S.hum) delete h.trainiert;
}
