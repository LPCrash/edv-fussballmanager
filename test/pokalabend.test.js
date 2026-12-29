/* Prüft Dorfplatz, Pokalfinale und Pokalsensation */
import test from "node:test";
import assert from "node:assert/strict";
import { DORFPLATZ, EREIGNISSE, FINALE, SENSATION, SZENEN, VEREINE } from "../src/datenbank/index.js";
import {
  dorfchancen,
  dorflagen,
  dorftreffer,
  dorftyp,
  dorfzuschlag,
  holperer,
  platzansage,
  zwischenfall,
} from "../src/kern/dorfplatz.js";
import { naechstePartie, starteEuropa } from "../src/kern/europa.js";
import { zieheEreignis } from "../src/kern/ereignisse.js";
import { einlauf, finalbericht, siegerehrung } from "../src/kern/finale.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { istSensation, sensationsbericht } from "../src/kern/sensation.js";
import { mannschaftswerte, neuePartie, spieleMinute } from "../src/kern/spielberechnung.js";
import { anlaesseVon } from "../src/kern/szenen.js";

const nummer = (id) => VEREINE.findIndex((v) => v.id === id);
const spiel = (...clubs) => {
  const S = neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
  S.vorb = 0;
  return S;
};
const frisch = (S) => {
  for (const c of S.clubs) for (const p of c.pl) Object.assign(p, { inj: 0, sus: 0, susP: 0, red: 0, fit: 95, form: 0 });
};

/** Der erste Manager muss zum Amateurverein `id`. */
function dorfspiel(id) {
  const S = spiel(0),
    gegner = nummer(id),
    runde = S.eu.P.runden[0],
    p = runde.find((q) => q.a === 0 || q.b === 0),
    q = runde.find((x) => x.a === gegner || x.b === gegner),
    weg = p.a === 0 ? p.b : p.a;
  /* Nicht jeder Amateurverein ist in der 1. Runde dabei */
  if (q && q !== p) q[q.a === gegner ? "a" : "b"] = weg;
  Object.assign(p, { a: gegner, b: 0 });
  S.europawoche = true;
  frisch(S);
  return S;
}
const eigene = (S) => starteEuropa(S).find((m) => m.s.some((x) => x.hu));

/** Setzt die ersten beiden Manager in ein Endspiel des Pokals `k`. */
function endspiel(S, a, b, k = "P") {
  S.eu[k].runden.at(-1)[0] = { ...S.eu[k].runden.at(-1)[0], a, b };
  const m = neuePartie(S, k, a, b);
  return Object.assign(m, { pokal: { spiel: 1, einzeln: true }, neutral: true, finale: true });
}

const VERBOTEN = /[{}]|undefined|\?\?/;

test("Jeder Amateurverein hat einen Platz mit Macke, jede Macke kommt vor", () => {
  const amateure = VEREINE.filter((v) => v.land === "Amateure").map((v) => v.id);
  assert.deepEqual(Object.keys(DORFPLATZ.plaetze).sort(), amateure.sort());
  assert.deepEqual([...new Set(Object.values(DORFPLATZ.plaetze))].sort(), Object.keys(DORFPLATZ.macken).sort());
  for (const [k, m] of Object.entries(DORFPLATZ.macken)) {
    assert.ok(m.name && m.wirkung && m.ansagen.length >= 3, k);
    for (const lage of k === "hang" ? ["bergab", "bergauf"] : [k]) assert.ok(SZENEN.lagen[lage], lage);
  }
});

test("Bei Amateuren ist Dorfplatz, die Macke steht schon im Büro", () => {
  const S = dorfspiel("ententeich"),
    m = eigene(S);
  assert.equal(m.dorf, "pfuetzen");
  assert.equal(naechstePartie(S, 0).dorf, "pfuetzen");
  assert.equal(m.s[1].dorf, true, "Der Gast muss sich umstellen");
  assert.ok(!m.s[0].dorf);
  assert.deepEqual(anlaesseVon(m), ["pokal", "dorf"]);
  assert.doesNotMatch(platzansage(m).t, VERBOTEN);
  assert.equal(neuePartie(S, "d1", 0, 1).dorf, undefined);
});

