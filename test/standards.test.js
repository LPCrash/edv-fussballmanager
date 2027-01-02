/* Prüft Standards: Schützenwahl, Vorschlag des Co-Trainers und was die Fähigkeiten bringen */
import test from "node:test";
import assert from "node:assert/strict";
import { MITARBEITER, STANDARDS } from "../src/datenbank/index.js";
import { besteElf } from "../src/kern/aufstellung.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag, wechsle } from "../src/kern/spielberechnung.js";
import {
  AUFGABEN,
  besetze,
  eignung,
  feldspieler,
  planeStandards,
  rangliste,
  schuetzeFuer,
  schuetzen,
  ueberlasseStandards,
  waehleSchuetzen,
} from "../src/kern/standards.js";
import { spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { werteVon } from "../src/kern/werte.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, standardsAufDerBank, standardsImTeam } = await import("../src/oberflaeche/standards.js");

/** Neues Spiel ohne Fähigkeiten, alle gleich fit. */
function spiel() {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  for (const c of S.clubs) {
    for (const p of c.pl) Object.assign(p, { t: "", ks: undefined, fit: 90, form: 0 });
    if (c.pl.length) c.xi = besteElf(c);
  }
  return S;
}
const partie = (S) => starteSpieltag(S).find((m) => m.s.some((x) => x.hu)),
  mensch = (m) => m.s.find((x) => x.hu),
  coTrainer = (sterne) => MITARBEITER.personen.find((p) => p.posten === "co" && p.koennen === sterne)?.id;

test("Der Erste tritt an, sonst der Zweite, sonst springt jemand ein", () => {
  const x = mensch(partie(spiel())),
    [a, b, c] = feldspieler(x);
  waehleSchuetzen(x, "ecke", 0, a.id);
  waehleSchuetzen(x, "ecke", 1, b.id);
  assert.equal(schuetzeFuer(x, "ecke"), a);
  x.xi[x.xi.indexOf(a.id)] = null;
  assert.equal(schuetzeFuer(x, "ecke"), b);
  wechsle(x, x.xi.indexOf(b.id), x.c.pl.find((p) => p.pos !== "T" && !x.xi.includes(p.id) && p !== a).id);
  const ersatz = schuetzeFuer(x, "ecke");
  assert.ok(feldspieler(x).includes(ersatz) && ersatz !== a && ersatz !== b);
  assert.deepEqual(schuetzen(x, "ecke"), [a.id, b.id], "Die Wahl bleibt stehen");
  waehleSchuetzen(x, "elf", 0, c.id);
  waehleSchuetzen(x, "elf", 1, a.id);
  waehleSchuetzen(x, "elf", 0, a.id);
  assert.deepEqual(schuetzen(x, "elf"), [a.id, c.id], "Wer schon Zweiter ist, tauscht");
});

test("Der Co-Trainer findet den Besten je nach Sternen, aber nie immer", () => {
  const S = spiel(),
    h = S.hum[0],
    c = S.clubs[0],
    wochen = 1500;
  [0.4, 0.55, 0.7, 0.85].forEach((soll, sterne) => {
    h.mit = sterne ? { co: coTrainer(sterne) } : {};
    let treffer = 0;
    for (S.rd = 0; S.rd < wochen; S.rd++) {
      planeStandards(S, h);
      const x = { c, xi: c.xi };
      for (const art of AUFGABEN) {
        const liste = rangliste(x, art).map((p) => p.id),
          platz = liste.indexOf(schuetzen(c, art)[0]);
        assert.ok(platz >= 0 && platz <= 3);
        treffer += platz === 0;
      }
    }
    assert.ok(Math.abs(treffer / wochen / AUFGABEN.length - soll) < 0.04, `${sterne} Sterne: ${treffer}`);
  });
});

test("Er legt sich für die Woche fest, auch bis zum Anpfiff", () => {
  const S = spiel(),
    c = S.clubs[0];
  planeStandards(S, S.hum[0]);
  const vorher = structuredClone(c.vorschlag);
  for (let i = 0; i < 20; i++) {
    ueberlasseStandards(c);
    planeStandards(S, S.hum[0]);
  }
  assert.deepEqual(c.vorschlag, vorher);
  const x = mensch(partie(S));
  for (const art of AUFGABEN) assert.deepEqual(schuetzen(x, art), vorher.wahl[art]);
  const elf = c.xi.join();
  c.xi = [c.xi[0], ...c.xi.slice(2), c.pl.find((p) => p.pos !== "T" && !c.xi.includes(p.id)).id];
  planeStandards(S, S.hum[0]);
  assert.notEqual(c.xi.join(), elf);
  assert.deepEqual(c.vorschlag.los, vorher.los, "Eine andere Elf bringt kein neues Los");
  S.rd++;
  planeStandards(S, S.hum[0]);
  assert.notDeepEqual(c.vorschlag.los, vorher.los);
});

test("Computervereine nehmen immer ihren Besten", () => {
  const x = partie(spiel()).s.find((q) => !q.hu),
    kann = feldspieler(x).at(-1);
  for (const [t, art] of [["eis", "elf"], ["frei", "frei"], ["flanke", "flanke"], ["flanke", "ecke"]]) {
    kann.t = t;
    assert.equal(schuetzeFuer(x, art), kann, art);
  }
});

test("Fähigkeiten zählen am meisten, Stärke ein wenig", () => {
  const x = mensch(partie(spiel())),
    [a, b] = feldspieler(x),
    mit = (t, art) => eignung(x, Object.assign(a, { t }), art),
    faktor = (t, art) => mit(t, art) / mit("", art);
  assert.ok(Math.abs(faktor("frei", "frei") - 3) < 0.01);
  assert.ok(Math.abs(faktor("flanke", "ecke") - 1.3) < 0.01 && Math.abs(faktor("flanke", "flanke") - 1.3) < 0.01);
  assert.ok(faktor("eis", "elf") > 1.1 && faktor("tod", "elf") < 0.8);
  /* Derselbe Spieler, nur zwei Punkte stärker: Sonst entscheiden die Einzelwerte mit */
  werteVon(b);
  for (const k of ["pos", "form", "fit", "nv", "age"]) a[k] = b[k];
  a.t = b.t = "";
  Object.assign(a, { s: b.s + 2, we: b.we.map((v) => v + 2) });
  for (const art of AUFGABEN) {
    const plus = eignung(x, a, art) / eignung(x, b, art);
    assert.ok(plus > 1 && plus < 1.25, `${art}: ${plus}`);
  }
});

test("Wer die Ecke tritt, köpft nicht selbst, und der Freistoßschütze schießt selbst", () => {
  const x = mensch(partie(spiel())),
    [s, a, b] = feldspieler(x);
  for (const art of AUFGABEN) waehleSchuetzen(x, art, 0, s.id);
  for (const szene of ["ecke", "halbfeld"]) {
    assert.deepEqual(besetze(x, szene, a, b, [a, b, s]), [a, s]);
    const [kopf, fuss] = besetze(x, szene, s, b, [a, b, s]);
    assert.ok(kopf !== s && fuss === s);
  }
  for (const szene of ["frei", "elfer"]) assert.deepEqual(besetze(x, szene, a, s, [a, b, s]), [s, a]);
  assert.deepEqual(besetze(x, "kombi", a, b, [a, b]), [a, b]);
});

test("Im Spiel treten nur die Gewählten an", () => {
  const S = spiel();
  let elfer = 0,
    frei = 0;
  for (let n = 0; n < 60; n++) {
    for (const c of S.clubs.slice(0, 54)) for (const p of c.pl) Object.assign(p, { inj: 0, sus: 0, red: 0, yel: 0, fit: 90, t: "" });
    const m = partie(S),
      x = mensch(m),
      [a, b] = feldspieler(x);
    waehleSchuetzen(x, "elf", 0, a.id);
    waehleSchuetzen(x, "frei", 0, b.id);
    for (let min = 1; min <= 90 && x.xi.includes(a.id) && x.xi.includes(b.id); min++) {
      x.erl = [];
      spieleMinute(S, m, min);
      for (const [id, was] of x.erl) {
        if (/^elfer(tor|daneben)/.test(was)) elfer += assert.equal(id, a.id) ?? 1;
        if (/^frei/.test(was)) frei += assert.equal(id, b.id) ?? 1;
      }
    }
  }
  assert.ok(elfer > 3 && frei > 8, `${elfer} Elfmeter, ${frei} Freistöße`);
});

test("Eigene Wahl gilt weiter, auf der Trainerbank nur für dieses Spiel", () => {
  const S = (zustand.spiel = spiel()),
    c = S.clubs[0];
  assert.match(standardsImTeam(), /Zeugwart/);
  const [a, b, d] = feldspieler({ c, xi: c.xi });
  aktionen.std("ecke/0");
  assert.match(standardsImTeam(), /Schütze Nummer 1/);
  aktionen.stdwer(`${a.id}`);
  assert.deepEqual(zustand.standard, { art: "ecke", nr: 1 });
  aktionen.stdwer(`${b.id}`);
  assert.equal(zustand.standard, null);
  assert.match(standardsImTeam(), /selbst gewählt/);
  S.rd = 3;
  const m = partie(S),
    x = mensch(m);
  assert.deepEqual(schuetzen(x, "ecke"), [a.id, b.id]);
  zustand.partie = { bench: x };
  aktionen.std("ecke/0");
  aktionen.stdwer(`${d.id}`);
  assert.deepEqual(schuetzen(x, "ecke"), [d.id, b.id]);
  assert.deepEqual(schuetzen(c, "ecke"), [a.id, b.id]);
  for (const id of [d.id, b.id]) x.xi[x.xi.indexOf(id)] = null;
  assert.match(standardsAufDerBank(x, S.hum[0]), /Beide fehlen/);
  aktionen.stdauto();
  assert.ok(schuetzen(x, "ecke").every((id) => x.xi.includes(id)), "Automatisch nimmt, wer auf dem Platz ist");
  assert.deepEqual(c.standards.ecke, [a.id, b.id]);
  zustand.partie = null;
  aktionen.stdauto();
  assert.deepEqual(c.standards, {});
});

test("Alte Spielstände und Testspiele kommen damit zurecht", () => {
  const S = spiel(),
    m = partie(S),
    x = mensch(m);
  delete x.standards;
  delete x.vorschlag;
  assert.equal(schuetzeFuer(x, "ecke"), rangliste(x, "ecke")[0]);
  for (let min = 1; min <= 90; min++) spieleMinute(S, m, min);
  const N = neuesSpiel([{ n: "Anna", club: 0 }]);
  planeStandards(N, N.hum[0]);
  const los = N.clubs[0].vorschlag.los;
  spieleVorbereitungswoche(N);
  assert.deepEqual(N.clubs[0].vorschlag.los, los, "Im Testspiel gilt der Vorschlag der Woche");
});

test("Verkaufte Schützen hinterlassen nur eine Lücke", () => {
  const S = (zustand.spiel = spiel()),
    c = S.clubs[0],
    [a] = feldspieler({ c, xi: c.xi });
  waehleSchuetzen(c, "elf", 0, a.id);
  c.pl = c.pl.filter((p) => p !== a);
  c.xi = besteElf(c);
  assert.doesNotMatch(standardsImTeam(), /undefined|NaN|null/);
  assert.ok(schuetzeFuer(mensch(partie(S)), "elf"));
  assert.equal(Object.keys(STANDARDS).length, 4);
});
