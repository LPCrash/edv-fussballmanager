/* Standards: wer Elfmeter, direkte Freistöße, Freistoßflanken und Ecken ausführt.
   Ein Verein `c` und eine Mannschaft im Spiel `x` tragen dieselben Felder:
   `standards`  was der Manager selbst gewählt hat: Aufgabe → [Erster, Zweiter]
   `vorschlag`  was der Co-Trainer meint, für alle Aufgaben, die in `standards` fehlen
   Computervereine haben beides nicht und nehmen immer ihren Besten. */
import { tagesform } from "./noten.js";
import { STANDARDS } from "../datenbank/index.js";
import { positionenIn } from "./aufstellung.js";
import { flankenfaktor, trefferfaktor } from "./eigenschaften.js";
import { begrenze, waehle, zufall } from "./helfer.js";
import { blickFuerStandards } from "./mitarbeiter.js";
import { schuetzenwert } from "./duell.js";
import { effektiveStaerke, spielerVon } from "./spieler.js";
import { ausTeil } from "./szenen.js";
import { neigung, ruhe } from "./werte.js";

export const AUFGABEN = Object.keys(STANDARDS);

/** Welche Aufgabe zu welcher Torszene gehört. Einwürfe macht, wer gerade da ist. */
const AUFGABE = { elfer: "elf", frei: "frei", schauspiel: "frei", freistosstrick: "frei", flatterball: "frei", untermauer: "frei", halbfeld: "flanke", ecke: "ecke", eckentrick: "ecke" };

/** Freistoßflanke oder Ecke? Dann schlägt der Mitspieler in der Szene den Ball herein. */
export const istGetreten = (szene) => ["flanke", "ecke"].includes(AUFGABE[szene]);

/** Trefferquote vom Punkt, ohne Fähigkeiten und Training. Im Spiel etwas niedriger als im
    Elfmeterschießen, weil hier immer der Beste antritt. */
const ELFMETER = 0.7;

/** So viel ändert ein Punkt Stärke gegenüber dem Schnitt der Mitspieler an der Trefferquote vom Punkt,
    und die Grenze davon. Form und müde Beine zählen mit, sonst wäre die Wahl der Schützen egal. Dazu kommt, wie ruhig
    einer bleibt. */
const NERVEN = 0.04,
  NERVEN_MAX = 0.08,
  RUHE = 0.06;
/** Dasselbe als Anteil für Flanken nach Freistoß und Ecke. */
const GEFUEHL = 0.04,
  GEFUEHL_MAX = 0.08,
  TECHNIK = 0.03;

/** So weit greift ein Co-Trainer daneben, der den Besten übersieht: höchstens der Viertbeste. */
const FEHLGRIFF_MAX = 3;

export const feldspieler = (x) =>
  x.xi
    .slice(1)
    .map((id) => spielerVon(x.c, id))
    .filter(Boolean);

/** Vorsprung an Stärke vor dem Schnitt der Mitspieler, auf dem Platz an diesem Tag. */
function vorsprung(x, p) {
  const alle = feldspieler(x).map((q) => effektiveStaerke(q, ""));
  return effektiveStaerke(p, "") - alle.reduce((s, v) => s + v, 0) / alle.length;
}

export const nervenstaerke = (x, p) => (p ? begrenze(vorsprung(x, p) * NERVEN, -NERVEN_MAX, NERVEN_MAX) + RUHE * ruhe(p) : 0);

/** Trefferquote eines Elfmeters im Spiel, noch ohne Fähigkeiten. */
export const elfmeterquote = (x, p) => ELFMETER + nervenstaerke(x, p);

/** Faktor auf einen Schuss: Ein starker Schütze trifft öfter. */
export const schusskraft = (x, p) => 0.6 + (0.4 * (effektiveStaerke(p, "") + tagesform(x, p))) / Math.max(3, x.c.base);

/** Faktor auf den Kopfball nach einer Flanke aus dem Stand, noch ohne Fähigkeiten. */
export const ballgefuehl = (x, p) => 1 + begrenze(vorsprung(x, p) * GEFUEHL, -GEFUEHL_MAX, GEFUEHL_MAX) + TECHNIK * neigung(p, "te");

/** Wie gut ein Spieler für eine Aufgabe ist. Rechnet mit denselben Werten wie die Spielberechnung. */
export function eignung(x, p, art) {
  if (art === "elf") return elfmeterquote(x, p) * trefferfaktor("elfer", p, p);
  if (art === "frei") return schusskraft(x, p) * (1 + schuetzenwert("frei", p)) * trefferfaktor("frei", p, p);
  return ballgefuehl(x, p) * flankenfaktor(p);
}

/** Alle Feldspieler auf dem Platz, der Beste für diese Aufgabe zuerst. */
export const rangliste = (x, art) =>
  feldspieler(x)
    .map((p) => ({ p, wert: eignung(x, p, art) }))
    .sort((a, b) => b.wert - a.wert)
    .map((q) => q.p);

