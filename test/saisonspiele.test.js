/* Prüft Kalender, Saisonspiele und die Wahl der Managerfarbe */
import test from "node:test";
import assert from "node:assert/strict";
import { beendeteSaison } from "../src/kern/archiv.js";
import { pruefeEuropawoche, spieleDurch, spielePokaleDurch, starteEuropa } from "../src/kern/europa.js";
import { heute, ligadatum, pokaldatum } from "../src/kern/kalender.js";
import { neueSaison, neuesSpiel, spieleHintergrund } from "../src/kern/liga.js";
import { saisonspiele } from "../src/kern/saisonspiele.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";
import { zumEndspiel } from "./hilfe.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { ordneTabellenseite, zustand } = await import("../src/oberflaeche/zustand.js"),
  { MANAGERFARBEN, farbnummer, markierer } = await import("../src/oberflaeche/markierung.js"),
  { ansicht, aktionen: tabelle } = await import("../src/bereiche/tabelle.js"),
  { aktionen: buero } = await import("../src/bereiche/buero.js"),
  { aktionen: start } = await import("../src/bereiche/start.js");

test("Liga samstags von August bis Mai, Pokal mittwochs, dazwischen Winterpause", () => {
  assert.equal(ligadatum(1), "Sa., 24. August");
  assert.equal(ligadatum(4), "Sa., 14. September");
  assert.equal(ligadatum(17), "Sa., 14. Dezember");
  assert.equal(pokaldatum(0), "Mi., 21. August");
  assert.equal(pokaldatum(17), "Mi., 18. Dezember");
  assert.equal(ligadatum(18), "Sa., 25. Januar");
  assert.equal(pokaldatum(33), "Mi., 14. Mai");
  assert.equal(ligadatum(34), "Sa., 17. Mai");
  for (let t = 1; t <= 34; t++) {
    assert.match(ligadatum(t), /^Sa\., /);
    assert.match(pokaldatum(t), /^Mi\., /);
  }
});

test("Heute ist Montag, nach dem Training der Tag des nächsten Spiels", () => {
  const tag = (S, trainiert) => heute({ vorb: 0, rd: 0, ...S }, 2, trainiert);
  assert.equal(tag({ vorb: 1 }), "Mo., 5. August");
  assert.equal(tag({ vorb: 2 }), "Mo., 12. August");
  assert.equal(tag({ rd: 0, europawoche: true }), "Mo., 19. August");
  assert.equal(tag({ rd: 0, ergebnis: "P" }, true), "Sa., 24. August");
  assert.equal(tag({ rd: 0, europawoche: true }, true), "Mi., 21. August");
  assert.equal(tag({ rd: 17, vorb: 1 }), "Mo., 6. Januar");
  assert.equal(tag({ rd: 17, vorb: 2 }), "Mo., 13. Januar");
  assert.equal(tag({ rd: 1, europawoche: true }), "Mo., 26. August");
  assert.equal(tag({ rd: 1, europawoche: false, ergebnis: "P" }), "Mo., 26. August");
  assert.equal(tag({ rd: 17, ergebnis: null }), "Mo., 20. Januar");
});

