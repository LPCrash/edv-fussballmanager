/* Prüft den Ablauf der Woche: montags trainieren, am Spieltag aufstellen, dazu die Berichte und die Reiter */
import test from "node:test";
import assert from "node:assert/strict";
import { BERICHTE, MITARBEITER } from "../src/datenbank/index.js";
import { planeGegner } from "../src/kern/beobachtung.js";
import { spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { physioBericht, physioKurz, scoutKurz, trainingKurz, trainingsbericht, zeitung } from "../src/kern/kabine.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { trainiereJetzt, trainiereVorDemSpiel } from "../src/kern/training.js";
import { beginneWoche, schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";

const app = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { querySelector: (q) => (q === "#app" ? app : null), activeElement: null };
globalThis.scrollY = 0;
globalThis.scrollTo = () => {};
globalThis.setTimeout = () => 1;
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { BEREICHE, aktionen, zeichne } = await import("../src/oberflaeche/anzeige.js"),
  { aktionen: team } = await import("../src/bereiche/team.js"),
  { aktionen: tabelle } = await import("../src/bereiche/tabelle.js"),
  { punkte } = await import("../src/bereiche/hinweise.js");

const fit = (c) => c.pl.map((p) => p.fit);
const personal = (koennen = 3) =>
  Object.fromEntries(["co", "physio", "scout"].map((posten) => [posten, MITARBEITER.personen.find((p) => p.posten === posten && p.koennen === koennen).id]));

/** Ein Ligaspieltag steht an, alle haben Luft nach oben bei der Fitness. */
function spiel(...namen) {
  const S = neuesSpiel(namen.map((n, i) => ({ n, club: i })));
  Object.assign(S, { vorb: 0, lose: [], europawoche: false });
  for (const h of S.hum) {
    S.clubs[h.club].tr = "lauf";
    for (const p of S.clubs[h.club].pl) p.fit = 70;
  }
  Object.assign(zustand, { spiel: S, partie: null, bereit: true, reiter: "buero", unterreiter: null });
  return S;
}
function spieltag(S) {
  const d = starteSpieltag(S);
  for (let min = 1; min <= 92; min++) for (const m of d) spieleMinute(S, m, min);
  schliesseSpieltagAb(S, d);
}
const bild = () => {
  zeichne();
  return app.innerHTML;
};

test("Das Training wirkt vor der Aufstellung und nur einmal je Woche", () => {
  const S = spiel("Anna", "Bert"),
    [anna, bert] = S.hum.map((h) => S.clubs[h.club]);
  trainiereJetzt(S, S.hum[0]);
  assert.ok(fit(anna).every((f) => f === 79));
  assert.deepEqual(S.hum[0].trainiert.fit, [70, 79]);
  trainiereJetzt(S, S.hum[0]);
  /* Bert hat nicht selbst trainiert, etwa in Tests und Simulationen: Er kommt vor dem Anpfiff dran */
  trainiereVorDemSpiel(S);
  trainiereVorDemSpiel(S);
  for (const c of [anna, bert]) assert.ok(fit(c).every((f) => f === 79));
  spieltag(S);
  assert.ok(S.hum.every((h) => !h.trainiert), "Nächste Woche wird wieder trainiert");
});

test("In der Pokalwoche gilt ein Training für beide Spiele, in der Vorbereitung gibt es den Schritt nicht", () => {
  const S = spiel("Anna", "Bert"),
    [h, b] = S.hum,
    c = S.clubs[h.club];
  S.vorb = 1;
  trainiereJetzt(S, h);
  assert.ok(!h.trainiert);
  S.vorb = 0;
  /* Anna spielt im Pokal, Bert nicht */
  S.europawoche = true;
  const runde = S.eu.P.runden.at(-1);
  for (const p of runde) for (const k of ["a", "b"]) if (p[k] === b.club) p[k] = 30;
  if (!runde.some((p) => p.a === h.club || p.b === h.club)) runde[0].a = h.club;
  c.tr = "standard";
  trainiereJetzt(S, h);
  assert.equal(c.std, 1);
  trainiereVorDemSpiel(S);
  const d = spieleDurch(S, starteEuropa(S)),
    computer = d.find((m) => m.s.some((x) => x.ci === h.club)).s.find((x) => !x.hu);
  schliesseEuropawocheAb(S, d);
  beginneWoche(S);
  assert.ok(!S.europawoche && S.rd === 0);
  assert.ok(h.trainiert && !b.trainiert, "Wer nicht im Pokal war, trainiert noch");
  assert.equal(c.std, 1, "Das Training wirkt auch am Samstag");
  assert.equal(c.tr, "standard");
  assert.ok(S.clubs[computer.ci].trainiert, "Auch der Gegner trainiert nur einmal");
  spieltag(S);
  assert.ok(!h.trainiert && !c.std && S.clubs.every((v) => !v.trainiert));
});

test("Montag Büro, „Woche starten“, am Spieltag Büro und Aufstellung, dann der nächste Manager und das Spiel", () => {
  const S = spiel("Anna", "Bert");
  assert.match(bild(), /data-a="trainieren">Woche starten</);
  assert.match(app.innerHTML, /Mo\., 19\. August/);
  assert.match(app.innerHTML, /Training der Woche: <span class="y">Waldlauf/);
  for (const r of ["team", "markt", "verein/stadion", "tab"]) {
    aktionen.tab(r);
    assert.match(bild(), /data-a="trainieren">Woche starten</, r);
  }
  aktionen.trainieren();
  assert.match(bild(), /Sa\., 24\. August/);
  assert.equal(zustand.reiter, "buero");
  assert.match(app.innerHTML, /data-a="tab" data-v="team\/aufstellung">Zur Aufstellung</);
  team.train("ball");
  assert.equal(S.clubs[0].tr, "lauf", "Das Training steht fest");
  aktionen.tab("team");
  assert.match(bild(), /aria-selected="true" class="on">Aufstellung/, "Nach dem Training beginnt „Team“ mit der Aufstellung");
  assert.match(app.innerHTML, /data-a="done">Fertig, weiter an Bert</);

  aktionen.done();
  assert.equal(S.turn, 1);
  aktionen.ready();
  assert.match(bild(), /Mo\., 19\. August/, "Für Bert ist noch Montag");
  aktionen.tab("team");
  assert.match(bild(), /aria-selected="true" class="on">Training/);
  aktionen.trainieren();
  /* Nach dem Neuladen geht es am selben Tag weiter */
  aktionen.ready();
  assert.match(bild(), /Sa\., 24\. August[^]*Zur Aufstellung/);
  aktionen.tab("team/taktik");
  assert.match(bild(), /data-a="done">Zum Spieltag</);
  aktionen.done();
  assert.ok(zustand.partie);
  assert.ok(fit(S.clubs[0]).every((f) => f === 79));
});

test("In der Vorbereitung führt der Knopf erst zum Training, dort endet die Woche", () => {
  const S = spiel("Anna");
  S.vorb = 1;
  assert.match(bild(), /data-v="team\/training">Zum Training</);
  aktionen.tab("team/training");
  assert.match(bild(), /Testspiel der Woche[^]*Training der Woche[^]*data-a="done">Woche abschließen</);
});

test("Die Zeitung: montags das Ergebnis, am Spieltag ohne neues Spiel eine Vorschau", () => {
  const S = spiel("Anna");
  spieltag(S);
  S.phase = "office";
  const [h] = S.hum,
    montag = zeitung(S, h);
  assert.ok(montag.bericht && montag.news.length);
  trainiereJetzt(S, h);
  const samstag = zeitung(S, h);
  assert.equal(samstag.bericht, null);
  assert.ok(!samstag.news.some((t) => montag.news.includes(t)));
  assert.ok(samstag.news.every((t) => !/[{}]|undefined/.test(t)));
  h.news.push("Extrablatt");
  assert.ok(zeitung(S, h).news.includes("Extrablatt"), "Was erst nach Montag passiert, steht am Spieltag da");
});

test("Berichte nennen keine Zahlen, nur Spielsysteme, und kommen ohne Mitarbeiter vom Zeugwart", () => {
  const ohneSystem = (t) => t.replace(/\d(-\d)+/g, "");
  for (const art of Object.values(BERICHTE)) assert.doesNotMatch(JSON.stringify(art), /\d/);
  for (const mit of [personal(), personal(1), {}]) {
    const S = spiel("Anna"),
      [h] = S.hum,
      c = S.clubs[0];
    h.mit = mit;
    planeGegner(S);
    Object.assign(c.pl[2], { inj: 1 });
    Object.assign(c.pl[5], { inj: 9 });
    c.pl[7].fit = 40;
    c.pl[8].form = -3;
    for (let tag = 0; tag < 2; tag++) {
      if (tag) trainiereJetzt(S, h);
      const texte = [
        physioKurz(S, h).text,
        ...physioBericht(S, h).zeilen,
        ...(tag ? [trainingKurz(S, h).text] : []),
        ...trainingsbericht(S, h).flatMap((z) => [z.titel || "", z.text]),
        ...(mit.scout ? [scoutKurz(S, h).text] : []),
      ];
      for (const t of texte) {
        assert.doesNotMatch(ohneSystem(t), /\d|[{}]|undefined|NaN/, t);
      }
      assert.ok(texte.some((t) => t.includes(c.pl[5].n)), "Der Verletzte wird genannt");
      assert.equal(physioKurz(S, h).wer === "Zeugwart", !mit.physio);
      assert.equal(!scoutKurz(S, h), !mit.scout);
      assert.equal(trainingsbericht(S, h).length > 0, !!tag, "Der ausführliche Bericht steht immer da");
    }
    aktionen.tab("team/training");
    assert.match(bild(), /müde<\/span>, <span class="fest">2 verletzt<\/span>, <span class="fest">\d+ außer Form/);
    team.befinden();
    assert.match(bild(), new RegExp(`Verletzt:</span> [^<]*${c.pl[5].n.replace(".", "\\.")}`));
    team.befinden();
  }
});

test("Ein Punkt am Reiter steht nur, solange dort etwas zu entscheiden ist", () => {
  const S = spiel("Anna"),
    [h] = S.hum,
    c = S.clubs[0];
  Object.assign(h, { angebote: null, banden: null, ev: null, jugend: [], kauf: [] });
  S.markt.liste = [];
  assert.deepEqual([...punkte()], []);
  h.banden = [{}];
  assert.ok(punkte().has("verein") && punkte().has("verein/geld") && !punkte().has("verein/stadion"));
  h.banden = null;
  c.pl.find((p) => p.id === c.xi[3]).inj = 3;
  assert.ok(punkte().has("team/aufstellung"));
  aktionen.tab("team/aufstellung");
  assert.doesNotMatch(bild(), /class="offen"/, "Die Aufstellung füllt die Lücke selbst");
  assert.deepEqual([...punkte()], []);
});

test("Alle Reiter und Unterreiter zeigen etwas, „Stats“ hat vier", () => {
  const S = spiel("Anna");
  for (const [r, { teile }] of Object.entries(BEREICHE)) {
    for (const t of Object.keys(teile || { "": 0 })) {
      aktionen.tab(t ? `${r}/${t}` : r);
      assert.doesNotMatch(bild().replace(/<[^>]+>/g, " "), /undefined|NaN|\[object/, `${r}/${t}`);
    }
  }
  aktionen.tab("tab");
  assert.deepEqual([...bild().matchAll(/data-a="gruppe"[^>]*>(\w+)/g)].map((x) => x[1]), ["Spiele", "Ligen", "Pokale", "Ehre"]);
  const wahl = () => [...bild().match(/data-wahl="wb"[^]*?<\/select>/)[0].matchAll(/value="([^"]+)"/g)].map((x) => x[1]);
  tabelle.gruppe("ligen");
  assert.equal(wahl()[0], "d1");
  assert.match(app.innerHTML, /value="d\d" selected/);
  tabelle.gruppe("pokale");
  assert.deepEqual(wahl().slice(0, 5), ["P", "L", "C", "U", "pokal-en"]);
  assert.match(app.innerHTML, /value="P" selected/);
});

test("Alte Spielstände: Wer schon trainiert hat, spielt weiter, alte Meldungen wandern in den Bericht", () => {
  const S = spiel("Anna"),
    [h] = S.hum;
  h.trainiert = { t: "lauf", fit: [70, 79], elf: ["6.1", "6.2"], besser: [] };
  h.geuebt = ["K. Test lernt dazu."];
  const T = aktualisiereSpielstand(JSON.parse(JSON.stringify(S))),
    [g] = T.hum;
  assert.ok(!("geuebt" in g) && g.trainiert.geuebt[0] === "K. Test lernt dazu.");
  assert.ok(trainingsbericht(T, g).some((z) => z.text === "K. Test lernt dazu."));
  zustand.spiel = T;
  assert.match(bild(), /Zur Aufstellung/);
});
