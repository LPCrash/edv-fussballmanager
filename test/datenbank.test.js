/* Prüft die Datenbank auf Tippfehler, bevor sie im Spiel auffallen */
import test from "node:test";
import assert from "node:assert/strict";
import * as db from "../src/datenbank/index.js";
import { EREIGNISSE } from "../src/datenbank/ereignisse.js";

const deutsch = (v) => ["d1", "d2", "d3"].includes(v.liga);

test("Zwölf Ligen mit je 18 Vereinen, dazu genug Pokalgäste", () => {
  for (const l of db.LIGEN) assert.equal(db.VEREINE.filter((v) => v.liga === l.id).length, 18, l.id);
  const gaeste = db.VEREINE.filter((v) => v.liga === "gast");
  const uff = db.LIGEN.map((l) => l.uffplaetze).filter(Boolean);
  const plaetze = uff.reduce((s, n) => s + n, 0);
  assert.ok(
    uff.length < db.POKALE.L.teilnehmer &&
      uff.length < db.POKALE.C.teilnehmer &&
      plaetze < db.POKALE.U.teilnehmer,
    "Platz für Titelverteidiger",
  );
  assert.ok(
    gaeste.length >=
      db.POKALE.L.teilnehmer + db.POKALE.C.teilnehmer - 2 * uff.length + db.POKALE.U.teilnehmer - plaetze,
  );
  assert.ok(gaeste.every((v) => v.land));
  const amateure = db.VEREINE.filter((v) => v.liga === "amateur");
  assert.ok(amateure.length >= db.POKALE.P.teilnehmer - 54);
  assert.ok(amateure.every((v) => v.land === "Amateure" && v.stadion > 0));
});

test("Vereine haben eindeutige id und Namen und vollständige Angaben", () => {
  for (const feld of ["id", "name", "kurz"])
    assert.equal(new Set(db.VEREINE.map((v) => v[feld])).size, db.VEREINE.length, feld);
  for (const v of db.VEREINE) {
    assert.ok(v.name && v.kurz, v.id);
    assert.match(v.farbe1 + v.farbe2, /^(#[0-9a-f]{6}){2}$/, v.id);
    assert.ok(v.staerke > 0 && v.staerke < 10 && (v.stadion > 0 || !deutsch(v)), v.id);
  }
});

test("Jeder deutsche Verein hat einen spielfähigen Kader", () => {
  assert.deepEqual(
    Object.keys(db.KADER).sort(),
    db.VEREINE.filter(deutsch)
      .map((v) => v.id)
      .sort(),
  );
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
