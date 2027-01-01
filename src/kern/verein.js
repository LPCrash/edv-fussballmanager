/* Ein Verein: anlegen, Stimmung, Gehälter */
import { KADER, LIGEN, NACHNAMEN, NAMEN_EUROPA } from "../datenbank/index.js";
import { neueEingespieltheit, stammsystem } from "./eingespieltheit.js";
import { begrenze, zufallszahl } from "./helfer.js";
import { stammspielweise } from "./spielweise.js";
import { gehaltVon, spielerAusDatenbank, zufallskader } from "./spieler.js";

/** Land einer Auslandsliga. Deutsche Vereine tragen keins. */
export function auslandVon(liga) {
  const land = LIGEN.find((l) => l.id === liga)?.land;
  return land === "Deutschland" ? undefined : land;
}

export function neuerVerein(d) {
  const pl = (KADER[d.id] || []).map((p) => spielerAusDatenbank(p, d.staerke)),
    f = stammsystem();
  return {
    n: d.name,
    s: d.kurz,
    c1: d.farbe1,
    c2: d.farbe2,
    base: d.staerke,
    land: d.land || auslandVon(d.liga),
    cap: d.stadion || 30000,
    cash: 1500,
    price: 15,
    fan: 60,
    board: 60,
    /* Vertrag mit dem Trikotsponsor */
    sp: null,
    tr: "ball",
    pen: 0,
    schuss: 0,
    /* Training von Standards und Zweikampf, wirkt wie `pen` und `schuss` genau ein Spiel */
    std: 0,
    zwk: 0,
    tac: {
      f,
      aus: 0,
      ein: 0,
      sw: stammspielweise(),
    },
    /* Ausländische Vereine üben nicht mit, deshalb sind sie von Anfang an eingespielt. */
    eing: neueEingespieltheit(f, pl.length ? zufallszahl(50, 60) : zufallszahl(70, 85)),
    xi: [],
    pl,
    last: null,
  };
}

/** Amateure und ausländische Vereine bekommen erst dann Spieler, wenn sie gegen einen Manager antreten. */
export function sorgeFuerKader(c) {
  if (c.pl.length) return;
  const namen = c.land === "Amateure" ? NACHNAMEN : NAMEN_EUROPA[c.land] || NAMEN_EUROPA[""];
  /* Nach dem Laden eines Spielstands zählt niemand die Nummern weiter, siehe `sichereIds` */
  c.pl = zufallskader(c.base, namen);
}

/** Stärke für Spiele, die nur im Hintergrund laufen: Schnitt der besten elf Spieler. */
export function vereinsstaerke(c) {
  if (!c.pl.length) return c.base + 0.4;
  const s = c.pl.map((p) => p.s).sort((a, b) => b - a);
  return s.slice(0, 11).reduce((q, v) => q + v, 0) / 11;
}

export const aendereAlle = (c, k, v) =>
  c.pl.forEach((p) => (p[k] = k === "fit" ? begrenze(p.fit + v, 30, 100) : begrenze(p.form + v, -3, 3)));

/** Ändert die Laune von Fans (`fan`) oder Vorstand (`board`) auf einmal um alle `teile` [Grund, Wert].
    Die Gründe stehen bis zum nächsten Spiel in `c.gruende`, das Büro zeigt sie. */
export function bucheStimmung(c, k, teile) {
  c[k] = begrenze(c[k] + teile.reduce((s, [, v]) => s + v, 0), 0, 100);
  const liste = ((c.gruende ??= {})[k] ??= []);
  for (const [grund, v] of teile) {
    if (!grund || !v) continue;
    const alt = liste.find((z) => z[0] === grund);
    if (alt) alt[1] += v;
    else liste.push([grund, v]);
  }
}

export const aendereStimmung = (c, k, v, grund) => bucheStimmung(c, k, [[grund, v]]);

export const gehaelter = (c) => Math.round(c.pl.reduce((s, p) => s + gehaltVon(p), 0));
