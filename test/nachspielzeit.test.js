/* Prüft die Nachspielzeit: Jede Partie hat ihre eigene, je nachdem, was auf dem Platz los war */
import test from "node:test";
import assert from "node:assert/strict";
import { NACHSPIEL, schlussminute, setzeNachspielzeit } from "../src/kern/nachspielzeit.js";
import { spielminute, torminute, zusatzminute } from "../src/kern/spielzeit.js";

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
    assert.ok(Number.isInteger(n) && n >= NACHSPIEL.nach.min && n <= NACHSPIEL.nach.max);
    summe += n;
  }
  return summe / 400;
};

test("Verletzungen, Karten, Tore und Zeitspiel verlängern, jeder Vorfall nur einmal", () => {
  const ruhig = schnitt();
  assert.ok(ruhig < 1.9, `ruhig ${ruhig}`);
  for (const [ex, seite] of [
    [{ verletzte: 2 }],
    [{}, { off: [1] }],
    [{ sc: [[50], [60], [70], [80]] }],
    [{}, { tac: { ein: 2 } }],
  ])
    assert.ok(schnitt(ex, seite) > ruhig + 0.5, JSON.stringify([ex, seite]));
  assert.ok(Math.abs(schnitt({ sc: [[5], [10], [20], [30]], gezaehlt: { tore: 4 } }) - ruhig) < 0.2, "zählte schon vor der Pause");
  const m = partie({ verletzte: 3 });
  setzeNachspielzeit(m);
  assert.equal(m.nachgrund, "verletzt");
  assert.equal(schlussminute(m, "nach"), 90 + m.nach);
  assert.equal(schlussminute(m, "pause"), Infinity);
  for (const art of ["pause", "verlaengert"]) {
    const werte = new Set(Array.from({ length: 300 }, () => setzeNachspielzeit(partie({ sc: [[1], [2]] }), art)));
    assert.ok(werte.size > 1 && [...werte].every((n) => n >= 0 && n <= NACHSPIEL[art].max), art);
  }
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

test("Minuten: 45+2, 90+3 und 120+1, sortierbar und in der Zeitung mit Punkt", () => {
  for (const [n, tafel, zeitung] of [
    [17, 17, "17."],
    [45, 45, "45."],
    [zusatzminute(45, 2), "45+2", "45.+2"],
    [46, 46, "46."],
    [93, "90+3", "90.+3"],
    [200, 90, "90."],
    [215, 105, "105."],
    [230, 120, "120."],
    [zusatzminute(230, 1), "120+1", "120.+1"],
  ]) {
    assert.equal(spielminute(n), tafel);
    assert.equal(torminute(n), zeitung);
  }
  assert.equal(zusatzminute(zusatzminute(45, 2), 1), zusatzminute(45, 3));
});

test("Vor der Pause wartet ein Manager auf den anderen, danach geht es gemeinsam weiter", () => {
  let gewartet = 0;
  for (let i = 0; i < 25; i++) {
    zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }, { n: "Bert", club: 20 }]);
    delete zustand.spiel.vorb;
    anpfiff();
    const P = zustand.partie;
    bis(P, () => P.half || P.d.some((m) => m.pfiff === "pause"));
    const g = P.hg.find((q) => P.d[q].pfiff === "pause");
    if (g != null) {
      gewartet++;
      const tore = [...P.d[g].g];
      P.show = g;
      P.sz = null;
      zeichneSpieltag();
      assert.match(app.innerHTML, /class="uhr">Halbzeit/);
      bis(P, () => P.half);
      assert.deepEqual(P.d[g].g, tore, "in der Pause fällt kein Tor");
    }
    assert.equal(P.min, P.pausenende);
    assert.equal(P.lines.at(-1).t, P.hg.every((q) => P.d[q].pfiff) ? "Jetzt ist überall Halbzeit!" : "Halbzeit!");
    assert.equal(P.min, Math.max(...P.d.map((q) => schlussminute(q, "pause"))));
    bis(P, () => P.min >= 46);
    assert.equal(P.min, 46);
  }
  assert.ok(gewartet);
});

test("Verlängerung: Nachspielzeit am Ende, dann Elfmeterschießen oder Schluss", () => {
  const enden = new Set();
  for (let i = 0; i < 40; i++) {
    zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
    zustand.spiel.vorb = 0;
    zustand.spiel.europawoche = true;
    anpfiff();
    const P = zustand.partie,
      m = P.d[P.hg[0]];
    bis(P, () => P.min >= 90 && !P.q.length);
    m.g = [1, 1];
    P.sc[P.hg[0]] = [1, 1];
    bis(P, () => P.end || P.abschnitt);
    if (P.abschnitt !== 1) continue;
    if (i % 2) {
      aktionen.skip();
      aktionen.abpfeifen();
    } else bis(P, () => P.abschnitt === 2);
    assert.equal(P.max, Math.max(...P.d.filter((q) => !q.aus && q.wb === m.wb).map((q) => schlussminute(q, "verlaengert"))));
    assert.ok(m.sc.every(([min]) => min <= P.max));
    enden.add(m.verlaengert);
  }
  assert.ok(enden.size > 1, [...enden].join());
});

test("Pokalspiele der Computervereine haben in jedem Abschnitt Nachspielzeit, mit Toren", () => {
  const spaet = { pause: 0, nach: 0, verlaengert: 0 },
    laengen = { pause: new Set(), nach: new Set(), verlaengert: new Set() };
  for (let i = 0; i < 25; i++) {
    zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
    zustand.spiel.vorb = 0;
    zustand.spiel.europawoche = true;
    anpfiff();
    const P = zustand.partie;
    let stand;
    bis(P, () => {
      const jetzt = P.d.map((m) => m.g[0] + m.g[1]);
      stand?.forEach((n, g) => {
        const m = P.d[g];
        if (jetzt[g] === n || P.hg.includes(g) || P.abschnitt === 2) return;
        const art = P.abschnitt ? "verlaengert" : P.half ? "nach" : "pause";
        assert.ok(P.min <= schlussminute(m, art), "kein Tor nach dem Pfiff");
        if (P.min > (art === "nach" ? 90 : art === "pause" ? 45 : 230)) spaet[art] += jetzt[g] - n;
      });
      stand = jetzt;
      return P.end;
    });
    P.d.forEach((m, g) => {
      if (!m.schnell) return;
      assert.deepEqual(P.sc[g], m.g, "die Anzeige stimmt");
      for (const art in laengen) if (m[art] != null) laengen[art].add(m[art]);
    });
  }
  assert.ok(spaet.pause && spaet.nach, JSON.stringify(spaet));
  for (const art in laengen) assert.ok(laengen[art].size > 1, art);
});
