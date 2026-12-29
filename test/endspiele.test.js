/* Prüft die Endspiele nach dem letzten Spieltag: Termine, Ablauf, Vorstand, alte Saisons */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.document = { querySelector: () => null };
const { EREIGNISSE, POKALE } = await import("../src/datenbank/index.js"),
  { beendeteSaison, ehrentafel } = await import("../src/kern/archiv.js"),
  { pokaltermine, spieleDurch, starteEuropa, stehtImEndspiel } = await import("../src/kern/europa.js"),
  { heute, pokaldatum } = await import("../src/kern/kalender.js"),
  { SPIELTAGE, neueSaison, neuesSpiel, spieleHintergrund } = await import("../src/kern/liga.js"),
  { saisonspiele } = await import("../src/kern/saisonspiele.js"),
  { starteSpieltag } = await import("../src/kern/spielberechnung.js"),
  { beginneWoche, schliesseEuropawocheAb, schliesseSpieltagAb } = await import("../src/kern/woche.js"),
  { ansichtEndspiele, ansichtErgebnis } = await import("../src/bereiche/saison.js"),
  { ansichtSaisonende } = await import("../src/bereiche/saisonende.js"),
  { ansicht: buero } = await import("../src/bereiche/buero.js"),
  { ansicht: stats } = await import("../src/bereiche/tabelle.js"),
  { zustand } = await import("../src/oberflaeche/zustand.js");

const VERBOTEN = /{\w}|undefined|NaN|\?\?/;
const text = (html) => html.replace(/<[^>]+>/g, " ");
const GAESTE = [100, 101, 102, 103, 104, 105, 106, 107];

/** Vor dem 34. Spieltag, alle vier Endspiele ausgelost. `finals` nennt je Pokal die beiden Vereine. */
function vorDemLetzten(clubs, finals = {}) {
  const S = neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
  S.vorb = 0;
  S.lose = [];
  for (const l of S.ligen) while (l.res.length < SPIELTAGE - 1) spieleHintergrund(S, l);
  S.rd = SPIELTAGE - 1;
  Object.keys(POKALE).forEach((k, i) => {
    const e = S.eu[k],
      [a, b] = finals[k] || GAESTE.slice(2 * i),
      n = k === "P" ? 6 : k === "U" ? 5 : 4;
    e.runden = Array.from({ length: n }, () => [{ a: 90, b: 91, hin: [1, 0], rueck: [0, 0], w: 90, zus: "" }]);
    e.runden[n - 1] = [{ a, b, hin: null, rueck: null, w: null, zus: "" }];
  });
  zustand.spiel = S;
  zustand.partie = null;
  return S;
}
const letzterSpieltag = (S) => schliesseSpieltagAb(S, starteSpieltag(S));
/** Ein Endspielabend, den der erste Manager gewinnt (1) oder verliert (-1). */
function endspiel(S, d) {
  const partien = spieleDurch(S, starteEuropa(S)),
    m = partien[0],
    i = m.s.findIndex((x) => x.hu);
  assert.equal(partien.length, 1);
  assert.ok(m.finale && m.neutral);
  delete m.elf;
  m.g = (d > 0) === (i === 0) ? [2, 0] : [0, 2];
  schliesseEuropawocheAb(S, partien);
}

test("Jedes Endspiel hat nach dem letzten Spieltag einen eigenen Abend", () => {
  const e = { spaet: 1, frueh: 1 },
    tage = (k, e) => Array.from({ length: k === "P" ? 6 : k === "U" ? 5 : 4 }, (_, nr) => pokaltermine(k, nr, e).tage);
  assert.deepEqual(["U", "P", "C", "L"].map((k) => pokaldatum(tage(k, e).at(-1)[0])), [
    "Mi., 21. Mai",
    "Sa., 24. Mai",
    "Mi., 28. Mai",
    "Sa., 31. Mai",
  ]);
  assert.deepEqual(tage("P", e).slice(0, 5).map(([t]) => pokaldatum(t).split(", ")[1]), ["21. August", "2. Oktober", "4. Dezember", "5. Februar", "26. März"]);
  assert.deepEqual(tage("L", e).slice(0, 3).flat().map((t) => pokaldatum(t).split(", ")[1]), ["16. Oktober", "30. Oktober", "26. Februar", "12. März", "9. April", "23. April"]);
  assert.deepEqual([34, 35, 36, 37].map((rd) => heute({ rd, europawoche: true }, 2)), ["Mo., 19. Mai", "Do., 22. Mai", "Mo., 26. Mai", "Do., 29. Mai"]);
  /* Nie zwei Wettbewerbe eines Vereins am selben Abend */
  const deutsch = tage("P", e).flat();
  for (const k of ["L", "C", "U"]) assert.ok(tage(k, e).flat().every((t) => !deutsch.includes(t)), k);
  /* Saisons von früher behalten ihre Termine */
  assert.deepEqual(tage("U", { frueh: 1 }).at(-1), [30, 32]);
  assert.deepEqual(tage("P", { frueh: 1 }).at(-1), [33]);
});

