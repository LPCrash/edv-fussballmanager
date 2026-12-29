/* Pokalsensation im deutschen Pokal: Wirft ein Kleiner einen Großen raus und ein Manager ist dabei, steht
   ein eigener Artikel in der Zeitung. Texte in `sensation.json`. */
import { SENSATION } from "../datenbank/index.js";
import { spielklasse } from "./europa.js";
import { erwartung } from "./fans.js";
import { waehle } from "./helfer.js";
import { waehleFrisch } from "./spieltexte.js";

/** Bei nur einer Liga Unterschied muss der Kleine auch wirklich als chancenlos gelten. */
const CHANCENLOS = -0.6;
/** Spielklasse der Amateure */
const AMATEUR = 4;

/** Ist der Sieg von `klein` gegen `gross` eine Sensation? */
export function istSensation(S, wb, klein, gross) {
  if (wb !== "P") return false;
  const k = spielklasse(S, klein),
    d = k - spielklasse(S, gross);
  return d >= 2 || (d === 1 && (k === AMATEUR || erwartung(S, klein, gross, 0) <= CHANCENLOS));
}

/** [Schlagzeile, Artikel] für den Manager `h`. `w` ist die Seite des Siegers, `held` heißt: Der Manager
    hat gewonnen. */
export function sensationsbericht(S, m, w, h, held) {
  const tore = (q) => `${q[w]}:${q[1 - w]}`,
    schuetzen = m.sc.filter(([, i, n]) => i === w && !n.includes("(Eigentor)")).map(([, , n]) => n),
    namen = {
      v: m.s[w].c.s,
      g: m.s[1 - w].c.s,
      m: h.n,
      e: m.elf ? `${tore(m.elf)} im Elfmeterschießen` : tore(m.g) + (m.nv ? " nach Verlängerung" : ""),
      s: schuetzen.length ? waehle(schuetzen) : "",
    },
    setze = (k) => waehleFrisch(SENSATION[k]).replace(/{(\w)}/g, (_, q) => namen[q]),
    saetze = ["auftakt", schuetzen.length ? "schuetze" : "ohne", held ? "heldenwort" : "opferwort"];
  if (spielklasse(S, m.s[w].ci) === AMATEUR) saetze.push("dorf");
  return [setze(held ? "held" : "opfer"), saetze.map(setze).join(" ")];
}
