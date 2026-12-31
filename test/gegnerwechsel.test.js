/* Prüft, dass der Ticker zeigt, wer beim Computergegner für einen Verletzten kommt und wen er sonst noch wechselt */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";
import { bankspieler, spieleMinute, starteSpieltag, wechsleAutomatisch } from "../src/kern/spielberechnung.js";
import { spielerVon } from "../src/kern/spieler.js";

globalThis.document = { querySelector: () => null };
const { berechneMinute, zeigeZeile } = await import("../src/bereiche/spieltag.js"),
  { zeilentext } = await import("../src/oberflaeche/bausteine.js"),
  { zustand } = await import("../src/oberflaeche/zustand.js");

/** Spielt Partien, bis sich beim Computer (`hu` false) oder beim Manager jemand verletzt. */
function bisVerletzung(hu, subs) {
  for (;;) {
    const S = neuesSpiel([{ n: "Anna", club: 0 }]);
    S.vorb = 0;
    const d = starteSpieltag(S),
      g = d.findIndex((m) => m.s.some((x) => x.hu)),
      m = d[g],
      x = m.s.find((q) => !!q.hu === hu);
    if (subs != null) x.subs = subs;
    for (let min = 1; min <= 60; min++) {
      const l = spieleMinute(S, m, min).find((q) => q.ci === x.ci && /^Verletzt/.test(q.kurz?.t));
      if (l) return { S, d, g, x, l };
    }
  }
}

/** Stellt die Partie so auf den Bildschirm, wie der Spieltag es tut. */
function zeige(S, d, g, min) {
  zustand.spiel = S;
  zustand.partie = {
    d, min, max: 92, half: true, lines: [], q: [], hg: [g], sc: d.map(() => [0, 0]), ball: d.map(() => 50), schuesse: d.map(() => [0, 0]),
    elf: d.map(() => null), trikots: d.map(() => [["#fff", "#000"], ["#000", "#fff"]]), abschnitt: 0, leer: {}, show: g,
  };
  zustand.partie.leer[g] = { seit: min, zeile: { t: "Ruhe" } };
}

test("Der Ersatz des Gegners steht gleich nach der Verletzung im Ticker", () => {
  let mit = 0;
  for (let n = 0; n < 12; n++) {
    const { S, d, g, x, l } = bisVerletzung(false);
    assert.equal(!!l.wechsel?.some((w) => w.raus === spielerVon(x.c, l.wen).n), x.off.includes(l.wen));
    if (!l.wechsel) continue;
    mit++;
    zeige(S, d, g, l.min);
    zeigeZeile(JSON.parse(JSON.stringify({ ...l, g, hu: true })));
    const [a, b] = zustand.partie.lines,
      { rein, raus } = l.wechsel[0];
    assert.match(a.t, /^Verletzt/);
    assert.equal(raus, spielerVon(x.c, l.wen).n, "Der Verletzte zuerst");
    assert.deepEqual([b.ci, b.min, b.g], [x.ci, l.min, g]);
    const html = zeilentext(b);
    assert.ok(html.indexOf("▲") < html.indexOf(rein) && html.indexOf(rein) < html.indexOf("▼") && html.indexOf("▼") < html.indexOf(raus), html);
  }
  assert.ok(mit, "Mindestens ein Wechsel");
});

test("Ohne Wechsel oder beim Manager steht kein Ersatz da", () => {
  assert.equal(bisVerletzung(false, 0).l.wechsel, undefined);
  const { x, l } = bisVerletzung(true);
  assert.ok(!l.wechsel?.some((w) => w.ci === x.ci), "Den Manager fragt das Spiel selbst");
});

test("Jeder Wechsel des Gegners steht genau einmal im Ticker, auch der in der 70. Minute", () => {
  let gesehen = 0;
  for (let n = 0; n < 15; n++) {
    const S = neuesSpiel([{ n: "Anna", club: n }]);
    delete S.vorb;
    const d = starteSpieltag(S),
      g = d.findIndex((m) => m.s.some((x) => x.hu)),
      x = d[g].s.find((q) => !q.hu);
    /* Müde Elf, damit sich Wechsel lohnen */
    for (const id of x.xi) spielerVon(x.c, id).fit = 40;
    zeige(S, d, g, 60);
    while (zustand.partie.min < 85) {
      berechneMinute();
      while (zustand.partie.q.length) zeigeZeile(zustand.partie.q.shift());
    }
    const neue = zustand.partie.lines.filter((l) => l.ci === x.ci).flatMap((l) => l.teile?.filter((q) => q.pfeil === "rein") || []);
    for (const id of x.on) {
      const name = spielerVon(x.c, id).n;
      assert.equal(neue.filter((q) => q.n === name).length, 1, `${name}: ${zustand.partie.lines.map((l) => l.t).join(" | ")}`);
      gesehen++;
    }
  }
  assert.ok(gesehen > 10, "Es wurde gewechselt");
});

test("Der Computer nimmt den mit der schlechten Note zuerst heraus, eine gute Note schützt", () => {
  /* Eine Elf, in der niemand aushilft, sonst lohnt sich der gelernte Ersatz auch ohne Note */
  let x;
  while (!x) {
    const S = neuesSpiel([{ n: "Anna", club: 0 }]);
    delete S.vorb;
    x = starteSpieltag(S).flatMap((m) => m.s).find((q) => !q.hu && q.xi.every((id, i) => spielerVon(q.c, id)?.pos === q.sl[i]));
  }
  /* Alle gleich stark, damit nur die Note entscheidet */
  for (const p of x.c.pl) {
    Object.assign(p, { s: 60, fit: 90, form: 0, inj: 0, t: null, nb: [] });
    x.tag[p.id] = [0, 0];
    x.dauer[p.id] = x.xi.includes(p.id) ? 70 : 0;
  }
  const feld = x.xi.filter((id) => bankspieler(x).some((b) => b.pos === spielerVon(x.c, id).pos) && spielerVon(x.c, id).pos !== "T"),
    schwach = feld.at(-1);
  assert.deepEqual(wechsleAutomatisch(x, 0), [], "Ohne Grund wechselt niemand");
  x.tag[schwach] = [-1.6, -1];
  x.subs = 1;
  assert.deepEqual(wechsleAutomatisch(x, 0).map((w) => w.raus.id), [schwach]);
});
