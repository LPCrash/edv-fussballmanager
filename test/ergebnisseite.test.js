/* Prüft den Knopf auf der Seite nach dem Spieltag */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, ansichtErgebnis } = await import("../src/bereiche/saison.js");

const knopf = () => /data-a="week">([^<]*)</.exec(ansichtErgebnis())[1];

test("Nach dem Spieltag geht es ins Büro, auch vor einer Pokalwoche", () => {
  for (const europawoche of [false, true]) {
    const S = (zustand.spiel = neuesSpiel([{ n: "A", club: 0 }]));
    Object.assign(S, { vorb: 0, rd: 1, phase: "result", ergebnis: null, europawoche });
    assert.equal(knopf(), "Zum Büro");
  }
  zustand.spiel.europawoche = false;
  aktionen.week();
  assert.equal(zustand.spiel.phase, "office");
  assert.equal(zustand.reiter, "buero");
});

test("Nach einem Pokalspiel geht es weiter zum Wochenende", () => {
  const S = (zustand.spiel = neuesSpiel([{ n: "A", club: 0 }]));
  Object.assign(S, { vorb: 0, rd: 1, phase: "result", ergebnis: "P", europawoche: false });
  assert.equal(knopf(), "Weiter zum Wochenende");
});
