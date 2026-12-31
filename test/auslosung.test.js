/* Prüft die Pokalauslosung: wer wann gezogen wird, Ablauf, Texte, keine Vorschau auf verdeckte Runden */
import test from "node:test";
import assert from "node:assert/strict";
import { AUSLOSUNG, POKALE } from "../src/datenbank/index.js";
import { eigenePaarungen, offeneAuslosungen, spieleDurch, starteEuropa, vorErsterAuslosung } from "../src/kern/europa.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { beginneWoche, schliesseEuropawocheAb } from "../src/kern/woche.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { ordneTabellenseite, zustand } = await import("../src/oberflaeche/zustand.js"),
  { ansicht, aktionen, deckeAuf } = await import("../src/bereiche/auslosung.js"),
  { ansichtTestspiele } = await import("../src/bereiche/saison.js"),
  { ansicht: tabelle } = await import("../src/bereiche/tabelle.js");

const neu = (...clubs) => {
  zustand.los = null;
  ordneTabellenseite();
  return (zustand.spiel = neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club }))));
};

test("Die Pokale heißen DAU, ESC, EPS und IDE und haben eigene Zeichen", () => {
  assert.deepEqual(
    Object.values(POKALE).map((p) => [p.name, p.zeichen]),
    [["DAU-Pokal", "D"], ["ESC-Pokal", "E"], ["EPS-Pokal", "S"], ["IDE-Pokal", "I"]],
  );
});

test("Los für Los: erst der eigene Verein, dann der Gegner, zuletzt alle Paarungen", () => {
  for (let n = 0; n < 30; n++) {
    const S = neu(0, 20, 40);
    let pokale = 0;
    while (offeneAuslosungen(S).length) {
      const k = offeneAuslosungen(S)[0],
        eigene = eigenePaarungen(S, k);
      pokale++;
      assert.match(ansicht(), new RegExp(`${POKALE[k].name}.*${POKALE[k].untertitel}`));
      eigene.forEach((p, i) => {
        const zu = () => ansicht().split("???").length - 1,
          namen = [p.a, p.b].map((c) => `>${S.clubs[c].n}<`);
        assert.equal(zu(), 2);
        deckeAuf(zustand.los);
        assert.equal(zu(), 1);
        assert.equal(namen.filter((x) => ansicht().includes(x)).length, 1);
        assert.ok(S.hum.some((h) => ansicht().includes(`>${S.clubs[h.club].n}<`)));
        deckeAuf(zustand.los);
        assert.equal(zu(), 0);
        assert.ok(namen.every((x) => ansicht().includes(x)));
        assert.doesNotMatch(ansicht(), /[{}]|undefined/);
        assert.equal(zustand.los.nr, i);
        aktionen.losweiter();
      });
      assert.equal(ansicht().split('class="gm').length - 1, S.eu[k].runden[0].length);
      const klassen = ansicht().match(/<small>\([123A]\)<\/small>/g) || [];
      assert.equal(klassen.length, k === "P" ? 64 : 0);
      const vorher = S.hum.map((h) => h.news.length);
      aktionen.losfertig();
      /* Danach steht der Gegner in der Zeitung, aber nur bei denen, die dabei sind */
      S.hum.forEach((h, i) => {
        const p = eigene.find((q) => q.a === h.club || q.b === h.club),
          neue = h.news.slice(vorher[i]);
        assert.equal(neue.length, p ? 1 : 0);
        if (!p) return;
        const heim = p.a === h.club;
        assert.ok(neue[0].includes(`${POKALE[k].name}, `) && neue[0].includes(`${heim ? "zu Hause gegen" : "auswärts bei"} ${S.clubs[heim ? p.b : p.a].n} (`), neue[0]);
        assert.equal(neue[0].includes("Hinspiel"), k !== "P");
        assert.doesNotMatch(neue[0], /undefined|null/);
      });
    }
    assert.ok(pokale >= 1 && pokale <= 4);
  }
});

