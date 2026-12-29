/* Prüft den Knopf auf der Seite nach dem Spieltag */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, ansichtErgebnis } = await import("../src/bereiche/saison.js");

const knopf = () => /data-a="week">([^<]*)</.exec(ansichtErgebnis())[1];

/** Neues Spiel, in dem die Auslosung vom Saisonanfang schon gezeigt wurde */
const spiel = () => Object.assign(neuesSpiel([{ n: "A", club: 0 }]), { lose: [] });

test("Nach dem Spieltag geht es ins Büro, auch vor einer Pokalwoche", () => {
  for (const europawoche of [false, true]) {
    const S = (zustand.spiel = spiel());
    Object.assign(S, { vorb: 0, rd: 1, phase: "result", ergebnis: null, europawoche });
    assert.equal(knopf(), "Zum Büro");
  }
  zustand.spiel.europawoche = false;
  aktionen.week();
  assert.equal(zustand.spiel.phase, "office");
  assert.equal(zustand.reiter, "buero");
});

test("Nach einem Pokalspiel geht es zur Auslosung, sonst weiter zum Wochenende", () => {
  const S = (zustand.spiel = spiel());
  Object.assign(S, { vorb: 0, rd: 1, phase: "result", ergebnis: "P", europawoche: false });
  assert.equal(knopf(), "Weiter zum Wochenende");
  /* Die nächste Runde ist mit dem eigenen Verein ausgelost */
  S.lose = ["P"];
  assert.equal(knopf(), "Weiter zur Auslosung");
  /* Ausgeschieden: Die Auslosung ohne eigenen Verein wird nicht gezeigt */
  S.eu.P.runden.at(-1).splice(0, Infinity, { a: 1, b: 2 });
  assert.equal(knopf(), "Weiter zum Wochenende");
});
