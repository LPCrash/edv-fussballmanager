/* Prüft den Ablauf der Woche: montags trainieren, am Spieltag aufstellen, dazu die Berichte und die Reiter */
import test from "node:test";
import assert from "node:assert/strict";
import { BERICHTE, EREIGNISSE, MITARBEITER } from "../src/datenbank/index.js";
import { planeGegner } from "../src/kern/beobachtung.js";
import { ereignistexte } from "../src/kern/ereignisse.js";
import { hatMontag, istImPokal, spieleDurch, starteEuropa } from "../src/kern/europa.js";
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
  pokalwoche(S, h.club);
  c.tr = "standard";
  trainiereJetzt(S, h);
  assert.equal(c.std, 1);
  trainiereVorDemSpiel(S);
  const d = spieleDurch(S, starteEuropa(S)),
    computer = d.find((m) => m.s.some((x) => x.ci === h.club)).s.find((x) => !x.hu);
  schliesseEuropawocheAb(S, d);
  beginneWoche(S);
  assert.ok(!S.europawoche && S.rd === 0);
  assert.ok(h.trainiert && !b.trainiert, "Trainiert hat nur, wer im Pokal spielte oder den Montag hinter sich hat");
  assert.equal(c.std, 1, "Das Training wirkt auch am Samstag");
  assert.equal(c.tr, "standard");
  assert.ok(S.clubs[computer.ci].trainiert, "Auch der Gegner trainiert nur einmal");
  spieltag(S);
  assert.ok(!h.trainiert && !c.std && S.clubs.every((v) => !v.trainiert));
});

