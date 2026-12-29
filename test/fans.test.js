/* Prüft Erwartungen, Stufen, Heimspielwirkung, Publikumsliebling und die Anzeige ohne Prozent */
import test from "node:test";
import assert from "node:assert/strict";
import { FANS, SPIELTEXTE, VORSTAND } from "../src/datenbank/index.js";
import {
  SCHLUSSPHASE,
  bewerteErgebnis,
  erwartung,
  erwartungstext,
  fanstufe,
  feiereLiebling,
  heimwirkung,
  liebling,
  trauereUmLiebling,
  waehleLiebling,
} from "../src/kern/fans.js";
import { berechneTabelle, neueSaison, neuesSpiel, spieleHintergrund } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { fuerSpeicher } from "../src/oberflaeche/zustand.js";
import { praesident, vorstandsstufe } from "../src/kern/vorstand.js";
import { schliesseSpieltagAb } from "../src/kern/woche.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  buero = await import("../src/bereiche/buero.js");

const spiel = (...clubs) => {
  const S = neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
  S.vorb = 0;
  return S;
};

test("Erwartet wird nach Stärke, Heimrecht und Tabelle", () => {
  const S = spiel(0),
    e = (i, o, wo) => erwartung(S, i, o, wo);
  assert.ok(e(0, 17, 1) > 0.5 && e(17, 0, -1) < -0.5);
  assert.ok(e(0, 17, 1) > e(0, 17, -1));
  assert.ok(Math.abs(e(0, 17, 0) + e(17, 0, 0)) < 1e-9);
  assert.equal(erwartungstext(e(0, 17, 1)), FANS.erwartung.sieg);
  assert.equal(erwartungstext(e(17, 0, -1)), FANS.erwartung.punkt);
  /* Zwei Gegner gleicher Stärke: Gegen den höher Platzierten wird weniger erwartet */
  const l = S.ligen[0];
  while (l.res.length < 10) spieleHintergrund(S, l);
  S.rd = 10;
  const t = berechneTabelle(S, l).map((z) => z.i).filter((i) => i !== 0),
    [oben, unten] = [t[0], t.at(-1)];
  for (const i of [oben, unten]) S.clubs[i].pl.forEach((p) => (p.s = 5));
  assert.ok(e(0, oben, 1) < e(0, unten, 1));
});

test("Ein Sieg gegen einen Großen zählt mehr, eine Pleite gegen einen Kleinen tut mehr weh", () => {
  const wert = (...a) => {
    const c = { fan: 50 };
    bewerteErgebnis(c, ...a);
    return c.fan - 50;
  };
  assert.ok(wert(1, -0.8) > wert(1, 0) && wert(1, 0) > wert(1, 0.8) && wert(1, 1) > 0);
  assert.ok(wert(-1, 0.8) < wert(-1, 0) && wert(-1, 0) < wert(-1, -0.8) && wert(-1, -1) < 0);
  assert.ok(wert(0, 0.8) < 0 && wert(0, -0.8) > 0);
  assert.equal(wert(3, 0) - wert(1, 0), 2);
  assert.equal(wert(1, 0, { serie: 3 }) - wert(1, 0, { serie: 2 }), 1);
});

