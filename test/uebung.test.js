/* Prüft, dass Fähigkeiten durch Training, Spiele und Ereignisse besser werden, verkümmern und entstehen */
import test from "node:test";
import assert from "node:assert/strict";
import { EIGENSCHAFTEN, EREIGNISSE, TRAINING } from "../src/datenbank/index.js";
import { beantworte } from "../src/kern/ereignisse.js";
import { trefferfaktor } from "../src/kern/eigenschaften.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { grad } from "../src/kern/spieler.js";
import { aendereUebung, lerneFaehigkeit, uebeFaehigkeiten, verarbeiteErlebnisse } from "../src/kern/uebung.js";
import { trainiere, trainiereVorDemSpiel } from "../src/kern/training.js";
import { schliesseSpieltagAb } from "../src/kern/woche.js";

globalThis.document ??= { querySelector: () => null };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { ansicht: buero } = await import("../src/bereiche/buero.js"),
  { ansicht: team } = await import("../src/bereiche/team.js");

const spieler = (t, ks, pos = "S") => ({ id: 1, n: "K. Test", pos, age: 27, t, ks, inj: 0 });
/** Ein Kader, in dem nur dieser eine etwas kann oder lernt. */
const kader = (p) => ({ pl: [p] });

test("Jedes Training passt zu Fähigkeiten, jede Fähigkeit hat Meldungen", () => {
  for (const k of Object.keys(TRAINING))
    assert.ok(Object.values(EIGENSCHAFTEN).some((e) => e.training === k), k);
  assert.equal(Object.keys(TRAINING).length % 2, 0);
  for (const [k, e] of Object.entries(EIGENSCHAFTEN)) {
    assert.ok(!e.training || TRAINING[e.training], k);
    for (const t of [e.neu, e.weg]) assert.equal(t.split("{n}").length, 2, `${k}: ${t}`);
  }
});

test("Passendes Training baut auf, ohne Training verkümmert die Fähigkeit und geht verloren", () => {
  const p = spieler("frei", 50);
  uebeFaehigkeiten(kader(p), "standard");
  assert.ok(p.ks > 50);
  p.ks = 50;
  const news = [];
  let wochen = 0;
  while (p.t && wochen < 99) {
    news.push(...uebeFaehigkeiten(kader(p), "lauf"));
    wochen++;
  }
  assert.ok(wochen > 25 && wochen < 45, `${wochen} Wochen`);
  assert.equal(p.ks, undefined);
  assert.equal(news.length, 2, "Erst eine Warnung, dann die Meldung");
  assert.match(news[0], /lässt nach/);
});

test("Schwierige Fähigkeiten gewöhnt das Training ab, Charaktersache bleibt", () => {
  for (const [t, training] of [["tod", "schuss"], ["glas", "erholung"], ["heiss", "zwei"], ["fliege", "standard"]]) {
    const p = spieler(t, 60);
    uebeFaehigkeiten(kader(p), training);
    assert.ok(p.ks < 60, t);
    for (let i = 0; i < 60; i++) uebeFaehigkeiten(kader(p), "taktik");
    assert.equal(p.ks, 60, t);
  }
  for (const t of ["diva", "joker", "stein"]) {
    const p = spieler(t);
    for (const k of Object.keys(TRAINING)) uebeFaehigkeiten(kader(p), k);
    assert.deepEqual([p.t, p.ks], [t, undefined]);
  }
});

test("Freistoßgott: Treffer helfen, Fehlschüsse kosten ihn am Ende die Fähigkeit", () => {
  const p = spieler("frei", 60),
    x = { c: kader(p), xi: [1], sl: ["S"], played: new Set([1]), erl: [[1, "freitor"]] };
  verarbeiteErlebnisse(x, 0, 1);
  assert.ok(p.ks > 60);
  x.erl = Array.from({ length: 20 }, () => [1, "freidaneben"]);
  const news = verarbeiteErlebnisse(x, 0, 1);
  assert.equal(p.t, "");
  assert.ok(news.length >= 1);
  assert.deepEqual(x.erl, [], "Jedes Erlebnis zählt nur einmal");
});

test("Durch Training entsteht selten eine passende Fähigkeit", () => {
  let neu = 0;
  for (let i = 0; i < 20000; i++) {
    const p = spieler("", undefined, "AMS"[i % 3]);
    uebeFaehigkeiten(kader(p), "standard");
    if (!p.t) continue;
    neu++;
    assert.equal(EIGENSCHAFTEN[p.t].training, "standard");
    assert.ok(EIGENSCHAFTEN[p.t].positionen.includes(p.pos) && !EIGENSCHAFTEN[p.t].macke);
  }
  assert.ok(neu > 120 && neu < 290, `${neu}`);
  const voll = { pl: [spieler(""), spieler("diva"), spieler("diva"), spieler("diva")] };
  for (let i = 0; i < 2000; i++) uebeFaehigkeiten(voll, "standard");
  assert.equal(voll.pl[0].t, "", "In einem Kader voller Könner kommt nichts dazu");
});

test("Je besser die Fähigkeit sitzt, desto stärker wirkt sie", () => {
  const f = (t, ks, art) => trefferfaktor(art, spieler(t, ks), {}, null);
  for (const [t, art] of [["frei", "frei"], ["kopf", "kopf"], ["knips", "schuss"], ["turbo", "konter"], ["eis", "elfer"]])
    assert.ok(f(t, 100, art) > f(t, 60, art) && f(t, 60, art) > f(t, 5, art) && f(t, 5, art) > f("", 0, art), t);
  assert.equal(grad(spieler("frei")), 1, "Ältere Spielstände: normal ausgeprägt");
});