/** Der gewählte oder vorgeschlagene Erste und Zweite, auch wenn sie gerade fehlen. */
export const schuetzen = (t, art) => t.standards?.[art] ?? t.vorschlag?.wahl[art] ?? [];

/** Wer jetzt antritt: der Erste, sonst der Zweite, sonst wieder die Meinung des Co-Trainers. */
export function schuetzeFuer(x, art) {
  const da = feldspieler(x),
    p = schuetzen(x, art)
      .map((id) => da.find((q) => q.id === id))
      .find(Boolean);
  if (p || !da.length) return p;
  const liste = rangliste(x, art);
  return liste[Math.min(x.vorschlag?.fehlgriff[art] ?? 0, liste.length - 1)];
}

/** Verlangt die Szene jemanden aus dem Mittelfeld, rückt einer nach. */
function ausDemTeil(x, szene, a, b) {
  const hole = (rolle, p, anderer) => {
    const teil = ausTeil(szene, rolle),
      da = x.xi.map((id, j) => x.sl[j] === teil && spielerVon(x.c, id)).filter((q) => q && q !== anderer && (q.t !== "abr" || rolle === "b"));
    return !teil || da.includes(p) || !da.length ? p : waehle(da);
  };
  a = hole("a", a, b);
  return [a, hole("b", b, a)];
}

/** Setzt bei ruhenden Bällen den richtigen Schützen in die Szene ein. `a` schließt ab, `b` ist sein
    Mitspieler, `pool` sind alle, die sonst zum Abschluss kommen. Liefert [a, b]. */
export function besetze(x, szene, a, b, pool) {
  const art = AUFGABE[szene],
    s = art && schuetzeFuer(x, art);
  if (!s) return ausDemTeil(x, szene, a, b);
  if (art === "elf" || art === "frei") return [s, s === b ? a : b];
  return [s === a ? waehle(pool.filter((p) => p !== s)) || a : a, s];
}

/** Macht aus dem Los der Woche die Vorschläge: Je Aufgabe liegt der Co-Trainer mit `blick` richtig, sonst
    übersieht er die Besten. */
function schlageVor(x, los, blick) {
  const wahl = {},
    fehlgriff = {};
  for (const art of AUFGABEN) {
    const liste = rangliste(x, art),
      daneben = los[art] < blick ? 0 : 1 + Math.floor(((los[art] - blick) / (1 - blick)) * FEHLGRIFF_MAX),
      i = Math.max(0, Math.min(daneben, liste.length - 2));
    fehlgriff[art] = daneben;
    wahl[art] = liste.slice(i, i + 2).map((p) => p.id);
  }
  return { wahl, fehlgriff };
}

/** Der Co-Trainer legt sich für die ganze Woche fest. Neu denkt er nur nach, wenn sich die Elf ändert
    oder ein anderer den Posten hat, und auch dann mit demselben Los. */
export function planeStandards(S, h) {
  const c = S.clubs[h.club],
    woche = [S.season, S.rd, S.vorb || 0, S.europawoche ? 1 : 0].join("/"),
    blick = blickFuerStandards(h),
    elf = [...c.xi].sort((a, b) => a - b).join();
  let v = c.vorschlag;
  if (v?.woche !== woche) v = { woche, los: Object.fromEntries(AUFGABEN.map((art) => [art, zufall()])) };
  if (v.elf !== elf || v.blick !== blick)
    v = { ...v, elf, blick, ...schlageVor({ c, xi: c.xi, sl: positionenIn(c.tac.f) }, v.los, blick) };
  c.vorschlag = v;
}

/** Übernimmt Wahl und Vorschlag des Vereins für ein Spiel. Änderungen auf der Trainerbank gelten wie bei
    der Taktik nur für dieses Spiel. */
export function nimmStandardsMit(S, h, x) {
  planeStandards(S, h);
  x.standards = { ...x.c.standards };
  x.vorschlag = x.c.vorschlag;
}

/** Trägt einen Spieler als Ersten (`nr` 0) oder Zweiten (1) ein. War er der andere, tauschen sie. */
export function waehleSchuetzen(t, art, nr, id) {
  const liste = [0, 1].map((i) => schuetzen(t, art)[i] ?? null);
  if (liste[1 - nr] === id) liste[1 - nr] = liste[nr];
  liste[nr] = id;
  t.standards = { ...t.standards, [art]: liste };
}

/** „Automatisch“: Alles wieder dem Co-Trainer überlassen. Im Spiel zählt, wer gerade auf dem Platz ist. */
export function ueberlasseStandards(t) {
  t.standards = {};
  if (t.sl && t.vorschlag) t.vorschlag = { ...t.vorschlag, ...schlageVor(t, t.vorschlag.los, t.vorschlag.blick) };
}
