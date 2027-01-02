/* Prüft Trainingslager, Mentor, einstudierte Standards, Trainingsmomente und den Tipp des Co-Trainers */
import test from "node:test";
import assert from "node:assert/strict";
import { EREIGNISSE, LAGER, TRAINING, TRAININGSMOMENTE } from "../src/datenbank/index.js";
import { einstudiert, standardwirkung, uebeStandards } from "../src/kern/einstudiert.js";
import { zieheEreignis } from "../src/kern/ereignisse.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { beginneMentor, mentorenpaar, mentorenwoche } from "../src/kern/mentor.js";
import { waehleTipp } from "../src/kern/tagesform.js";
import { fahreInsLager, lagerkosten, trainingDerWoche, waehleLager } from "../src/kern/trainingslager.js";
import { trainingsmoment } from "../src/kern/trainingsmomente.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";
import { trainiere } from "../src/kern/training.js";
import { werteVon } from "../src/kern/werte.js";

const spiel = () => {
  const S = neuesSpiel([{ n: "A", club: 5 }]);
  S.clubs[5].cash = 5000;
  return [S, S.hum[0], S.clubs[5]];
};

test("Das Trainingslager gibt es nur in der ersten Vorbereitungswoche, bezahlt wird bei der Abfahrt", () => {
  for (const ziel of Object.keys(LAGER.ziele))
    for (const punkt of Object.keys(LAGER.punkte)) {
      const [S, h, c] = spiel();
      S.vorb = 1;
      waehleLager(S, h, ziel, punkt);
      assert.equal(c.cash, 5000);
      const kosten = lagerkosten(S, h, ziel);
      assert.equal(fahreInsLager(S, h).length, 1);
      assert.equal(c.cash, 5000 - kosten);
      assert.equal(h.lager, undefined);
      assert.equal(h.lagerVon, ziel);
    }
  const [S, h, c] = spiel();
  S.vorb = 2;
  waehleLager(S, h, "harz");
  assert.equal(h.lager, undefined);
  S.vorb = 1;
  c.cash = 0;
  waehleLager(S, h, "harz");
  assert.equal(h.lager, undefined, "ohne Geld kein Bus");
});

test("Im Lager ersetzt der Schwerpunkt das Training der Woche, Einzeltraining läuft weiter", () => {
  for (const [punkt, { training }] of Object.entries(LAGER.punkte)) {
    const [S, h, c] = spiel();
    S.vorb = 1;
    Object.assign(c, { tr: "erholung", int: 1, serie: ["erholung", 5] });
    assert.equal(trainingDerWoche(S, h), "erholung");
    waehleLager(S, h, "sportheim", punkt);
    assert.ok(TRAINING[training]);
    assert.equal(trainingDerWoche(S, h), training);
    const p = c.pl.find((q) => q.pos === "A");
    Object.assign(p, { inj: 0, age: 20, tal: 5 });
    const vorher = werteVon(p)[0];
    c.einzel = [[p.id, "ab"]];
    assert.deepEqual(trainiere(c, training, { lager: true }), [], "keine harte Woche, keine Zerrung");
    assert.ok(werteVon(p)[0] > vorher);
    assert.equal(c.serie, undefined);
    assert.equal(c.woche.int, 0);
  }
  const [S, h, c] = spiel();
  S.vorb = 1;
  c.tr = "ball";
  waehleLager(S, h, "harz");
  c.cash = 0;
  assert.equal(trainingDerWoche(S, h), "ball", "ohne Geld wird zu Hause trainiert");
});

test("Ein Mentor bringt dem Jungen etwas bei, bis einer von beiden geht", () => {
  const [S, h, c] = spiel(),
    [alt, jung] = c.pl.filter((p) => p.pos === "M");
  Object.assign(alt, { age: 33, inj: 0 });
  Object.assign(jung, { age: 18, inj: 0 });
  beginneMentor(h, jung, alt);
  assert.equal(h.mentor, undefined, "umgekehrt geht es nicht");
  beginneMentor(h, alt, jung);
  const vorher = [...jung.we];
  for (let i = 0; i < 10; i++) mentorenwoche(S, h);
  assert.ok(jung.we.some((v, i) => v > vorher[i]));
  c.pl = c.pl.filter((p) => p !== alt);
  mentorenwoche(S, h);
  assert.equal(mentorenpaar(S, h), null);
  assert.equal(h.mentor, undefined);
});

