/* Prüft, dass die Vereine der Manager überall unter „Stats“ in ihrer Farbe stehen */
import test from "node:test";
import assert from "node:assert/strict";
import { spielePokaleDurch } from "../src/kern/europa.js";
import { neueSaison, neuesSpiel, spieleHintergrund } from "../src/kern/liga.js";
import { komprimiere } from "../src/kern/archiv.js";
import { entpacke } from "../src/kern/packer.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { ordneTabellenseite, zustand } = await import("../src/oberflaeche/zustand.js"),
  { ergebnisliste } = await import("../src/oberflaeche/bausteine.js"),
  { ansicht } = await import("../src/bereiche/tabelle.js");

const GELB = "#ffe92e",
  TUERKIS = "#3fe3ea";

/** Farben der Elemente in Reihenfolge, leer ohne Markierung */
const farben = (html) => [...html.matchAll(/<span class="(?:me" style="--mf:([^"]*))?"/g)].map((m) => m[1] || "");

const spiel = () =>
  neuesSpiel([
    { n: "A", club: 0 },
    { n: "B", club: 3 },
  ]);

test("In den Ergebnissen hat jeder Manager seine Farbe, Gegner haben keine", () => {
  zustand.spiel = spiel();
  const erg = [1, 0],
    spiele = [
      { h: 0, a: 1, erg },
      { h: 2, a: 3, erg },
      { h: 3, a: 0, erg },
    ];
  assert.deepEqual(farben(ergebnisliste(spiele)), [GELB, "", "", TUERKIS, TUERKIS, GELB]);
  /* Frühere Saison mit anderem Verein */
  assert.deepEqual(farben(ergebnisliste(spiele.slice(0, 1), [1])), ["", GELB]);
});

test("Tabelle, Spieltag, Torjäger, Pokal und Ehre markieren die Vereine von damals", () => {
  const S = (zustand.spiel = spiel());
  spielePokaleDurch(S);
  for (const l of S.ligen) while (l.res.length < 34) spieleHintergrund(S, l);
  S.clubs[0].pl[3].g = 99;
  neueSaison(S);
  /* Manager A wechselt danach den Verein */
  S.hum[0].club = 5;
  const zeige = (wettbewerb, tabellenteil) => {
    ordneTabellenseite();
    Object.assign(zustand, { wettbewerb, tabellenteil, saison: 1 });
    return ansicht();
  };
  /* Platzpfeile stehen zwischen Zeilenanfang und Name und stören nur beim Suchen */
  const ohnePfeile = (html) => html.replace(/<td>(<span [^>]*role="img"[^>]*>[▲▼]\d+<\/span>)?<\/td>|<span class="voll">|&shy;/g, ""),
    marke = (html, club) =>
      new RegExp(`--mf:(#\\w+)"(?:(?!<span)[^]){0,60}?>${S.clubs[club].n}<`).exec(ohnePfeile(html))?.[1];
  for (const teil of ["tabelle", "spieltag"]) {
    const html = zeige("d1", teil);
    assert.equal(marke(html, 0), GELB, teil);
    assert.equal(marke(html, 3), TUERKIS, teil);
    assert.equal(marke(html, 5), undefined, teil);
  }
  assert.match(zeige("d1", "tore"), new RegExp(`--mf:${GELB}`));
  zeige("P", "tabelle");
  const runden = S.archiv.at(-1);
  assert.ok(runden);
  zustand.runden = { 0: true, 1: true };
  assert.match(ansicht(), new RegExp(`--mf:(${GELB}|${TUERKIS})`));
  const saison = entpacke(runden.z);
  saison.hum[0][0] = zustand.spiel.vor.tab.d1[0].i;
  zustand.spiel.archiv.splice(-1, 1, komprimiere(saison));
  assert.match(zeige("ehre-de", "tabelle"), new RegExp(`--mf:${GELB}`));
});

test("Unter „Stats“ stehen beim Spieltag die Spiele der Manager oben", () => {
  const S = (zustand.spiel = spiel());
  for (const l of S.ligen) while (l.res.length < 20) spieleHintergrund(S, l);
  const zeige = (wettbewerb, spieltag) => {
    ordneTabellenseite();
    Object.assign(zustand, { wettbewerb, tabellenteil: "spieltag", spieltag });
    return ansicht();
  };
  for (const tag of [1, 7, 20]) {
    const [oben, rest] = zeige("d1", tag).split('class="managerspiele">')[1].split("</div></div>"),
      duell = S.ligen[0].fx[tag - 1].some((p) => p.includes(0) && p.includes(3)),
      zahl = (t) => (t.match(/class="gm /g) || []).length;
    assert.equal(zahl(oben), duell ? 1 : 2);
    assert.equal(zahl(oben) + zahl(rest), 9);
    assert.ok(!rest.includes("--mf"));
  }
  assert.ok(!zeige("d2", 7).includes("managerspiele"), "ohne Manager keine Linie");
});

test("Alle Vereine stehen mit vollem Namen in den Ergebnissen", () => {
  zustand.spiel = spiel();
  const { clubs } = zustand.spiel,
    fremd = clubs.findIndex((c) => c.land === "England"),
    html = ergebnisliste([{ h: 0, a: fremd, erg: [1, 0] }], []);
  assert.ok(html.includes(`>${clubs[fremd].n}<`) && clubs[fremd].n !== clubs[fremd].s);
  assert.ok(html.replaceAll("&shy;", "").includes(`>${clubs[0].n}<`));
});
