/* Spielerwerte: Was ein Spieler wirklich kann. Auf dem Bildschirm steht nur die Stärke `p.s`, sie ist der Schnitt der
   Werte `p.we`, gewichtet nach seiner Position. Die Werte selbst bleiben verborgen, gezeigt werden nur Worte, siehe
   beschreibung.js. Dazu kommt die Nervenstärke `p.nv` (0 bis 10), sie zählt nicht zur Stärke.
   Wer `p.s` ändert, ohne einen bestimmten Wert zu meinen, darf das direkt tun: `werteVon` zieht alle gleich mit.
   `p.rh` sagt, wie oft er zuletzt gespielt hat (0 bis 1). */
import { begrenze, zufall } from "./helfer.js";

export const S_MIN = 1.5,
  S_MAX = 9.9;

/** Reihenfolge in `p.we` für Feldspieler und Torhüter. */
const FELD = ["ab", "te", "zw", "ko", "at"],
  TOR = ["re", "st", "he", "sp"];
export const wertnamen = (p) => (p.pos === "T" ? TOR : FELD);

/** Anteil jedes Werts an der Stärke, je Position in der Reihenfolge von oben. */
const GEWICHT = {
  T: [0.5, 0.25, 0.15, 0.1],
  A: [0.05, 0.13, 0.4, 0.22, 0.2],
  M: [0.15, 0.35, 0.2, 0.05, 0.25],
  S: [0.4, 0.22, 0.05, 0.13, 0.2],
};
/** Was auf einer Position üblich ist, als Abstand zur Stärke. */
const UEBLICH = {
  T: [0.2, 0, -0.2, -0.5],
  A: [-1.9, -0.8, 0.4, 0.2, -0.1],
  M: [-0.6, 0.3, -0.1, -1.3, 0.2],
  S: [0.5, -0.1, -1.8, -0.4, -0.1],
};
/** Wie weit ein Spieler davon abweicht. */
const STREUUNG = 1.9;
/** Fähigkeiten sieht man auch an den Werten. */
const PASST_ZU = {
  kopf: { ko: 1.5 },
  zauber: { te: 1.2 },
  frei: { te: 0.6 },
  flanke: { te: 0.8 },
  knips: { ab: 1.2 },
  eis: { ab: 0.4, nv: 2 },
  tod: { ab: -1.5 },
  turbo: { at: 1.2 },
  lunge: { at: 1.2 },
  abr: { zw: 1.2, ab: -1 },
  heiss: { zw: 0.6 },
  chef: { nv: 1 },
  kil: { nv: 1.5 },
  katze: { re: 1.2, st: -1 },
  raum: { st: 1.2 },
  fliege: { he: -0.8 },
  wurf: { sp: 1.5 },
};

const schnitt = (we, pos) => GEWICHT[pos].reduce((s, g, i) => s + g * we[i], 0);
const runde = (v) => +begrenze(v, 0.3, 12).toFixed(3);

/** Abweichung, ab der die Stärke von außen geändert wurde. Sie selbst steht auf eine Stelle gerundet da. */
const GERUNDET = 0.051;

/** Die Werte eines Spielers, passend zu seiner Stärke. Wer noch keine hat, bekommt sie hier. */
export function werteVon(p) {
  if (!p.we) {
    const dazu = PASST_ZU[p.t] || {};
    /* Ein Allrounder kann alles gleich gut */
    p.we = wertnamen(p).map(
      (k, i) => p.s + (p.t === "all" ? 0 : UEBLICH[p.pos][i]) + (zufall() + zufall() - 1) * (p.t === "all" ? 0.4 : STREUUNG) + (dazu[k] || 0),
    );
    const d = p.s - schnitt(p.we, p.pos);
    p.we = p.we.map((v) => runde(v + d));
  }
  const d = p.s - schnitt(p.we, p.pos);
  if (Math.abs(d) > GERUNDET) p.we = p.we.map((v) => runde(v + d));
  return p.we;
}

/** Ein einzelner Wert, zum Beispiel „ab“. Torhüter kennen keinen Abschluss und umgekehrt: dann undefined. */
export const wert = (p, k) => werteVon(p)[wertnamen(p).indexOf(k)];

/** Was er auf der Position `slot` kann. Nur für Feldspieler auf dem Feld, sonst `p.s`. */
export function koennenAuf(p, slot) {
  if (slot === p.pos || slot === "T" || p.pos === "T") return p.s;
  const we = werteVon(p);
  /* Was beim Runden der Stärke unter den Tisch fiel, zählt auch hier nicht */
  return p.s + schnitt(we, slot) - schnitt(we, p.pos);
}

