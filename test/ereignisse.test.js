/* Prüft die Ereignisse im Büro: Texte, Bedingungen, Auswahl, Wirkung, Spätfolgen */
import test from "node:test";
import assert from "node:assert/strict";
import { EIGENSCHAFTEN, EREIGNISSE, LAGER, LIGEN, MITARBEITER, TRAINING } from "../src/datenbank/index.js";
import { beantworte, ereignistexte, neueEreigniswoche, zieheEreignis } from "../src/kern/ereignisse.js";
import { SPIELTAGE, neueSaison, neuesSpiel } from "../src/kern/liga.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";
import { schliesseSpieltagAb } from "../src/kern/woche.js";

const spiel = (...clubs) => {
  const S = neuesSpiel(clubs.map((club, i) => ({ n: "Manager " + (i + 1), club })));
  S.vorb = 0;
  return S;
};
const nummer = (id) => EREIGNISSE.findIndex((e) => e.id === id);
const mitFolge = (art) => EREIGNISSE.findIndex((e) => e.antworten.some((a) => a.spaeter?.[art]));

/** Stellt ein bestimmtes Ereignis vor die Tür. */
function klopfe(S, h, i) {
  const [p, q] = S.clubs[h.club].pl;
  h.ev = { i, p: p.id, q: q.id, n: { p: p.n, q: q.n, v: "V", m: "M", r: "R" }, done: null };
}

test("Ereignisse sind vollständig und verwenden nur bekannte Bausteine", () => {
  const namen = ["p", "q", "m", "r", "v", "sponsor", "platz", "alter", "tore", "gelb", "geld", "s", "g", "f", "taktik"],
    felder = ["geld", "fan", "board", "form", "fit", "eing", "preis", "p", "q", "system", "schiri", "zettel", "lern", "einst", "frisch", "mentor"],
    spielerfelder = ["form", "fit", "s", "inj", "sus", "gelb", "ks", "neu", "weg", "w", "nv"],
    bedingungen =
      "rd vorb winter folge platz kasse serie liga pokal finale fan heim preis mehrere sponsor person posten spieler taktik schiri fehler gegner training int eintoenig einzel mentor lager punkt".split(" "),
    texte = new Set();
  for (const e of EREIGNISSE) {
    assert.ok(!texte.has(e.text), e.text);
    texte.add(e.text);
    assert.equal(e.antworten.length, 2, e.text);
    const w = e.wenn || {},
      alles = JSON.stringify(e);
    for (const k of Object.keys(w)) assert.ok(bedingungen.includes(k), k);
    if (w.person)
      assert.ok(
        MITARBEITER.personen.some((p) => p.id === w.person),
        w.person,
      );
    if (w.posten) assert.ok(MITARBEITER.posten[w.posten], w.posten);
    if (w.spieler?.t) assert.ok(EIGENSCHAFTEN[w.spieler.t], w.spieler.t);
    for (const l of w.liga || [])
      assert.ok(
        LIGEN.some((x) => x.id === l),
        l,
      );
    for (const [, k] of alles.matchAll(/{(\w+)}/g)) assert.ok(namen.includes(k), `${k}: ${e.text}`);
    assert.equal(alles.includes("{m}"), !!(w.person || w.posten), e.text);
    assert.ok(!alles.includes("{r}") || w.mehrere, e.text);
    assert.ok(!alles.includes("{sponsor}") || w.sponsor, e.text);
    assert.ok(!alles.includes("{s}") || w.schiri, e.text);
    assert.ok(!alles.includes("{g}") || w.gegner, e.text);
    for (const t of w.training || []) assert.ok(TRAINING[t], t);
    for (const z of w.lager || []) assert.ok(LAGER.ziele[z], z);
    assert.ok(!w.punkt || (w.lager && LAGER.punkte[w.punkt]), w.punkt);
    for (const a of e.antworten) {
      /* Jede Entscheidung hat Folgen */
      const folgen = [a.wirkung, ...(a.faelle || []).map((f) => f.wirkung)].some((x) => Object.keys(x || {}).length) || !!a.spaeter;
      assert.ok(folgen, `${a.knopf}: ${e.text}`);
      const ab = a.spaeter?.faelle;
      if (ab) assert.ok(ab.some((f) => !f.wenn) || ab.length > 1, e.text);
      assert.ok(a.knopf.length <= 32, a.knopf);
      assert.ok(a.ergebnis || a.faelle.every((f) => f.ergebnis), e.text);
      const s = a.spaeter;
      if (s?.ereignis) assert.ok(EREIGNISSE[nummer(s.ereignis)]?.wenn.folge, s.ereignis);
      if (s) assert.ok(s.wochen[0] >= 1 && s.wochen[0] <= s.wochen[1], e.text);
      const faelle = [...(a.faelle || []), ...(s?.faelle || [])];
      for (const f of faelle) {
        const t = f.ergebnis || f.meldung;
        /* Geld, das nicht auf dem Knopf steht, muss der Text nennen */
        assert.equal(t.includes("{geld}"), !!f.wirkung?.geld, t);
      }
      for (const x of [a.wirkung, ...faelle.map((f) => f.wirkung || {})]) {
        for (const k of Object.keys(x)) assert.ok(felder.includes(k), `${k}: ${e.text}`);
        for (const k of ["p", "q"])
          for (const y of Object.keys(x[k] || {})) assert.ok(spielerfelder.includes(y), `${y}: ${e.text}`);
      }
    }
  }
});