test("Saisonspiele stimmen mit allen gespielten Partien überein", () => {
  /* Ein Verein, der sicher im DAU-Pokal spielt; mehrere Saisons, damit auch Europa vorkommt */
  const S = neuesSpiel([{ n: "A", club: 0, farbe: 0 }]),
    gespielt = [];
  S.vorb = 0;
  pruefeEuropawoche(S);
  let kommend = 0;
  while (S.phase !== "end") {
    const club = S.hum[0].club,
      liste = saisonspiele(S, club),
      naechstes = liste.find((s) => !s.erg);
    let d;
    if (S.europawoche) d = spieleDurch(S, starteEuropa(S));
    else {
      d = starteSpieltag(S);
      for (let min = 1; min <= 92; min++) for (const p of d) spieleMinute(S, p, min);
    }
    const m = d.find((q) => q.s.some((x) => x.ci === club)),
      heim = m.s[0].ci === club;
    assert.equal(naechstes.gegner, m.s[heim ? 1 : 0].ci, "Das nächste offene Spiel ist das nächste Spiel");
    if (!m.neutral) assert.equal(naechstes.ort, heim ? "H" : "A");
    assert.equal(naechstes.datum, S.europawoche ? pokaldatum(S.rd) : ligadatum(S.rd + 1));
    kommend++;
    gespielt.push([m.wb, [...m.g], [m.zu, m.neutral ? 70000 : m.s[0].c.cap]]);
    if (S.europawoche) schliesseEuropawocheAb(S, d);
    else schliesseSpieltagAb(S, d);
    zumEndspiel(S);
    if (S.hum[0].club !== club) return; /* entlassen, die Liste gehört dann einem anderen Verein */
  }
  const fertig = saisonspiele(S, S.hum[0].club);
  assert.ok(kommend >= 35);
  assert.deepEqual(
    fertig.map((s) => [s.wb, s.erg, s.besuch]),
    gespielt,
  );
  /* Im Archiv bleiben die Zahlen stehen, die neue Saison beginnt leer */
  const { club } = S.hum[0];
  neueSaison(S);
  assert.deepEqual(
    saisonspiele(beendeteSaison(S, 1), club).map((s) => s.besuch),
    gespielt.map((g) => g[2]),
  );
  assert.ok(saisonspiele(S, club).every((s) => !s.besuch));
});

test("Pokalspiele: Sieger, Rückspiel und Elfmeterschießen aus Sicht des Vereins", () => {
  const S = neuesSpiel([{ n: "A", club: 0 }]);
  spielePokaleDurch(S);
  for (const [k, e] of Object.entries(S.eu)) {
    const spiele = saisonspiele({ ligen: [], eu: { [k]: e } }, e.sieger);
    assert.equal(spiele.length, k === "P" ? 6 : k === "U" ? 9 : 7);
    assert.ok(spiele.every((s) => s.erg));
    assert.equal(spiele.at(-1).ausgang, "S", "Das Finale ist gewonnen");
    assert.equal(spiele.at(-1).ort, "F");
  }
  const p = { a: 1, b: 2, hin: [1, 0], rueck: [1, 0], w: 1, zus: "4:3 n.E." },
    [hin, rueck] = saisonspiele({ ligen: [], eu: { U: { runden: [[p]] } } }, 1);
  assert.deepEqual([hin.ort, hin.ausgang, hin.zusatz], ["H", "S", ""]);
  /* Heim ist jetzt Verein 2, also dreht sich auch das Elfmeterschießen */
  assert.deepEqual([rueck.ort, rueck.ausgang, rueck.zusatz], ["A", "N", "3:4 n.E."]);
  const einzel = saisonspiele(
    { ligen: [], eu: { P: { runden: [[{ ...p, hin: [2, 2], rueck: null, w: 2 }]] } } },
    1,
  );
  assert.deepEqual(
    einzel.map((s) => [s.ausgang, s.zusatz]),
    [["N", "4:3 n.E."]],
  );
});

test("Reiter „Spiele“ zeigt jeden Manager, auch in früheren Saisons", () => {
  const S = (zustand.spiel = neuesSpiel([
    { n: "Anna", club: 0 },
    { n: "Bert", club: 20 },
  ]));
  ordneTabellenseite();
  tabelle.gruppe("spiele");
  assert.match(ansicht(), new RegExp(S.clubs[0].s + "<small>Saisonspiele"));
  assert.match(ansicht(), /Kommende Spiele/);
  tabelle.spielplan("1");
  assert.match(ansicht(), new RegExp(S.clubs[20].s + "<small>Saisonspiele"));
  tabelle.saisonwahl("0");
  assert.match(ansicht(), /nicht im Amt/);
  spielePokaleDurch(S);
  for (const l of S.ligen) while (l.res.length < 34) spieleHintergrund(S, l);
  const vorher = JSON.stringify(saisonspiele(S, 20));
  neueSaison(S);
  assert.equal(JSON.stringify(saisonspiele(beendeteSaison(S, 1), 20)), vorher);
  tabelle.saisonwahl("1");
  assert.doesNotMatch(ansicht(), /Kommende Spiele/);
  ordneTabellenseite();
});

