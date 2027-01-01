/* Spielt ohne Oberfläche und prüft, dass index.html zum Quelltext passt */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { POKALE, VEREINE } from "../src/datenbank/index.js";
import {
  aktualisiereSpielstand,
  AMATEURE,
  aufUndAbstieg,
  berechneTabelle,
  ligaVon,
  neueSaison,
  neuesSpiel,
} from "../src/kern/liga.js";
import { elfmeterschiessen, siegerVon, spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { beginneWoche, schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";
import { VERSION } from "../src/version.js";
import { baue } from "../werkzeug/build.js";
import { zumEndspiel } from "./hilfe.js";

function spieleSaison(spiel) {
  let europawochen = 0;
  while (spiel.phase !== "end") {
    if (spiel.phase === "result") beginneWoche(spiel);
    if (spiel.vorb) {
      spieleVorbereitungswoche(spiel);
      naechsteVorbereitungswoche(spiel);
      continue;
    }
    if (spiel.europawoche) {
      europawochen++;
      schliesseEuropawocheAb(spiel, spieleDurch(spiel, starteEuropa(spiel)));
      zumEndspiel(spiel);
      continue;
    }
    const partien = starteSpieltag(spiel);
    for (let min = 1; min <= 92; min++) for (const p of partien) spieleMinute(spiel, p, min);
    schliesseSpieltagAb(spiel, partien);
    zumEndspiel(spiel);
  }
  return europawochen;
}

function pruefeEndstand(spiel) {
  for (const l of spiel.ligen) {
    const tabelle = berechneTabelle(spiel, l);
    assert.equal(tabelle.length, 18);
    assert.ok(tabelle.every((t) => t.sp === 34));
    const remis = l.res.flat().filter(([x, y]) => x === y).length;
    assert.equal(
      tabelle.reduce((s, t) => s + t.p, 0),
      (34 * 9 - remis) * 3 + remis * 2,
      "3 Punkte je Sieg, je 1 bei Unentschieden",
    );
  }
}

test("Drei Saisons mit allen Ligen und Europapokalen laufen durch", () => {
  const spiel = neuesSpiel([
    { n: "Anna", club: 0 },
    { n: "Bert", club: 20 },
    { n: "Cem", club: 53 },
  ]);
  for (let saison = 1; saison <= 3; saison++) {
    const start = Object.values(spiel.eu).map((e) => e.runden[0].flatMap((p) => [p.a, p.b]));
    assert.deepEqual(
      start.map((f) => f.length),
      Object.values(POKALE).map((p) => p.teilnehmer),
    );
    const europa = ["L", "C", "U"].flatMap((k) => spiel.eu[k].runden[0].flatMap((p) => [p.a, p.b]));
    assert.equal(new Set(europa).size, 64, "Kein Verein spielt in zwei Europapokalen");
    assert.equal(new Set(start[0]).size, 64);

    const europawochen = spieleSaison(spiel);
    /* Wird Anna vorher entlassen, spielt ihr alter Verein ohne Manager weiter, und die Europawochen entfallen */
    const annaBlieb = spiel.hum[0].club === 0;
    assert.ok(
      europawochen >= 1 + 2 * (saison === 1 && annaBlieb && europa.includes(0)),
      "DAU-Pokal und, wenn Anna dabei ist, Europa",
    );
    pruefeEndstand(spiel);
    for (const e of Object.values(spiel.eu)) assert.ok(e.sieger != null);
    const ids = spiel.clubs.flatMap((c) => c.pl.map((p) => p.id));
    assert.ok(ids.length >= 51 * 18 + 3 * 16, "Bei Managern rückt niemand von selbst nach");

    const wechsel = aufUndAbstieg(spiel),
      meister = berechneTabelle(spiel, spiel.ligen[0])[0].i;
    neueSaison(spiel);
    for (const w of wechsel) {
      assert.equal(w.auf.length, 3);
      for (const i of w.auf) assert.equal(ligaVon(spiel, i).id, w.oben);
      for (const i of w.ab) assert.equal(ligaVon(spiel, i)?.id || AMATEURE, w.unten);
    }
    assert.ok(spiel.ligen.every((l) => new Set(l.cl).size === 18));
    assert.ok(spiel.eu.L.runden[0].some((p) => p.a === meister || p.b === meister));
  }
});

test("Rückspiel: Auswärtstore, Verlängerung und Elfmeterschießen", () => {
  const partie = (g, hin) => ({ g, pokal: { spiel: 2, einzeln: false, hin } });
  assert.equal(siegerVon({ g: [1, 0], pokal: { spiel: 1, einzeln: false, hin: null } }), null);
  assert.equal(siegerVon(partie([2, 0], [1, 0])), 0, "Gesamt 2:1 für das Heimteam");
  assert.equal(siegerVon(partie([2, 1], [1, 0])), 1, "Gesamt 2:2, Auswärtstor für den Gast");
  assert.equal(siegerVon(partie([1, 0], [1, 0])), -1, "Gesamt 1:1 ohne Auswärtstore");
  for (let i = 0; i < 300; i++) {
    const m = { ...partie([1, 0], [1, 0]), schnell: true, s: [{}, {}] };
    elfmeterschiessen(m, 120);
    assert.notEqual(m.elf[0], m.elf[1]);
    assert.ok(siegerVon(m) >= 0);
  }
});

test("Alter Spielstand mit einer Liga läuft weiter", async () => {
  const alt = JSON.parse(await readFile(new URL("spielstand-v1.json", import.meta.url), "utf8")),
    kader = JSON.stringify(alt.clubs),
    ergebnisse = JSON.stringify(alt.res);
  const spiel = aktualisiereSpielstand(alt);
  const ohneNeues = spiel.clubs
    .slice(0, 18)
    .map(({ eing, tac: { sw, ...tac }, pl, ...c }) => ({ ...c, tac, pl: pl.map(({ tal, blick, we, nv, ...p }) => p) }))
    .map((c, i) =>
      Object.fromEntries(
        Object.keys(alt.clubs[i])
          .filter((k) => k in c)
          .map((k) => [k, c[k]]),
      ),
    );
  assert.equal(JSON.stringify(ohneNeues), kader);
  assert.equal(JSON.stringify(spiel.ligen[0].res), ergebnisse);
  assert.equal(new Set(spiel.clubs.map((c) => c.s)).size, spiel.clubs.length, "Kein Verein doppelt");
  assert.ok(spiel.ligen.every((l) => l.res.length === spiel.rd));
  spieleSaison(spiel);
  pruefeEndstand(spiel);
  neueSaison(spiel);
  assert.equal(spiel.eu.U.runden[0].length, 16);
});

test("Spielstand ohne die kleineren Länder läuft samt Europapokal weiter", async () => {
  const alt = JSON.parse(await readFile(new URL("spielstand-v2.json", import.meta.url), "utf8")),
    pokale = JSON.stringify(alt.eu);
  const spiel = aktualisiereSpielstand(alt);
  assert.equal(JSON.stringify(spiel.eu), pokale);
  assert.equal(spiel.clubs.length, VEREINE.length);
  assert.equal(spiel.ligen.length, 12);
  spieleSaison(spiel);
  pruefeEndstand(spiel);
  assert.ok(spiel.eu.L.sieger != null && spiel.eu.U.sieger != null);
  neueSaison(spiel);
});

test("index.html ist aktuell (sonst: npm run build)", async () => {
  const datei = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(datei === (await baue()).webseite, "index.html ist veraltet, bitte npm run build ausführen");
});

test("README nennt die aktuelle Version", async () => {
  const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");
  assert.ok(readme.includes(`Aktuelle Version: **${VERSION}**`), "Aktuelle Version in der README anpassen");
  assert.ok(readme.includes(`### ${VERSION} (`), "Abschnitt unter „Versionen“ fehlt");
  assert.ok(readme.includes(`<a id="v${VERSION}"></a>`), "Sprungmarke für den Link auf der Startseite fehlt");
});
