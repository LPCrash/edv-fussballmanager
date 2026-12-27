/* Prüft die Eigenschaften der Spieler: Jede wirkt, und keine ist nur schlecht */
import test from "node:test";
import assert from "node:assert/strict";
import { EIGENSCHAFTEN, KADER } from "../src/datenbank/index.js";
import { besteElf, tauschPasst } from "../src/kern/aufstellung.js";
import {
  eigenschaftenChancen,
  eigenschaftenVon,
  elfmeterZuschlag,
  trefferfaktor,
  zuschlag,
} from "../src/kern/eigenschaften.js";
import { berechneTabelle, neueSaison, neuesSpiel } from "../src/kern/liga.js";
import { mannschaftswerte, neuePartie, spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { effektiveStaerke, gehaltVon, neuerSpieler, sommerwachstum, spielerVon } from "../src/kern/spieler.js";
import { gehaelter } from "../src/kern/verein.js";
import { schliesseSpieltagAb } from "../src/kern/woche.js";

const ohne = { t: "" },
  mit = (t) => ({ t });

/** Neues Spiel ohne Eigenschaften, alle gleich fit. */
function spiel() {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  for (const c of S.clubs) {
    for (const p of c.pl) Object.assign(p, { t: "", ks: undefined, fit: 90, form: 0 });
    if (c.pl.length) c.xi = besteElf(c);
  }
  return S;
}
const partie = (S) => starteSpieltag(S).find((m) => m.s.some((x) => x.hu));
const mensch = (m) => m.s.find((x) => x.hu);
const aufPlatz = (x, pos) => spielerVon(x.c, x.xi[x.sl.indexOf(pos)]);

test("Jede Eigenschaft ist erklärt und in den Kadern vertreten, Torhüter haben Auswahl", () => {
  const da = Object.values(KADER)
    .flat()
    .map((p) => p.eigenschaft);
  for (const [k, e] of Object.entries(EIGENSCHAFTEN)) {
    assert.match(e.wirkung, /\.$/, k);
    assert.ok(da.filter((t) => t === k).length >= 5, k);
  }
  assert.ok(Object.values(EIGENSCHAFTEN).filter((e) => e.positionen.includes("T")).length >= 5);
});

test("Torhüter: Jeder hat seine eigene Stärke", () => {
  const f = (art, k) => trefferfaktor(art, ohne, ohne, k && mit(k));
  assert.ok(f("kopf", "raum") < 1 && f("schuss", "raum") === 1);
  assert.ok(f("kopf", "katze") > 1 && f("schuss", "katze") < 1);
  assert.ok(f("schuss", "fliege") > 1);
  assert.ok(eigenschaftenChancen({ wurf: 1 }, {}) > 1);
  assert.equal(f("schuss", null), 1);
});

test("Chancentod vergibt mehr, schafft aber Chancen und legt auf", () => {
  assert.ok(trefferfaktor("schuss", mit("tod"), ohne) < 1);
  assert.ok(trefferfaktor("elfer", mit("tod"), ohne) < 1);
  assert.ok(trefferfaktor("schuss", ohne, mit("tod")) > 1);
  assert.ok(eigenschaftenChancen({ tod: 1 }, {}) > 1);
});

test("Flankengott hilft bei Kopfbällen, Schlitzohr holt Elfmeter", () => {
  assert.ok(trefferfaktor("kopf", mit("kopf"), mit("flanke")) > trefferfaktor("kopf", mit("kopf"), ohne));
  assert.equal(trefferfaktor("schuss", ohne, mit("flanke")), 1);
  assert.ok(elfmeterZuschlag({ ohr: 1 }) > 0 && !elfmeterZuschlag({}));
});

test("Heißsporn und Abräumer nehmen dem Gegner Chancen, aber nicht unbegrenzt", () => {
  const f = (dort) => eigenschaftenChancen({}, dort);
  assert.ok(f({ heiss: 1 }) < 1 && f({ abr: 1 }) < 1);
  assert.equal(f({ heiss: 4, abr: 4 }), 0.8);
});

test("Der Abräumer fehlt im Angriff und schießt nie", () => {
  const S = spiel(),
    m = partie(S),
    x = mensch(m),
    vorher = mannschaftswerte(x);
  for (const p of x.c.pl) if (p.pos === "A") p.t = "abr";
  const nachher = mannschaftswerte(x);
  assert.ok(nachher.A < vorher.A);
  assert.equal(nachher.D, vorher.D);
  assert.equal(eigenschaftenVon(x).abr, x.xi.filter((id) => spielerVon(x.c, id).pos === "A").length);
});

test("Die Diva dreht im Pokal und gegen die Spitze auf", () => {
  const S = spiel(),
    diva = { id: -5, t: "diva" };
  assert.ok(neuePartie(S, "P", 0, 1).s.every((x) => x.gross));
  const l = S.ligen[0],
    spitze = berechneTabelle(S, l)
      .slice(0, 3)
      .map((z) => z.i);
  for (const m of starteSpieltag(S).filter((q) => q.wb === l.id))
    m.s.forEach((x, i) => assert.equal(x.gross, spitze.includes(m.s[1 - i].ci)));
  assert.ok(zuschlag({ on: [], gross: true }, diva) > 0);
  assert.equal(zuschlag({ on: [], gross: false }, diva), 0);
});

test("Gläserne Knochen sind topfit stärker, müde nicht", () => {
  const p = { s: 6, form: 0, pos: "M" },
    plus = (fit) => effektiveStaerke({ ...p, fit, t: "glas" }) - effektiveStaerke({ ...p, fit, t: "" });
  assert.ok(plus(95) > 0);
  assert.equal(plus(70), 0);
});

test("Allrounder spielen überall im Feld ohne Abzug, aber nicht im Tor", () => {
  const p = { s: 6, form: 0, fit: 85, pos: "S", t: "all" };
  for (const slot of "AMS") assert.equal(effektiveStaerke(p, slot), 6);
  assert.ok(effektiveStaerke(p, "T") < 3);
  assert.ok(tauschPasst(p, undefined, { pos: "M" }, "A"));
  assert.ok(!tauschPasst(p, undefined, { pos: "T" }, "T"));
});

test("Vereinsurgestein: weniger Gehalt, die Jungen lernen mehr, unter 30 gibt es keins", () => {
  const S = spiel(),
    c = S.clubs[0],
    voll = gehaelter(c);
  c.pl[3].t = "stein";
  assert.ok(gehaelter(c) < voll && gehaltVon(c.pl[3]) < gehaltVon({ ...c.pl[3], t: "" }));
  const mittel = (l) => Array.from({ length: 4000 }, () => sommerwachstum({ tal: 2 }, l)).reduce((a, b) => a + b) / 4000;
  assert.ok(mittel(true) > mittel(false) + 0.05);
  for (let i = 0; i < 2000; i++) assert.notEqual(neuerSpieler("M", 5, 18 + (i % 12)).t, "stein");
  for (let jahr = 0; jahr < 10; jahr++) neueSaison(S);
  const alle = S.ligen.slice(0, 3).flatMap((l) => l.cl.flatMap((i) => S.clubs[i].pl)),
    steine = alle.filter((p) => p.t === "stein");
  assert.ok(steine.length > 10 && steine.every((p) => p.age >= 30), `${steine.length}`);
});

test("Ein Schlitzohr sieht Gelb für Schwalben, aber nie Rot deswegen", () => {
  const S = spiel();
  let schwalben = 0;
  for (let n = 0; n < 150; n++) {
    for (const c of S.clubs.slice(0, 54)) for (const p of c.pl) Object.assign(p, { inj: 0, sus: 0, red: 0, yel: 0, fit: 90 });
    const m = partie(S),
      x = mensch(m),
      p = aufPlatz(x, "S");
    p.t = "ohr";
    for (let min = 1; min <= 90; min++)
      for (const l of spieleMinute(S, m, min))
        if (/Schwalbe$/.test(l.kurz?.t)) {
          assert.equal(l.kurz.t, `Gelb ${p.n}, Schwalbe`);
          schwalben++;
        }
    p.t = "";
  }
  assert.ok(schwalben > 4 && schwalben < 50, `${schwalben}`);
});

test("Mit Fliegenfänger kommen mehr Zuschauer", () => {
  const eintritt = (t) => {
    const S = spiel(),
      c = S.clubs[0];
    for (const p of c.pl) if (p.pos === "T") p.t = t;
    /* Bis zum ersten Heimspiel, ohne dass Tabelle und Stimmung vorher auseinanderlaufen */
    S.ligen[0].fx[0] = S.ligen[0].fx[0].map(([h, a]) => (a === 0 ? [a, h] : [h, a]));
    c.fan = 50;
    schliesseSpieltagAb(S, starteSpieltag(S).map((m) => Object.assign(m, { g: [0, 0] })));
    return S.hum[0].bill.find((z) => z[2] === "eintritt")[1];
  };
  /* Der Tabellenplatz nach lauter 0:0 hängt nur von der Stärke ab */
  assert.ok(eintritt("fliege") > eintritt(""));
});
