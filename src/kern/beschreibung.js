/* Beschreibung eines Spielers in Worten: Was Co-Trainer, Scout oder Jugendleiter über seine Werte (siehe werte.js) zu
   wissen glauben. Zahlen nennt niemand. Je schlechter sie ihn kennen, desto öfter liegen sie daneben, aber immer gleich:
   Der Irrtum hängt nur am Namen. */
import { BESCHREIBUNG } from "../datenbank/index.js";
import { begrenze } from "./helfer.js";
import { kenntnis } from "./mitarbeiter.js";
import { koennenAuf, neigung, ruhe, vorzug, wertnamen } from "./werte.js";

/** Größter Irrtum in Punkten je nach `kenntnis` (0 bis 4). */
const IRRTUM = [2.4, 1.6, 1.1, 0.7, 0.4];
/** Ab diesem Abstand vom Üblichen fällt etwas auf. */
const AUFFAELLIG = 0.45,
  NERVEN = 0.55;
/** Wer auf einer fremden Position höchstens so viel verliert, könnte dort aushelfen. Der Abzug fürs Ungewohnte kommt dazu. */
const AUSHILFE = 0.1;

/** Eine feste Zahl von 0 bis 1 zu einem Text. */
function wuerfel(text) {
  let n = 7;
  for (const z of text) n = (n * 31 + z.charCodeAt()) % 1000003;
  return (n % 997) / 997;
}

const nimm = (liste, salz) => liste[Math.floor(wuerfel(salz) * liste.length)];

/** Ein bis drei kurze Sätze über den Spieler, wie ihn jemand sieht, der ihn so gut kennt (`k` von 0 bis 4). */
export function beschreibe(p, k) {
  const irrtum = (was, v = 1) => (wuerfel(p.n + was) * 2 - 1) * IRRTUM[k] * v,
    gesehen = wertnamen(p).map((w) => ({ w, v: vorzug(p, w) + irrtum(w), n: neigung(p, w) + irrtum(w) })),
    /* Gelobt wird, was er wirklich gut kann: Ein Verteidiger, der für einen Verteidiger ordentlich schießt, ist noch kein
       Torjäger. Getadelt wird nur, was man auf seiner Position erwarten dürfte. */
    lob = ({ v, n }) => (v + n) / 2,
    beste = gesehen.reduce((a, b) => (lob(b) > lob(a) ? b : a)),
    schwaechste = gesehen.filter((g) => g !== beste).reduce((a, b) => (b.v < a.v ? b : a)),
    T = BESCHREIBUNG,
    teile = [
      lob(beste) >= AUFFAELLIG && nimm(T.werte[beste.w].stark, p.n + "+"),
      schwaechste.v <= -AUFFAELLIG && schwaechste.n < 0 && nimm(T.werte[schwaechste.w].schwach, p.n + "-"),
    ].filter(Boolean),
    satz = (teile.length ? teile : [nimm(T.mittel, p.n)]).join(", "),
    nerv = begrenze(ruhe(p) + irrtum("nv", 0.25), -1, 1),
    woanders =
      p.pos !== "T" && p.t !== "all"
        ? [..."AMS"]
            .filter((s) => s !== p.pos)
            .map((s) => [s, koennenAuf(p, s) - p.s + irrtum(s, 0.3)])
            .sort((a, b) => b[1] - a[1])[0]
        : null;
  return [
    satz[0].toUpperCase() + satz.slice(1) + ".",
    Math.abs(nerv) >= NERVEN && nimm(T.nerven[nerv > 0 ? "stark" : "schwach"], p.n),
    woanders?.[1] >= -AUSHILFE && nimm(T.aushilfe[woanders[0]], p.n),
  ]
    .filter(Boolean)
    .join(" ");
}

/** So sieht ihn, wer bei diesem Manager auf dem Posten sitzt: „co“ die eigene Mannschaft, „scout“ Fremde, „jugend“ den
    Nachwuchs. */
export const beschreibeFuer = (h, p, posten) => beschreibe(p, kenntnis(h, posten));
