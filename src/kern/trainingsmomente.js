/* Trainingsmomente: Was die Mannschaft unter der Woche geübt hat, sieht man ihr im Spiel an. In einer ruhigen Minute
   passiert manchmal etwas mit einer kleinen Folge. Nur bei Managern, denn nur sie merken sich die Woche (`c.woche`). */
import { TRAININGSMOMENTE } from "../datenbank/index.js";
import { begrenze, waehle, zufall } from "./helfer.js";
import { spielerVon } from "./spieler.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";

/** Chance je ruhiger Minute und Mannschaft, Höchstzahl je Mannschaft und Spiel. */
const CHANCE = 0.02,
  HOECHSTENS = 2;
/** Schwung: eine Zeit lang mehr Chancen. Müde: kostet den Spieler Kraft. Frisch: alle haben noch Luft. */
const SCHWUNG = { faktor: 1.25, minuten: 8 },
  MUEDE = 9,
  FRISCH = 3;

const gilt = ({ t, int }, woche) => (!t || t.includes(woche.t)) && (int == null || int === woche.int);

/** Faktor auf die Chancen der Mannschaft `x`. */
export const schwung = (x, min) => (min <= x.schwung ? SCHWUNG.faktor : 1);

/** Liefert eine Zeile für Szene und Ticker oder null. */
export function trainingsmoment(m, min) {
  const seite = [0, 1].find((i) => m.s[i].hu && m.s[i].c.woche && (m.s[i].momente?.length || 0) < HOECHSTENS && zufall() < CHANCE);
  if (seite == null) return null;
  const x = m.s[seite],
    y = m.s[1 - seite],
    alle = TRAININGSMOMENTE.momente,
    war = (x.momente ??= []),
    offen = alle.filter((z, n) => !war.includes(n) && gilt(z.wenn, x.c.woche)),
    a = waehle(x.xi.map((id) => spielerVon(x.c, id)).filter((p) => p && p.pos !== "T" && !p.inj));
  if (!offen.length || !a) return null;
  const text = waehleFrisch(offen.map((z) => z.text)),
    nr = alle.findIndex((z) => z.text === text),
    { art, kurz } = alle[nr],
    namen = { v: x.c.s, g: y.c.s, a: a.n };
  war.push(nr);
  if (art === "schwung") x.schwung = min + SCHWUNG.minuten;
  if (art === "gegner") y.schwung = min + SCHWUNG.minuten;
  if (art === "muede") a.fit = begrenze(a.fit - MUEDE, 30, 100);
  if (art === "frisch") for (const p of x.c.pl) if (x.xi.includes(p.id)) p.fit = begrenze(p.fit + FRISCH, 30, 100);
  return {
    min,
    ci: x.ci,
    k: art === "muede" || art === "gegner" ? "y" : "g",
    w: 3200,
    ...fuelle(text, namen, seite),
    kurz: fuelle(kurz, namen, seite),
  };
}
