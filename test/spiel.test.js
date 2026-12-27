/* Spielt ohne Oberfläche und prüft, dass index.html zum Quelltext passt */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { berechneTabelle, neueSaison, neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { schliesseSpieltagAb } from "../src/kern/woche.js";
import { baue } from "../werkzeug/build.js";

test("Zwei Saisons laufen durch", () => {
  const spiel = neuesSpiel([
    { n: "Anna", club: 0 },
    { n: "Bert", club: 17 },
  ]);
  for (let saison = 1; saison <= 2; saison++) {
    for (let tag = 0; tag < 34; tag++) {
      const partien = starteSpieltag(spiel);
      for (let min = 1; min <= 92; min++) for (const p of partien) spieleMinute(spiel, p, min);
      schliesseSpieltagAb(spiel, partien);
    }
    assert.equal(spiel.phase, "end");
    const tabelle = berechneTabelle(spiel);
    assert.ok(tabelle.every((t) => t.sp === 34));
    assert.equal(
      tabelle.reduce((s, t) => s + t.p, 0),
      34 * 9 * 2,
    );
    const ids = spiel.clubs.flatMap((c) => c.pl.map((p) => p.id));
    assert.equal(new Set(ids).size, ids.length);
    neueSaison(spiel);
  }
});

test("index.html ist aktuell (sonst: npm run build)", async () => {
  const datei = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(datei === (await baue()).webseite, "index.html ist veraltet, bitte npm run build ausführen");
});