test("Ohne Manager im Finale: alle Endspiele auf einer Seite, dann der Abschluss", () => {
  const S = vorDemLetzten([0]);
  letzterSpieltag(S);
  assert.equal(S.phase, "result");
  assert.match(ansichtErgebnis(), /Zu den Endspielen/);
  assert.equal(ehrentafel(S)[0].sieger.L, null);
  assert.ok(ehrentafel(S)[0].meister.d1 != null, "Der Meister steht schon fest");
  beginneWoche(S);
  assert.deepEqual(S.endspiele, ["U", "P", "C", "L"]);
  const seite = text(ansichtEndspiele());
  assert.doesNotMatch(seite, VERBOTEN);
  assert.match(seite, /IDE-Pokal, Mi., 21. Mai[^]*DAU-Pokal, Sa., 24. Mai[^]*EPS-Pokal, Mi., 28. Mai[^]*ESC-Pokal, Sa., 31. Mai[^]*Zum Saisonabschluss/);
  beginneWoche(S);
  assert.equal(S.phase, "end");
  assert.ok(Object.values(S.eu).every((e) => e.sieger != null));
  assert.doesNotMatch(text(ansichtSaisonende()), VERBOTEN);
});

test("Zwei Endspiele eines Managers: vor jedem ins Büro, dort klopft es", () => {
  const S = vorDemLetzten([0, 1], { P: [0, 5], L: [100, 0], C: [1, 101] });
  for (const h of S.hum) S.clubs[h.club].board = 80;
  letzterSpieltag(S);
  assert.match(ansichtErgebnis(), /Zum Finale im IDE-Pokal/);
  beginneWoche(S);
  assert.deepEqual([S.phase, S.endspiele], ["finals", ["U"]]);
  assert.match(ansichtEndspiele(), /Zum Büro/);
  const abende = [];
  for (const [wer, tag] of [[0, "Sa., 24. Mai"], [1, "Mi., 28. Mai"], [0, "Sa., 31. Mai"]]) {
    beginneWoche(S);
    assert.deepEqual([S.phase, S.turn, S.europawoche], ["office", wer, true]);
    assert.ok(EREIGNISSE[S.hum[wer].ev.i].wenn.finale);
    assert.match(buero(), new RegExp(tag));
    assert.doesNotMatch(text(buero()), VERBOTEN);
    abende.push(S.rd);
    endspiel(S, 1);
    assert.equal(S.phase, "result");
  }
  assert.deepEqual(abende, [35, 36, 37]);
  assert.match(ansichtErgebnis(), /Zum Saisonabschluss/);
  beginneWoche(S);
  assert.equal(S.phase, "end");
  assert.deepEqual(S.hum.map((h) => h.titel.map(([k]) => k).filter((k) => POKALE[k])), [["P", "L"], ["C"]]);
  neueSaison(S);
  const alt = saisonspiele(beendeteSaison(S, 1), 0);
  assert.equal(alt.at(-1).datum, "Sa., 31. Mai");
  assert.equal(S.rd, 0);
});

test("Der Vorstand wartet mit der Entlassung bis nach dem Endspiel", () => {
  for (const [ausgang, bleibt] of [[1, true], [-1, false]]) {
    const S = vorDemLetzten([0], { P: [0, 5] }),
      [h] = S.hum;
    Object.assign(S.clubs[0], { board: 0, cash: -99999 });
    letzterSpieltag(S);
    S.clubs[0].board = 0;
    assert.equal(h.club, 0);
    assert.ok(h.news.some((t) => t.includes("Koffer")));
    assert.ok(stehtImEndspiel(S, 0));
    beginneWoche(S);
    beginneWoche(S);
    assert.equal(S.rd, 35);
    endspiel(S, ausgang);
    assert.equal(h.club === 0, bleibt);
    assert.equal(!!h.gefeuert, !bleibt);
    while (S.phase !== "end") beginneWoche(S);
    assert.doesNotMatch(text(ansichtSaisonende()), VERBOTEN);
  }
});

test("Wer am letzten Spieltag fliegt, landet bei keinem Verein mit Endspiel", () => {
  for (let n = 0; n < 5; n++) {
    const S = vorDemLetzten([0]),
      d1 = S.ligen.find((l) => l.id === "d1").cl.filter((i) => i);
    ["P", "L", "C", "U"].forEach((k, i) => Object.assign(S.eu[k].runden.at(-1)[0], { a: d1[2 * i], b: d1[2 * i + 1] }));
    Object.assign(S.clubs[0], { board: 0, cash: -99999 });
    letzterSpieltag(S);
    assert.ok(S.hum[0].gefeuert);
    assert.ok(!stehtImEndspiel(S, S.hum[0].club));
    beginneWoche(S);
    assert.equal(S.endspiele.length, 4);
  }
});

test("Hilfe unter Stats: Auch das IDE-Finale ist jetzt ein einziges Spiel, in alten Saisons nicht", () => {
  const S = vorDemLetzten([0]);
  Object.assign(zustand, { wettbewerb: "U", hilfe: true });
  assert.match(stats(), /ein einziges Spiel/);
  delete S.eu.U.spaet;
  assert.doesNotMatch(stats(), /ein einziges Spiel/);
  Object.assign(zustand, { wettbewerb: null, hilfe: false });
});
