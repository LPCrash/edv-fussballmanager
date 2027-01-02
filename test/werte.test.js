/* Prüft die verborgenen Spielerwerte: Stärke, fremde Positionen, Lernen, Nerven, Duelle und Beschreibungen */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { beschreibe, eindruck } from "../src/kern/beschreibung.js";
import { duellfaktor } from "../src/kern/duell.js";
import { EINZEL_MAX, intensitaet, lerneImTraining, setzeEinzel, wocheInFolge, zaehleSerie } from "../src/kern/lernen.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { effektiveStaerke, neuerSpieler } from "../src/kern/spieler.js";
import { aendereWert, koennenAuf, nerven, staehle, wert, werteVon, wertnamen } from "../src/kern/werte.js";

const schnitt = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const viele = (pos, n = 400) =>
  Array.from({ length: n }, () => {
    const p = neuerSpieler(pos, 6, 26);
    p.t = "";
    delete p.we;
    return p;
  });
const feld = (pos, we) => {
  const p = { id: 1, n: "K. Test", pos, age: 26, t: "", s: 6, form: 0, fit: 100, inj: 0, tal: 3, nv: 5.5, rh: 0.5 };
  p.we = we;
  return p;
};

test("Die Stärke ergibt sich aus den Werten und folgt ihnen", () => {
  for (const pos of "TAMS")
    for (const p of viele(pos, 50)) {
      const s = p.s;
      assert.equal(werteVon(p).length, wertnamen(p).length);
      assert.equal(p.s, s, "Werte zu bekommen ändert die Stärke nicht");
      aendereWert(p, wertnamen(p)[0], 2);
      assert.ok(p.s >= s, pos);
    }
});

test("Jede Position verlangt etwas anderes", () => {
  const zuwachs = (pos, k) => {
    const p = viele(pos, 1)[0];
    const s = p.s;
    aendereWert(p, k, 3);
    return p.s - s;
  };
  assert.ok(zuwachs("S", "ab") > zuwachs("S", "zw"));
  assert.ok(zuwachs("M", "te") > zuwachs("M", "ko"));
  assert.ok(zuwachs("A", "zw") > zuwachs("A", "ab"));
});

test("Auf fremder Position zählen die eigenen Werte: im Schnitt teuer, aber bei jedem anders", () => {
  for (const [von, nach] of ["SM", "MS", "AM", "MA", "SA", "AS"].map((x) => [...x])) {
    const verlust = viele(von).map((p) => p.s - koennenAuf(p, nach) + 1);
    assert.ok(schnitt(verlust) > 1 && schnitt(verlust) < 2.2, `${von}${nach}: ${schnitt(verlust)}`);
    assert.ok(Math.max(...verlust) - Math.min(...verlust) > 0.8, `${von}${nach}`);
  }
  const p = Object.assign(viele("A", 1)[0], { t: "all", ks: 60 });
  delete p.we;
  for (const slot of "AMS") assert.ok(effektiveStaerke(p, slot) >= effektiveStaerke(p, "A"), slot);
});

test("Junge Talente lernen schneller, Ältere kaum, und Gelerntes bleibt", () => {
  const lernt = (age, tal) => {
    const p = { ...viele("S", 1)[0], age, tal, rh: 1 },
      vorher = wert(p, "ab");
    for (let i = 0; i < 10; i++) lerneImTraining({ pl: [p] }, "schuss", 1);
    return wert(p, "ab") - vorher;
  };
  assert.ok(lernt(19, 5) > 2 * lernt(19, 1));
  assert.ok(lernt(19, 3) > lernt(27, 3));
  assert.ok(lernt(33, 3) > 0);
  /* Kein Knick mit 24: Ein Supertalent wird Jahr für Jahr langsamer, ab 28 zählt Talent nicht mehr */
  const jahre = [23, 24, 25, 26, 27, 28].map((age) => lernt(age, 5));
  for (let i = 1; i < jahre.length; i++) assert.ok(jahre[i] < jahre[i - 1] && jahre[i] > 0.6 * jahre[i - 1], jahre.join());
  assert.ok(Math.abs(lernt(28, 5) - lernt(28, 1)) < 0.03);
});

test("Ab der dritten Woche wird dasselbe Training langweilig, Erholung nie", () => {
  const c = {};
  assert.equal(zaehleSerie(c, "ball"), 1);
  assert.equal(zaehleSerie(c, "ball"), 1);
  assert.ok(zaehleSerie(c, "ball") < 1);
  assert.equal(wocheInFolge(c, "schuss"), 1);
  assert.equal(zaehleSerie(c, "schuss"), 1);
  for (let i = 0; i < 5; i++) assert.equal(zaehleSerie(c, "erholung"), 1);
});

test("Hart lernt man mehr, es kostet Kraft und ist in Pokalwochen riskanter; Erholung ist nie hart", () => {
  const [locker, normal, hart, pokal] = [
    intensitaet({ int: -1 }, "ball"),
    intensitaet({}, "ball"),
    intensitaet({ int: 1 }, "ball"),
    intensitaet({ int: 1 }, "ball", true),
  ];
  assert.ok(locker.lernen < normal.lernen && normal.lernen < hart.lernen);
  assert.ok(locker.fit > normal.fit && normal.fit > hart.fit && hart.fit > pokal.fit);
  assert.ok(pokal.zerrung > hart.zerrung && normal.zerrung === 0);
  assert.equal(intensitaet({ int: 1 }, "erholung", true).zerrung, 0);
});

