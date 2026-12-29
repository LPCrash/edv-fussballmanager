/* Training: Es findet in der Woche vor dem Spiel statt und wirkt genau in diesem Spiel */
import { trainingDesComputers, uebeAnDerTafel } from "./eingespieltheit.js";
import { pokalpartien } from "./europa.js";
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

/** Trainingswoche aller Mannschaften, die jetzt spielen, gleich vor dem Anpfiff. Was die Spieler der
    Manager dabei lernen, steht bis zum Abpfiff in `h.geuebt`. */
export function trainiereVorDemSpiel(S) {
  const kraft = S.europawoche ? POKALWOCHE : 1,
    manager = (i) => S.hum.find((h) => h.club === i),
    dran = S.europawoche
      ? pokalpartien(S)
          .filter((p) => manager(p.h) || manager(p.a))
          .flatMap((p) => [p.h, p.a])
      : deutscheVereine(S);
  for (const i of dran) {
    const c = S.clubs[i],
      h = manager(i);
    trainiere(c, h ? c.tr : trainingDesComputers(c, c.tac.f), kraft);
    if (h) h.geuebt = uebeFaehigkeiten(c, c.tr, kraft);
  }
}
