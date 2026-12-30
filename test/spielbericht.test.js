/* Prüft das Ergebnis in der Zeitung: Liga, Testspiel, Pokal, Verlängerung, Entlassung */
import test from "node:test";
import assert from "node:assert/strict";
import { zumEndspiel } from "./hilfe.js";

globalThis.document = { querySelector: () => null };
const { neueSaison, neuesSpiel } = await import("../src/kern/liga.js"),
  { spieleDurch, starteEuropa } = await import("../src/kern/europa.js"),
  { spieleMinute, starteSpieltag } = await import("../src/kern/spielberechnung.js"),
  { schliesseEuropawocheAb, schliesseSpieltagAb } = await import("../src/kern/woche.js"),
  { spieleVorbereitungswoche, naechsteVorbereitungswoche } = await import("../src/kern/vorbereitung.js"),
  { spielbericht } = await import("../src/kern/spielbericht.js"),
  { zustand } = await import("../src/oberflaeche/zustand.js"),
  { ansicht } = await import("../src/bereiche/buero.js");

test("Die Zeitung zeigt das letzte Ergebnis in jeder Woche der Saison", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    [h] = S.hum,
    kasten = () => ansicht().match(/<div class="ergebnis">[^]*?<\/div>/)?.[0],
    zeigt = (m) => {
      assert.deepEqual(h.bericht.g, m.g);
      assert.deepEqual(h.bericht.s.map((x) => x.s), m.s.map((x) => x.c.s));
      /* Am Saisonende gibt es kein Büro */
      if (S.phase !== "end") assert.ok(kasten().includes(`<b>${m.g.join(":")}</b>`));
    };
  zustand.spiel = S;
  assert.match(ansicht(), /class="box zeitung" data-a="tab" data-v="tab"/);
  assert.equal(kasten(), undefined, "Vor dem ersten Spiel gibt es kein Ergebnis");

  h.test.wahl = "dorf";
  spieleVorbereitungswoche(S);
  assert.deepEqual(h.bericht.g, h.testergebnis.g);
  assert.equal(h.bericht.anlass, "Testspiel");
  assert.ok(kasten());
  naechsteVorbereitungswoche(S);
  h.test.wahl = "frei";
  spieleVorbereitungswoche(S);
  assert.equal(kasten(), undefined, "Ohne Testspiel steht kein altes Ergebnis da");
  naechsteVorbereitungswoche(S);

  let pokal = 0;
  while (S.phase !== "end") {
    if (S.europawoche) {
      const d = spieleDurch(S, starteEuropa(S)),
        m = d.find((q) => q.s.some((x) => x.ci === h.club));
      schliesseEuropawocheAb(S, d);
      zumEndspiel(S);
      if (!m) continue;
      pokal++;
      zeigt(m);
      assert.match(h.bericht.anlass, /-Pokal, .*(Runde|finale|Finale)/);
      continue;
    }
    const d = starteSpieltag(S),
      m = d.find((q) => q.s.some((x) => x.ci === h.club)),
      tag = S.rd + 1;
    for (let min = 1; min <= 92; min++) for (const p of d) spieleMinute(S, p, min);
    schliesseSpieltagAb(S, d);
    zumEndspiel(S);
    zeigt(m);
    assert.ok(h.bericht.anlass.startsWith(`${tag}. Spieltag · `));
  }
  assert.ok(pokal);
  neueSaison(S);
  assert.equal(h.bericht, null);
});

test("Torschützen, Eigentore, Verlängerung und Elfmeterschießen", () => {
  const m = {
      s: [{ c: { s: "Heim", c1: "#ff0000", c2: "#ffffff" } }, { c: { s: "Dorf" } }],
      g: [3, 1],
      sc: [
        [5, 0, "Müller"],
        [9, 1, "Kranz (Eigentor)"],
        [50, 0, "Vogt"],
        [93, 0, "Müller"],
      ],
    },
    b = spielbericht(m, "Testspiel");
  assert.deepEqual(b.tore, ["Müller (5., 90.+3), Vogt (50.)", "Kranz (Eigentor, 9.)"]);
  assert.equal(b.zusatz, "");
  const spaet = { ...m, sc: [[90, 0, "Vogt"], [215, 0, "Vogt"], [230, 1, "Kranz"]] };
  assert.deepEqual(spielbericht(spaet, "").tore, ["Vogt (90., 105.)", "Kranz (120.)"]);
  assert.equal(spielbericht({ ...m, nv: true }).zusatz, "n.V.");
  assert.equal(spielbericht({ ...m, nv: true, elf: [4, 2] }).zusatz, "4:2 n.E.");
});
