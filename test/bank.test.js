/* Prüft, dass Eingriffe von der Trainerbank mitten in einer Szene bis zu deren Ende warten */
import test from "node:test";
import assert from "node:assert/strict";
import { rufe } from "../src/kern/rufe.js";

const inhalt = new Map();
globalThis.localStorage = {
  getItem: (k) => inhalt.get(k) ?? null,
  setItem: (k, v) => inhalt.set(k, v),
  removeItem: (k) => inhalt.delete(k),
};
const flaeche = { innerHTML: "", querySelector: () => null };
globalThis.document = { querySelector: (q) => (q === "#app" ? flaeche : null) };
globalThis.scrollTo = () => {};
globalThis.scrollY = 0;
const { speicher, zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen: start } = await import("../src/bereiche/start.js"),
  { aktionen, anpfiff, naechsterSchritt, springeZumAbpfiff, zeichneSpieltag } = await import(
    "../src/bereiche/spieltag.js"
  ),
  { tippeSpielerAn } = await import("../src/oberflaeche/bausteine.js"),
  { bankansicht, merkeStand } = await import("../src/kern/bank.js"),
  { bankspieler } = await import("../src/kern/spielberechnung.js"),
  { spielerVon } = await import("../src/kern/spieler.js"),
  { neuesSpiel } = await import("../src/kern/liga.js");

/** Laufendes Spiel ohne Uhr, in dem gerade nichts passiert. */
function beginne(hum = [{ n: "Anna", club: 0 }]) {
  const S = neuesSpiel(hum);
  S.vorb = 0;
  zustand.spiel = S;
  zustand.platz = 0;
  zustand.markiert = null;
  anpfiff();
  const P = zustand.partie;
  clearTimeout(P.tm);
  P.q = [];
  P.min = 80;
  P.half = true;
  P.max = 92;
  P.lines = [];
  return { P, S, x: P.d[P.hg[0]].s.find((q) => q.hu), g: P.hg[0] };
}
const schritt = () => {
  naechsterSchritt();
  clearTimeout(zustand.partie.tm);
};
const zurueck = () => {
  aktionen.back();
  clearTimeout(zustand.partie.tm);
};
/** Setzt eine fertig berechnete Szene mit Tor des Stürmers in die Warteschlange. */
function szeneMitTor({ P, x, g }) {
  const m = P.d[g],
    s = m.s.indexOf(x),
    a = spielerVon(x.c, x.xi.at(-1)),
    zeile = (ex) => ({ min: 80, g, hu: true, ci: x.ci, k: "", t: "Text", st: 1, ...ex });
  merkeStand(x);
  m.g[s]++;
  a.g = (a.g || 0) + 1;
  P.sz = zeile();
  P.q = [zeile(), zeile({ sc: [...m.g], k: "tor", who: a.n, wen: a.id, kurz: { t: "TOR " + a.n } })];
  return a;
}
const ersatz = (x) => bankspieler(x).find((p) => p.pos !== "T");
const ereignisse = (P) => P.lines.map((l) => l.t);

test("Tor vor dem Wechsel: Der Schütze geht erst nach der laufenden Szene raus", () => {
  const { P, x, g } = beginne(),
    a = szeneMitTor({ P, x, g }),
    rein = ersatz(x);
  aktionen.bench(x.ci);
  [a.id, rein.id].forEach(tippeSpielerAn);
  assert.ok(x.xi.includes(a.id), "noch auf dem Platz");
  assert.equal(bankansicht(x).subs, 2);
  zeichneSpieltag();
  assert.match(flaeche.innerHTML, /Vorgemerkt, gilt bei der nächsten Unterbrechung/);
  assert.doesNotMatch(flaeche.innerHTML, /1 Tor\b/, "Die Bank verrät das Tor nicht");
  zurueck();
  assert.deepEqual(ereignisse(P), []);
  zeichneSpieltag();
  assert.match(flaeche.innerHTML, /Gleich:/);
  schritt();
  schritt();
  assert.equal(P.q.length, 0);
  assert.ok(x.xi.includes(a.id));
  schritt();
  assert.ok(!x.xi.includes(a.id) && x.xi.includes(rein.id));
  const [tor, wechsel] = P.lines;
  assert.equal(tor.t, "TOR " + a.n);
  assert.match(wechsel.t, new RegExp(rein.n));
  assert.equal(wechsel.min, 80);
  zeichneSpieltag();
  assert.doesNotMatch(flaeche.innerHTML, /Gleich:/);
});

