/* Prüft die kleine Zeile unter den Vereinsnamen auf der Anzeigetafel */
import test from "node:test";
import assert from "node:assert/strict";
import { berechneTabelle, neuesSpiel, spieleHintergrund } from "../src/kern/liga.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { unterzeile } = await import("../src/bereiche/spieltag.js");

const S = neuesSpiel([{ n: "A", club: 0 }]),
  nummer = (id) => S.ligen.find((l) => l.id === id).cl[0];

test("Im Ligaspiel steht der Platz vor dem Anpfiff, am 1. Spieltag nichts", () => {
  const liga = S.ligen.find((l) => l.id === "d1"),
    m = { wb: "d1" };
  S.rd = 0;
  assert.equal(unterzeile(S, m, 0), "");
  spieleHintergrund(S, liga);
  S.rd = 1;
  const vorher = berechneTabelle(S, liga, 1);
  /* Das Ergebnis des laufenden Spieltags zählt noch nicht mit */
  spieleHintergrund(S, liga);
  vorher.forEach((z, k) => assert.equal(unterzeile(S, m, z.i), `${k + 1}. Platz`));
});

test("Im deutschen Pokal steht die Liga, in Europa das Land", () => {
  const amateur = S.clubs.findIndex((c) => c.land === "Amateure"),
    gast = S.clubs.findIndex((c) => c.land === "Ungarn");
  const P = { wb: "P", pokal: {} },
    E = { wb: "E", pokal: {} };
  assert.equal(unterzeile(S, P, nummer("d1")), "1. Liga");
  assert.equal(unterzeile(S, P, nummer("d3")), "3. Liga");
  assert.equal(unterzeile(S, P, amateur), "Amateure");
  assert.equal(unterzeile(S, E, nummer("d1")), "Deutschland");
  assert.equal(unterzeile(S, E, nummer("en")), "England");
  assert.equal(unterzeile(S, E, gast), "Ungarn");
});