test("Am Hang hat jede Mannschaft eine Halbzeit bergab, der Gast zuerst", () => {
  const m = eigene(dorfspiel("stammtisch"));
  assert.deepEqual([dorflagen(m, 1, 10)[1], dorflagen(m, 1, 60)[1]], ["bergab", "bergauf"]);
  assert.deepEqual([dorflagen(m, 0, 10)[1], dorflagen(m, 0, 60)[1]], ["bergauf", "bergab"]);
  m.s[1].tac.sw = "flug";
  assert.ok(dorfchancen(m, 1, 10) > 1 && dorfchancen(m, 1, 60) < 1);
});

test("Pfützen und Baum ändern Kopfbälle, die Taktik zählt", () => {
  const m = eigene(dorfspiel("ententeich"));
  assert.ok(dorftreffer(m, "kopf") > 1 && dorftreffer(m, "schuss") === 1);
  m.s[1].tac.sw = "kurz";
  const kurz = dorfchancen(m, 1, 10);
  m.s[1].tac.sw = "lang";
  assert.ok(dorfchancen(m, 1, 10) > kurz);
  m.dorf = "baum";
  assert.ok(dorftreffer(m, "kopf") < 1);
});

test("Technik zählt beim Gast weniger, Kämpfer blühen auf", () => {
  assert.ok(dorfzuschlag({ t: "zauber" }) < 0 && dorfzuschlag({ t: "lunge" }) > 0);
  assert.equal(dorfzuschlag({}), 0);
  const m = eigene(dorfspiel("stammtisch")),
    [y, x] = m.s,
    mitte = x.c.pl.find((p) => p.id === x.xi[x.sl.indexOf("M")]),
    wert = (t, dorf) => {
      mitte.t = t;
      x.dorf = dorf;
      return mannschaftswerte(x, y).M;
    };
  /* Nur einer mit Fähigkeit, sonst gleichen sich zwei womöglich aus */
  for (const p of x.c.pl) p.t = undefined;
  assert.ok(wert("zauber", true) < wert("zauber", false));
  assert.ok(wert("lunge", true) > wert("lunge", false));
});

test("Holperer passen zu Platz, Seite und Schütze, Zwischenfälle haben Folgen und ein Ende", () => {
  const m = eigene(dorfspiel("ententeich")),
    zauberer = { t: "zauber" };
  for (let n = 0; n < 3000; n++) {
    const h = holperer(m, 1, 10, "kombi", zauberer);
    if (h) assert.ok((!h.wo || h.wo === "pfuetzen") && h.typ !== "plus", h.text);
    const heim = holperer(m, 0, 10, "kombi", zauberer);
    assert.ok(!heim?.typ);
    assert.ok(!holperer(m, 1, 10, "frei", {})?.abstauber);
  }
  assert.equal(holperer({ s: m.s }, 1, 10, "kombi", zauberer), null);
  let zahl = 0;
  for (let n = 0; n < 3000; n++) {
    const z = zwischenfall(m, 20);
    if (!z) continue;
    zahl++;
    assert.doesNotMatch(z.t + z.kurz.t, VERBOTEN);
    assert.ok(z.kurz.t.length <= 36, z.kurz.t);
  }
  assert.equal(zahl, 3);
  assert.equal(zwischenfall({ s: m.s }, 20), null);
});

test("Texte des Dorfplatzes halten die Regeln der Szenentexte ein", () => {
  const texte = [];
  for (const h of DORFPLATZ.holperer) {
    assert.ok(h.text.length <= 72 && h.text.endsWith("…"), h.text);
    assert.ok(h.faktor > 0 && h.tor.length && h.nix.length);
    for (const t of h.tor) assert.ok(t.includes("{v}") && t.includes("{a}"), t);
    for (const t of [...h.tor, ...h.nix]) assert.ok(t.length <= 85, `${t.length}: ${t}`);
    texte.push(h.text, ...h.tor, ...h.nix);
  }
  texte.push(...DORFPLATZ.zwischenfaelle.map((z) => z.text));
  assert.equal(new Set(texte).size, texte.length);
  for (const t of texte) assert.doesNotMatch(t, /{\w}s\b/, t);
});

test("Ein Dorfspiel übersteht das Speichern mitten im Spiel", () => {
  const S = dorfspiel("schlagloch"),
    m = eigene(S);
  for (let min = 1; min <= 90; min++)
    for (const l of spieleMinute(S, m, min)) assert.doesNotMatch(l.t || "", VERBOTEN);
  assert.equal(JSON.parse(JSON.stringify(m.dorf)), "maulwurf");
  assert.deepEqual(JSON.parse(JSON.stringify(m.vorfaelle || [])), m.vorfaelle || []);
});

