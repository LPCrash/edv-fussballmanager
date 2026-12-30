/* Prüft, dass sich der leere Platz nach einer Roten Karte verschieben, aber nicht auffüllen lässt */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";
import { bankspieler, mannschaftswerte, ordneNachRot, starteSpieltag } from "../src/kern/spielberechnung.js";
import { bankansicht, fuehreAus } from "../src/kern/bank.js";
import { spielerVon } from "../src/kern/spieler.js";

globalThis.document = { querySelector: () => null };
const { aufstellungsliste, tauschhinweis, tippeSpielerAn } = await import("../src/oberflaeche/bausteine.js"),
  { zustand } = await import("../src/oberflaeche/zustand.js");

/** Partie auf der Trainerbank, in der ein Verteidiger vom Platz geflogen ist. */
function nachRot() {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  const d = starteSpieltag(S),
    x = d.flatMap((m) => m.s).find((q) => q.hu),
    a = x.sl.indexOf("A"),
    s = x.sl.lastIndexOf("S");
  zustand.spiel = S;
  zustand.partie = { d, min: 30, lines: [], bench: x };
  zustand.markiert = null;
  x.off.push(x.xi[a]);
  x.xi[a] = null;
  const verteidiger = bankspieler(x).find((p) => p.pos === "A");
  assert.ok(verteidiger, "Auf der Bank sitzt ein Verteidiger");
  return { x, a, s, verteidiger, stuermer: x.xi[s], luecke: -1 - a };
}
const elf = (x) => x.xi.filter((id) => id != null).length;
const liste = (x) => {
  const v = bankansicht(x);
  return aufstellungsliste(v.xi, v.sl, v.c, bankspieler(v), !v.subs);
};

test("Die Lücke wandert in den Sturm, dann kommt ein Verteidiger für den Stürmer", () => {
  const { x, a, s, verteidiger, stuermer, luecke } = nachRot();
  assert.match(liste(x), new RegExp(`data-v="${luecke}"`));
  tippeSpielerAn(luecke);
  assert.match(tauschhinweis(x.xi, x.sl, x.c, bankspieler(x), false), /^Lücke/);
  tippeSpielerAn(stuermer);
  fuehreAus(x);
  assert.deepEqual([x.xi[a], x.xi[s], x.subs, elf(x)], [stuermer, null, 3, 10]);
  tippeSpielerAn(stuermer);
  assert.match(liste(x), new RegExp(`passt" data-a="pl" data-v="${verteidiger.id}"`));
  tippeSpielerAn(verteidiger.id);
  fuehreAus(x);
  assert.deepEqual([x.xi[a], x.xi[s], x.subs, elf(x)], [verteidiger.id, null, 2, 10]);
  assert.ok(!bankspieler(x).includes(spielerVon(x.c, stuermer)), "Wer raus ist, bleibt draußen");
});

test("Umgekehrt geht es auch: erst wechseln, dann die Lücke antippen", () => {
  const { x, a, s, verteidiger, stuermer, luecke } = nachRot();
  for (const id of [stuermer, verteidiger.id, verteidiger.id]) tippeSpielerAn(id);
  assert.match(liste(x), new RegExp(`passt" data-a="pl" data-v="${luecke}"`));
  tippeSpielerAn(luecke);
  fuehreAus(x);
  assert.deepEqual([x.xi[a], x.xi[s], x.subs, elf(x)], [verteidiger.id, null, 2, 10]);
});

test("Von der Bank füllt niemand die Lücke, ohne Wechsel lässt sie sich trotzdem verschieben", () => {
  const { x, a, s, verteidiger, stuermer, luecke } = nachRot();
  for (const paar of [
    [luecke, verteidiger.id],
    [verteidiger.id, luecke],
  ]) {
    zustand.markiert = null;
    paar.forEach(tippeSpielerAn);
    fuehreAus(x);
    assert.deepEqual([x.xi[a], x.subs, elf(x), zustand.markiert], [null, 3, 10, paar[1]]);
  }
  x.subs = 0;
  zustand.markiert = null;
  [stuermer, luecke].forEach(tippeSpielerAn);
  fuehreAus(x);
  assert.deepEqual([x.xi[a], x.xi[s], elf(x)], [stuermer, null, 10]);
});

/** Computerverein, dem gerade der Spieler auf dem ersten Platz der Position `pos` fehlt. */
function computerNachRot(pos, subs = 3) {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
    x = m.s.find((q) => !q.hu),
    y = m.s.find((q) => q.hu),
    i = x.sl.indexOf(pos);
  for (const p of x.c.pl) Object.assign(p, { fit: 90, form: 0 });
  x.off.push(x.xi[i]);
  x.xi[i] = null;
  x.subs = subs;
  return { x, y, i, um: ordneNachRot(x, y, i) };
}

test("Computervereine stellen nach Rot um, bleiben aber zu zehnt", () => {
  for (const pos of "TAMS")
    for (const subs of [3, 0]) {
      const { x, um } = computerNachRot(pos, subs);
      assert.equal(elf(x), 10);
      assert.equal(new Set(x.xi).size, 11, "Niemand steht doppelt");
      assert.ok(x.xi.every((id) => !x.off.includes(id)), "Wer raus ist, bleibt draußen");
      assert.equal(x.subs, subs - (um?.rein ? 1 : 0));
    }
});

test("Ein Loch in der Abwehr macht hinten verwundbarer als eins im Sturm, dafür bleibt vorn mehr", () => {
  const { x, a, s, verteidiger } = nachRot(),
    y = zustand.partie.d.find((m) => m.s.includes(x)).s.find((q) => q !== x),
    offen = mannschaftswerte(x, y);
  x.xi[a] = verteidiger.id;
  x.xi[s] = null;
  const zu = mannschaftswerte(x, y);
  assert.ok(zu.D > offen.D * 1.2 && zu.A < offen.A);
});

test("Fliegt der Torwart, kommt der Ersatztorwart für einen Feldspieler", () => {
  const { x, um } = computerNachRot("T");
  assert.equal(spielerVon(x.c, x.xi[0]).pos, "T");
  assert.equal(um.rein.id, x.xi[0]);
  assert.notEqual(computerNachRot("T", 0).x.xi[0], null, "Ohne Wechsel geht ein Feldspieler ins Tor");
});
