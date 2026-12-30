/* Prüft Zuschauerzahl vor dem Anpfiff, ihre Abrechnung und den Torzähler je Wettbewerb */
import test from "node:test";
import assert from "node:assert/strict";
import { TORZAEHLER, ZUSCHAUER } from "../src/datenbank/index.js";
import { zumEndspiel } from "./hilfe.js";

const inhalt = new Map();
globalThis.localStorage = {
  getItem: (k) => inhalt.get(k) ?? null,
  setItem: (k, v) => inhalt.set(k, v),
  removeItem: (k) => inhalt.delete(k),
};
globalThis.document = { querySelector: () => null };
const { neueSaison, neuesSpiel } = await import("../src/kern/liga.js"),
  { spieleDurch, starteEuropa } = await import("../src/kern/europa.js"),
  { spieleMinute, starteSpieltag } = await import("../src/kern/spielberechnung.js"),
  { schliesseEuropawocheAb, schliesseSpieltagAb } = await import("../src/kern/woche.js"),
  { packePartie, entpackePartie } = await import("../src/kern/unterbrechung.js"),
  { vergissPokaltore, zaehleTor, zaehleTorflaute } = await import("../src/kern/torzaehler.js"),
  { besuchstext, kopfzuschauer, zuschauerspruch } = await import("../src/kern/zuschauer.js");

const eintritt = (h) => h.bill?.find((z) => z[2] === "eintritt");

test("Abgerechnet und gedruckt wird die Zahl vom Anpfiff, Tore zählen je Wettbewerb", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    [h] = S.hum,
    c = S.clubs[0];
  delete S.vorb;
  let heim = 0,
    pokal = 0;
  const liga = new Map(),
    cup = new Map();
  while (S.phase !== "end" && h.club === 0) {
    c.board = 90;
    const eu = S.europawoche,
      d = eu ? starteEuropa(S) : starteSpieltag(S),
      m = d.find((q) => q.s.some((x) => x.hu));
    if (m) {
      assert.ok(m.zu > 0 && (m.neutral || m.zu <= m.s[0].c.cap));
      assert.ok(d.every((q) => q === m || q.zu === undefined));
      assert.match(zuschauerspruch(m), /^\d{1,2}(\.\d{3}| Z)|^\d{3} Z/);
    }
    const zahl = m?.zu,
      i = m?.s.findIndex((x) => x.hu);
    if (eu) spieleDurch(S, d);
    else for (let min = 1; min <= 92; min++) for (const q of d) spieleMinute(S, q, min);
    for (const [, seite, n] of m?.sc || [])
      if (seite === i && !/Eigentor/.test(n)) {
        const wo = eu ? cup : liga,
          k = eu ? n + m.wb : n;
        wo.set(k, (wo.get(k) || 0) + 1);
      }
    (eu ? schliesseEuropawocheAb : schliesseSpieltagAb)(S, d);
    zumEndspiel(S);
    if (!m) continue;
    assert.equal(h.bericht.zu, zahl);
    if (m.neutral || (i && m.wb !== "P")) continue;
    assert.ok(eintritt(h)[0].startsWith(zahl.toLocaleString("de") + " Zuschauer"));
    if (eu) pokal++;
    else {
      heim++;
      assert.equal(eintritt(h)[1], Math.round((zahl * c.price) / 1000));
    }
  }
  assert.ok(heim && pokal);
  for (const p of c.pl) {
    assert.equal(p.g, liga.get(p.n) || 0, p.n);
    for (const [k, n] of Object.entries(p.gp || {})) assert.equal(n, cup.get(p.n + k), p.n);
  }
  if (S.phase === "end") {
    neueSaison(S);
    assert.ok(S.clubs.every((q) => q.pl.every((p) => !p.gp && !p.g)));
    assert.equal(S.torzaehler, S.season);
  }
});

test("Die Zahl übersteht das Neuladen, alte Partien bekommen sie nachträglich", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  delete S.vorb;
  const d = starteSpieltag(S),
    m = d.find((q) => q.zu),
    P = { d, q: [], sz: null, bench: null, elfwahl: null, leer: {} };
  const zahl = m.zu;
  const L = JSON.parse(JSON.stringify(packePartie(S, P)));
  const neu = entpackePartie(Object.assign(S, { live: L })).d;
  assert.equal(neu.find((q) => q.zu).zu, zahl);
  for (const q of neu) delete q.zu;
  schliesseSpieltagAb(S, neu);
  assert.equal(S.hum[0].bericht.zu, zahl);
});

test("Der Spruch passt zu Andrang und Laune", () => {
  const art = (zu, fan, neutral) => {
    const t = zuschauerspruch({ zu, neutral, s: [{ c: { cap: 30000, fan } }] });
    return Object.keys(ZUSCHAUER).find((k) => ZUSCHAUER[k].some((s) => t.endsWith(s)));
  };
  assert.equal(art(30000, 10), "voll");
  assert.equal(art(20000, 60), "gut");
  assert.equal(art(20000, 20), "gutmies");
  assert.equal(art(12000, 60), "mau");
  assert.equal(art(3000, 60), "leer");
  assert.equal(art(70000, 60, true), "finale");
});