test("Neue Trainings gelten genau ein Spiel, Zweikampf nimmt dem Gegner Chancen", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    c = S.clubs[0];
  S.vorb = 0;
  const woche = (t) => {
    c.tr = t;
    S.europawoche = false;
    trainiereVorDemSpiel(S);
    const boni = [c.schuss, c.std, c.zwk, c.pen];
    schliesseSpieltagAb(S, starteSpieltag(S));
    S.europawoche = false;
    assert.deepEqual([c.schuss, c.std, c.zwk, c.pen], [0, 0, 0, 0], "Nach dem Abpfiff ist alles vorbei");
    return boni;
  };
  assert.deepEqual(woche("standard"), [0, 1, 0, 0], "Schon im ersten Spiel nach dem Training");
  assert.deepEqual(woche("zwei"), [0, 0, 1, 0]);
  assert.deepEqual(woche("schuss"), [1, 0, 0, 0]);
  assert.deepEqual(woche("elf"), [0, 0, 0, 1]);
  const chancen = (zwk) => {
    let n = 0;
    for (let i = 0; i < 400; i++) {
      for (const v of S.clubs.slice(0, 54)) for (const p of v.pl) Object.assign(p, { inj: 0, sus: 0, red: 0, fit: 90, t: "" });
      const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu));
      c.zwk = zwk;
      c.std = c.schuss = 0;
      for (let min = 1; min <= 90; min++) spieleMinute(S, m, min);
      n += m.s.find((x) => !x.hu).shots;
    }
    return n;
  };
  assert.ok(chancen(1) < chancen(0));
});

test("Lauftraining macht fit und kostet etwas Form, Erholung hilft den Beinen, Balltraining der Form", () => {
  const nach = (t, kraft) => {
    const c = { tac: { f: "4-4-2" }, pl: [{ s: 5, age: 28, fit: 60, form: 0 }] };
    trainiere(c, t, kraft);
    return [c.pl[0].fit, c.pl[0].form];
  };
  assert.deepEqual(nach("lauf"), [69, -0.2]);
  assert.deepEqual(nach("lauf", 0.5), [64.5, -0.1]);
  assert.deepEqual(nach("erholung"), [65, 0]);
  assert.deepEqual(nach("ball"), [60, 0.3]);
});

test("In der Pokalwoche wirkt das Training halb, und nichts rostet", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    c = S.clubs[0],
    p = c.pl[5],
    lerne = (kraft) => {
      Object.assign(p, { t: "frei", ks: 50, inj: 0, fit: 50, form: 0 });
      trainiere(c, "standard", kraft);
      uebeFaehigkeiten(c, "standard", kraft);
      return [c.std, p.ks - 50];
    };
  assert.deepEqual(lerne(1), [1, 10]);
  assert.deepEqual(lerne(0.5), [0.5, 5]);
  p.ks = 50;
  uebeFaehigkeiten(c, "lauf", 0.5);
  assert.equal(p.ks, 50);
  uebeFaehigkeiten(c, "lauf");
  assert.ok(p.ks < 50);
});

test("Ereignisse können Fähigkeiten geben, nehmen und verändern", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    [h] = S.hum,
    p = S.clubs[h.club].pl.find((q) => q.pos === "S"),
    klopfe = (i) => (h.ev = { i, p: p.id, q: p.id, n: { p: p.n }, done: null }),
    gab = new Set();
  EREIGNISSE.forEach((e, i) =>
    e.antworten.forEach((a, nr) => {
      for (const w of [a.wirkung, ...(a.faelle || []).map((f) => f.wirkung)].map((x) => x?.p).filter(Boolean)) {
        if (w.neu) assert.ok(e.wenn.spieler.ohne && [...e.wenn.spieler.pos].every((x) => EIGENSCHAFTEN[w.neu].positionen.includes(x)), e.text);
        if (w.weg || w.ks) assert.ok(e.wenn.spieler.t && (!w.weg || w.weg === e.wenn.spieler.t), e.text);
      }
      if (!a.faelle?.some((f) => f.wirkung?.p?.neu === "knips")) return;
      for (let n = 0; n < 60; n++) {
        Object.assign(p, { t: "", ks: undefined });
        klopfe(i);
        beantworte(S, h, nr + 1);
        gab.add(p.t);
      }
    }),
  );
  assert.deepEqual([...gab].sort(), ["", "knips"]);
});

test("Büro und Team zeigen, wie ausgeprägt eine Fähigkeit ist und wer mit übt", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    c = S.clubs[0],
    [a, b] = c.pl.filter((p) => p.pos === "S");
  for (const p of c.pl) p.t = "";
  Object.assign(a, { t: "knips", ks: 62 });
  Object.assign(b, { t: "tod", ks: 20 });
  Object.assign(zustand, { spiel: S, partie: null, markiert: null });
  c.tr = "schuss";
  assert.match(buero(), /Wird besser:<\/span>.*Knipser.*62 %.*Gewöhnt sich ab:<\/span>.*Chancentod.*20 %/s);
  c.tr = "lauf";
  assert.doesNotMatch(buero(), /Wird besser|Gewöhnt sich ab/);
  zustand.markiert = a.id;
  assert.match(team(), /Knipser: .*Torschuss.*macht ihn besser/s);
  zustand.markiert = null;
  assert.equal(lerneFaehigkeit(a, "frei"), "", "Wer schon etwas kann, lernt nichts dazu");
  assert.deepEqual(aendereUebung(spieler("diva"), -50), []);
});
