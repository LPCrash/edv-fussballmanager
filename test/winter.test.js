/* Prüft Winterpause, frühe 1. Pokalrunde und Spielstände bis 0.2.12.1 an jeder Stelle der Saison */
import test from "node:test";
import assert from "node:assert/strict";
import { EREIGNISSE } from "../src/datenbank/index.js";
import { beendeteSaison } from "../src/kern/archiv.js";
import { spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { aktualisiereSpielstand, deutscheVereine, neueSaison, neuesSpiel } from "../src/kern/liga.js";
import { saisonspiele } from "../src/kern/saisonspiele.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";
import { marktOffen } from "../src/kern/transfers.js";
import { istWinter, naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { beginneWoche, schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";
import { zumEndspiel } from "./hilfe.js";

const spiel = (...clubs) => neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));

/** Ein Schritt im Spiel, wie ihn die Knöpfe auslösen. Liefert, was gespielt wurde. */
function schritt(S) {
  for (const h of S.hum) S.clubs[h.club].board = 80;
  const wann = `${S.rd}`;
  if (S.phase === "result") beginneWoche(S);
  if (S.vorb) {
    const art = (istWinter(S) ? "W" : "V") + S.vorb;
    spieleVorbereitungswoche(S);
    naechsteVorbereitungswoche(S);
    return art;
  }
  if (S.europawoche) {
    const d = spieleDurch(S, starteEuropa(S));
    schliesseEuropawocheAb(S, d);
    zumEndspiel(S);
    return [...new Set(d.map((m) => m.wb))].sort().join("") + wann;
  }
  schliesseSpieltagAb(S, starteSpieltag(S));
  const tag = S.rd;
  zumEndspiel(S);
  return "S" + tag;
}

function spieleBis(S, fertig) {
  const plan = [];
  while (S.phase !== "end" && !fertig?.(S)) plan.push(schritt(S));
  return plan;
}

/** Macht aus einem Spiel von heute eines aus 0.2.12.1: alter Pokaltermin, keine Winterpause. */
function vonFrueher(S) {
  S.v = 11;
  delete S.lose;
  delete S.eu.P.frueh;
  for (const e of Object.values(S.eu)) delete e.spaet;
}

const pokalspiele = (S) => S.eu.P.runden.map((r) => r.filter((p) => p.hin).length);

test("Saisonablauf: Pokal vor dem 1. Spieltag, zwei Winterwochen vor dem 18.", () => {
  const S = spiel(0, 20);
  for (let saison = 0; saison < 2; saison++) {
    const plan = spieleBis(S);
    assert.deepEqual(plan.slice(0, 4), ["V1", "V2", "P0", "S1"]);
    assert.deepEqual(
      plan.filter((x) => x[0] === "W"),
      ["W1", "W2"],
    );
    const w = plan.indexOf("W1");
    assert.match(plan[w - 1], /^(S17|[CLU]+17)$/);
    assert.deepEqual(plan.slice(w, w + 3), ["W1", "W2", "S18"]);
    assert.equal(plan.filter((x) => x[0] === "S").length, 34);
    assert.deepEqual(pokalspiele(S), [32, 16, 8, 4, 2, 1]);
    assert.equal(saisonspiele(S, S.hum[0].club)[0].wb, "P");
    neueSaison(S);
    assert.equal(saisonspiele(beendeteSaison(S, S.season - 1), S.hum[0].club)[0].datum, "Mi., 21. August");
  }
});

test("Winterwochen: weder Gehälter noch Sperren, Verletzungen heilen überall, danach ist der Markt zu", () => {
  const S = spiel(0);
  spieleBis(S, (s) => s.rd === 17 && s.phase === "result" && !s.europawoche);
  assert.ok(!marktOffen(S));
  const [h] = S.hum,
    wer = [S.clubs[0], S.clubs[1], S.clubs[30]].map((c) => c.pl[4]),
    [gesperrt] = S.clubs[1].pl;
  for (const c of S.clubs) for (const p of c.pl) Object.assign(p, { inj: 0, fit: 80 });
  h.mit = {};
  for (const p of wer) Object.assign(p, { inj: 2, ausfall: 0 });
  gesperrt.sus = 2;
  beginneWoche(S);
  assert.ok(istWinter(S) && marktOffen(S));
  for (const i of deutscheVereine(S)) assert.ok(S.clubs[i].pl.every((p) => p.fit === 74 || p.seit));
  h.test.wahl = "frei";
  /* Dieselbe Elf wie vorher, der Co-Trainer pfuscht nicht hinein */
  const elf = [...S.clubs[0].xi],
    kasse = S.clubs[0].cash;
  schritt(S);
  h.test.wahl = "frei";
  assert.ok(marktOffen(S));
  schritt(S);
  assert.equal(S.clubs[0].cash, kasse);
  assert.deepEqual(S.clubs[0].xi, elf);
  assert.ok(wer.every((p) => !p.inj));
  assert.equal(gesperrt.sus, 2);
  assert.ok(!marktOffen(S) && !S.vorb && h.geg);
});

test("Im Winter klopfen nur Winterereignisse, im Sommer keine", () => {
  const winter = new Set();
  for (let n = 0; n < 12; n++) {
    const S = spiel(0, 20, 40);
    S.vorb = 0;
    S.rd = 17;
    for (const h of S.hum) h.ev = null;
    beginneWoche(S);
    for (const h of S.hum) if (h.ev) winter.add(h.ev.i);
    naechsteVorbereitungswoche(S);
    for (const h of S.hum) if (h.ev) winter.add(h.ev.i);
  }
  assert.ok(winter.size > 4);
  for (const i of winter) assert.ok(EREIGNISSE[i].wenn.winter);
});

test("Spielstände bis 0.2.12.1 laufen an jeder Stelle weiter, keine Pokalrunde fehlt oder kommt doppelt", () => {
  /* Bis zu dieser Stelle mit den alten Terminen spielen, dann laden */
  const stellen = {
    "Vorbereitung 1": [(S) => S.vorb === 1, "P0"],
    "Vorbereitung 2": [(S) => S.vorb === 2, "P0"],
    "vor dem 1. Spieltag": [(S) => !S.vorb && !S.rd, "P1"],
    "1. Pokalrunde": [(S) => S.rd === 1 && S.europawoche, "P1"],
    "nach der 1. Pokalrunde": [(S) => S.rd === 1 && S.eu.P.runden.length === 2, null],
    "5. Spieltag": [(S) => S.rd === 5, null],
    "vor dem 18. Spieltag": [(S) => S.rd === 17 && !S.europawoche, null],
    "vor dem 19. Spieltag": [(S) => S.rd === 18, null],
    "25. Spieltag": [(S) => S.rd === 25, null],
  };
  for (const [name, [da, pokal]] of Object.entries(stellen)) {
    let S = spiel(0, 20);
    vonFrueher(S);
    while (!da(S)) {
      for (const h of S.hum) S.clubs[h.club].board = 80;
      if (S.vorb) {
        spieleVorbereitungswoche(S);
        naechsteVorbereitungswoche(S);
      } else if (S.europawoche) schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
      else schliesseSpieltagAb(S, starteSpieltag(S));
      S.phase = "office";
    }
    S = aktualisiereSpielstand(JSON.parse(JSON.stringify(S)));
    assert.equal(S.v, 12);
    if (name === "vor dem 19. Spieltag") assert.ok(marktOffen(S), "Das alte Fenster läuft zu Ende");
    const vorher = S.rd,
      plan = spieleBis(S);
    if (pokal) assert.ok(plan.includes(pokal), `${name}: ${plan}`);
    assert.equal(plan.filter((x) => x === "P0" || x === "P1").length, pokal ? 1 : 0, `${name}: ${plan}`);
    assert.equal(plan.filter((x) => x[0] === "W").length, vorher < 18 ? 2 : 0, `${name}: ${plan}`);
    assert.deepEqual(pokalspiele(S), [32, 16, 8, 4, 2, 1], name);
    assert.ok(!marktOffen(S));
    neueSaison(S);
    assert.deepEqual(spieleBis(S, (s) => s.rd === 1).slice(0, 4), ["V1", "V2", "P0", "S1"], name);
  }
});

test("Spielstand auf der Ergebnisseite und mitten im 18. Spieltag", () => {
  const S = spiel(0);
  spieleBis(S, (s) => s.rd === 17 && s.phase === "result" && !s.europawoche);
  const auf = (x) => aktualisiereSpielstand({ ...structuredClone(S), v: 11, ...x });
  const seite = auf({});
  assert.ok(!seite.vorb);
  beginneWoche(seite);
  assert.equal(seite.vorb, 1);
  const mitten = auf({ phase: "office", live: {} });
  assert.ok(!mitten.vorb && mitten.live && marktOffen({ ...mitten, rd: 18 }));
});