/** Wie viel besser oder schlechter er darin ist, als man es bei seiner Stärke erwartet. */
export function vorzug(p, k) {
  const i = wertnamen(p).indexOf(k);
  return i < 0 ? 0 : werteVon(p)[i] - p.s - UEBLICH[p.pos][i];
}

/** Wie gut er in der Abwehr dagegenhält, verglichen mit dem, was dort üblich ist: Ein Mittelfeldspieler tut sich meist
    etwas schwerer, ein Stürmer erst recht. */
export const abwehrwert = (p, k) => neigung(p, k) - UEBLICH.A[FELD.indexOf(k)];

/** Derselbe Abstand zur eigenen Stärke, aber ohne Rücksicht auf die Position: Ein Verteidiger schießt schlechter. */
export function neigung(p, k) {
  const v = wert(p, k);
  return v == null ? 0 : v - p.s;
}

/** Ändert einen Wert um `v`. Die Stärke folgt, so weit er auf der Position zählt. */
export function aendereWert(p, k, v) {
  const we = [...werteVon(p)],
    i = wertnamen(p).indexOf(k);
  if (i < 0) return;
  we[i] = runde(we[i] + v);
  uebernimm(p, we);
}

/** Alle Werte zugleich. */
export const aendereWerte = (p, v) => uebernimm(p, werteVon(p).map((w) => runde(w + v)));

function uebernimm(p, we) {
  p.we = we;
  p.s = +begrenze(schnitt(we, p.pos), S_MIN, S_MAX).toFixed(1);
}

/** Anteil des Alterns, der nur auf die Beine geht. */
const BEINE = 0.5;

/** Das Alter kostet `v` Punkte Stärke: zuerst die Athletik, beim Torwart die Reflexe. */
export function altere(p, v) {
  const k = p.pos === "T" ? "re" : "at";
  aendereWert(p, k, (-v * BEINE) / GEWICHT[p.pos][wertnamen(p).indexOf(k)]);
  aendereWerte(p, -v * (1 - BEINE));
}

/* ---------- Nerven ---------- */

const NERVEN_MITTE = 5.5,
  NERVEN_STREUUNG = 2.2;

export const nerven = (p) =>
  (p.nv ??= +begrenze(4 + (p.age - 18) * 0.2 + (zufall() + zufall() - 1) * NERVEN_STREUUNG + (PASST_ZU[p.t]?.nv || 0), 0, 10).toFixed(2));

/** Abstand vom üblichen Nervenkostüm, -1 bis 1. */
export const ruhe = (p) => begrenze((nerven(p) - NERVEN_MITTE) / 4.5, -1, 1);

/** Nach oben wird es zäh: Wer schon abgebrüht ist, lernt kaum noch dazu. */
export const staehle = (p, v) => (p.nv = +begrenze(nerven(p) + (v > 0 ? (v * (10 - nerven(p))) / 5 : v), 0, 10).toFixed(3));

/** Was Spiele mit den Nerven machen. Nur ein verschossener Elfmeter im Endspiel bleibt hängen. */
const EINSATZ = 0.006,
  GROSSES_SPIEL = 0.015,
  ELFMETER_DRIN = 0.1,
  ENDSPIEL_VERSCHOSSEN = -0.5;
/** So stark zählt das letzte Spiel bei der Frage, wie regelmäßig einer spielt. */
const ZULETZT = 0.15;

/** Nach dem Abpfiff: Spielpraxis und Nerven der Mannschaft `x`. Muss vor `verarbeiteErlebnisse` laufen, das die Liste
    der Erlebnisse leert. */
export function sammleErfahrung(x, finale) {
  /* Partien im Hintergrund haben keine Spieler */
  if (!x.played) return;
  for (const p of x.c.pl) {
    const dabei = x.played.has(p.id);
    p.rh = +((p.rh ?? 0.5) * (1 - ZULETZT) + (dabei ? ZULETZT : 0)).toFixed(3);
    if (dabei) staehle(p, EINSATZ + (x.gross ? GROSSES_SPIEL : 0));
  }
  for (const [id, was] of x.erl || []) {
    const p = x.c.pl.find((q) => q.id === id);
    if (p && was === "elfertor") staehle(p, ELFMETER_DRIN);
    if (p && was === "elferdaneben" && finale) staehle(p, ENDSPIEL_VERSCHOSSEN);
  }
}

/** Gibt allen, die noch keine haben, Werte und Nerven: neue Kader und alte Spielstände. */
export function ergaenzeWerte(p) {
  werteVon(p);
  nerven(p);
  return p;
}