test("Jede Antwort lässt sich geben, kein Platzhalter bleibt übrig", () => {
  const S = spiel(0, 40),
    h = S.hum[0];
  for (let i = 0; i < EREIGNISSE.length; i++)
    for (const nr of [1, 2]) {
      klopfe(S, h, i);
      Object.assign(h.ev.n, { s: "Schiri", g: "G", f: "4-2-4", taktik: "X", sponsor: "S", platz: 1, alter: 30, tore: 9, gelb: 3 });
      beantworte(S, h, nr);
      const t = ereignistexte(S, h);
      assert.doesNotMatch(
        [t.text, t.ergebnis, ...t.antworten.map((a) => a.knopf)].join(),
        /[{}?]{2}|{|undefined/,
      );
      const { cash } = S.clubs[h.club];
      beantworte(S, h, nr);
      assert.equal(S.clubs[h.club].cash, cash, "Zweimal antworten geht nicht");
    }
});

test("In einer Saison wiederholt sich nichts, auch nicht bei zwei Managern", () => {
  const S = spiel(0, 40),
    gesehen = [];
  while (S.rd < SPIELTAGE) {
    schliesseSpieltagAb(S, starteSpieltag(S));
    S.phase = "office";
    for (const h of S.hum) if (h.ev) gesehen.push(h.ev.i);
  }
  assert.ok(gesehen.length > 30);
  assert.equal(new Set(gesehen).size, gesehen.length);
  neueSaison(S);
  for (const h of S.hum) if (h.ev) assert.ok(EREIGNISSE[h.ev.i].wenn.vorb);
});

test("Beträge richten sich nach der Liga", () => {
  const S = spiel(0, 40),
    kosten = S.hum.map((h) => {
      klopfe(S, h, 0);
      return ereignistexte(S, h).antworten[0].geld;
    });
  assert.deepEqual(kosten, [-40, -20]);
});

test("Spätfolgen stehen später in der Zeitung oder klopfen selbst", () => {
  const S = spiel(0),
    h = S.hum[0];
  for (const art of ["faelle", "ereignis"]) {
    const i = mitFolge(art),
      nr = EREIGNISSE[i].antworten.findIndex((a) => a.spaeter) + 1;
    S.rd = 5;
    h.folgen = [];
    klopfe(S, h, i);
    beantworte(S, h, nr);
    assert.equal(h.folgen.length, 1);
    S.rd = h.folgen[0].rd;
    h.news = [];
    neueEreigniswoche(S, h);
    assert.equal(h.folgen.length, 0);
    if (art === "faelle") assert.equal(h.news.length, 1);
    else assert.ok(EREIGNISSE[h.ev.i].wenn.folge);
  }
});

test("Ereignisse aus älteren Spielständen lassen sich noch beantworten", () => {
  const S = spiel(0),
    h = S.hum[0],
    p = S.clubs[0].pl[3];
  delete S.evh;
  h.ev = { i: 0, p: p.id, done: null };
  assert.ok(ereignistexte(S, h).text.includes(p.n));
  beantworte(S, h, 1);
  assert.ok(ereignistexte(S, h).ergebnis);
  h.ev = { i: 7, p: p.id, done: 1 };
  assert.ok(ereignistexte(S, h).ergebnis);
  for (let k = 0; k < 20; k++) zieheEreignis(S, h);
});
