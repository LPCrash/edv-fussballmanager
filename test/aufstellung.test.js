/* Prüft, welche Tauschpartner die Aufstellung als passend markiert */
import test from "node:test";
import assert from "node:assert/strict";
import { ergaenzeElf, tauschPasst } from "../src/kern/aufstellung.js";
import { neuesSpiel } from "../src/kern/liga.js";

const [T, A, M, S] = [..."TAMS"].map((pos) => ({ pos }));

test("von der Bank passt nur, wer die Position des Platzes gelernt hat", () => {
  assert.equal(tauschPasst(S, "A", A, undefined), true);
  assert.equal(tauschPasst(S, "A", S, undefined), false);
  assert.equal(tauschPasst(A, undefined, S, "A"), true);
  assert.equal(tauschPasst(A, undefined, T, "T"), false);
  assert.equal(tauschPasst(A, undefined, A, undefined), false);
});

test("in der Elf passt ein Tausch nur, wenn danach mehr Spieler richtig stehen", () => {
  assert.equal(tauschPasst(S, "A", A, "S"), true);
  assert.equal(tauschPasst(S, "A", A, "M"), true);
  assert.equal(tauschPasst(S, "A", S, "S"), false);
  assert.equal(tauschPasst(A, "A", A, "A"), false);
  assert.equal(tauschPasst(A, "A", M, "M"), false);
});

test("Bei mehreren Ausfällen steht niemand doppelt in der Elf, auch nicht aus alten Spielständen", () => {
  const c = neuesSpiel([{ n: "Anna", club: 0 }]).clubs[0];
  for (const id of c.xi.slice(1, 5)) c.pl.find((p) => p.id === id).inj = 2;
  ergaenzeElf(c);
  assert.equal(new Set(c.xi).size, 11);
  c.xi[7] = c.xi[8];
  ergaenzeElf(c);
  assert.equal(new Set(c.xi).size, 11);
  assert.ok(c.xi.every((id) => id != null));
});