test("Auslastung in Prozent, 100 nur bei ausverkauftem Haus", () => {
  assert.equal(besuchstext(24300, 30000), "24.300 (81\u00a0%)");
  assert.equal(besuchstext(79700, 80000), "79.700 (99\u00a0%)");
  assert.equal(besuchstext(30000, 30000), "30.000 (100\u00a0%)");
  /* Gezählt wird in Hundertern, mehr geht in dieses Stadion nicht hinein */
  assert.equal(besuchstext(30000, 30050), "30.000 (100\u00a0%)");
  const s = [{ c: { cap: 40000 } }];
  assert.equal(kopfzuschauer({ zu: 10000, s }), "10.000 Zus. (25\u00a0%)");
  assert.equal(kopfzuschauer({ zu: 70000, neutral: true, s }), "70.000 Zus. (100\u00a0%)");
});

test("Torzähler: Texte, unbekannte Pokaltore, alte Spielstände", () => {
  const S = { season: 2, torzaehler: 2 },
    x = { hu: true },
    liga = { wb: "d1" },
    pokal = { wb: "P", pokal: {} },
    p = { g: 0 },
    tor = (m, n = 1, y = x, q = p) => zaehleTor(S, m, y, q, n, true);
  assert.match(tor(liga), /^Sein 1\. Saisontor in der Liga\. ./);
  assert.equal(tor(liga), "Sein 2. Saisontor in der Liga");
  assert.match(tor(pokal), /^Sein 1\. Tor im DAU-Pokal\. ./);
  assert.match(tor(liga, 3), /^Dreierpack!/);
  p.g = 9;
  assert.equal(tor(liga), TORZAEHLER.rund[10][0]);
  assert.equal(tor(pokal, 1, { hu: false }), "", "Beim Computerverein bleibt die Pokalzahl weg");

  const q = { g: 0 };
  vergissPokaltore(S, { schnell: true, wb: "P", g: [0, 2], s: [{ c: { pl: [p] } }, { c: { pl: [q] } }] });
  assert.equal(tor(pokal), "Sein 3. Tor im DAU-Pokal");
  assert.equal(tor(pokal, 1, x, q), "");
  assert.equal(tor({ ...pokal, wb: "L" }, 2, x, q).slice(0, 26), "Sein 1. Tor im ESC-Pokal. ");
  assert.match(tor(pokal, 3, x, q), /^Dreierpack!/);

  delete S.torzaehler;
  assert.equal(tor(pokal), "", "Laufende Saison aus einer älteren Version");
});

test("Die erfundene Vorsaison hinterlässt keine unbekannten Pokaltore", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  assert.ok(S.clubs.every((c) => c.pl.every((p) => !p.gp)));
});

test("Im Pokal steht die Runde oben beim Pokalnamen", async () => {
  const { zustand } = await import("../src/oberflaeche/zustand.js"),
    { wettbewerb } = await import("../src/bereiche/spieltag.js");
  const S = (zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }]));
  const titel = (wb, pokal) => wettbewerb({ wb, pokal });
  assert.equal(titel("P", { einzeln: true, hin: null }), "DAU-Pokal, 1. Runde");
  assert.equal(titel("L", { einzeln: false, hin: null }), "ESC-Pokal, Achtelfinale, Hinspiel");
  assert.equal(titel("L", { einzeln: false, hin: [1, 2] }), "ESC-Pokal, Achtelfinale, Rückspiel");
  assert.equal(wettbewerb({ wb: "d1" }), `1. Liga, ${S.rd + 1}. Spieltag`);
});

test("Der Knoten platzt nur bei Mittelfeld und Sturm nach einer Torflaute", () => {
  const S = { season: 2, torzaehler: 2 },
    knoten = /Knoten ist geplatzt/,
    fall = (pos, spiele) => {
      const p = { id: 7, pos, g: 0 },
        x = { hu: true, played: new Set([7]), c: { pl: [p, { id: 8, pos }] } },
        tor = (n = 1) => zaehleTor(S, { wb: "d1" }, x, p, n, true);
      for (let i = 0; i < spiele; i++) zaehleTorflaute(x);
      return { p, x, tor };
    };
  for (let i = 0; i < 20; i++) assert.doesNotMatch(fall("S", 0).tor(), knoten, "Erster Spieltag");
  assert.doesNotMatch(fall("S", 4).tor(), knoten);
  assert.doesNotMatch(fall("M", 7).tor(), knoten);
  assert.match(fall("M", 8).tor(), knoten);
  for (const pos of "TA") assert.doesNotMatch(fall(pos, 30).tor(), knoten);

  const { p, x, tor } = fall("S", 5);
  assert.equal(x.c.pl[1].ot, undefined, "Wer nicht spielt, hat keine Torflaute");
  assert.equal(tor(), "Sein 1. Saisontor in der Liga. Der Knoten ist geplatzt!");
  assert.equal(tor(2), "Sein 2. Saisontor in der Liga");
  zaehleTorflaute(x);
  assert.equal(p.ot, 0);
  for (let i = 0; i < 5; i++) zaehleTorflaute(x);
  assert.equal(tor(), "Sein 3. Saisontor in der Liga. Der Knoten ist geplatzt!", "Auch später in der Saison");
});
