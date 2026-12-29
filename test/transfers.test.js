/* Prüft Marktwerte, Kaufen, Verkaufen, Handel unter Managern und die Kader der Computervereine */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { EIGENSCHAFTEN, TRANSFERS } from "../src/datenbank/index.js";
import { KADER_MIN, JE_POSITION, abgangVerboten, anzahl, marktwert } from "../src/kern/kader.js";
import { aktualisiereSpielstand, neueSaison, neuesSpiel } from "../src/kern/liga.js";
import { nachname, spielerVon } from "../src/kern/spieler.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";
import { spieleDurch, starteEuropa } from "../src/kern/europa.js";
import * as T from "../src/kern/transfers.js";
import { naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { beginneWoche, schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";
import { zumEndspiel } from "./hilfe.js";

const spiel = (...clubs) => neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
const verein = (S, h) => S.clubs[h.club];
const mann = (x) => ({ pos: "M", age: 27, t: "", inj: 0, s: 6, ...x });

function woche(S) {
  for (const h of S.hum) verein(S, h).board = 80;
  if (S.phase === "result") beginneWoche(S);
  if (S.vorb) {
    spieleVorbereitungswoche(S);
    naechsteVorbereitungswoche(S);
  } else if (S.europawoche) schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
  else schliesseSpieltagAb(S, starteSpieltag(S));
  if (S.phase === "result") beginneWoche(S);
  zumEndspiel(S);
}

/** Kauft den ersten Spieler, bei dem niemand auflegt, zur vollen Forderung. */
function kaufeEinen(S, h) {
  const wahl = T.angebotFuer(S, h).find(({ p }) => !T.kaufhindernis(S, h, p));
  /* Alle Plätze auf den passenden Positionen besetzt */
  if (!wahl) return null;
  const { e, p } = wahl;
  T.biete(S, h, e.nr, "voll");
  const preis = h.verh[e.nr].abloese + h.verh[e.nr].hand;
  assert.ok(T.unterschreibe(S, h, e.nr));
  return { p, e, preis };
}

/** Ältere Spielstände dürfen noch doppelte Nachnamen enthalten, neue kommen nie dazu. */
function pruefeKader(S, namen = true) {
  for (const l of S.ligen.slice(0, 3))
    for (const i of l.cl) {
      const c = S.clubs[i];
      if (namen) assert.equal(new Set(c.pl.map(nachname)).size, c.pl.length, "Nachnamen eindeutig: " + c.s);
      assert.equal(new Set(c.pl.map((p) => p.id)).size, c.pl.length, "Nummern eindeutig: " + c.s);
      if (S.hum.some((h) => h.club === i)) {
        /* In der Vorbereitung darf nach Karriereenden noch jemand fehlen, Aushilfen kommen zum 1. Spieltag */
        if (!S.vorb) assert.ok(c.pl.length >= KADER_MIN);
        for (const [pos, [min, max]] of Object.entries(JE_POSITION))
          assert.ok((S.vorb || anzahl(c, pos) >= min) && anzahl(c, pos) <= max);
      } else assert.deepEqual([..."TAMS"].map((k) => anzahl(c, k)), [2, 6, 6, 4], c.s);
    }
}

test("Der Marktwert steigt mit der Stärke und fällt im Alter", () => {
  for (let s = 2; s < 9.5; s += 0.5) assert.ok(marktwert(mann({ s: s + 0.5 })) > marktwert(mann({ s })));
  for (let age = 21; age < 36; age++) assert.ok(marktwert(mann({ age: age + 1 })) <= marktwert(mann({ age })));
  for (const t of Object.keys(EIGENSCHAFTEN)) assert.ok(marktwert(mann({ t })) > 0);
});

test("Texte des Transfermarkts sind vollständig", () => {
  assert.equal(new Set(TRANSFERS.berater.map((b) => b.name)).size, TRANSFERS.berater.length);
  for (const b of TRANSFERS.berater)
    for (const k of ["macke", "auf", "ja", "nein", "aus"]) assert.ok(b[k], `${b.name}: ${k}`);
});

test("Offen ist der Markt nur in der Vorbereitung und zwei Wochen im Winter", () => {
  const S = spiel(20),
    offen = [];
  while (S.phase !== "end") {
    if (T.marktOffen(S)) {
      offen.push(`${S.rd}/${S.vorb}`);
      const l = T.angebotFuer(S, S.hum[0]);
      for (const [pos, n] of Object.entries({ T: 2, A: 4, M: 4, S: 4 }))
        assert.ok(l.filter(({ p }) => p.pos === pos).length >= n, pos);
    } else assert.equal(S.markt.liste.length, 0);
    woche(S);
  }
  assert.deepEqual([...new Set(offen)], ["0/1", "0/2", "17/1", "17/2"]);
});

test("Kaufen: Geld, Kader, Ersatz beim Verkäufer, Eingespieltheit, höchstens vier Neue", () => {
  const S = spiel(20),
    [h] = S.hum,
    c = verein(S, h);
  c.cash = 90000;
  const kasse = c.cash,
    eing = c.eing[c.tac.f];
  const { p, preis } = kaufeEinen(S, h);
  assert.equal(c.cash, kasse - preis);
  assert.equal(h.buch.posten.kauf, -preis);
  assert.ok(c.pl.includes(p) && T.istFrisch(S, p));
  assert.ok(c.eing[c.tac.f] < eing);
  for (let i = 0; i < 3; i++) kaufeEinen(S, h);
  assert.equal(c.pl.length, 22);
  assert.ok(T.angebotFuer(S, h).every(({ p }) => T.kaufhindernis(S, h, p)), "Kein fünfter Zugang");
  pruefeKader(S);
  T.schalteVerkauf(S, h, p.id);
  assert.equal(T.angeboteAn(S, h).filter((x) => x.p === p).length, 0, "Frische Spieler verkauft man nicht weiter");
});

test("Ohne Geld kein Transfer, nach dem Auflegen auch nicht", () => {
  const S = spiel(20),
    [h] = S.hum,
    { e } = T.angebotFuer(S, h)[0];
  verein(S, h).cash = 0;
  T.biete(S, h, e.nr, "voll");
  assert.equal(h.verh[e.nr], undefined);
  verein(S, h).cash = 90000;
  T.biete(S, h, e.nr, "voll");
  h.verh[e.nr].aus = true;
  assert.equal(T.unterschreibe(S, h, e.nr), false);
  h.verh[e.nr].aus = false;
  verein(S, h).cash = h.verh[e.nr].abloese;
  assert.equal(T.unterschreibe(S, h, e.nr), false, "Das Handgeld fehlt");
});

test("Verkaufen: Geld kommt, Kader bleibt spielfähig", () => {
  const S = spiel(20),
    [h] = S.hum,
    c = verein(S, h);
  let verkauft = 0;
  for (const p of [...c.pl]) {
    if (!p.vk) T.schalteVerkauf(S, h, p.id);
    const kasse = c.cash,
      a = T.angeboteAn(S, h).find((x) => x.p === p)?.a;
    if (!a) continue;
    const geht = !abgangVerboten(c, p);
    assert.equal(T.verkaufe(S, h, a.nr), geht);
    assert.equal(c.cash, kasse + (geht ? a.betrag : 0));
    verkauft += geht;
  }
  assert.ok(verkauft > 0);
  assert.equal(c.pl.length, 18 - verkauft);
  assert.ok(c.xi.every((id) => spielerVon(c, id)), "Elf ist wieder voll");
  pruefeKader(S);
});

test("Kaufen und Weiterverkaufen lohnt sich im Schnitt nicht", () => {
  let gezahlt = 0,
    bekommen = 0;
  for (let i = 0; i < 25; i++) {
    const S = spiel(20),
      [h] = S.hum;
    verein(S, h).cash = 90000;
    for (const { e, p } of T.angebotFuer(S, h)) {
      for (const art of ["fair", "fair", "voll"]) T.biete(S, h, e.nr, art);
      T.drueckeHandgeld(S, h, e.nr);
      if (!h.verh[e.nr] || h.verh[e.nr].aus || T.kaufhindernis(S, h, p)) continue;
      const { abloese, hand } = h.verh[e.nr];
      assert.ok(T.unterschreibe(S, h, e.nr));
      /* Als wäre schon das nächste Fenster */
      delete p.seit;
      T.schalteVerkauf(S, h, p.id);
      const a = T.angeboteAn(S, h).filter((x) => x.p === p)[0]?.a;
      if (!a) continue;
      T.verlangeMehr(S, h, a.nr);
      gezahlt += abloese + hand;
      bekommen += a.betrag;
    }
  }
  assert.ok(bekommen < gezahlt * 0.95, `${bekommen} für ${gezahlt}`);
});

test("Handel unter Managern: bieten, Gegenvorschlag, Handschlag", () => {
  const S = spiel(20, 21),
    [a, b] = S.hum,
    p = verein(S, b).pl.find((q) => q.pos === "M" && !verein(S, a).pl.some((x) => nachname(x) === nachname(q)));
  T.bieteManager(S, a, b.club, p.id, 200);
  const [{ g }] = T.geboteFuer(S, b);
  assert.notEqual(T.schlageEin(S, a, g.nr), "", "Der Bieter kann nicht selbst zusagen");
  T.antworteMitBetrag(S, b, g.nr, 300);
  assert.equal(g.dran, a.club);
  const [ka, kb] = [verein(S, a).cash, verein(S, b).cash];
  assert.equal(T.schlageEin(S, a, g.nr), "");
  assert.deepEqual([verein(S, a).cash, verein(S, b).cash], [ka - 300, kb + 300]);
  assert.ok(verein(S, a).pl.includes(p) && !verein(S, b).pl.includes(p));
  assert.equal(S.markt.gebote.length, 0);
  assert.notEqual(T.handelshindernis(S, b, a, p), "", "Kein Zurück im selben Fenster");
  pruefeKader(S);
});

test("Ein ungedeckter Scheck platzt, Gebote überleben das Fensterende um eine Woche", () => {
  const S = spiel(20, 21),
    [a, b] = S.hum;
  woche(S);
  const p = verein(S, b).pl.find((q) => q.pos === "M" && !T.handelshindernis(S, a, b, q));
  T.bieteManager(S, a, b.club, p.id, 200);
  const nr = S.markt.gebote[0].nr;
  woche(S);
  assert.ok(!T.marktOffen(S));
  assert.equal(S.markt.gebote.length, 1);
  verein(S, a).cash = 100;
  assert.match(T.schlageEin(S, b, nr), /nicht gedeckt/);
  while (!S.rd) woche(S);
  assert.equal(S.markt.gebote.length, 0);
});

test("Zwei Saisons mit Handel: Kader bleiben vollständig, auch nach einer Entlassung", () => {
  const S = spiel(0, 25, 50);
  for (let saison = 0; saison < 2; saison++) {
    while (S.phase !== "end") {
      for (const h of S.hum)
        if (T.marktOffen(S)) {
          verein(S, h).cash = 90000;
          if (T.zugaenge(S, h) < 3) kaufeEinen(S, h);
        }
      if (S.rd === 20 && !S.europawoche) {
        const [h] = S.hum,
          alt = h.club;
        for (const q of S.hum) verein(S, q).board = 80;
        for (let i = 0; i < 12 && h.club === alt && S.rd < 33; i++) {
          if (S.europawoche) schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
          Object.assign(verein(S, h), { cash: -9999, board: 0 });
          schliesseSpieltagAb(S, starteSpieltag(S));
        }
        assert.notEqual(h.club, alt);
        pruefeKader(S);
      }
      woche(S);
      pruefeKader(S);
    }
    neueSaison(S);
    pruefeKader(S);
  }
});

for (const v of ["v1", "v2"])
  test(`Alter Spielstand ${v} bekommt einen Transfermarkt`, async () => {
    const alt = JSON.parse(await readFile(new URL(`spielstand-${v}.json`, import.meta.url), "utf8")),
      S = aktualisiereSpielstand(alt);
    assert.equal(S.v, 12);
    while (!T.marktOffen(S)) {
      woche(S);
      if (S.phase === "end") neueSaison(S);
    }
    assert.ok(T.angebotFuer(S, S.hum[0]).length >= 14);
    verein(S, S.hum[0]).cash = 90000;
    assert.ok(kaufeEinen(S, S.hum[0]));
    pruefeKader(S, false);
  });

test("Ein Vereinsurgestein ist beim neuen Verein keines mehr, und die alten Fans sind enttäuscht", () => {
  const alt = () => {
    const S = spiel(0, 1),
      [h, g] = S.hum,
      c = verein(S, h),
      p = c.pl.filter((q) => q.pos === "M").sort((a, b) => a.s - b.s)[0];
    for (const x of S.hum) Object.assign(verein(S, x), { cash: 50000, fan: 60 });
    Object.assign(p, { n: "Q. Einzigartig", t: "stein", age: 32 });
    delete p.ks;
    return { S, h, g, c, p };
  };
  /* An einen Computerverein */
  let { S, h, g, c, p } = alt();
  const club = S.ligen[1].cl.find((i) => !S.hum.some((x) => x.club === i));
  h.kauf = [{ nr: 999, id: p.id, club, betrag: 100, max: 100, spruch: "" }];
  assert.ok(T.verkaufe(S, h, 999));
  assert.equal(p.t, "");
  assert.ok(S.clubs[club].pl.includes(p));
  assert.equal(c.fan, 52);
  assert.match(S.markt.meldungen[0], /trauern um ihr Vereinsurgestein/);

  /* An einen Kollegen */
  ({ S, h, g, c, p } = alt());
  const neu = verein(S, g);
  neu.pl.splice(neu.pl.findIndex((q) => q.pos === "M"), 1);
  T.bieteManager(S, g, h.club, p.id, 100);
  assert.equal(T.schlageEin(S, h, S.markt.gebote[0].nr), "");
  assert.deepEqual([p.t, c.fan, neu.pl.includes(p)], ["", 52, true]);

  /* Ablösefrei: Die Abfindung bleibt die angekündigte */
  ({ S, h, g, c, p } = alt());
  const abfindung = T.abfindungFuer(p);
  assert.ok(T.lasseZiehen(S, h, p.id));
  assert.deepEqual([c.cash, c.fan], [50000 - abfindung, 52]);
});