test("Zwei Manager gegeneinander sind ein Los, Überspringen zeigt gleich alles", () => {
  const S = neu(0, 20),
    runde = S.eu.P.runden[0],
    mit = (c) => runde.find((p) => p.a === c || p.b === c),
    [x, y] = [mit(0), mit(20)];
  if (x !== y) {
    const g = x.a === 0 ? x.b : x.a;
    if (y.a === 20) y.a = g;
    else y.b = g;
    if (x.a === 0) x.b = 20;
    else x.a = 20;
  }
  S.lose = ["P"];
  assert.equal(eigenePaarungen(S, "P").length, 1);
  ansicht();
  deckeAuf(zustand.los);
  deckeAuf(zustand.los);
  assert.ok(AUSLOSUNG.gegner.manager.some((t) => t.startsWith(zustand.los.spruch.slice(0, 5)) || t.startsWith("{v}")));
  zustand.los = null;
  aktionen.losalles();
  assert.match(ansicht(), /Weitere Paarungen/);
});

test("In der ersten Vorbereitungswoche verrät niemand die Paarungen, danach wird ausgelost", () => {
  const S = neu(0),
    gruppe = (k) => {
      zustand.wettbewerb = k;
      return tabelle();
    };
  assert.ok(vorErsterAuslosung(S));
  for (const k of Object.keys(POKALE)) assert.match(gruppe(k), /Ausgelost wird nach der ersten Woche/);
  const vorher = gruppe("spiele");
  assert.match(vorher, /Kommende Spiele[^]*?Mi., 21\. August[^]*?DAU-Pokal, 1\. Runde[^]*?Gegner wird ausgelost[^]*?1\. Spieltag/);
  assert.doesNotMatch(vorher.replace(/<[^>]+>/g, ""), /undefined|null/);
  spieleVorbereitungswoche(S);
  assert.match(ansichtTestspiele(), /Weiter zur Auslosung/);
  naechsteVorbereitungswoche(S);
  assert.ok(!vorErsterAuslosung(S));
  assert.ok(offeneAuslosungen(S).includes("P"));
  S.lose = [];
  assert.match(gruppe("P"), /1\. Runde/);
  assert.match(gruppe("spiele"), /DAU-Pokal, 1\. Runde/);
  /* Alter Spielstand in der ersten Woche: Die Paarungen waren schon zu sehen */
  S.vorb = 1;
  assert.match(gruppe("P"), /1\. Runde/);
  spieleVorbereitungswoche(S);
  assert.match(ansichtTestspiele(), /Zum Büro/);
  ordneTabellenseite();
});

test("Nach der Runde: Verdeckte Lose verrät die Ergebnisseite nicht, wer raus ist, bekommt keine Auslosung", () => {
  let gesehen = 0;
  for (let n = 0; n < 12 || !gesehen; n++) {
    const S = neu(n % 2 ? 0 : 50);
    S.lose = [];
    while (S.vorb) {
      spieleVorbereitungswoche(S);
      naechsteVorbereitungswoche(S);
    }
    schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
    const dabei = eigenePaarungen(S, "P").length > 0,
      seite = tabelle("P");
    assert.deepEqual(offeneAuslosungen(S), dabei ? ["P"] : []);
    assert.equal(seite.includes("<span>2. Runde</span>"), !dabei);
    beginneWoche(S);
    if (!dabei) continue;
    gesehen++;
    assert.match(ansicht(), /Auslosung: 2\. Runde, .*2\. Oktober/);
    aktionen.losalles();
    aktionen.losfertig();
    assert.match(tabelle("P"), /2\. Runde/);
  }
});

test("In jeder Runde jedes Pokals steht der Gegner in der Zeitung, im Finale ohne Heimrecht", () => {
  const S = neu(0),
    h = S.hum[0];
  for (const [k, { teilnehmer }] of Object.entries(POKALE))
    for (let paare = teilnehmer / 2, nr = 0; paare >= 1; paare /= 2, nr++) {
      const eigene = { a: 1, b: 0 },
        rest = Array.from({ length: paare - 1 }, () => ({ a: 2, b: 3 }));
      S.eu[k].runden = [...Array(nr).fill([]), [eigene, ...rest]];
      S.lose = [k];
      zustand.los = null;
      h.news = [];
      aktionen.losfertig();
      assert.equal(h.news.length, 1);
      assert.match(h.news[0], new RegExp(`^${paare === 1 ? "Finale" : ".+"} im ${POKALE[k].name}, .*\\d+\\. [A-Za-zä]+: ${paare === 1 ? "gegen" : "auswärts bei"} `));
      if (process.env.ZEIG) console.log(h.news[0]);
    }
});
