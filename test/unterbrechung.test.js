/* Prüft, dass ein laufendes Spiel gespeichert und an derselben Stelle fortgesetzt wird */
import test from "node:test";
import assert from "node:assert/strict";

const inhalt = new Map();
globalThis.localStorage = {
  getItem: (k) => inhalt.get(k) ?? null,
  setItem: (k, v) => inhalt.set(k, v),
  removeItem: (k) => inhalt.delete(k),
};
globalThis.document = { querySelector: () => null };
const { speicher, zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen: start, ansicht } = await import("../src/bereiche/start.js"),
  { berechneMinute, lesezeit, zeigeZeile } = await import("../src/bereiche/spieltag.js"),
  { neuesSpiel } = await import("../src/kern/liga.js"),
  { starteSpieltag } = await import("../src/kern/spielberechnung.js"),
  { schliesseSpieltagAb } = await import("../src/kern/woche.js");

/** Eine laufende Partie wie nach dem Anpfiff. */
function beginne() {
  let S, d;
  /* Die Manager sollen zwei verschiedene Partien haben, nicht gegeneinander spielen */
  do {
    S = neuesSpiel([
      { n: "Anna", club: 0 },
      { n: "Bernd", club: 1 },
    ]);
    delete S.vorb;
    d = starteSpieltag(S);
  } while (d.some((m) => m.s.every((x) => x.hu)));
  zustand.spiel = S;
  zustand.platz = 0;
  zustand.partie = {
    d, min: 0, max: 92, q: [], lines: [], hg: d.flatMap((m, i) => (m.s.some((x) => x.hu) ? [i] : [])),
    sc: d.map(() => [0, 0]), ball: d.map(() => 50), schuesse: d.map(() => [0, 0]), elf: d.map(() => null),
    show: 0, abschnitt: 0, pause: false, end: false, bench: null, elfwahl: null, sz: null, note: "", leer: {},
  };
  for (const g of zustand.partie.hg) zustand.partie.leer[g] = { seit: -Infinity, zeile: { t: "Ruhe" } };
}

const minuten = (n) => {
  while (n--) {
    berechneMinute();
    while (zustand.partie.q.length) zeigeZeile(zustand.partie.q.shift());
  }
};

function ladeNeu() {
  speicher.set();
  zustand.spiel = zustand.partie = null;
  speicher.liesAlle();
  assert.match(ansicht(), /Spiel unterbrochen/);
  start.load("0");
}

test("Neuladen mitten im Spiel: gleiche Minute, gleicher Stand, pausiert", () => {
  beginne();
  minuten(40);
  const P = zustand.partie,
    x = P.d[P.hg[0]].s.find((q) => q.hu);
  P.bench = P.d[P.hg[1]].s.find((q) => q.hu);
  P.elfwahl = [x];
  P.q.push({ min: 41, g: P.hg[0], ci: x.ci, hu: true, k: "", t: "Aua", stop: x });
  P.leer[P.hg[0]].seit = -Infinity;
  const vorher = { min: P.min, sc: P.sc, lines: P.lines, g: P.d.map((m) => m.g), xi: x.xi, bank: P.bench.ci },
    S = structuredClone(zustand.spiel);
  ladeNeu();
  const N = zustand.partie,
    y = N.d[N.hg[0]].s.find((q) => q.hu);
  assert.deepEqual(
    { min: N.min, sc: N.sc, lines: N.lines, g: N.d.map((m) => m.g), xi: y.xi, bank: N.bench.ci },
    JSON.parse(JSON.stringify(vorher)),
  );
  assert.equal(N.pause, true);
  assert.deepEqual(zustand.spiel, JSON.parse(JSON.stringify(S)), "auch Fitness, Karten und Verletzungen");
  assert.ok(!("live" in zustand.spiel));
  /* Alle Verweise zeigen wieder auf dieselben Mannschaften und Vereine */
  assert.equal(N.elfwahl[0], y);
  assert.equal(N.q[0].stop, y);
  assert.ok(N.d.some((m) => m.s.includes(N.bench)));
  assert.equal(N.leer[N.hg[0]].seit, -Infinity);
  for (const m of N.d) for (const q of m.s) assert.equal(q.c, zustand.spiel.clubs[q.ci]);

  N.q = [];
  minuten(N.max - N.min);
  const d = N.d;
  zustand.partie = null;
  schliesseSpieltagAb(zustand.spiel, d);
  assert.equal(zustand.spiel.rd, 1);
  speicher.set();
  assert.ok(!("live" in speicher.get()));
});

test("Umbenennen auf der Startseite lässt das unterbrochene Spiel in Ruhe", () => {
  beginne();
  minuten(10);
  speicher.set();
  zustand.spiel = zustand.partie = null;
  speicher.liesAlle();
  start.sumb("0");
  zustand.umbau.name = "Neu";
  start.sname("0");
  speicher.liesAlle();
  start.load("0");
  assert.equal(zustand.spiel.name, "Neu");
  assert.equal(zustand.partie.min, 10);
});

test("Ein unterbrochenes Spiel von einem anderen Spieltag oder Format wird verworfen", () => {
  for (const aendere of [(S) => S.rd++, (S) => S.live.format--]) {
    beginne();
    speicher.set();
    zustand.spiel = zustand.partie = null;
    speicher.liesAlle();
    aendere(zustand.gespeichert[0]);
    start.load("0");
    assert.equal(zustand.partie, null);
    assert.ok(!("live" in zustand.spiel));
  }
});

test("Lange Texte bleiben länger stehen, kurze mindestens ihre feste Zeit", () => {
  assert.equal(lesezeit({ t: "Tor!", w: 3600 }), 3600);
  assert.ok(lesezeit({ t: "x".repeat(75), w: 1700 }) >= 2700);
  assert.equal(lesezeit({ t: "x".repeat(75), dauer: 2 }), 2 * lesezeit({ t: "x".repeat(75) }));
  assert.ok(lesezeit({ t: "x".repeat(75) }) > lesezeit({ t: "x".repeat(50) }));
});
