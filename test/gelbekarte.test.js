/* Prüft die Gelbe Karte neben dem Namen auf der Trainerbank */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";
import { spielerVon } from "../src/kern/spieler.js";
import { bankspieler, starteSpieltag } from "../src/kern/spielberechnung.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aufstellungsliste } = await import("../src/oberflaeche/bausteine.js");

test("Nur wer im laufenden Spiel Gelb hat, bekommt die Karte", () => {
  const S = (zustand.spiel = neuesSpiel([{ n: "A", club: 0 }]));
  const x = starteSpieltag(S)
    .flatMap((m) => m.s)
    .find((q) => q.hu);
  const liste = () => aufstellungsliste(x.xi, x.sl, x.c, bankspieler(x));
  zustand.partie = { bench: x };
  const [alt, neu] = [spielerVon(x.c, x.xi[3]), spielerVon(x.c, x.xi[5])];
  alt.yel = 2;
  assert.doesNotMatch(liste(), /class="karte"/, "Gelbe aus früheren Spielen zählen nicht");
  x.yel.push(neu.id);
  assert.equal(liste().split('class="karte"').length, 2);
  assert.ok(new RegExp(`data-v="${neu.id}"[^]*?class="karte"`).exec(liste())[0].split("<button").length === 1);
  zustand.partie = null;
  assert.doesNotMatch(liste(), /class="karte"/, "Außerhalb des Spiels gibt es keine");
});
