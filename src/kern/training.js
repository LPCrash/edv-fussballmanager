/* Training: einmal je Woche, am Montag. Es wirkt in allen Spielen dieser Woche, auch im Pokal am Mittwoch */
import { ergaenzeElf, staerkeDerElf } from "./aufstellung.js";
import { lerne, trainingDesComputers, uebeAnDerTafel } from "./eingespieltheit.js";
import { uebeStandards } from "./einstudiert.js";
import { istImPokal, naechstesKonto, pokalpartien } from "./europa.js";
import { begrenze, zufall, zufallszahl } from "./helfer.js";
import { EINZEL_MUEDE, einzelwert, intensitaet, lerneImTraining, lerneNebenbei, zaehleSerie } from "./lernen.js";
import { deutscheVereine } from "./liga.js";
import { mentorenwoche } from "./mentor.js";
import { wuerfleTagesform } from "./noten.js";
import { waehleTipp } from "./tagesform.js";
import { uebeFaehigkeiten } from "./uebung.js";

/** Trainings, die nebenbei ein wenig Form bringen. */
const ETWAS_FORM = ["spiel", "schuss", "taktik", "standard", "zwei"];
/** Fitness je Training. */
const FITNESS = { lauf: 9, erholung: 5, spiel: -5 };
/** Standards üben heißt auch Elfmeter üben. */
const ELFMETER = 0.6;
/** Ein Trainingsspiel schleift auch das Spielsystem ein, aber weniger als die Tafel. */
const TRAININGSSPIEL = 0.06;
/** So lange fällt aus, wer sich bei hartem Training verletzt: höchstens. */
const ZERRUNG_MAX = 2;

/** Eine Trainingswoche. `pen`, `schuss`, `std` und `zwk` gelten bis zum Ligaspiel, siehe `vergissTraining`. Bei
    Managern zählen dazu Intensität, Eintönigkeit und Einzeltraining: `woche` ist dann { pokal }, ob am Mittwoch gespielt
    wird, oder { lager }: Dort gibt es keine Intensität, und langweilig wird es auch nicht. Liefert, wer sich verletzt hat. */
export function trainiere(c, t, woche) {
  const i = woche ? intensitaet(woche.lager ? {} : c, t, woche.pokal) : { bonus: 1, lernen: 1, fit: 0, zerrung: 0, stufe: 0 },
    frisch = woche && !woche.lager ? zaehleSerie(c, t) : 1,
    bonus = (art, k = 1) => (t === art ? +(k * i.bonus * frisch).toFixed(2) : 0),
    verletzt = [];
  if (woche?.lager) delete c.serie;
  Object.assign(c, { pen: bonus("standard", ELFMETER), schuss: bonus("schuss"), std: bonus("standard"), zwk: bonus("zwei") });
  if (t === "taktik") uebeAnDerTafel(c, c.tac.f, woche ? i.lernen * frisch : 1);
  if (t === "spiel") lerne(c, c.tac.f, TRAININGSSPIEL * i.lernen * frisch);
  for (const p of c.pl) {
    let form = 0;
    if (t === "ball") form = 0.3 * frisch;
    if (t === "lauf") form = -0.2;
    if (ETWAS_FORM.includes(t)) form = 0.12 * frisch;
    p.fit = begrenze(p.fit + (FITNESS[t] || 0) + i.fit - (woche && t !== "erholung" && einzelwert(c, p) ? EINZEL_MUEDE : 0), 30, 100);
    p.form = begrenze(p.form + form, -3, 3);
  }
  if (!woche) {
    lerneNebenbei(c);
    return verletzt;
  }
  lerneImTraining(c, t, i.lernen * frisch);
  uebeStandards(c, t === "standard" ? i.lernen * frisch : 0);
  c.woche = { t, int: i.stufe };
  for (const p of c.pl)
    if (!p.inj && zufall() < i.zerrung) {
      p.inj = zufallszahl(1, ZERRUNG_MAX);
      verletzt.push(p);
    }
  return verletzt;
}

export function vergissTraining(c) {
  Object.assign(c, { pen: 0, schuss: 0, std: 0, zwk: 0 });
  delete c.woche;
}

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
    am Montag in der Zeitung standen, `verletzt` Namen, `serie` die wievielte Woche mit demselben Training es ist, `tag` die
    Tagesform fürs nächste Spiel und `tipp`, was der Co-Trainer davon ahnt. Ein zweites Mal in derselben Woche geht nicht. */
export function trainiereJetzt(S, h) {
  if (h.trainiert || S.vorb) return;
  const c = S.clubs[h.club],
    /* Wer ausfällt, wird für den Vergleich ersetzt. Die echte Lücke in der Elf füllt der Manager selbst. */
    probe = { ...c };
  ergaenzeElf(probe, naechstesKonto(S, h.club));
  const fit = fitness(c),
    elf = staerkeDerElf(probe),
    staerke = new Map(c.pl.map((p) => [p.id, p.s]));
  const verletzt = trainiere(c, c.tr, { pokal: istImPokal(S, h.club) });
  mentorenwoche(S, h);
  const tag = wuerfleTagesform(c.pl);
  const geuebt = uebeFaehigkeiten(c, c.tr);
  h.trainiert = {
    t: c.tr,
    fit: [fit, fitness(c)],
    elf: [elf, staerkeDerElf(probe)],
    besser: c.pl.filter((p) => p.s > staerke.get(p.id)).map((p) => p.n),
    geuebt,
    news: h.news?.length || 0,
    verletzt: verletzt.map((p) => p.n),
    serie: c.serie[1],
    tag,
    tipp: waehleTipp(h, c, tag),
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
