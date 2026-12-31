/* Prüft die Nachspielzeit: Jede Partie hat ihre eigene, je nachdem, was auf dem Platz los war */
import test from "node:test";
import assert from "node:assert/strict";
import { istAbgepfiffen, NACHSPIEL_MAX, setzeNachspielzeit } from "../src/kern/nachspielzeit.js";

const app = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { querySelector: (q) => (q === "#app" ? app : null), activeElement: null };
globalThis.scrollY = 0;
globalThis.scrollTo = () => {};
globalThis.setTimeout = () => 1;
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, anpfiff, naechsterSchritt, zeichneSpieltag } = await import("../src/bereiche/spieltag.js"),
  { neuesSpiel } = await import("../src/kern/liga.js");

const partie = (ex = {}, seite = {}) => ({
  sc: [],
  s: [0, 1].map(() => ({ c: { pl: [{ id: 1, red: "glatt" }] }, off: [], on: [], tac: { ein: 0 }, ...seite })),
  ...ex,
});
const schnitt = (ex, seite) => {
  let summe = 0;
  for (let i = 0; i < 400; i++) {
    const n = setzeNachspielzeit(partie(ex, seite));
    assert.ok(Number.isInteger(n) && n >= 1 && n <= NACHSPIEL_MAX);
    summe += n;
  }
  return summe / 400;
};

test("Verletzungen, Karten, Tore und Zeitspiel verlängern, Tore vor der Pause nicht", () => {
  const ruhig = schnitt();
  assert.ok(ruhig < 1.7, `ruhig ${ruhig}`);
  for (const [ex, seite] of [
    [{ verletzte: 2 }],
    [{}, { off: [1] }],
    [{ sc: [[50], [60], [70], [80]] }],
    [{}, { tac: { ein: 2 } }],
  ])
    assert.ok(schnitt(ex, seite) > ruhig + 0.5, JSON.stringify([ex, seite]));
  assert.ok(Math.abs(schnitt({ sc: [[5], [10], [20], [30]] }) - ruhig) < 0.2);
  const m = partie({ verletzte: 3 });
  setzeNachspielzeit(m);
  assert.equal(m.nachgrund, "verletzt");
  assert.equal(istAbgepfiffen(m, 90 + m.nach), false);
  assert.equal(istAbgepfiffen(m, 91 + m.nach), true);
});

const beginne = () => {
  zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
  delete zustand.spiel.vorb;
  anpfiff();
  return zustand.partie;
};
const bis = (P, fertig) => {
  for (let i = 0; i < 4000 && !fertig(); i++) {
    P.pause = false;
    naechsterSchritt();
  }
};

test("Die Plätze enden verschieden, der Spieltag mit dem letzten", () => {
  let frueher = 0;
  for (let i = 0; i < 6; i++) {
    const P = beginne(),
      m = P.d[P.hg[0]];
    bis(P, () => P.min > 90 && (P.end || P.min > 90 + m.nach));
    if (!P.end) {
      frueher++;
      zeichneSpieltag();
      assert.match(app.innerHTML, /class="uhr">Endstand/);
      assert.doesNotMatch(app.innerHTML, /data-a="bench"/);
      const stand = [...m.g],
        spruch = P.leer[P.hg[0]].zeile;
      if (i % 2) aktionen.skip();
      else bis(P, () => P.end);
      assert.ok(P.end, "ohne Rückfrage, das eigene Spiel ist ja aus");
      assert.deepEqual(m.g, stand);
      assert.equal(P.leer[P.hg[0]].zeile, spruch);
      assert.equal(P.lines.at(-1).t, "Jetzt ist überall Schluss!");
    }
    assert.equal(P.max, 90 + Math.max(...P.d.filter((q) => q.wb === m.wb).map((q) => q.nach)), "nur die eigene Liga zählt");
    assert.ok(P.d.every((q) => 90 + q.nach <= P.max));
    for (const q of P.d) assert.ok(q.sc.every(([min]) => min <= 90 + q.nach), "kein Tor nach dem Abpfiff");
  }
  assert.ok(frueher > 0);
});

test("Vor der Verlängerung steht der Abpfiff mit der Nachspielzeit im Ticker", () => {
  let geprueft = 0;
  for (let i = 0; i < 60 && geprueft < 6; i++) {
    zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
    zustand.spiel.vorb = 0;
    zustand.spiel.europawoche = true;
    anpfiff();
    const P = zustand.partie,
      g = P.hg[0],
      m = P.d[g];
    bis(P, () => P.min >= 90 && !P.q.length);
    m.g = [1, 1];
    P.sc[g] = [1, 1];
    bis(P, () => P.end || P.abschnitt);
    if (P.abschnitt !== 1) continue;
    geprueft++;
    const ab = P.lines.filter((l) => /^Abpfiff/.test(l.t)),
      weiter = P.lines.at(-1);
    assert.deepEqual(ab.map((l) => l.min), [90 + m.nach]);
    assert.equal(weiter.t, "Verlängerung!");
    assert.ok(weiter.min >= ab[0].min);
  }
  assert.ok(geprueft);
});