test("Farben: alte Spielstände behalten ihre, vergebene sind gesperrt", () => {
  const S = (zustand.spiel = neuesSpiel([
    { n: "Anna", club: 0 },
    { n: "Bert", club: 20 },
  ]));
  assert.deepEqual([farbnummer(S, 0), farbnummer(S, 1)], [0, 1]);
  buero.farbe("1");
  assert.equal(farbnummer(S, 0), 0, "Türkis hat schon Bert");
  buero.farbe("6");
  assert.equal(farbnummer(S, 0), 6);
  assert.match(markierer()(0), new RegExp(MANAGERFARBEN[6][1]));
  S.turn = 1;
  buero.farbe("0");
  assert.equal(farbnummer(S, 1), 0, "Gelb ist wieder frei");
});

test("Neues Spiel: Farbwahl ohne Dopplung, auch wenn Manager dazukommen", () => {
  zustand.spiel = null;
  zustand.gespeichert = [null, null, null];
  start.num("1");
  start.startfarbe("0/2");
  start.num("4");
  const { farben } = zustand.einrichtung;
  assert.equal(new Set(farben).size, 4);
  assert.equal(farben[0], 2);
  start.startfarbe(`1/${farben[0]}`);
  assert.equal(new Set(zustand.einrichtung.farben).size, 4);
  start.start();
  assert.deepEqual(
    zustand.spiel.hum.map((h) => h.farbe),
    farben,
  );
});

test("Tabelle zeigt hinter jedem Gegner einen Punkt in der Farbe des Managers", () => {
  const S = neuesSpiel([
      { n: "A", club: 0, farbe: 3 },
      { n: "B", club: 1, farbe: 1 },
    ]),
    liga = S.ligen.find((l) => l.fx[0].flat().includes(0)),
    /* [Vereinsname, Farbe] je Punkt, in der Reihenfolge der Tabelle */
    punkte = () =>
      [...ansicht(liga.id).matchAll(/<td><span class="voll">([^<]*)<\/span><i class="gegner" style="--gf:(#\w+)"/g)].map((m) => [m[1].replaceAll("&shy;", ""), m[2]]),
    erwartet = (tag) =>
      S.hum
        .map(({ club, farbe }) => {
          const p = liga.fx[tag - 1].find((q) => q.includes(club));
          return p && [S.clubs[p[0] === club ? p[1] : p[0]].n, MANAGERFARBEN[farbe][1]];
        })
        .filter(Boolean);
  Object.assign(zustand, { spiel: S, saison: null, spieltag: null, wettbewerb: null, tabellenteil: "tabelle" });
  assert.deepEqual(punkte(), [], "vor dem ersten Spieltag kein Punkt");
  S.vorb = 0;
  while (liga.res.length < 34) {
    if (S.europawoche) {
      const d = spieleDurch(S, starteEuropa(S));
      schliesseEuropawocheAb(S, d);
      continue;
    }
    const d = starteSpieltag(S);
    for (let min = 1; min <= 92; min++) for (const p of d) spieleMinute(S, p, min);
    schliesseSpieltagAb(S, d);
  }
  for (const tag of [1, 7, 20, 34]) {
    zustand.spieltag = tag;
    assert.deepEqual(punkte().sort(), erwartet(tag).sort(), `Spieltag ${tag}`);
  }
  zustand.spieltag = null;
});

test("Eine verdeckte Pokalrunde steht mit Datum da, verrät aber weder Gegner noch Heimrecht", () => {
  const p = { a: 1, b: 2, hin: null, rueck: null, w: null, zus: "" },
    liste = (k, club) => saisonspiele({ ligen: [], eu: { [k]: { spaet: 1, frueh: 1, runden: [], verdeckt: [p] } } }, club);
  assert.deepEqual(liste("P", 2).map((s) => [s.datum, s.ort, s.gegner, s.erg]), [["Mi., 21. August", "?", null, null]]);
  assert.deepEqual(liste("L", 1).map((s) => [s.datum, s.ort, s.gegner]), [
    ["Mi., 16. Oktober", "?", null],
    ["Mi., 30. Oktober", "?", null],
  ]);
  assert.deepEqual(liste("P", 3), []);
});