/** Drückt den großen Knopf, öffnet die Tür für den Nächsten und liefert „Wer, Tag“. */
function weiter() {
  bild();
  const [, a] = app.innerHTML.match(/class="go" data-a="(\w+)"(?: data-v="[^"]+")?>/);
  if (a === "tab") {
    aktionen.tab("team/aufstellung");
    return weiter();
  }
  aktionen[a]();
  if (zustand.partie) return "Anpfiff";
  if (zustand.spiel.hum.length > 1) assert.match(bild(), /ist dran/);
  aktionen.ready();
  return lage();
}
const lage = () => {
  const [, name] = bild().match(/class="y" style="font-weight:400">(\w+)</),
    [, tag] = app.innerHTML.match(/<span class="c">(\w\w)\., /);
  return `${name} ${tag}`;
};

test("Erst haben alle Montag, dann stellen alle für den Samstag auf", () => {
  const S = spiel("Anna", "Bert");
  assert.match(bild(), /data-a="trainieren">Fertig, weiter an Bert</);
  assert.match(app.innerHTML, /Training der Woche: <span class="y">Waldlauf/);
  assert.equal(lage(), "Anna Mo");
  assert.equal(weiter(), "Bert Mo");
  for (const r of ["team", "markt", "verein/stadion", "tab"]) {
    aktionen.tab(r);
    assert.match(bild(), /data-a="trainieren">Woche starten</, `Beim Letzten, ${r}`);
  }
  aktionen.tab("team");
  assert.match(bild(), /aria-selected="true" class="on">Training/);
  assert.equal(weiter(), "Anna Sa");
  assert.equal(zustand.reiter, "buero");
  assert.match(app.innerHTML, /data-a="tab" data-v="team\/aufstellung">Zur Aufstellung</);
  team.train("ball");
  assert.equal(S.clubs[0].tr, "lauf", "Das Training steht fest");
  aktionen.tab("team");
  assert.match(bild(), /aria-selected="true" class="on">Aufstellung/, "Nach dem Training beginnt „Team“ mit der Aufstellung");
  assert.match(app.innerHTML, /data-a="done">Fertig, weiter an Bert</);
  assert.equal(weiter(), "Bert Sa");
  aktionen.tab("team/taktik");
  assert.match(bild(), /data-a="done">Zum Spieltag</);
  assert.equal(weiter(), "Anpfiff");
  assert.ok(S.hum.every((h) => fit(S.clubs[h.club]).every((f) => f === 79)));
});

test("Allein geht es nach „Woche starten“ ohne Übergabe zum Spieltag", () => {
  spiel("Anna");
  assert.match(bild(), /data-a="trainieren">Woche starten</);
  aktionen.trainieren();
  assert.ok(zustand.bereit);
  assert.equal(lage(), "Anna Sa");
});

/** Nur die genannten Manager sind noch im DAU-Pokal. */
function pokalwoche(S, ...dabei) {
  S.europawoche = true;
  const runde = S.eu.P.runden.at(-1);
  for (const p of runde) for (const k of ["a", "b"]) if (S.hum.some((h) => h.club === p[k])) p[k] = 30;
  dabei.forEach((club, i) => (runde[i].a = club));
}

test("Pokalwoche: alle Montag, Mittwoch nur wer im Pokal ist, Samstag wieder alle", () => {
  const S = spiel("Anna", "Bert", "Cleo"),
    [anna, bert] = S.hum;
  pokalwoche(S, bert.club);
  assert.equal(lage(), "Anna Mo");
  assert.match(app.innerHTML, /Sa\., 24\. August/, "Anna sieht ihr Ligaspiel");
  assert.equal(weiter(), "Bert Mo");
  assert.match(app.innerHTML, /Mi\., 21\. August/);
  assert.equal(weiter(), "Cleo Mo");
  assert.match(app.innerHTML, /data-a="trainieren">Woche starten</);
  assert.equal(weiter(), "Bert Mi");
  aktionen.tab("team");
  assert.match(bild(), /data-a="done">Zum DAU-Pokal</);
  const gegner = anna.geg.ci;
  aktionen.done();
  assert.ok(zustand.partie);
  zustand.partie = null;
  schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
  S.lose = [];
  beginneWoche(S);
  zustand.bereit = true;
  assert.ok(S.hum.every((h) => h.trainiert), "Montag war schon");
  assert.equal(lage(), "Anna Sa");
  assert.equal(anna.geg.ci, gegner, "Der Gegner vom Bericht am Montag bleibt");
  assert.equal(weiter(), "Bert Sa");
  assert.equal(weiter(), "Cleo Sa");
  assert.equal(weiter(), "Anpfiff");
});

test("In der Finalwoche hat nur Montag, wer noch ein Endspiel hat", () => {
  const S = spiel("Anna", "Bert");
  assert.ok(S.hum.every((h) => hatMontag(S, h)));
  pokalwoche(S);
  S.rd = 34;
  assert.ok(!S.hum.some((h) => hatMontag(S, h)));
  planeGegner(S);
});

test("Alte Spielstände: Hat erst einer trainiert, geht es trotzdem weiter", () => {
  for (const [wer, turn] of [[0, 0], [0, 1], [1, 1]]) {
    const S = spiel("Anna", "Bert");
    trainiereJetzt(S, S.hum[wer]);
    S.turn = turn;
    let schritte = 0;
    while (weiter() !== "Anpfiff") assert.ok(++schritte < 6);
  }
});

test("In der Vorbereitung heißt der Knopf auf jeder Seite „Woche starten“", () => {
  const S = spiel("Anna");
  S.vorb = 1;
  for (const r of ["buero", "buero/manager", "team/aufstellung", "markt", "verein", "tab"]) {
    aktionen.tab(r);
    assert.match(bild(), /class="go" data-a="done">Woche starten</, r);
  }
  aktionen.tab("team/training");
  assert.match(bild(), /Testspiel der Woche[^]*Training der Woche[^]*data-a="done">Woche starten</);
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

test("Nach dem Spiel sagt der Co-Trainer, ob der Plan gesessen hat, vor dem nächsten Training und nicht ohne ihn", () => {
  const S = spiel("Anna", "Bert"),
    [anna, bert] = S.hum;
  anna.mit = personal();
  bert.mit = {};
  planeGegner(S);
  trainiereVorDemSpiel(S);
  for (const h of S.hum) h.geg.s = "abwehr";
  S.clubs[0].tac.aus = 1;
  spieltag(S);
  beginneWoche(S);
  assert.ok(["ja", "teils"].includes(anna.kabine.plan), "Ganz selten verschätzt sich auch der Beste");
  anna.kabine.plan = "ja";
  assert.ok(BERICHTE.co.plan.ja.includes(trainingKurz(S, anna).text));
  assert.equal(bert.kabine.plan, "nein");
  assert.equal(trainingKurz(S, bert), null, "Der Zeugwart hat keine Ahnung von Taktik");
  const seite = bild();
  assert.match(seite, /Co-Trainer:/);
  assert.match(seite, /Training der Woche:/);
  trainiereJetzt(S, anna);
  const danach = trainingKurz(S, anna).text;
  assert.ok(!BERICHTE.co.plan.ja.some((t) => danach.includes(t)), "Nach dem Training geht es ums Training");
  /* Nach einem Pokalspiel am Mittwoch ist das Urteil am Samstag wieder neu */
  anna.kabine.plan = "nein";
  anna.trainiert.news = 0;
  assert.ok(BERICHTE.co.plan.nein.some((t) => trainingKurz(S, anna).text.startsWith(t)));
});

test("Am Spieltag heißt es „heute“, im Büro und wenn es klopft", () => {
  const S = spiel("Anna"),
    [h] = S.hum,
    i = EREIGNISSE.findIndex((e) => e.text.includes("am Samstag") && !e.wenn);
  planeGegner(S);
  h.ev = { i, n: {} };
  assert.match(bild(), /<h2>Nächstes Spiel</);
  assert.match(ereignistexte(S, h).text, /am Samstag/);
  trainiereJetzt(S, h);
  assert.match(bild(), /<h2>Heutiges Spiel</);
  assert.match(ereignistexte(S, h).text, /braucht heute/);
  /* Am Pokalmittwoch liegt der Samstag noch vor uns */
  pokalwoche(S, h.club);
  assert.ok(istImPokal(S, h.club));
  assert.match(ereignistexte(S, h).text, /am Samstag/);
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
