/* Ein Verein: anlegen, Stimmung, Gehälter */
import { KADER } from "../datenbank/index.js";
import { begrenze } from "./helfer.js";
import { spielerAusDatenbank } from "./spieler.js";

export function neuerVerein(d) {
  const pl = KADER[d.id].map(spielerAusDatenbank);
  return {
    n: d.name,
    s: d.kurz,
    c1: d.farbe1,
    c2: d.farbe2,
    base: d.staerke,
    cap: d.stadion,
    cash: 1500,
    price: 15,
    fan: 60,
    board: 60,
    sp: null,
    tr: "ball",
    pen: 0,
    tac: {
      f: "4-4-2",
      aus: 0,
      ein: 0,
    },
    xi: [],
    pl,
    last: null,
  };
}

export const aendereAlle = (c, k, v) =>
  c.pl.forEach((p) => (p[k] = k === "fit" ? begrenze(p.fit + v, 30, 100) : begrenze(p.form + v, -3, 3)));

export const aendereStimmung = (c, k, v) => (c[k] = begrenze(c[k] + v, 0, 100));

export const gehaelter = (c) => Math.round(c.pl.reduce((s, p) => s + p.s * p.s, 0) * 0.35);
