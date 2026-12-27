/* Prüft, dass sich der leere Platz nach einer Roten Karte verschieben, aber nicht auffüllen lässt */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";
import { bankspieler, starteSpieltag } from "../src/kern/spielberechnung.js";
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
const liste = (x) => aufstellungsliste(x.xi, x.sl, x.c, bankspieler(x), !x.subs);

test("Die Lücke wandert in den Sturm, dann kommt ein Verteidiger für den Stürmer", () => {
  const { x, a, s, verteidiger, stuermer, luecke } = nachRot();
  assert.match(liste(x), new RegExp(`data-v="${luecke}"`));
  tippeSpielerAn(luecke);
  assert.match(tauschhinweis(x.xi, x.sl, x.c, bankspieler(x), false), /^Lücke/);
  tippeSpielerAn(stuermer);
  assert.deepEqual([x.xi[a], x.xi[s], x.subs, elf(x)], [stuermer, null, 3, 10]);
  tippeSpielerAn(stuermer);
  assert.match(liste(x), new RegExp(`passt" data-a="pl" data-v="${verteidiger.id}"`));
  tippeSpielerAn(verteidiger.id);
  assert.deepEqual([x.xi[a], x.xi[s], x.subs, elf(x)], [verteidiger.id, null, 2, 10]);
  assert.ok(!bankspieler(x).includes(spielerVon(x.c, stuermer)), "Wer raus ist, bleibt draußen");
});

test("Umgekehrt geht es auch: erst wechseln, dann die Lücke antippen", () => {
  const { x, a, s, verteidiger, stuermer, luecke } = nachRot();
  for (const id of [stuermer, verteidiger.id, verteidiger.id]) tippeSpielerAn(id);
  assert.match(liste(x), new RegExp(`passt" data-a="pl" data-v="${luecke}"`));
  tippeSpielerAn(luecke);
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
    assert.deepEqual([x.xi[a], x.subs, elf(x), zustand.markiert], [null, 3, 10, paar[1]]);
  }
  x.subs = 0;
  zustand.markiert = null;
  [stuermer, luecke].forEach(tippeSpielerAn);
  assert.deepEqual([x.xi[a], x.xi[s], elf(x)], [stuermer, null, 10]);
});
