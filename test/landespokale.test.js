/* Prüft die Landespokale im Ausland: Auslosung, Termine, Archiv, alte Spielstände, Anzeige */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.document = { querySelector: () => null };
const { VEREINE } = await import("../src/datenbank/index.js"),
  { aktualisiereSpielstand, neueSaison, neuesSpiel, spieleHintergrund } = await import("../src/kern/liga.js"),
  { beendeteSaison, komprimiere } = await import("../src/kern/archiv.js"),
  { entpacke } = await import("../src/kern/packer.js"),
  { TERMINE, europafelder } = await import("../src/kern/europa.js"),
  { entpackeLandespokale, landessieger, packeLandespokale, pokallaender, spieleLandespokale } = await import("../src/kern/landespokale.js"),
  { ansicht } = await import("../src/bereiche/tabelle.js"),
  { zustand } = await import("../src/oberflaeche/zustand.js");

const spiel = () => neuesSpiel([{ n: "Anna", club: 0 }]),
  kopie = (x) => JSON.parse(JSON.stringify(x)),
  istAmateur = (i) => VEREINE[i].liga === "landespokal";

test("1. Runde: 18 Erstligisten und 14 Amateure des Landes, Amateure gegen Erstligisten zu Hause", () => {
  const S = spiel();
  assert.equal(Object.keys(S.landespokale).length, 9);
  for (const { id, land } of pokallaender) {
    const [runde] = S.landespokale[id].runden,
      feld = runde.flatMap((p) => [p.a, p.b]);
    assert.equal(new Set(feld).size, 32);
    assert.equal(feld.filter(istAmateur).length, 14);
    assert.ok(feld.every((i) => S.clubs[i].land === land));
    for (const p of runde) assert.ok(istAmateur(p.a) || !istAmateur(p.b), "Heimrecht");
  }
});

test("Runden laufen an den Abenden des DAU-Pokals ab dessen 2. Runde, das Finale am selben Abend", () => {
  const S = spiel(),
    runden = () => S.landespokale.en.runden.filter((r) => r[0].hin).length;
  TERMINE.P.slice(1).forEach(([tag], n) => {
    spieleLandespokale(S, tag - 1);
    assert.equal(runden(), n);
    spieleLandespokale(S, tag);
    assert.equal(runden(), n + 1);
  });
  assert.deepEqual(S.landespokale.en.runden.map((r) => r.length), [16, 8, 4, 2, 1]);
  for (const r of S.landespokale.en.runden)
    for (const p of r) {
      assert.ok([p.a, p.b].includes(p.w));
      assert.equal(p.hin[0] === p.hin[1], p.zus.endsWith("n.E."));
    }
  assert.deepEqual(entpackeLandespokale(kopie(packeLandespokale(S.landespokale))), S.landespokale);
  const [sieger, finalist] = landessieger(S).en;
  assert.notEqual(sieger, finalist);
  assert.equal(sieger, S.landespokale.en.sieger);
});

test("Saisonwechsel: Runden im Archiv, der Sieger spielt im EPS-Pokal, neue Auslosung", () => {
  const S = spiel();
  for (const l of S.ligen) while (l.res.length < 34) spieleHintergrund(S, l);
  S.rd = 34;
  neueSaison(S);
  const a = beendeteSaison(S, 1);
  assert.equal(a.landespokale.sc.sieger, a.pokal.sc[0]);
  assert.ok(Object.values(europafelder(S.vor)).flat().includes(S.vor.pokal.sc[0]));
  assert.equal(S.landespokale.sc.runden.length, 1);
  assert.equal(S.landespokale.sc.runden[0][0].hin, null);
});

test("Alte Spielstände holen vergangene Runden nach, ein fertiger Pokal von damals bleibt", () => {
  const alt = (rd, extra) => {
    const S = kopie(spiel());
    S.clubs.length = VEREINE.findIndex((v) => v.liga === "landespokal");
    delete S.landespokale;
    return aktualisiereSpielstand(Object.assign(S, { rd }, extra));
  };
  const S = alt(17);
  assert.equal(S.clubs.length, VEREINE.length);
  assert.deepEqual(S.landespokale.en.runden.map((r) => !!r[0].hin), [true, true, false]);
  const fertig = alt(34, { phase: "end", auslandspokal: { en: [60, 61] } });
  assert.equal(fertig.landespokale, undefined);
  assert.deepEqual(landessieger(fertig).en, [60, 61]);
});

test("Stats: Der Knopf „Pokal“ zeigt Runden, im Archiv auch ohne Runden den Sieger", () => {
  const S = spiel(),
    zeige = (saison) => {
      Object.assign(zustand, { spiel: S, partie: null, wettbewerb: "en", tabellenteil: "pokal", saison, runden: {} });
      return ansicht().replace(/<[^>]+>/g, " ");
    };
  assert.match(zeige(null), /Kugeln/);
  S.vorb = 0;
  S.lose = [];
  assert.match(zeige(null), /BUG-Cup[^]*Titelverteidiger[^]*1\. Runde[^]*Amateure/);
  spieleLandespokale(S, Infinity);
  assert.match(zeige(null), /Sieger:[^]*Finale[^]*Halbfinale[^]*Achtelfinale[^]*1\. Runde/);
  assert.match(zeige(0), /Sieger:[^]*Finale/);
  S.archiv[0] = komprimiere({ ...entpacke(S.archiv[0].z), land: undefined });
  assert.match(zeige(0), /Pokalsieger:[^]*nicht erhalten/);
  Object.assign(zustand, { wettbewerb: null, tabellenteil: "tabelle", saison: null });
});
