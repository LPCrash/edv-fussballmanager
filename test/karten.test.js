/* Prüft Karten und Sperren je Wettbewerb, Platzpfeile und die Form nach Verletzungen */
import test from "node:test";
import assert from "node:assert/strict";
import { KURZTEXTE, MITARBEITER, SPIELTEXTE } from "../src/datenbank/index.js";
import { besteElf, ergaenzeElf } from "../src/kern/aufstellung.js";
import { naechstesKonto, pruefeEuropawoche, spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { SPERREN, gelbeVon, kartenIm, kontoVon, merkeKarte, sperreVon, verbucheKarten, waehleVergehen } from "../src/kern/karten.js";
import { berechneTabelle, neueSaison, neuesSpiel, platzwechsel, spieleHintergrund } from "../src/kern/liga.js";
import { bankspieler, neuePartie, spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { entpackePartie, packePartie } from "../src/kern/unterbrechung.js";
import { naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";

const spiel = () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  return S;
};

/** Spielt Ligaspieltage ohne Verletzungen und Karten, bis der Verein im DAU-Pokal dran ist. Die 1. Runde liegt vor dem 1. Spieltag. */
function bisZumPokal(S) {
  pruefeEuropawoche(S);
  while (!S.europawoche) schliesseSpieltagAb(S, starteSpieltag(S));
  S.phase = "office";
}

test("Kartenliste eines Spiels: nach Minuten, bei Gelb-Rot ohne die erste Gelbe", () => {
  const [a, b, c, d] = [{ id: 1, n: "A" }, { id: 2, n: "B", red: "gelbrot" }, { id: 3, n: "C", red: "foul" }, { id: 4, n: "D" }],
    x = { c: { pl: [a, b, c, d] }, yel: [1, 2, 3], off: [2, 3, 4] };
  merkeKarte(x, a, 0, 70);
  merkeKarte(x, b, 0, 10);
  merkeKarte(x, b, 1, 50);
  merkeKarte(x, c, 0, 20);
  merkeKarte(x, c, 1, 60);
  assert.deepEqual(kartenIm(x), [["C", "gelb", 20], ["B", "gelbrot", 50], ["C", "rot", 60], ["A", "gelb", 70]]);
  /* Vor der 50. Minute ist von Gelb-Rot noch nichts zu sehen, nur die erste Gelbe */
  assert.deepEqual(kartenIm(x, 50), [["B", "gelb", 10], ["C", "gelb", 20]]);
  /* Spiele, die vor 0.2.16.5 begonnen haben, kennen keine Minuten */
  delete x.wann;
  assert.ok(kartenIm(x).length === 4 && kartenIm(x).every((k) => k[2] === null));
});

test("Echte Spieltage merken sich zu jeder Karte die Minute", () => {
  const S = spiel();
  let karten = 0,
    eigene = 0;
  for (let t = 0; t < 5; t++) {
    const d = starteSpieltag(S);
    for (let min = 1; min <= 92; min++) for (const m of d) spieleMinute(S, m, min);
    const liste = d.flatMap((m) => m.s.flatMap((x) => kartenIm(x)));
    assert.ok(liste.every(([, , min]) => min >= 1 && min <= 92));
    karten += liste.length;
    eigene += d.filter((m) => m.s.some((x) => x.hu)).flatMap((m) => m.s.flatMap((x) => kartenIm(x))).length;
    schliesseSpieltagAb(S, d);
    S.phase = "office";
  }
  assert.ok(karten > 0);
  const gemerkt = Object.values(S.noten).flatMap((q) => q.k);
  assert.equal(gemerkt.flat().length, eigene, "alle Karten der eigenen Spiele sind gespeichert");
});

test("Jeder Wettbewerb hat sein eigenes Konto", () => {
  assert.deepEqual(["d1", "d3", "P", "L", "C", "U", "test"].map(kontoVon), ["L", "L", "P", "E", "E", "E", "L"]);
  for (const [konto, grenze] of [["L", 5], ["P", 2], ["E", 3]]) {
    const p = { [{ L: "yel", P: "yelP", E: "yelE" }[konto]]: grenze - 1 };
    verbucheKarten(p, konto);
    assert.equal(sperreVon(p, konto), 0);
    p[{ L: "yel", P: "yelP", E: "yelE" }[konto]]++;
    verbucheKarten(p, konto);
    assert.deepEqual([gelbeVon(p, konto), sperreVon(p, konto)], [0, 1]);
    for (const andere of ["L", "P", "E"].filter((k) => k !== konto)) {
      verbucheKarten(p, andere);
      assert.equal(sperreVon(p, andere), 0);
    }
    assert.equal(sperreVon(p, konto), 1, "Andere Wettbewerbe sitzen die Sperre nicht ab");
    verbucheKarten(p, konto);
    assert.equal(sperreVon(p, konto), 0);
  }
});

test("Rot sperrt je nach Vergehen, eine Tätlichkeit ist selten", () => {
  for (const [grund, n] of Object.entries({ gelbrot: 1, notbremse: 2, foul: 3, taetlich: 4 })) {
    const p = { red: grund, yelP: 2 };
    verbucheKarten(p, "P");
    assert.deepEqual([p.susP, p.yelP, p.red, p.sus], [n, 1, undefined, undefined]);
    assert.ok(SPIELTEXTE["rot" + grund].length && KURZTEXTE.ereignisse["rot" + grund]);
  }
  const n = { notbremse: 0, foul: 0, taetlich: 0 };
  for (let i = 0; i < 4000; i++) n[waehleVergehen({ pos: "A" })]++;
  assert.ok(n.taetlich > 200 && n.taetlich < 1000 && n.taetlich < n.foul && n.taetlich < n.notbremse);
});

test("Wer in der Liga gesperrt ist, darf im Pokal spielen und umgekehrt", () => {
  const S = spiel(),
    c = S.clubs[0],
    [liga, pokal] = besteElf(c).slice(3, 5).map((id) => c.pl.find((p) => p.id === id));
  liga.sus = 1;
  pokal.susP = 1;
  assert.ok(!besteElf(c).includes(liga.id) && besteElf(c).includes(pokal.id));
  assert.ok(besteElf(c, "P").includes(liga.id) && !besteElf(c, "P").includes(pokal.id));
  c.xi = besteElf(c, "P");
  ergaenzeElf(c, "P");
  assert.ok(c.xi.includes(liga.id));
  const x = neuePartie(S, "P", 0, 1).s[0];
  assert.ok(x.xi.includes(liga.id) && ![...x.xi, ...bankspieler(x).map((p) => p.id)].includes(pokal.id));
});

test("Eine Pokalwoche verbucht nur das Konto des Pokals", () => {
  const S = spiel();
  bisZumPokal(S);
  assert.equal(naechstesKonto(S, 0), "P");
  const d = spieleDurch(S, starteEuropa(S)),
    [a, b] = S.clubs[0].pl;
  delete a.red;
  Object.assign(a, { sus: 2, yel: 3, susP: 1, yelP: 0, inj: 0 });
  Object.assign(b, { sus: 0, yel: 4, susP: 0, yelP: 1, red: "foul", inj: 0 });
  schliesseEuropawocheAb(S, d);
  assert.deepEqual([a.sus, a.yel, a.susP], [2, 3, 0]);
  assert.deepEqual([b.sus, b.yel, b.susP, b.yelP], [0, 4, 3, 1]);
  assert.equal(naechstesKonto(S, 0), "L");
});

test("Karten im Spiel landen auf dem richtigen Konto, jeder Platzverweis hat einen Grund", () => {
  const gruende = new Set();
  for (let n = 0; n < 60 || gruende.size < 4; n++) {
    assert.ok(n < 400, [...gruende].join());
    const S = n % 20 ? spiel.S : (spiel.S = spiel());
    for (const c of S.clubs) for (const p of c.pl) Object.assign(p, { yel: 0, yelP: 0, sus: 0, inj: 0, fit: 100 }), delete p.red;
    const m = neuePartie(S, "P", 0, 1);
    for (const x of m.s) x.tac.ein = 1;
    const zeilen = [];
    for (let min = 1; min <= 90; min++) zeilen.push(...spieleMinute(S, m, min));
    for (const x of m.s)
      for (const p of x.c.pl) {
        assert.equal(p.yel, 0);
        /* Nach Gelb-Rot zählt nur die Sperre, nach glatt Rot auch eine Gelbe davor */
        assert.equal(p.yelP, +(x.yel.includes(p.id) && p.red !== "gelbrot"));
        if (!p.red) continue;
        assert.ok(SPERREN[p.red]);
        assert.ok(p.red !== "gelbrot" || x.yel.includes(p.id));
        gruende.add(p.red);
      }
  }
});

test("Gelb-Rot: vom Platz, ein Spiel Pause, Gelbe davor bleiben stehen", () => {
  let gesehen = 0;
  for (const [wb, konto, gelb, sperre, vorher] of [["d1", "L", "yel", "sus", 4], ["P", "P", "yelP", "susP", 1], ["U", "E", "yelE", "susE", 2]]) {
    const S = spiel();
    for (let n = 0, hier = 0; hier < 4; n++) {
      assert.ok(n < 400);
      for (const c of S.clubs.slice(0, 2)) for (const p of c.pl) Object.assign(p, { [gelb]: vorher, [sperre]: 0, inj: 0, fit: 100 }), delete p.red;
      const m = neuePartie(S, wb, 0, 1);
      for (const x of m.s) x.tac.ein = 1;
      const zeilen = [];
      for (let min = 1; min <= 90; min++) zeilen.push(...spieleMinute(S, m, min).map((l) => ({ ...l, min })));
      for (const x of m.s)
        for (const p of x.c.pl.filter((q) => q.red === "gelbrot")) {
          hier++;
          gesehen++;
          assert.ok(!x.xi.includes(p.id) && !bankspieler(x).includes(p), "Er kommt nicht zurück");
          const von = (art) => zeilen.filter((l) => l.kurz && JSON.stringify(l.kurz).includes(p.n) && JSON.stringify(l.kurz).includes(art));
          assert.ok(von("Gelb ").length === 1 && von("GELB-ROT").length === 1, "Erst Gelb, dann Gelb-Rot");
          assert.ok(von("Gelb ")[0].min <= von("GELB-ROT")[0].min);
          assert.equal(gelbeVon(p, konto), vorher);
          verbucheKarten(p, konto);
          assert.deepEqual([gelbeVon(p, konto), sperreVon(p, konto)], [vorher, 1], "Keine zweite Sperre wegen der Gelben");
          assert.ok(!besteElf(x.c, konto).includes(p.id));
          verbucheKarten(p, konto);
          assert.equal(sperreVon(p, konto), 0, "Nach einem Spiel wieder dabei");
        }
    }
  }
  assert.ok(gesehen >= 12);
});

test("Unterbrochene Pokalspiele aus 0.2.11.1 laufen mit dem richtigen Konto weiter", () => {
  const S = spiel();
  bisZumPokal(S);
  const d = starteEuropa(S);
  for (const m of d) for (const x of m.s) delete x.konto;
  S.live = packePartie(S, { d, q: [], leer: {} });
  const P = entpackePartie(JSON.parse(JSON.stringify(S)));
  assert.ok(P.d.every((m) => m.s.every((x) => x.konto === "P")));
});

test("Im Sommer verfallen Gelbe und Gelbsperren, Rotsperren gelten weiter", () => {
  const S = spiel(),
    [p, q, alt] = S.clubs[0].pl.filter((x) => x.age < 30);
  /* p: Rot im Pokal und in Europa, Gelbsperre in der Liga. q: Rot am letzten Spieltag. */
  Object.assign(p, { yel: 5, yelP: 1, yelE: 2, red: "foul", inj: 3, ausfall: 2, praxis: 2 });
  verbucheKarten(p, "P");
  p.red = "gelbrot";
  verbucheKarten(p, "E");
  verbucheKarten(p, "L");
  assert.deepEqual([p.sus, p.susP, p.susE], [1, 3, 1]);
  /* alt: angebrochene Rotsperre aus einem Spielstand bis 0.2.11.1 */
  Object.assign(alt, { sus: 2, yel: 3 });
  for (const l of S.ligen) while (l.res.length < 34) spieleHintergrund(S, l);
  q.red = "notbremse";
  verbucheKarten(q, "L");
  neueSaison(S);
  for (const x of [p, q, alt]) assert.deepEqual(["L", "P", "E"].map((k) => gelbeVon(x, k)), [0, 0, 0]);
  assert.deepEqual(["L", "P", "E"].map((k) => sperreVon(p, k)), [0, 3, 1]);
  assert.deepEqual([q.sus, alt.sus], [2, 2]);
  assert.ok(!S.clubs[0].xi.includes(q.id), "Fehlt auch in der neuen besten Elf");
  assert.ok(!("ausfall" in p) && !("praxis" in p));
  /* Die Vorbereitung sitzt nichts ab, erst der 1. Spieltag */
  while (S.vorb) {
    spieleVorbereitungswoche(S);
    naechsteVorbereitungswoche(S);
  }
  assert.equal(q.sus, 2);
  assert.ok(S.europawoche);
  S.europawoche = false;
  schliesseSpieltagAb(S, starteSpieltag(S));
  assert.equal(q.sus, 1);
  schliesseSpieltagAb(S, starteSpieltag(S));
  assert.ok(!q.sus && !("rotL" in q));
});

test("Platzwechsel gelten gegenüber dem Spieltag davor", () => {
  const S = spiel(),
    l = S.ligen[0];
  for (let k = 0; k < 6; k++) spieleHintergrund(S, l);
  assert.equal(platzwechsel(S, l, 0), null);
  assert.equal(platzwechsel(S, l, 1), null);
  for (let tag = 2; tag <= 6; tag++) {
    const platz = (t, i) => berechneTabelle(S, l, t).findIndex((z) => z.i === i),
      w = platzwechsel(S, l, tag);
    for (const i of l.cl) assert.equal(w.get(i), platz(tag - 1, i) - platz(tag, i));
    assert.equal([...w.values()].reduce((a, b) => a + b, 0), 0);
  }
});

/** Durchschnittliche Form und Fitness gleich nach der Rückkehr und die Meldungen für den Physio. */
function rueckkehr(wochen, physio) {
  const S = spiel(),
    [h] = S.hum,
    c = S.clubs[0],
    p = c.pl[8];
  h.mit = physio ? { physio } : {};
  let form = 0,
    fit = 0,
    gemeldet = 0;
  const N = 40;
  for (let n = 0; n < N; n++) {
    S.rd = 0;
    c.board = 60;
    for (const l of S.ligen) l.res.length = 0;
    for (const q of c.pl) Object.assign(q, { inj: 0, form: 0 });
    Object.assign(p, { inj: 1, ausfall: wochen - 1, form: 0, fit: 100 });
    schliesseSpieltagAb(S, starteSpieltag(S));
    assert.ok(!p.inj && !("ausfall" in p));
    form += p.form / N;
    fit += p.fit / N;
    gemeldet += h.kabine.texte.some((t) => t.startsWith(p.n + " ist wieder fit, "));
  }
  assert.equal(gemeldet, N);
  return { form, fit };
}

test("Je länger die Verletzung, desto schlechter die Form, ein Physio mildert das", () => {
  const eins = rueckkehr(1),
    drei = rueckkehr(3),
    fuenf = rueckkehr(5),
    gut = rueckkehr(5, MITARBEITER.personen.find((p) => p.posten === "physio" && p.koennen === 3).id);
  assert.ok(eins.form > -0.8 && drei.form < -1.1 && fuenf.form < -2, JSON.stringify([eins, drei, fuenf]));
  for (const [wer, fit] of [[eins, 95], [drei, 85], [fuenf, 65]]) assert.ok(Math.abs(wer.fit - fit) < 0.01, `${wer.fit}`);
  assert.ok(gut.form > fuenf.form + 0.45 && gut.fit > fuenf.fit + 8, JSON.stringify(gut));
});