test("Finale: Einlauf, Ehrung und Heimkehr für jeden Manager", () => {
  const S = spiel(0, 1),
    m = endspiel(S, 0, 1);
  for (let n = 0; n < 300; n++) {
    delete m.delle;
    const vor = einlauf(m),
      e = siegerehrung(m, n % 2);
    assert.equal(vor.length, 5);
    assert.deepEqual(e.slice(-2).map((x) => x.bild), ["balkon", "bus"]);
    assert.equal(!!m.delle, e.some((x) => x.bild === "delle"));
    for (const l of [...vor, ...e]) assert.doesNotMatch(l.t, VERBOTEN);
    for (const t of finalbericht(m, { gewonnen: true, c: S.clubs[0], o: S.clubs[1], h: S.hum[0], pokal: "DAU-Pokal" }))
      assert.doesNotMatch(t, VERBOTEN);
  }
  m.s[1].hu = false;
  assert.deepEqual(siegerehrung(m, 1).slice(4).map((x) => x.bild), ["bus"]);
  assert.deepEqual(siegerehrung(m, 0).slice(4).map((x) => x.bild), ["balkon"]);
  for (const liste of Object.values(FINALE.heimkehr)) assert.ok(liste.length >= 6);
});

test("In der Finalwoche klopft es immer, und es geht ums Finale", () => {
  const S = spiel(0, 5),
    e = S.eu.P;
  /* So viele Runden, dass die nächste das Endspiel ist */
  while (e.runden.length < 6) e.runden.push([{ a: 0, b: 1 }]);
  e.runden[e.runden.length - 1] = [{ a: 0, b: 1 }];
  S.rd = 35;
  assert.match(naechstePartie({ ...S, europawoche: true }, 0).titel, /Finale/);
  const gesehen = new Set(),
    anzahl = EREIGNISSE.filter((x) => x.wenn?.finale).length;
  for (let n = 0; n < anzahl; n++) {
    zieheEreignis(S, S.hum[0]);
    assert.ok(EREIGNISSE[S.hum[0].ev.i].wenn.finale);
    gesehen.add(S.hum[0].ev.i);
  }
  assert.equal(gesehen.size, anzahl, "Erst alle verschiedenen, dann von vorn");
  zieheEreignis(S, S.hum[0]);
  assert.ok(EREIGNISSE[S.hum[0].ev.i].wenn.finale);
  for (let n = 0; n < 30; n++) {
    zieheEreignis(S, S.hum[1]);
    assert.ok(!S.hum[1].ev || !EREIGNISSE[S.hum[1].ev.i].wenn?.finale, "Wer nicht im Finale steht, bekommt es nicht");
  }
});

test("International gibt es eigene Szenen nur zwischen zwei Ländern", () => {
  const S = spiel(0),
    fremd = VEREINE.findIndex((v) => v.land && v.land !== "Amateure"),
    m = Object.assign(neuePartie(S, "U", fremd, 0), { pokal: { spiel: 1 } });
  assert.deepEqual(anlaesseVon(m), ["pokal", "europa"]);
  for (let min = 1; min <= 90; min++) for (const l of spieleMinute(S, m, min)) assert.doesNotMatch(l.t || "", VERBOTEN);
  assert.deepEqual(anlaesseVon(Object.assign(neuePartie(S, "U", 1, 0), { pokal: {} })), ["pokal"]);
  assert.deepEqual(anlaesseVon(neuePartie(S, "d1", 1, 0)), []);
  const eigen = Object.entries(SZENEN.szenen).filter(([, s]) => s.nur);
  for (const anlass of ["pokal", "finale", "dorf", "europa"]) assert.ok(eigen.some(([, s]) => s.nur === anlass), anlass);
  for (const [k, s] of eigen) assert.ok(s.aus && s.nix && s.mom && s.gewicht > 0, k);
});

test("Sensation nur im deutschen Pokal und nur gegen einen Kleineren", () => {
  assert.ok(Object.keys(SENSATION).length);
  const S = dorfspiel("ententeich"),
    m = eigene(S);
  assert.ok(istSensation(S, "P", m.s[0].ci, 0));
  assert.ok(!istSensation(S, "P", 0, m.s[0].ci));
  assert.ok(!istSensation(S, "U", m.s[0].ci, 0));
  for (let n = 0; n < 200; n++) for (const t of sensationsbericht(S, m, 0, S.hum[0], n % 2 > 0)) assert.doesNotMatch(t, VERBOTEN);
});