test("Stufen ändern Heimspiele, in der Schlussphase stärker, normale Stimmung ändert nichts", () => {
  assert.deepEqual([0, 14, 15, 34, 35, 54, 55, 87, 88, 100].map((fan) => fanstufe({ fan })), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual([5, 24, 25, 50, 70, 100].map((board) => vorstandsstufe({ board })), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([FANS.stufen.length, VORSTAND.stufen.length], [5, 6]);
  const w = (fan, min) => heimwirkung({ fan }, min);
  assert.ok(w(90, 80) > w(90, 10) && w(90, 10) > 1);
  assert.ok(w(5, 80) < w(20, 80) && w(20, 80) < w(20, 10) && w(20, 10) < 1);
  assert.deepEqual([w(40, 80), w(60, 80)], [1, 1]);
});

test("Zur Schlussphase meldet der Ticker Hexenkessel oder Pfiffe, nur zu Hause", () => {
  for (const [fan, art] of [
    [90, "hexenkessel"],
    [20, "pfiffe"],
    [60, null],
  ]) {
    const S = spiel(0);
    S.clubs[0].fan = fan;
    for (const rd of [S.ligen[0].fx.findIndex((t) => t.some(([h]) => h === 0)), S.ligen[0].fx.findIndex((t) => t.some(([, a]) => a === 0))]) {
      S.rd = rd;
      const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
        daheim = !!m.s[0].hu,
        zeilen = spieleMinute(S, m, SCHLUSSPHASE).filter((z) => ["Hexenkessel!", "Pfiffe im Stadion"].includes(z.kurz?.t));
      assert.equal(zeilen.length, daheim && art ? 1 : 0);
    }
  }
  assert.ok(SPIELTEXTE.hexenkessel.length >= 3 && SPIELTEXTE.pfiffe.length >= 3);
});

test("Publikumsliebling: Wahl nach dem 5. Spieltag, Freude, Bank, Verkauf und neue Wahl", () => {
  const S = spiel(0),
    c = S.clubs[0];
  for (const p of c.pl) p.t = "";
  assert.deepEqual(waehleLiebling(c, 4), []);
  c.pl[9].g = 9;
  assert.match(waehleLiebling(c, 5)[0], new RegExp(c.pl[9].n));
  const p = liebling(c);
  assert.equal(p, c.pl[9]);
  c.pl[10].g = 30;
  assert.deepEqual(waehleLiebling(c, 6), [], "Mitten in der Saison bleibt es dabei");
  c.fan = 50;
  feiereLiebling(c, new Set([p.id]), null);
  assert.equal(c.fan, 51);
  feiereLiebling(c, new Set(), p.id);
  assert.equal(c.fan, 51, "Verletzt oder gesperrt nimmt ihm keiner übel");
  feiereLiebling(c, new Set(), null);
  assert.equal(c.fan, 50);
  assert.equal(trauereUmLiebling(c, c.pl[3]).length, 0);
  assert.equal(trauereUmLiebling(c, p).length, 1);
  assert.equal(c.fan, 40);
  assert.equal(liebling(c), undefined);
  c.pl.splice(9, 1);
  assert.deepEqual(waehleLiebling(c, 10), [], "Erst einmal wird getrauert");
  assert.equal(waehleLiebling(c, 22).length, 1);
  for (const [k, setze] of Object.entries({ stein: (q) => (q.t = "stein"), eigen: (q) => (q.eigen = 1) })) {
    for (const q of c.pl) Object.assign(q, { g: 0, t: "", s: 5 }), delete q.eigen;
    delete c.lieb;
    setze(c.pl[4]);
    assert.equal(waehleLiebling(c, 5)[0], FANS.gewaehlt[k].replace("{n}", c.pl[4].n));
  }
});

test("Büro zeigt Stufen und Gründe, aber keine Prozente für Fans und Vorstand", () => {
  const S = (zustand.spiel = spiel(0)),
    c = S.clubs[0];
  c.price = 25;
  schliesseSpieltagAb(S, starteSpieltag(S));
  S.phase = "office";
  S.europawoche = false;
  for (const [fan, board] of [
    [5, 5],
    [50, 30],
    [95, 95],
  ]) {
    Object.assign(c, { fan, board });
    const kasten = () => buero.ansicht().split("<h2>Stimmung</h2>")[1].split("<h2>")[0];
    zustand.laune = null;
    const zu = kasten();
    assert.ok(zu.includes(FANS.stufen[fanstufe(c)].name) && zu.includes(VORSTAND.stufen[vorstandsstufe(c)].name));
    assert.ok(!zu.includes("Karten zu teuer"), "Einzelheiten erst nach dem Antippen");
    const texte = ["vorstand", "fans"].map((v) => {
      buero.aktionen.laune(v);
      return kasten();
    });
    assert.ok(texte[0].includes(praesident(0).name) && texte[1].includes("Karten zu teuer"));
    for (const t of [zu, ...texte]) assert.doesNotMatch(t, /%|undefined|NaN/);
    assert.equal(buero.ansicht().includes("Koffer gepackt:</span>"), board === 5, "Gefahr steht oben");
  }
  assert.ok(JSON.stringify(fuerSpeicher(S)));
  neueSaison(S);
  assert.ok(!S.clubs[S.hum[0].club].gruende || !S.clubs[S.hum[0].club].gruende.fan);
});
