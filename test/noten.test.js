/* Prüft Tagesform und Schulnoten */
import test from "node:test";
import assert from "node:assert/strict";
import { NOTEN } from "../src/datenbank/index.js";
import { enthuelle, merkeStand } from "../src/kern/bank.js";
import { merkeKarte } from "../src/kern/karten.js";
import { bester, meldeAusfall, merkeNotenstand, notenblatt, noteVon, spielerDesSpiels, tagesform, vergibNoten, wuerfleTagesform, zeigeNoten } from "../src/kern/noten.js";
import { mannschaftswerte } from "../src/kern/spielberechnung.js";
import { merke } from "../src/kern/uebung.js";

const app = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { querySelector: (q) => (q === "#app" ? app : null), activeElement: null };
globalThis.scrollY = 0;
globalThis.scrollTo = () => {};
globalThis.setTimeout = () => 1;
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, anpfiff, naechsterSchritt, zeichneSpieltag } = await import("../src/bereiche/spieltag.js"),
  { ansicht: tabelle, aktionen: tabellenaktionen } = await import("../src/bereiche/tabelle.js"),
  { neueSaison, neuesSpiel, spieleHintergrund } = await import("../src/kern/liga.js"),
  { spielePokaleDurch } = await import("../src/kern/europa.js"),
  { beendeteSaison } = await import("../src/kern/archiv.js"),
  { saisonspiele } = await import("../src/kern/saisonspiele.js"),
  { entpackePartie, packePartie } = await import("../src/kern/unterbrechung.js");

function starte(manager = [{ n: "Anna", club: 0 }]) {
  zustand.spiel = neuesSpiel(manager);
  delete zustand.spiel.vorb;
  anpfiff();
  const P = zustand.partie;
  return { P, m: P.d[P.hg[0]], g: P.hg[0] };
}
const bis = (P, fertig) => {
  for (let i = 0; i < 4000 && !fertig(); i++) {
    P.pause = false;
    naechsterSchritt();
  }
};
const elf = () => {
  const { m } = starte(),
    x = m.s.find((q) => q.hu),
    p = x.c.pl.find((q) => q.id === x.xi[9]);
  for (const id of x.xi) x.dauer[id] = 90;
  x.tag = {};
  p.fit = 90;
  return { m, x, p };
};

test("Note: erst ab der 15. Minute, halbe Schritte, Szenen und Tagesform zählen", () => {
  const { x, p } = elf(),
    normal = noteVon(x, p, 0);
  assert.equal(normal, 3.5);
  x.dauer[p.id] = 14;
  assert.equal(noteVon(x, p, 0), null);
  x.dauer[p.id] = 90;
  merke(x, p, "tor");
  merke(x, p, "tor");
  assert.ok(noteVon(x, p, 0) <= 2);
  x.erl = [];
  merke(x, p, "rot");
  assert.ok(noteVon(x, p, 0) >= 5);
  x.erl = [];
  x.tag[p.id] = [0.8, 0];
  assert.ok(noteVon(x, p, 0) < normal);
  p.fit = 35;
  x.tag = {};
  assert.ok(noteVon(x, p, 0) > normal, "müde Beine");
});

test("Die Tagesform ist klein, im Schnitt null, bei Diven größer, und zählt auf dem Platz", () => {
  const wuerfe = (t) => Array.from({ length: 4000 }, () => wuerfleTagesform([{ id: 1, t }])[1][0]),
    breite = (w) => w.reduce((s, v) => s + Math.abs(v), 0) / w.length,
    normal = wuerfe("");
  assert.ok(Math.abs(normal.reduce((s, v) => s + v, 0) / 4000) < 0.05);
  assert.ok(Math.max(...normal) <= 1.6 && breite(wuerfe("diva")) > 1.2 * breite(normal));
  const { m, x } = elf(),
    y = m.s.find((q) => q !== x),
    vorher = mannschaftswerte(x, y).M;
  assert.equal(tagesform(x, { id: x.xi[6] }), 0);
  for (const id of x.xi) x.tag[id] = [0.9, 0];
  assert.ok(mannschaftswerte(x, y).M > vorher);
});

