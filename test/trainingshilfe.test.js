import test from "node:test";
import assert from "node:assert/strict";
import { LAGER, TRAINING } from "../src/datenbank/index.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { wertnamen } from "../src/kern/werte.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { ansichtTraining } = await import("../src/bereiche/team.js"),
  { aktionen } = await import("../src/bereiche/tabelle.js"),
  { UEBUNGEN } = await import("../src/bereiche/training.js");

test("Jedes Fragezeichen im Training klappt nur seine eigene Erklärung auf, ohne genaue Zahlen", () => {
  zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
  const inhalt = {
    training: Object.values(TRAINING).map((t) => t.erklaerung),
    einzel: ["T", "M"].flatMap((pos) => wertnamen({ pos }).map((k) => UEBUNGEN[k][1])),
    lager: Object.values(LAGER.punkte).map((q) => q.erklaerung),
  };
  for (const [thema, texte] of Object.entries(inhalt)) {
    aktionen.hilfe(thema);
    const [, hilfe, ...mehr] = ansichtTraining().split('<div class="hilfe">');
    assert.equal(mehr.length, 0);
    for (const t of texte) assert.ok(t && hilfe.includes(t), t);
    assert.doesNotMatch(hilfe.slice(0, 2000).replace(/<[^>]*>/g, ""), /\d ?%|Punkte/);
  }
  aktionen.hilfe("lager");
  assert.ok(!ansichtTraining().includes('class="hilfe"'));
});
