/* Prüft, welche Tauschpartner die Aufstellung als passend markiert */
import test from "node:test";
import assert from "node:assert/strict";
import { tauschPasst } from "../src/kern/aufstellung.js";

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