test("Ohne laufende Szene sieht es genauso aus, der Wechsel kommt vor der nächsten Minute", () => {
  const { P, x } = beginne(),
    raus = x.xi.at(-1),
    rein = ersatz(x);
  aktionen.bench(x.ci);
  [raus, rein.id].forEach(tippeSpielerAn);
  zeichneSpieltag();
  assert.match(flaeche.innerHTML, /gilt bei der nächsten Unterbrechung/);
  zurueck();
  assert.equal(P.lines.length, 0);
  schritt();
  assert.ok(x.xi.includes(rein.id) || x.off.includes(rein.id));
  assert.match(P.lines[0].t, new RegExp(rein.n));
  assert.equal(P.lines[0].min, 80);
});

test("„Zum Abpfiff“ zeigt erst die Szene und führt dann den Wechsel aus", () => {
  const { P, x, g } = beginne(),
    a = szeneMitTor({ P, x, g }),
    rein = ersatz(x);
  aktionen.bench(x.ci);
  [a.id, rein.id].forEach(tippeSpielerAn);
  zurueck();
  springeZumAbpfiff();
  assert.equal(P.lines[0].t, "TOR " + a.n);
  assert.match(P.lines[1].t, new RegExp(rein.n));
  assert.ok(P.end && x.off.includes(a.id) && !x.vor);
});

test("Auch „Zum Abpfiff“ nennt im Ticker den Spieler des Spiels", () => {
  const { P } = beginne();
  P.min = 50;
  springeZumAbpfiff();
  const [held, ende] = P.lines.slice(-2);
  assert.match(held.t, /^Spieler des Spiels: .+ Note \d/);
  assert.match(ende.t, /Abpfiff|Schluss/);
});

test("In der letzten Minute geht der Wechsel nicht verloren", () => {
  const { P, x, g } = beginne(),
    a = szeneMitTor({ P, x, g }),
    rein = ersatz(x);
  P.min = P.max;
  aktionen.bench(x.ci);
  [a.id, rein.id].forEach(tippeSpielerAn);
  zurueck();
  for (let i = 0; i < 3; i++) schritt();
  assert.ok(P.end && x.xi.includes(rein.id));
  assert.equal(P.lines.at(-1).t, "Abpfiff!");
  assert.match(P.lines.at(-2).t, new RegExp(rein.n));
});

test("Vorgemerktes übersteht das Neuladen", () => {
  const { P, x, g } = beginne(),
    a = szeneMitTor({ P, x, g }),
    rein = ersatz(x);
  aktionen.bench(x.ci);
  [a.id, rein.id].forEach(tippeSpielerAn);
  zurueck();
  speicher.set();
  zustand.spiel = zustand.partie = null;
  speicher.liesAlle();
  start.load("0");
  const N = zustand.partie,
    y = N.d[g].s.find((q) => q.hu);
  zeichneSpieltag();
  assert.match(flaeche.innerHTML, /Gleich:/);
  N.pause = false;
  for (let i = 0; i < 3; i++) schritt();
  assert.ok(y.xi.includes(rein.id) || y.off.includes(rein.id));
  assert.equal(N.lines[0].t, "TOR " + a.n);
  assert.match(N.lines[1].t, new RegExp(rein.n));
});

test("Rot in der Szene: Die Bank verrät es nicht, der Wechsel platzt und kostet nichts", () => {
  const { P, x, g } = beginne(),
    a = spielerVon(x.c, x.xi.at(-1)),
    rein = ersatz(x);
  merkeStand(x);
  x.xi[10] = null;
  x.off.push(a.id);
  a.red = "foul";
  P.q = [{ min: 80, g, hu: true, ci: x.ci, k: "r", t: "Rot", wen: a.id, kurz: { t: "Rot" } }];
  aktionen.bench(x.ci);
  assert.ok(bankansicht(x).xi.includes(a.id));
  [a.id, rein.id].forEach(tippeSpielerAn);
  zurueck();
  schritt();
  assert.ok(!bankansicht(x).xi.includes(a.id));
  const n = x.subs;
  schritt();
  assert.equal(P.lines[0].t, "Rot");
  assert.match(P.lines[1].t, /^Wechsel geplatzt/);
  assert.equal(x.subs, n);
  assert.ok(!x.xi.includes(rein.id) && bankspieler(x).includes(rein));
});