test("Noten verraten nichts, was noch nicht zu sehen war", () => {
  const { x, p } = elf();
  merkeNotenstand(x);
  merke(x, p, "tor");
  assert.equal(noteVon(x, p, 0), 3.5);
  zeigeNoten(x);
  assert.ok(noteVon(x, p, 0) < 3.5);
});

test("Statistik und Trainerbank zeigen die eigene Elf, vom Gegner nur den Besten", () => {
  const { P, m, g } = starte();
  zustand.nebenan = "statistik";
  zeichneSpieltag();
  assert.ok(app.innerHTML.includes(NOTEN.warten));
  bis(P, () => P.min >= 30 && !P.q.length);
  zeichneSpieltag();
  const zeilen = () => (app.innerHTML.match(/class="note /g) || []).length,
    x = m.s.find((q) => q.hu);
  assert.equal(zeilen(), notenblatt(x, 0).length + 1);
  aktionen.bench(x.ci);
  zeichneSpieltag();
  assert.match(app.innerHTML, /<i class="note [gr]?">\d(,5)?<\/i>/);
  aktionen.back();
  bis(P, () => P.end);
  assert.ok(P.lines.some((l) => l.t?.startsWith("Spieler des Spiels: ")));
  zeichneSpieltag();
  assert.match(app.innerHTML, /Spieler des Spiels/);
  const { p } = spielerDesSpiels(P.d[g]);
  aktionen.fin();
  const S = zustand.spiel;
  assert.equal(S.hum[0].bericht.held.n, p.n);
  const [spiel] = saisonspiele(S, 0).filter((q) => q.noten);
  assert.ok(spiel.noten.e.flat().filter(Boolean).length >= 9);
  Object.assign(zustand, { wettbewerb: "spiele", spieldetails: null });
  assert.ok(!tabelle().includes("spieldetails\">"));
  tabellenaktionen.spieldetails(spiel.name);
  assert.match(tabelle(), /class="spieldetails">[^]*Spieler des Spiels[^]*class="note /);
  /* Karten: eigene hinter dem Namen, die des Gegners darüber, alte Spiele haben keine */
  const seite = spiel.noten.e.findIndex(Boolean),
    [, name] = spiel.noten.e[seite][0],
    echte = spiel.noten.k;
  assert.equal(echte.length, 2);
  spiel.noten.k = [];
  spiel.noten.k[seite] = [[name, "gelb", 23], [name, "rot", 91]];
  spiel.noten.k[1 - seite] = [["X. Grob", "gelbrot", 60]];
  assert.match(tabelle(), /Karten beim Gegner: <span class="gesehen">X\. Grob <span class="karte gelbrot"[^>]*><\/span> <small>60\.</);
  assert.match(tabelle(), /class="karte gelb"[^>]*><\/span> <small>23\.<\/small> <span class="karte rot"[^>]*><\/span> <small>90\.\+1</);
  delete spiel.noten.k;
  assert.doesNotMatch(tabelle(), /class="karte/);
  spiel.noten.k = echte;
  tabellenaktionen.spieldetails(spiel.name);
  assert.equal(zustand.spieldetails, null);
  /* Auch in späteren Jahren */
  while (S.ligen[0].res.length < 34) for (const l of S.ligen) if (l.res.length < 34) spieleHintergrund(S, l);
  spielePokaleDurch(S);
  neueSaison(S);
  assert.equal(S.noten, undefined);
  assert.deepEqual(saisonspiele(beendeteSaison(S, 1), 0).find((q) => q.name === spiel.name).noten, spiel.noten);
  zustand.nebenan = "ticker";
});

test("Statistik am Spieltag zeigt Karten beider Mannschaften, aber nichts vor der Szene", () => {
  const { P, m } = starte(),
    x = m.s.find((q) => q.hu),
    y = m.s.find((q) => q !== x),
    seite = () => {
      zeichneSpieltag();
      return app.innerHTML;
    };
  zustand.nebenan = "statistik";
  bis(P, () => P.min >= 30 && !P.q.length);
  /* Zufällige Karten der ersten halben Stunde vergessen */
  for (const q of m.s) {
    Object.assign(q, { yel: [], wann: {} });
    for (const p of q.c.pl) delete p.red;
  }
  const [a, b] = [x, y].map((q) => q.c.pl.find((p) => q.xi.includes(p.id)));
  assert.doesNotMatch(seite(), /class="karte/);
  merkeStand(x);
  P.q = [{}];
  for (const [q, p] of [[x, a], [y, b]]) {
    q.yel.push(p.id);
    merkeKarte(q, p, 0, P.min);
  }
  assert.doesNotMatch(seite(), /class="karte/, "Szene läuft noch");
  enthuelle(x, { wen: a.id });
  assert.equal(seite().match(/class="karte gelb"/g).length, 1);
  P.q = [];
  assert.equal(seite().match(/class="karte gelb"/g).length, 2);
  assert.ok(app.innerHTML.includes(`<p>Karten, ${y.c.s}: <span class="gesehen">${b.n} `));
  zustand.nebenan = "ticker";
});

test("Im Duell steht bis zum Abpfiff nur der Beste jeder Mannschaft da", () => {
  const S = (zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }, { n: "Bert", club: 1 }]));
  delete S.vorb;
  /* Der Spielplan ist ausgelost, also treten die Manager zum Eröffnungsspiel gegeneinander an */
  S.ligen[0].fx[0][0].forEach((club, i) => (S.hum[i].club = club));
  anpfiff();
  const duell = zustand.partie;
  zustand.nebenan = "statistik";
  bis(duell, () => duell.min >= 30 && !duell.q.length);
  zeichneSpieltag();
  assert.equal(app.innerHTML.match(/class="note /g).length, 2);
  zustand.nebenan = "ticker";
});

test("Der Co-Trainer meldet einen Ausfall höchstens einmal je Spieler", () => {
  const { m, x, p } = elf(),
    S = zustand.spiel;
  S.hum[0].mit = { co: "klemmbrett" };
  x.tag[p.id] = [-1.5, -1];
  const i = m.s.indexOf(x),
    zeilen = [];
  m.g = [0, 0];
  for (let n = 0; n < 2000; n++) zeilen.push(...meldeAusfall(S, m, 50));
  assert.equal(zeilen.filter((z) => z.t.includes(p.n)).length, 1);
  assert.ok(zeilen.length <= 2 && zeilen[0].ci === x.ci && !/[{}]/.test(zeilen[0].t));
  x.gemeldet = [];
  m.s[1 - i].hu = true;
  for (let n = 0; n < 500; n++) assert.deepEqual(meldeAusfall(S, m, 50), []);
});

test("Spiele ohne Tagesform aus älteren Versionen laufen weiter und bekommen später Noten", () => {
  const { P } = starte();
  bis(P, () => P.min >= 40 && !P.q.length);
  const S = zustand.spiel;
  S.live = JSON.parse(JSON.stringify(packePartie(S, P)));
  for (const m of S.live.d) for (const x of m.s) for (const k of ["tag", "dauer", "gesehen", "gemeldet"]) delete x[k];
  const Q = (zustand.partie = entpackePartie(S)),
    m = Q.d[Q.hg[0]];
  assert.equal(spielerDesSpiels(m), null);
  bis(Q, () => Q.end);
  assert.ok(bester(notenblatt(m.s[0], 0)));
  vergibNoten(S, m);
  assert.ok(m.noten.spruch);
});