test("Einzeltraining: höchstens zwei, jeder nur einmal", () => {
  const c = {},
    [a, b, d] = [1, 2, 3].map((id) => ({ ...feld("S", [6, 6, 6, 6, 6]), id }));
  setzeEinzel(c, 0, a, "ab");
  setzeEinzel(c, 1, b, "te");
  setzeEinzel(c, 1, d, "ko");
  assert.deepEqual(c.einzel, [[1, "ab"], [3, "ko"]]);
  setzeEinzel(c, 1, a, "zw");
  assert.equal(c.einzel.filter(([id]) => id === 1).length, 1);
  assert.ok(c.einzel.length <= EINZEL_MAX);
  setzeEinzel(c, 0, a, "re");
  assert.ok(!c.einzel.some(([, k]) => k === "re"), "Feldspieler üben keine Reflexe");
});

test("Im Duell zählen Schütze, Verteidiger und Nerven", () => {
  const y = { c: { pl: [] }, xi: [] },
    gut = feld("S", [8, 6, 4, 6, 6]),
    schlecht = feld("S", [4, 6, 8, 6, 6]),
    hart = { ...feld("A", [4, 5, 9, 6, 6]), id: 2 },
    weich = { ...feld("A", [4, 5, 4, 6, 6]), id: 3 };
  y.c.pl = [hart, weich];
  y.xi = [2, 3];
  assert.ok(duellfaktor("schuss", { a: gut, d: weich }, y) > duellfaktor("schuss", { a: schlecht, d: weich }, y));
  assert.ok(duellfaktor("schuss", { a: gut, d: weich }, y) > duellfaktor("schuss", { a: gut, d: hart }, y));
  const mittelfeld = { ...feld("M", [5.4, 6.3, 5.9, 4.7, 6.2]), id: 2 },
    stuermer = { ...feld("S", [6.5, 5.9, 4.2, 5.6, 5.9]), id: 3 },
    abwehr = { ...feld("A", [4.1, 5.2, 6.4, 6.2, 5.9]), id: 4 },
    gegen = (d) => duellfaktor("schuss", { a: gut, d }, y);
  assert.ok(gegen(abwehr) < gegen(mittelfeld) && gegen(mittelfeld) < gegen(stuermer), "gelernt ist gelernt");
  const ruhig = { ...gut, nv: 9 },
    nervoes = { ...gut, nv: 2 };
  assert.ok(duellfaktor("schuss", { a: ruhig }, y, true) > duellfaktor("schuss", { a: nervoes }, y, true));
  assert.equal(duellfaktor("schuss", { a: ruhig }, y, false), duellfaktor("schuss", { a: nervoes }, y, false));
});

test("Nerven wachsen immer langsamer und bleiben zwischen 0 und 10", () => {
  const p = feld("S", [6, 6, 6, 6, 6]);
  for (let i = 0; i < 300; i++) staehle(p, 0.3);
  assert.ok(nerven(p) > 8 && nerven(p) <= 10);
  staehle(p, -50);
  assert.equal(nerven(p), 0);
});

test("Beschreibungen nennen nie Zahlen und bleiben beim selben Spieler gleich", () => {
  for (const pos of "TAMS")
    for (const p of viele(pos, 40))
      for (let k = 0; k <= 4; k++) {
        const text = beschreibe(p, k);
        assert.ok(text.length > 10 && !/\d/.test(text), text);
        assert.equal(beschreibe(p, k), text);
      }
});

for (const datei of ["spielstand-v1.json", "spielstand-v2.json"])
  test(`${datei}: alle behalten ihre Stärke und bekommen Werte`, async () => {
    const S = JSON.parse(await readFile(new URL(datei, import.meta.url), "utf8")),
      vorher = S.clubs.map((c) => c.pl.map((p) => p.s));
    aktualisiereSpielstand(S);
    S.clubs.forEach((c, i) => {
      if (vorher[i]?.length === c.pl.length) assert.deepEqual(c.pl.map((p) => p.s), vorher[i], c.n);
      for (const p of c.pl) assert.equal(p.we.length, wertnamen(p).length);
    });
  });

test("Stärken und Schwächen in der Liste sind dieselben wie in der Beschreibung", async () => {
  const texte = JSON.parse(await readFile(new URL("../src/datenbank/beschreibung.json", import.meta.url), "utf8")).werte;
  let gelobt = 0;
  for (let i = 0; i < 200; i++) {
    const p = neuerSpieler("TAMS"[i % 4], 5),
      k = i % 5,
      satz = beschreibe(p, k).toLowerCase(),
      e = eindruck(p, k);
    for (const art of ["stark", "schwach"])
      if (e[art]) {
        gelobt++;
        assert.ok(wertnamen(p).includes(e[art]));
        assert.ok(texte[e[art]][art].some((t) => satz.includes(t.toLowerCase())), satz);
      }
    assert.ok(!e.stark || e.stark !== e.schwach);
  }
  assert.ok(gelobt > 50);
});

test("Doppelte Spielernummern verschwinden beim Laden, die eigenen Spieler behalten ihre", () => {
  const S = neuesSpiel([{ n: "A", club: 5 }]),
    eigener = S.clubs[5].pl[3],
    fremder = S.clubs[2].pl[0];
  fremder.id = eigener.id;
  S.clubs[2].xi = [fremder.id];
  aktualisiereSpielstand(S);
  const ids = S.clubs.flatMap((c) => c.pl.map((p) => p.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(S.clubs[5].pl.some((p) => p === eigener && p.id === eigener.id));
  assert.notEqual(fremder.id, eigener.id);
  assert.deepEqual(S.clubs[2].xi, [fremder.id]);
});
