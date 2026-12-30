/* Einzelne Spiele zweier gleicher Mannschaften mit vorgegebener Taktik, läuft in einem eigenen Thread (siehe
   balance-taktik.js). Alle Spieler sind gleich gut, frisch und ohne Fähigkeit, jedes System sitzt gleich gut:
   Was übrig bleibt, ist allein die Taktik. Gespielt wird auf neutralem Platz, niemand stellt um. */
import { parentPort, workerData } from "node:worker_threads";

const { quelle, paare, spiele, startwert } = workerData;

/* mulberry32, wie in balance-spiel.js: vor dem Import, weil `helfer.js` sich Math.random dort merkt. */
let stand = startwert * 0x9e3779b9;
Math.random = () => {
  stand = (stand + 0x6d2b79f5) | 0;
  let t = Math.imul(stand ^ (stand >>> 15), 1 | stand);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const kern = (datei) => import(new URL(`kern/${datei}.js`, quelle)),
  [liga, spiel, { FORMATIONEN }] = await Promise.all([
    kern("liga"),
    kern("spielberechnung"),
    import(new URL("datenbank/index.js", quelle)),
  ]),
  S = liga.neuesSpiel([0, 1].map((i) => ({ n: `Labor ${i + 1}`, club: i, farbe: i }))),
  MINUTEN = 92,
  EINGESPIELT = 75,
  STAERKE = 6;

/** Verein mit lauter gleichen Spielern. `zuschlag` macht alle besser oder schlechter. */
function bereiteVor(c, tac, zuschlag = 0) {
  let i = 0;
  const kader = { T: 2, A: 6, M: 6, S: 4 };
  c.pl = Object.entries(kader).flatMap(([pos, n]) =>
    Array.from({ length: n }, () => ({
      ...c.pl[0], id: 1000 * c.nr + i++, n: `X. ${pos}${i}`, pos, age: 27, s: STAERKE + zuschlag, form: 0, fit: 95, t: "",
      inj: 0, nu: 0, red: 0, sus: 0, yel: 0, susP: 0, yelP: 0, susE: 0, yelE: 0, g: 0,
    })),
  );
  c.tac = { ...c.tac, ...tac };
  c.eing = Object.fromEntries(Object.keys(FORMATIONEN).map((f) => [f, EINGESPIELT]));
  c.xi = [];
  c.fan = 60;
}

const ergebnis = paare.map(() => ({ n: 0, tore: 0, gegen: 0, fit: 0, karten: 0 }));
paare.forEach(([a, b], k) => {
  const e = ergebnis[k],
    clubs = [0, 1].map((i) => S.clubs[i]);
  let elf = [];
  for (let n = 0; n < spiele; n++) {
    clubs.forEach((c, i) => {
      c.nr = i + 1;
      bereiteVor(c, i ? b : a, i ? 0 : a.zuschlag);
      /* Die Aufstellung ist jedes Mal dieselbe, nur das erste Mal suchen */
      if (n) c.xi = [...elf[i]];
    });
    const m = spiel.neuePartie(S, "d1", 0, 1);
    if (!n) elf = m.s.map((x) => [...x.xi]);
    m.neutral = true;
    for (const x of m.s) Object.assign(x, { gross: false, ziel: undefined });
    for (let min = 1; min <= MINUTEN; min++) {
      spiel.spieleMinute(S, m, min);
      for (const x of m.s) if (x.c.pl.some((p) => p.inj)) spiel.ersetzeVerletzte(x);
    }
    const x = m.s[0];
    e.n++;
    e.tore += m.g[0];
    e.gegen += m.g[1];
    e.fit += x.c.pl.filter((q) => x.xi.includes(q.id)).reduce((s, q) => s + 95 - q.fit, 0) / 11;
    e.karten += x.yel.length + 3 * x.c.pl.filter((q) => q.red).length;
  }
});
parentPort.postMessage(ergebnis);