test("Verletzung: keine Frage, wenn der Mann ohnehin raus soll, sonst schon", () => {
  for (const geplant of [true, false]) {
    const { P, x, g } = beginne(),
      a = spielerVon(x.c, x.xi.at(-1)),
      rein = ersatz(x);
    merkeStand(x);
    a.inj = 3;
    P.q = [{ min: 80, g, hu: true, ci: x.ci, k: "r", t: "Aua", wen: a.id, stop: x }];
    aktionen.bench(x.ci);
    assert.ok(!spielerVon(bankansicht(x).c, a.id).inj, "Die Bank verrät die Verletzung nicht");
    if (geplant) [a.id, rein.id].forEach(tippeSpielerAn);
    zurueck();
    schritt();
    assert.equal(P.pause, !geplant);
    P.pause = false;
    schritt();
    assert.equal(x.off.includes(a.id), geplant);
  }
});

test("Ein Ruf richtet sich nach dem gezeigten Spielstand", () => {
  const { P, x, g } = beginne();
  /* Mit Kurzpass passt „Ruhig, Männer!“ schon bei 0:0 */
  x.tac.sw = "lang";
  szeneMitTor({ P, x, g });
  aktionen.bench(x.ci);
  aktionen.ruf("ruhig");
  /* Bei 0:0 hilft er halb, bei der noch verdeckten Führung brächte er mehr als das */
  const lage = (stand) => {
    Object.assign(x, { rufe: 3, gerufen: {}, tribuene: false });
    const m = P.d[g];
    return Array.from({ length: 200 }, () => (Object.assign(x, { rufe: 3, gerufen: {} }), rufe(m, x, "ruhig", stand), x.ruf.kraft));
  };
  assert.ok(x.ruf.kraft <= Math.max(...lage(P.sc[g])) + 0.002 && Math.max(...lage(P.d[g].g)) > 1.5 * Math.max(...lage(P.sc[g])));
});

test("In der Halbzeit gilt der Wechsel gleich nach der Rückkehr von der Bank", () => {
  const { P, x } = beginne(),
    rein = ersatz(x);
  P.min = 45;
  P.pause = true;
  aktionen.bench(x.ci);
  [x.xi.at(-1), rein.id].forEach(tippeSpielerAn);
  zurueck();
  assert.ok(x.xi.includes(rein.id));
  assert.equal(P.lines.length, 1);
});

test("Zwei Manager: Beide Wechsel warten, jeder landet bei seiner Mannschaft", () => {
  const { P } = beginne([
      { n: "Anna", club: 0 },
      { n: "Bernd", club: 1 },
    ]),
    xs = P.d.flatMap((m) => m.s).filter((x) => x.hu),
    paare = xs.map((x) => [x.xi.at(-1), ersatz(x).id]);
  szeneMitTor({ P, x: xs[0], g: P.d.findIndex((m) => m.s.includes(xs[0])) });
  xs.forEach((x, i) => {
    aktionen.bench(x.ci);
    paare[i].forEach(tippeSpielerAn);
    zurueck();
  });
  schritt();
  schritt();
  assert.equal(P.lines.length, 1);
  schritt();
  xs.forEach((x, i) => assert.ok(x.on.includes(paare[i][1]) && x.off.includes(paare[i][0])));
  assert.deepEqual(P.lines.slice(1, 3).map((l) => l.ci).sort(), xs.map((x) => x.ci).sort());
});

test("Ganze Spiele mit ständigen Wechseln: Niemand trifft, sieht Karten oder verletzt sich nach seiner Auswechslung", () => {
  for (let n = 0; n < 150; n++) {
    const { P, x, g } = beginne();
    P.min = 0;
    P.half = false;
    let i = 0;
    while (!P.end && i++ < 2000) {
      if (P.pause) P.pause = false;
      if (P.q.length && x.subs && !x.vor && Math.random() < 0.1) {
        aktionen.bench(x.ci);
        const v = bankansicht(x),
          raus = v.xi.slice(1).filter((id) => id != null),
          rein = ersatz(v);
        if (rein) [raus[Math.floor(Math.random() * raus.length)], rein.id].forEach(tippeSpielerAn);
        zurueck();
      }
      schritt();
    }
    assert.ok(P.end && !x.vor && !x.davor);
    assert.equal(new Set(x.xi.filter(Boolean)).size, x.xi.filter(Boolean).length);
    const draussen = new Set();
    for (const l of P.lines.filter((q) => q.g === g && q.ci === x.ci)) {
      const namen = (l.teile || []).filter((t) => t.n);
      for (const t of namen) if (!t.pfeil && !l.t.startsWith("Wechsel geplatzt")) assert.ok(!draussen.has(t.n), l.t);
      for (const t of namen) if (t.pfeil === "raus") draussen.add(t.n);
    }
  }
});
