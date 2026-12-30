/* Prüft die kleine Zeile unter den Vereinsnamen auf der Anzeigetafel */
import test from "node:test";
import assert from "node:assert/strict";
import { livetabelle } from "../src/kern/livetabelle.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";
import { berechneTabelle, neuesSpiel, spieleHintergrund } from "../src/kern/liga.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { unterzeile } = await import("../src/bereiche/spieltag.js");

const S = neuesSpiel([{ n: "A", club: 0 }]),
  nummer = (id) => S.ligen.find((l) => l.id === id).cl[0];

/** Laufender Spieltag, alle Spiele 0:0 */
const partie = () => {
  const d = starteSpieltag(S);
  return { d, sc: d.map(() => [0, 0]), nw: -1, min: 1 };
};

test("Der Platz folgt im Ligaspiel den gezeigten Toren, am 1. Spieltag erst nach dem Anpfiff", () => {
  const liga = S.ligen.find((l) => l.id === "d1"),
    m = { wb: "d1" };
  S.rd = 0;
  assert.equal(unterzeile(S, m, 0, livetabelle(S, { ...partie(), min: 0 }, "d1")), "");
  for (const l of S.ligen) spieleHintergrund(S, l);
  S.rd = 1;
  const P = partie(),
    vorher = berechneTabelle(S, liga, 1);
  /* Bei lauter 0:0 rührt sich nichts */
  vorher.forEach((z, k) => assert.equal(unterzeile(S, m, z.i, livetabelle(S, P, "d1")), `${k + 1}. Platz`));
  /* Der Letzte führt haushoch */
  const letzter = vorher.at(-1).i,
    g = P.d.findIndex((q) => q.s.some((x) => x.ci === letzter)),
    heim = P.d[g].s[0].ci === letzter;
  P.d[g].g = [5, 5];
  assert.equal(unterzeile(S, m, letzter, livetabelle(S, P, "d1")), "18. Platz", "ein noch nicht gezeigtes Tor verrät nichts");
  P.sc[g] = heim ? [20, 0] : [0, 20];
  P.nw = g;
  const live = livetabelle(S, P, "d1"),
    platz = live.tabelle.findIndex((z) => z.i === letzter) + 1;
  assert.ok(platz < 18);
  assert.deepEqual(live.spiele.get(letzter), { erg: [20, 0], neu: true });
  const u = unterzeile(S, m, letzter, live);
  assert.match(u, new RegExp(`^${platz}\\. Platz .*▲${18 - platz}<`));
  /* Nach dem Abpfiff steht genau das in der Tabelle */
  liga.res.push(P.sc.filter((_, k) => P.d[k].wb === "d1"));
  assert.deepEqual(berechneTabelle(S, liga), live.tabelle);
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
