/* Liga: Spielplan, Tabelle, neues Spiel, neue Saison */
import { VEREINE } from "../datenbank/index.js";
import { begrenze, setzeIds, zufall, zufallszahl } from "./helfer.js";
import { besteElf } from "./aufstellung.js";
import { neuerSpieler } from "./spieler.js";
import { neuerVerein } from "./verein.js";

/** Hin- und Rückrunde für n Vereine. */
export function erstelleSpielplan(n) {
  const t = [...Array(n).keys()].sort(() => zufall() - 0.5),
    fx = [];
  for (let r = 0; r < n - 1; r++) {
    const g = [];
    for (let i = 0; i < n / 2; i++) {
      let a = t[i],
        b = t[n - 1 - i];
      if (i ? i % 2 : r % 2) [a, b] = [b, a];
      g.push([a, b]);
    }
    fx.push(g);
    t.splice(1, 0, t.pop());
  }
  return fx.concat(fx.map((g) => g.map(([a, b]) => [b, a])));
}

export function neuesSpiel(hum) {
  setzeIds(1);
  const S = {
    v: 1,
    clubs: VEREINE.map(neuerVerein),
    hum,
    fx: erstelleSpielplan(18),
    res: [],
    rd: 0,
    turn: 0,
    season: 1,
    phase: "office",
    ev: null,
    log: [],
  };
  S.clubs.forEach((c) => (c.xi = besteElf(c)));
  hum.forEach(
    (h) =>
      (h.news = [
        "Willkommen im Amt! Der Schreibtisch wackelt, der Kaffee ist kalt, der Vorstand hofft auf Platz " +
          saisonziel(S, h.club) +
          " oder besser.",
      ]),
  );
  return S;
}

/** Platz, den der Vorstand erwartet. */
export const saisonziel = (S, i) =>
  Math.min(16, [...S.clubs].sort((a, b) => b.base - a.base).indexOf(S.clubs[i]) + 2);

export function berechneTabelle(S) {
  const t = S.clubs.map((c, i) => ({
    i,
    sp: 0,
    p: 0,
    gf: 0,
    ga: 0,
  }));
  S.res.forEach((r, k) =>
    r.forEach(([x, y], j) => {
      const [h, a] = S.fx[k][j],
        H = t[h],
        A = t[a];
      H.sp++;
      A.sp++;
      H.gf += x;
      H.ga += y;
      A.gf += y;
      A.ga += x;
      if (x > y) H.p += 2;
      else if (y > x) A.p += 2;
      else {
        H.p++;
        A.p++;
      }
    }),
  );
  return t.sort(
    (a, b) =>
      b.p - a.p || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || S.clubs[b.i].base - S.clubs[a.i].base,
  );
}

export const tabellenplatz = (S, i) => berechneTabelle(S).findIndex((t) => t.i === i) + 1;

export function neueSaison(S) {
  setzeIds(Math.max(...S.clubs.flatMap((c) => c.pl.map((p) => p.id))) + 1);
  for (const c of S.clubs) {
    c.pl = c.pl.map((p) => {
      p.age++;
      if (p.age > 35) return neuerSpieler(p.pos, c.base - 0.6, zufallszahl(18, 20));
      p.s = +begrenze(
        p.s + (p.age < 24 ? zufall() * 0.8 : p.age > 31 ? -zufall() * 0.7 : (zufall() - 0.5) * 0.5),
        1.5,
        9.9,
      ).toFixed(1);
      Object.assign(p, {
        form: zufallszahl(-1, 1),
        fit: zufallszahl(88, 100),
        inj: 0,
        sus: 0,
        yel: 0,
        g: 0,
      });
      return p;
    });
    c.sp = null;
    c.board = Math.max(50, c.board);
    c.xi = besteElf(c);
  }
  S.season++;
  S.rd = 0;
  S.res = [];
  S.fx = erstelleSpielplan(18);
  S.phase = "office";
  S.turn = 0;
  S.hum.forEach((h) => {
    h.bill = h.last = null;
    h.news = [
      "Neue Saison, neues Glück, alter Kaffee. Ziel des Vorstands: Platz " + saisonziel(S, h.club) + ".",
    ];
  });
}
