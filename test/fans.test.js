/* Prüft Erwartungen, Stufen, Heimspielwirkung, Publikumsliebling und die Anzeige ohne Prozent */
import test from "node:test";
import assert from "node:assert/strict";
import { FANS, SPIELTEXTE, VORSTAND } from "../src/datenbank/index.js";
import {
  SCHLUSSPHASE,
  bewerteErgebnis,
  erwartung,
  erwartungstext,
  pokalerwartung,
  fanstufe,
  feiereLiebling,
  heimwirkung,
  liebling,
  ohneLiebling,
  trauereUmLiebling,
  waehleLiebling,
} from "../src/kern/fans.js";
import { naechstePartie, pokalpartien, spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { aktualisiereSpielstand, berechneTabelle, loseAufsteiger, neueSaison, neuesSpiel, spieleHintergrund } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { fuerSpeicher } from "../src/oberflaeche/zustand.js";
import { praesident, vorstandsstufe } from "../src/kern/vorstand.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { neueMarktseite, zustand } = await import("../src/oberflaeche/zustand.js"),
  buero = await import("../src/bereiche/buero.js"),
  markt = await import("../src/bereiche/markt.js");

const spiel = (...clubs) => {
  const S = neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
  S.vorb = 0;
  return S;
};

test("Erwartet wird nach Stärke, Heimrecht und Tabelle", () => {
  const S = spiel(0),
    e = (i, o, wo) => erwartung(S, i, o, wo);
  assert.ok(e(0, 17, 1) > 0.5 && e(17, 0, -1) < -0.5);
  assert.ok(e(0, 17, 1) > e(0, 17, -1));
  assert.ok(Math.abs(e(0, 17, 0) + e(17, 0, 0)) < 1e-9);
  assert.equal(erwartungstext(e(0, 17, 1)), FANS.erwartung.sieg);
  assert.equal(erwartungstext(e(17, 0, -1)), FANS.erwartung.punkt);
  /* Zwei Gegner gleicher Stärke: Gegen den höher Platzierten wird weniger erwartet */
  const l = S.ligen[0];
  while (l.res.length < 10) spieleHintergrund(S, l);
  S.rd = 10;
  const t = berechneTabelle(S, l).map((z) => z.i).filter((i) => i !== 0),
    [oben, unten] = [t[0], t.at(-1)];
  for (const i of [oben, unten]) S.clubs[i].pl.forEach((p) => (p.s = 5));
  assert.ok(e(0, oben, 1) < e(0, unten, 1));
});

test("Ein Sieg gegen einen Großen zählt mehr, eine Pleite gegen einen Kleinen tut mehr weh", () => {
  const wert = (...a) => {
    const c = { fan: 50 };
    bewerteErgebnis(c, ...a);
    return c.fan - 50;
  };
  assert.ok(wert(1, -0.8) > wert(1, 0) && wert(1, 0) > wert(1, 0.8) && wert(1, 1) > 0);
  assert.ok(wert(-1, 0.8) < wert(-1, 0) && wert(-1, 0) < wert(-1, -0.8) && wert(-1, -1) < 0);
  assert.ok(wert(0, 0.8) < 0 && wert(0, -0.8) > 0);
  assert.equal(wert(3, 0) - wert(1, 0), 2);
  assert.equal(wert(1, 0, { serie: 3 }) - wert(1, 0, { serie: 2 }), 1);
});

test("Stufen ändern Heimspiele, in der Schlussphase stärker, normale Stimmung ändert nichts", () => {
  assert.deepEqual([0, 14, 15, 34, 35, 54, 55, 87, 88, 100].map((fan) => fanstufe({ fan })), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual([5, 24, 25, 50, 70, 100].map((board) => vorstandsstufe({ board })), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([FANS.stufen.length, VORSTAND.stufen.length], [5, 6]);
  const w = (fan, min) => heimwirkung({ fan }, min);
  assert.ok(w(90, 80) > w(90, 10) && w(90, 10) > 1);
  assert.ok(w(5, 80) < w(20, 80) && w(20, 80) < w(20, 10) && w(20, 10) < 1);
  assert.deepEqual([w(40, 80), w(60, 80)], [1, 1]);
});

test("Zur Schlussphase meldet der Ticker Hexenkessel oder Pfiffe, nur zu Hause", () => {
  for (const [fan, art] of [
    [90, "hexenkessel"],
    [20, "pfiffe"],
    [60, null],
  ]) {
    const S = spiel(0);
    S.clubs[0].fan = fan;
    for (const rd of [S.ligen[0].fx.findIndex((t) => t.some(([h]) => h === 0)), S.ligen[0].fx.findIndex((t) => t.some(([, a]) => a === 0))]) {
      S.rd = rd;
      const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
        daheim = !!m.s[0].hu,
        zeilen = spieleMinute(S, m, SCHLUSSPHASE).filter((z) => ["Hexenkessel!", "Pfiffe im Stadion"].includes(z.kurz?.t));
      assert.equal(zeilen.length, daheim && art ? 1 : 0);
    }
  }
  assert.ok(SPIELTEXTE.hexenkessel.length >= 3 && SPIELTEXTE.pfiffe.length >= 3);
});

test("Publikumsliebling: Wahl nach dem 5. Spieltag, Freude, Bank, Verkauf und neue Wahl", () => {
  const S = spiel(0),
    c = S.clubs[0];
  for (const p of c.pl) p.t = "";
  assert.deepEqual(waehleLiebling(c, 4), []);
  c.pl[9].g = 9;
  assert.match(waehleLiebling(c, 5)[0], new RegExp(c.pl[9].n));
  const p = liebling(c);
  assert.equal(p, c.pl[9]);
  c.pl[10].g = 30;
  assert.deepEqual(waehleLiebling(c, 6), [], "Mitten in der Saison bleibt es dabei");
  c.fan = 50;
  feiereLiebling(c, new Set([p.id]), null);
  assert.equal(c.fan, 51);
  feiereLiebling(c, new Set(), p.id);
  assert.equal(c.fan, 51, "Verletzt oder gesperrt nimmt ihm keiner übel");
  feiereLiebling(c, new Set(), null);
  assert.equal(c.fan, 50);
  assert.equal(trauereUmLiebling(c, c.pl[3]).length, 0);
  assert.equal(trauereUmLiebling(c, p).length, 1);
  assert.equal(c.fan, 40);
  assert.equal(liebling(c), undefined);
  c.pl.splice(9, 1);
  assert.deepEqual(waehleLiebling(c, 10), [], "Erst einmal wird getrauert");
  assert.equal(waehleLiebling(c, 22).length, 1);
  for (const [k, setze] of Object.entries({ stein: (q) => (q.t = "stein"), eigen: (q) => (q.eigen = 1) })) {
    for (const q of c.pl) Object.assign(q, { g: 0, t: "", s: 5 }), delete q.eigen;
    delete c.lieb;
    setze(c.pl[4]);
    assert.equal(waehleLiebling(c, 5)[0], FANS.gewaehlt[k].replace("{n}", c.pl[4].n));
  }
});

test("Büro zeigt Stufen und Gründe, aber keine Prozente für Fans und Vorstand", () => {
  const S = (zustand.spiel = spiel(0)),
    c = S.clubs[0];
  c.price = 25;
  /* Über teure Karten murrt die Kurve nur nach Heimspielen */
  for (const partien of S.ligen.map((l) => l.fx[0])) for (const p of partien) if (p[1] === 0) p.reverse();
  schliesseSpieltagAb(S, starteSpieltag(S));
  S.phase = "office";
  S.europawoche = false;
  for (const [fan, board] of [
    [5, 5],
    [50, 30],
    [95, 95],
  ]) {
    Object.assign(c, { fan, board });
    const kasten = () => buero.ansicht().split("<h2>Stimmung</h2>")[1].split("<h2>")[0];
    zustand.laune = null;
    const zu = kasten();
    assert.ok(zu.includes(FANS.stufen[fanstufe(c)].name) && zu.includes(VORSTAND.stufen[vorstandsstufe(c)].name));
    assert.ok(!zu.includes("Karten zu teuer"), "Einzelheiten erst nach dem Antippen");
    const texte = ["vorstand", "fans"].map((v) => {
      buero.aktionen.laune(v);
      return kasten();
    });
    assert.ok(texte[0].includes(praesident(0).name) && texte[1].includes("Karten zu teuer"));
    for (const t of [zu, ...texte]) assert.doesNotMatch(t, /%|undefined|NaN/);
    assert.equal(buero.ansicht().includes("Koffer gepackt:</span>"), board === 5, "Gefahr steht oben");
  }
  assert.ok(JSON.stringify(fuerSpeicher(S)));
  neueSaison(S);
  assert.ok(!S.clubs[S.hum[0].club].gruende || !S.clubs[S.hum[0].club].gruende.fan);
});

test("Liebling über den Sommer: Er bleibt, sein Karriereende steht in der Zeitung und im Büro", () => {
  for (const hoertAuf of [false, true]) {
    const S = (zustand.spiel = spiel(0, 5));
    for (const h of S.hum) {
      const c = S.clubs[h.club];
      c.pl.forEach((p) => (p.age = 25));
      c.lieb = c.pl[3].id;
      if (hoertAuf) c.pl[3].age = 35;
    }
    for (const l of S.ligen) while (l.res.length < 34) spieleHintergrund(S, l);
    Object.assign(S, { rd: 34, phase: "end" });
    loseAufsteiger(S);
    const vorher = S.hum.map((h) => [h.club, liebling(S.clubs[h.club])]);
    neueSaison(S);
    S.hum.forEach((h, i) => {
      const [club, p] = vorher[i];
      if (h.club !== club) return;
      const c = S.clubs[club],
        meldung = h.news.filter((t) => t.includes("Die Kurve verliert ihren Liebling: " + p.n));
      assert.equal(meldung.length, hoertAuf ? 1 : 0);
      assert.equal(h.news.filter((t) => t.includes(p.n + " hört")).length, hoertAuf ? 1 : 0, "Nur eine Meldung");
      assert.doesNotMatch(h.news.join(), /{\w+}|undefined/);
      assert.equal(liebling(c), hoertAuf ? undefined : p);
      S.turn = i;
      zustand.laune = "fans";
      assert.ok(buero.ansicht().includes(hoertAuf ? FANS.keiner.wahl : `<span class="liebling">${p.n}`));
      if (hoertAuf) assert.equal(waehleLiebling(c, 5).length, 1, "Danach wird neu gewählt");
    });
  }
});

test("Ohne Liebling nennt das Büro die nächste Wahl, ältere Stände verlieren die alte Nummer", () => {
  const wann = (rd, lieb) => Object.keys(FANS.keiner).find((k) => FANS.keiner[k] === ohneLiebling({ rd }, { lieb }));
  assert.deepEqual([wann(0), wann(4, 0), wann(5), wann(5, 0), wann(21, 0), wann(22, 0), wann(34)], ["wahl", "wahl", "bald", "trauer", "trauer", "sommer", "sommer"]);
  const S = spiel(0, 5);
  S.clubs[0].lieb = 999999;
  S.clubs[5].lieb = S.clubs[5].pl[2].id;
  aktualisiereSpielstand(S);
  assert.ok(!("lieb" in S.clubs[0]));
  assert.equal(liebling(S.clubs[5]), S.clubs[5].pl[2]);
});

test("Vor dem Verkauf ist der Liebling überall gekennzeichnet: Kader, Angebote, Gebote unter Kollegen", () => {
  const S = (zustand.spiel = spiel(0, 5)),
    c = S.clubs[0],
    [p, q] = c.pl,
    marken = (html) => html.split('<span class="liebling">').length - 1;
  zustand.partie = null;
  S.turn = 0;
  S.vorb = 1;
  Object.assign(S.markt, { gebote: [] });
  const zeige = (teil) => {
    neueMarktseite(teil);
    return markt.ansicht();
  };
  assert.equal(marken(zeige("verkaufen")), 0);
  c.lieb = p.id;
  assert.equal(marken(zeige("verkaufen")), 1, "In der Liste, ohne aufzuklappen");
  S.hum[0].kauf = [p, q].map((x, i) => ({ nr: 900 + i, club: 7, id: x.id, betrag: 500, spruch: "Hallo" }));
  assert.equal(marken(zeige("verkaufen")), 2, "Liste und Angebot");
  S.hum[0].kauf = [];
  for (const dran of [0, 5]) {
    S.markt.gebote = [{ nr: 950, id: p.id, club: 0, von: 5, betrag: 500, dran }];
    assert.equal(marken(zeige("kollegen")), 1, "Auch solange der andere am Zug ist");
  }
  S.markt.gebote = [];
  assert.equal(marken(zeige("kollegen")), 0);
});

test("Im Pokal erwarten die Fans das Weiterkommen, ein Vorsprung aus dem Hinspiel zählt mit", () => {
  const S = spiel(0);
  for (const i of [0, 1]) S.clubs[i].pl.forEach((p) => (p.s = 5));
  const rueck = (hin) => pokalerwartung(S, { h: 1, a: 0, spiel: 2, hin }, 0),
    p = { k: "U", h: 0, a: 1, spiel: 1 };
  assert.equal(pokalerwartung(S, p, 0).art, "hinspiel");
  assert.equal(pokalerwartung(S, { ...p, einzeln: true }, 0).art, "weiter");
  assert.equal(erwartungstext(rueck([2, 0]).e, rueck([2, 0]).art), FANS.pokal.weiter.sieg);
  assert.equal(erwartungstext(rueck([0, 0]).e, "weiter"), FANS.pokal.weiter.offen);
  assert.equal(erwartungstext(rueck([0, 3]).e, "weiter"), FANS.pokal.weiter.punkt);
  const daheim = pokalerwartung(S, { h: 1, a: 0, spiel: 2, hin: [2, 0] }, 1);
  assert.ok(daheim.e < 0, "Für den Gegner ist es umgekehrt");
  for (const t of Object.values(FANS.pokal)) for (const s of Object.values(t)) assert.doesNotMatch(s, /Punkt/);

  /* Knapp verloren und trotzdem weiter ist gut, gewonnen und trotzdem raus ist schlecht */
  const wert = (d, weiter, ex) => {
    const c = { fan: 50 };
    bewerteErgebnis(c, d, 0, { pokal: true, weiter, ...ex });
    return [c.fan - 50, c.gruende];
  };
  assert.ok(wert(-1, true)[0] > 0 && wert(1, false)[0] < 0 && wert(0, true)[0] > 0);
  assert.ok(wert(1, null)[0] > 0 && wert(-1, null)[0] < 0);
  assert.match(JSON.stringify(wert(1, false)[1]), /Ausgeschieden/);
  assert.match(JSON.stringify(wert(0, false, { finale: true })[1]), /Finale verloren/);
});

test("Das Büro nennt vor einem Europapokalspiel keinen Punkt als Ziel", () => {
  const S = spiel(0),
    k = ["L", "C", "U"].find((q) => S.eu[q].runden[0].some((p) => p.a === 0 || p.b === 0));
  assert.ok(k);
  S.europawoche = true;
  const tag = Array.from({ length: 34 }, (_, rd) => rd).filter((rd) => pokalpartien(S, rd).some((p) => p.k === k));
  S.rd = tag[0];
  assert.ok(Object.values(FANS.pokal.hinspiel).includes(naechstePartie(S, 0).erwartet));
  for (const p of S.eu[k].runden[0]) p.hin = [1, 1];
  S.rd = tag[1];
  assert.ok(Object.values(FANS.pokal.weiter).includes(naechstePartie(S, 0).erwartet));
});

test("Teure Karten ärgern die Fans nur nach Heimspielen, in der Liga und im Pokal", () => {
  const murren = (S, i) => S.clubs[i].gruende?.fan?.find(([t]) => t === "Karten zu teuer")?.[1],
    liga = (preis) => {
      const S = spiel(0),
        [heim, gast] = S.ligen[0].fx[0][0];
      S.hum = [heim, gast].map((club, i) => ({ ...S.hum[0], n: "M" + i, club }));
      for (const i of [heim, gast]) S.clubs[i].price = preis;
      S.europawoche = false;
      schliesseSpieltagAb(S, starteSpieltag(S));
      return [murren(S, heim), murren(S, gast)];
    };
  assert.deepEqual(liga(25), [-14, undefined]);
  assert.deepEqual(liga(18), [undefined, undefined]);

  const S = spiel(0),
    { a, b } = S.eu.P.runden[0][0];
  S.hum = [a, b].map((club, i) => ({ ...S.hum[0], n: "M" + i, club }));
  for (const i of [a, b]) S.clubs[i].price = 25;
  S.europawoche = true;
  const d = spieleDurch(S, starteEuropa(S)),
    { s } = d.find((m) => m.s.some((x) => x.ci === a));
  schliesseEuropawocheAb(S, d);
  assert.deepEqual([murren(S, s[0].ci), murren(S, s[1].ci)], [-14, undefined]);
});