test("Standards sitzen nach Übung besser und lassen ohne Übung nach", () => {
  const c = {},
    gegner = {};
  const neutral = standardwirkung(c, gegner);
  for (let i = 0; i < 6; i++) uebeStandards(c, 1);
  const geuebt = einstudiert(c);
  assert.ok(standardwirkung(c, gegner) > neutral);
  for (let i = 0; i < 6; i++) uebeStandards(c, 0);
  assert.ok(einstudiert(c) < geuebt);
});

test("Trainingsmomente passen zum Training der Woche, höchstens zwei je Spiel", () => {
  for (const t of ["schuss", "ball", "zwei", "standard", "lauf", "taktik", "erholung", "spiel"])
    for (const int of [-1, 0, 1])
      assert.ok(TRAININGSMOMENTE.momente.some(({ wenn }) => (!wenn.t || wenn.t.includes(t)) && (wenn.int ?? int) === int), `${t} ${int}`);
  const [S, , c] = spiel();
  c.int = 1;
  trainiere(c, "lauf", {});
  const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
    zeilen = [];
  for (let i = 0; i < 3000; i++) zeilen.push(trainingsmoment(m, 20));
  const da = zeilen.filter(Boolean);
  assert.equal(da.length, 2);
  for (const z of da) assert.ok(!/[{}]|undefined/.test(z.t + z.kurz.t), JSON.stringify(z));
});

test("Ohne Co-Trainer kein Tipp, mit ihm höchstens zwei Namen aus dem eigenen Kader", () => {
  const [, h, c] = spiel(),
    tag = Object.fromEntries(c.pl.map((p, i) => [p.id, [i / 5 - 2, 0]]));
  h.mit = {};
  assert.deepEqual(waehleTipp(h, c, tag), []);
  h.mit = { co: "klemmbrett" };
  for (let i = 0; i < 100; i++) {
    const tipp = waehleTipp(h, c, tag);
    assert.ok(tipp.length <= 2);
    for (const [id, art] of tipp) assert.ok(c.pl.some((p) => p.id === id) && ["gut", "schlecht"].includes(art));
  }
});

test("Ziele und Schwerpunkte füllen das Raster, der Schwerpunkt Nachwuchs hilft nur den Jungen", () => {
  assert.equal((Object.keys(LAGER.ziele).length + 1) % 2, 0);
  assert.equal(Object.keys(LAGER.punkte).length % 2, 0);
  const fortschritt = (punkt) => {
    const [S, h, c] = spiel(),
      p = c.pl.filter((q) => q.pos === "M");
    Object.assign(p[0], { age: 18, tal: 4, inj: 0 });
    Object.assign(p[1], { age: 28, tal: 4, inj: 0 });
    const vorher = p.slice(0, 2).map((q) => werteVon(q)[1]);
    S.vorb = 1;
    waehleLager(S, h, "ostsee", punkt);
    fahreInsLager(S, h);
    return p.slice(0, 2).map((q, i) => werteVon(q)[1] - vorher[i]);
  };
  const [jung, alt] = fortschritt("nachwuchs"),
    [jungSonst, altSonst] = fortschritt("geist");
  assert.ok(jung > 2 * jungSonst);
  assert.ok(Math.abs(alt - altSonst) < 0.01);
});

test("Nach dem Lager passt das Ereignis zu Ziel und Schwerpunkt", () => {
  const punkte = new Set();
  for (const punkt of Object.keys(LAGER.punkte))
    for (let n = 0; n < 40; n++) {
      const [S, h] = spiel();
      S.vorb = 1;
      waehleLager(S, h, "harz", punkt);
      fahreInsLager(S, h);
      zieheEreignis(S, h);
      const { wenn } = EREIGNISSE[h.ev.i];
      assert.ok(wenn.lager.includes("harz") && (!wenn.punkt || wenn.punkt === punkt));
      if (wenn.punkt) punkte.add(punkt);
      assert.equal(h.lagerPunkt, undefined);
    }
  assert.equal(punkte.size, Object.keys(LAGER.punkte).length);
});
