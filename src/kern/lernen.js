/* Lernen im Training: Welche Werte ein Training verbessert, wie schnell es geht und was Intensität, Eintönigkeit und
   Einzeltraining daran ändern. Was hier gelernt wird, bleibt. Die Werte stehen in werte.js. */
import { TRAINING } from "../datenbank/index.js";
import { lernanteil } from "./talent.js";
import { aendereWert, aendereWerte, neigung, staehle, wertnamen } from "./werte.js";

/** Punkte je Woche auf den geübten Wert: bis 23 je nach Talent, dann gleitend bis 28 zum festen Tempo. */
const TEMPO = [0.012, 0.018, 0.026, 0.034, 0.046],
  TEMPO_REIF = 0.015,
  TEMPO_AB_30 = 0.012;
/** Wer nie spielt, lernt nur so viel davon, und so viel kommt mit regelmäßigen Einsätzen dazu. */
const OHNE_EINSATZ = 0.7,
  MIT_EINSATZ = 0.6;
/** Je weiter ein Wert schon herausragt, desto zäher wird es. */
const EINSEITIG_AB = 1.5;
/** Im Trainingsspiel lernen alle von allem, aber jeweils nur so viel. */
const VON_ALLEM = 0.22;
/** Dasselbe für Computervereine, die nicht einzeln üben. */
const COMPUTER = 0.25;
/** Einzeltraining: zusätzlich zum Mannschaftstraining, dafür kostet es Kraft. */
const EINZELN = 1.5;
export const EINZEL_MAX = 2,
  EINZEL_MUEDE = 4;

/** Was „locker“ (-1), „normal“ und „hart“ ausmachen: Lernen, Fitness, Wirkung im nächsten Spiel. */
const INTENSITAET = {
  "-1": { lernen: 0.5, fit: 1.5, bonus: 0.5 },
  0: { lernen: 1, fit: 0, bonus: 1 },
  1: { lernen: 1.5, fit: -3, bonus: 1.3 },
};
/** Zwei Spiele in der Woche und hart trainiert: Das geht noch mehr in die Beine. */
const HART_IM_POKAL = -3;
/** Chance je Spieler, sich bei hartem Training zu verletzen, in Pokalwochen doppelt. */
const ZERRUNG = 0.004;

/** Ab der dritten Woche mit demselben Training bringt es immer weniger. */
const EINTOENIG = [0.65, 0.45, 0.3];
export const EINTOENIG_AB = 3;

const grundtempo = (p) => {
  const jung = lernanteil(p);
  return jung * TEMPO[(p.tal || 3) - 1] + (1 - jung) * (p.age < 30 ? TEMPO_REIF : TEMPO_AB_30);
};
const tempo = (p) => grundtempo(p) * (OHNE_EINSATZ + MIT_EINSATZ * (p.rh ?? 0.5));

const uebeWert = (p, k, kraft) => aendereWert(p, k, (tempo(p) * kraft) / (1 + Math.max(0, neigung(p, k) - EINSEITIG_AB)));

/** Intensität dieser Woche. Erholung ist immer locker. */
export function intensitaet(c, t, pokalwoche) {
  const stufe = t === "erholung" ? 0 : c.int || 0,
    i = INTENSITAET[stufe];
  return { ...i, stufe, fit: i.fit + (stufe > 0 && pokalwoche ? HART_IM_POKAL : 0), zerrung: stufe > 0 ? ZERRUNG * (pokalwoche ? 2 : 1) : 0 };
}

/** Die wievielte Woche in Folge ist es, wenn jetzt `t` trainiert wird? Erholung wird nie langweilig. */
export const wocheInFolge = (c, t) => (t !== "erholung" && c.serie?.[0] === t ? c.serie[1] + 1 : 1);

/** Merkt sich das Training der Woche und liefert den Faktor auf alles, was es bringt. */
export function zaehleSerie(c, t) {
  const n = wocheInFolge(c, t);
  c.serie = [t, n];
  return n < EINTOENIG_AB ? 1 : EINTOENIG[Math.min(n - EINTOENIG_AB, EINTOENIG.length - 1)];
}

/** Einzeltraining eines Spielers: der Wert, an dem er übt, sonst undefined. */
export const einzelwert = (c, p) => c.einzel?.find(([id]) => id === p.id)?.[1];

/** Trägt `p` auf Platz `nr` des Einzeltrainings ein, mit dem Wert `k`. Ohne `p` wird der Platz frei. */
export function setzeEinzel(c, nr, p, k) {
  const liste = [...(c.einzel || [])].filter(([id], i) => i === nr || id !== p?.id);
  if (p && wertnamen(p).includes(k)) liste[Math.min(nr, liste.length)] = [p.id, k];
  else liste.splice(nr, 1);
  c.einzel = liste.slice(0, EINZEL_MAX);
}

/** Was ein Training einem Spieler beibringt: [Wert, Anteil]. Steht als `werte` in `training.json`. */
const stoff = (p, t) => {
  const werte = TRAINING[t].werte;
  return werte === "alle" ? wertnamen(p).map((k) => [k, VON_ALLEM]) : wertnamen(p).filter((k) => werte?.includes(k)).map((k) => [k, 1]);
};

/** Eine Woche Lernen für eine Managermannschaft. `kraft` fasst Intensität und Eintönigkeit zusammen. Verletzte schauen zu. */
export function lerneImTraining(c, t, kraft) {
  c.einzel = (c.einzel || []).filter(([id]) => c.pl.some((p) => p.id === id));
  for (const p of c.pl) {
    if (p.inj) continue;
    for (const [k, anteil] of stoff(p, t)) uebeWert(p, k, anteil * kraft);
    const k = t !== "erholung" && einzelwert(c, p);
    if (k) uebeWert(p, k, EINZELN);
  }
}

/** Computervereine: nur die Jungen, von allem etwas. Im Sommer pendelt sich ihr Kader ohnehin ein. */
export function lerneNebenbei(c) {
  for (const p of c.pl) if (lernanteil(p) && !p.inj) aendereWerte(p, tempo(p) * COMPUTER * lernanteil(p));
}

/** Ein Lehrgang, zum Beispiel im Trainingslager: Alle lernen `kraft` Wochen von allem etwas oder nur den Wert `k`. */
export function lehrgang(c, kraft, k) {
  for (const p of c.pl) {
    if (p.inj) continue;
    const werte = k === "at" && p.pos === "T" ? ["re"] : k ? [k] : wertnamen(p);
    for (const w of werte) uebeWert(p, w, kraft * (k ? 1 : VON_ALLEM));
  }
}

/** Wie viel schneller ein Junger von seinem Mentor lernt und was er an Ruhe mitnimmt. */
const MENTOR = 0.9,
  MENTOR_NERVEN = 0.03;
export function lerneVomMentor(jung, k, guete) {
  uebeWert(jung, k, MENTOR * guete);
  staehle(jung, MENTOR_NERVEN * guete);
}
