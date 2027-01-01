/* Prüft, welche Tauschpartner die Aufstellung als passend markiert */
import test from "node:test";
import assert from "node:assert/strict";
import { besteElf, ergaenzeElf, tauschPasst } from "../src/kern/aufstellung.js";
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

test("Die beste Elf wird als Ganzes gesucht: keine Stürmer im Mittelfeld, während ein Verteidiger stürmt", () => {
  /* Verteidiger und Mittelfeldspieler ohne Nebenbegabung, Stürmer, die auch hinter den Spitzen zurechtkommen */
  const werte = { A: [3, 4.5, 7.5, 6, 6.5], M: [4, 5.5, 5, 4, 5.4], S: [7.9, 6.5, 4.6, 6, 7] },
    p = (id, pos, s) => ({ id, pos, s, form: 0, fit: 85, t: "", inj: 0, sus: 0, ...(werte[pos] && { we: werte[pos] }) }),
    /* Vier starke Stürmer: Platz für Platz verdrängten sie das Mittelfeld, vorn fehlten sie dann */
    pl = [
      p(1, "T", 5),
      ...[2, 3, 4, 5, 6].map((id) => p(id, "A", 6)),
      ...[7, 8, 9, 10].map((id) => p(id, "M", 5)),
      ...[11, 12, 13].map((id) => p(id, "S", 7)),
    ],
    c = { pl, tac: { f: "4-4-2" } },
    pos = () => besteElf(c).map((id) => pl.find((q) => q.id === id)?.pos ?? "-").join("");
  assert.equal(pos(), "TAAAASMMMSS", "Der dritte Stürmer ist auch im Mittelfeld besser als der vierte Mittelfeldspieler");
  pl.at(-1).s = 6.5;
  assert.equal(pos(), "TAAAAMMMMSS");
  /* Zu wenige Spieler: Plätze bleiben leer, niemand spielt doppelt */
  for (const q of pl.slice(1, 5)) q.inj = 1;
  const xi = besteElf(c);
  assert.equal(xi.length, 11);
  assert.equal(xi.filter((id) => id == null).length, 2);
  assert.equal(new Set(xi.filter(Boolean)).size, 9);
});
