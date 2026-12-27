/* Prüft die Datenbank auf Tippfehler, bevor sie im Spiel auffallen */
import test from "node:test";
import assert from "node:assert/strict";
import * as db from "../src/datenbank/index.js";
import { EREIGNISSE } from "../src/datenbank/ereignisse.js";

test("18 Vereine mit eindeutiger id und vollständigen Angaben", () => {
  assert.equal(db.VEREINE.length, 18);
  assert.equal(new Set(db.VEREINE.map((v) => v.id)).size, 18);
  for (const v of db.VEREINE) {
    assert.ok(v.name && v.kurz, v.id);
    assert.match(v.farbe1 + v.farbe2, /^(#[0-9a-f]{6}){2}$/, v.id);
    assert.ok(v.staerke > 0 && v.staerke < 10 && v.stadion > 0, v.id);
  }
});

test("Jeder Verein hat einen spielfähigen Kader", () => {
  assert.deepEqual(Object.keys(db.KADER).sort(), db.VEREINE.map((v) => v.id).sort());
  for (const [verein, kader] of Object.entries(db.KADER)) {
    const anzahl = (pos) => kader.filter((p) => p.pos === pos).length;
    assert.ok(anzahl("T") >= 2 && anzahl("A") >= 5 && anzahl("M") >= 5 && anzahl("S") >= 3, verein);
    for (const p of kader) {
      const wer = `${verein}: ${p.name}`;
      assert.ok(p.name && "TAMS".includes(p.pos) && p.pos.length === 1, wer);
      assert.ok(p.alter >= 16 && p.alter <= 35, wer);
      assert.ok(p.staerke >= 1.5 && p.staerke <= 9.9, wer);
      if (p.eigenschaft) assert.ok(db.EIGENSCHAFTEN[p.eigenschaft]?.positionen.includes(p.pos), wer);
    }
  }
});

test("Kein Spielername kommt doppelt vor", () => {
  const namen = Object.values(db.KADER)
    .flat()
    .map((p) => p.name);
  assert.equal(new Set(namen).size, namen.length);
});

test("Formationen ergeben zehn Feldspieler, Ereignisse haben zwei Antworten", () => {
  for (const [name, f] of Object.entries(db.FORMATIONEN)) assert.equal(f[0] + f[1] + f[2], 10, name);
  for (const e of EREIGNISSE) assert.equal(e.antworten.length, 2, e.text);
});
