/* Prüft Präsidenten und ihre Typen, die Einbestellung und die Entlassung nach Pokalspielen */
import test from "node:test";
import assert from "node:assert/strict";
import { VEREINE, VORSTAND } from "../src/datenbank/index.js";
import { spieleDurch, spielklasse, starteEuropa } from "../src/kern/europa.js";
import { berechneTabelle, ligaVon, neueSaison, neuesSpiel, spieleHintergrund } from "../src/kern/liga.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";
import {
  antworteDemChef,
  bewerteLigaspiel,
  bewertePokal,
  istBlamage,
  praesident,
  versprechen,
  vorstandsspruch,
} from "../src/kern/vorstand.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";

const spiel = (...clubs) => {
  const S = neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
  S.vorb = 0;
  return S;
};
/** Ein Erstligist mit diesem Typ. */
const mitTyp = (typ) => VEREINE.findIndex((v, i) => v.liga === "d1" && praesident(i).typ === typ);

function vorspulen(S, rd) {
  for (const l of S.ligen) while (l.res.length < rd) spieleHintergrund(S, l);
  S.rd = rd;
}

/** Ein Ligaspieltag, den der erste Manager mit dieser Tordifferenz beendet. */
function ligaspiel(S, d) {
  const partien = starteSpieltag(S);
  for (const m of partien) {
    const i = m.s.findIndex((x) => x.ci === S.hum[0].club);
    if (i >= 0) m.g = [0, 1].map((k) => Math.max(0, k === i ? d : -d));
  }
  schliesseSpieltagAb(S, partien);
  S.phase = "office";
  S.europawoche = false;
}

/** Die 1. Pokalrunde, in der der erste Manager ausscheidet. Liefert den Gegner. */
function pokalaus(S, gegner) {
  const [h] = S.hum,
    p = S.eu.P.runden[0].find((q) => q.a === h.club || q.b === h.club);
  if (gegner != null) {
    const q = S.eu.P.runden[0].find((x) => x !== p && (x.a === gegner || x.b === gegner)),
      weg = p.a === h.club ? "b" : "a";
    if (q) [p[weg], q[q.a === gegner ? "a" : "b"]] = [gegner, p[weg]];
  }
  S.europawoche = true;
  const d = spieleDurch(S, starteEuropa(S)),
    m = d.find((x) => x.s.some((y) => y.ci === h.club)),
    i = m.s.findIndex((y) => y.ci === h.club);
  delete m.elf;
  m.g = i ? [3, 0] : [0, 3];
  schliesseEuropawocheAb(S, d);
  return m.s[1 - i].ci;
}

test("Jeder deutsche Verein hat einen eigenen Präsidenten, alle Typen kommen in jeder Liga vor", () => {
  const deutsch = VEREINE.filter((v) => ["d1", "d2", "d3", "amateur"].includes(v.liga));
  assert.deepEqual(Object.keys(VORSTAND.praesidenten).sort(), deutsch.map((v) => v.id).sort());
  const namen = Object.values(VORSTAND.praesidenten).map(([n]) => n);
  assert.equal(new Set(namen).size, namen.length);
  for (const liga of ["d1", "d2", "d3", "amateur"])
    assert.deepEqual(
      [...new Set(deutsch.filter((v) => v.liga === liga).map((v) => VORSTAND.praesidenten[v.id][1]))].sort(),
      Object.keys(VORSTAND.typen).sort(),
      liga,
    );
  for (const t of Object.values(VORSTAND.typen)) {
    assert.ok(t.name && t.regel && t.termin && t.gegner);
    for (const laune of ["gut", "mittel", "mies", "ende"]) assert.equal(new Set(t[laune]).size, 3);
  }
});

test("Jeder Typ wertet Siege, Niederlagen, Kasse und Fans auf seine Art", () => {
  const wertung = (typ, d, { cash = 1500, fan = 65, ziel = true, e = 0 } = {}) => {
    const i = mitTyp(typ),
      S = spiel(i);
    Object.assign(S.clubs[i], { board: 50, cash, fan });
    bewerteLigaspiel(S, i, d, ziel, e);
    return S.clubs[i].board - 50;
  };
  assert.deepEqual([1, 0, -1].map((d) => wertung("gemuetlich", d)), [4, 1, -1]);
  assert.deepEqual([1, 0, -1].map((d) => wertung("schleudersitz", d, { ziel: false })), [6, -1, -9]);
  assert.equal(wertung("pfennigfuchser", -1, { cash: 100 }), -3);
  assert.equal(wertung("pfennigfuchser", -1), -1);
  assert.equal(wertung("pfennigfuchser", 1, { cash: -1 }), -8);
  assert.equal(wertung("fanversteher", 0, { fan: 90 }), 4);
  assert.equal(wertung("fanversteher", 0, { fan: 10 }), -2);
  /* Je nach Typ zählt mit, wer der Gegner war */
  const spanne = (typ) => wertung(typ, 1, { e: -1 }) - wertung(typ, 1, { e: 1 });
  assert.deepEqual(["gemuetlich", "schleudersitz", "pfennigfuchser", "pokalnarr", "fanversteher"].map(spanne), [2, 8, 0, 4, 5]);
  for (const typ of Object.keys(VORSTAND.typen))
    for (const e of [-1, 0, 1]) {
      assert.ok(wertung(typ, 1, { e }) > 1 && wertung(typ, -1, { e }) < 1, "Siege nützen, Niederlagen schaden");
      assert.ok(wertung(typ, 0, { e: 1 }) <= wertung(typ, 0, { e: -1 }));
    }
});

test("Im Pokal zählt eine Blamage extra, beim Pokalnarren alles doppelt", () => {
  const wertung = (typ, ...args) => {
    const i = mitTyp(typ),
      S = spiel(i);
    S.clubs[i].board = 50;
    bewertePokal(S, i, ...args);
    return S.clubs[i].board - 50;
  };
  assert.deepEqual([wertung("gemuetlich", "weiter"), wertung("pokalnarr", "weiter")], [6, 12]);
  assert.deepEqual([wertung("gemuetlich", "raus"), wertung("gemuetlich", "raus", 0, true)], [-2, -8]);
  assert.equal(wertung("pokalnarr", "raus", 0, true), -16);
  const S = spiel(0);
  assert.ok(istBlamage(S, "P", 0, 20) && !istBlamage(S, "P", 0, 1) && !istBlamage(S, "P", 20, 0));
  assert.ok(!istBlamage(S, "U", 0, 200), "Nur im deutschen Pokal");
});

test("Entlassung nach einem Pokalspiel, neuer Verein in derselben Liga mit neuem Präsidenten", () => {
  for (const rd of [0, 6]) {
    const S = spiel(0, 1),
      [h, b] = S.hum;
    if (rd) {
      vorspulen(S, rd);
      /* Runde 2 mit einem Feld wie Runde 1, damit nichts anderes zu spielen ist */
      S.eu.P.runden.unshift(S.eu.P.runden[0].map((p) => ({ ...p, w: p.a })));
    }
    S.clubs[0].board = 1;
    const p = S.eu.P.runden.at(-1),
      partie = p.find((q) => q.a === 0 || q.b === 0);
    S.europawoche = true;
    const d = spieleDurch(S, starteEuropa(S)),
      m = d.find((x) => x.s.some((y) => y.ci === 0));
    assert.ok(partie && m);
    delete m.elf;
    m.g = m.s[0].ci === 0 ? [0, 3] : [3, 0];
    schliesseEuropawocheAb(S, d);
    assert.notEqual(h.club, 0);
    assert.equal(b.club, 1, "Der andere Manager bleibt");
    assert.equal(ligaVon(S, h.club).id, "d1");
    assert.equal(h.club, berechneTabelle(S, ligaVon(S, h.club)).at(-1).i);
    assert.equal(S.clubs[h.club].board, 55);
    assert.match(h.news[0], /ENTLASSEN/);
    assert.ok(h.news[0].includes(praesident(h.club).name));
    assert.ok(!h.gefeuert && S.phase === "result");
  }
});

test("Wer im Pokal rausfliegt, aber noch Vertrauen hat, bleibt und liest von der Blamage", () => {
  const S = spiel(0),
    [h] = S.hum,
    gegner = pokalaus(S, 20);
  assert.equal(gegner, 20);
  assert.ok(spielklasse(S, gegner) > spielklasse(S, 0));
  assert.equal(h.club, 0);
  assert.ok(S.clubs[0].board >= 46 && S.clubs[0].board < 52);
  assert.ok(S.clubs[0].gruende.board.some(([t]) => t.startsWith("Blamage")));
  /* Statt der üblichen Zeile steht jetzt ein ganzer Artikel im „Abstauber“ */
  assert.ok(h.news.some((t) => t.includes(S.clubs[gegner].s)));
});

test("Unter 25 % einbestellt: Wort gehalten, gebrochen, ausgesessen oder ignoriert", () => {
  const bestellt = () => {
    const i = mitTyp("gemuetlich"),
      S = spiel(i),
      [h] = S.hum;
    vorspulen(S, 8);
    S.clubs[i].board = 24;
    ligaspiel(S, -1);
    assert.equal(h.chef.art, "termin");
    assert.ok(h.news.some((t) => t.includes("Gelbe Karte vom Chef")));
    return { S, h, c: S.clubs[i] };
  };
  {
    const { S, h, c } = bestellt();
    antworteDemChef(S, h, "wort");
    const { soll } = versprechen(h);
    assert.ok(soll >= 3 && soll <= 5);
    ligaspiel(S, 1);
    if (soll > 3) {
      assert.deepEqual(versprechen(h), { soll, punkte: 3, rest: 2 });
      ligaspiel(S, 1);
    }
    assert.equal(versprechen(h), null);
    assert.ok(h.news.some((t) => t.includes("Wort gehalten")));
    assert.ok(c.board > 30);
  }
  {
    const { S, h, c } = bestellt();
    antworteDemChef(S, h, "wort");
    for (let k = 0; k < 3; k++) {
      c.board = 24;
      ligaspiel(S, -1);
    }
    assert.ok(h.news.some((t) => t.includes("Wort gebrochen")));
    assert.ok(c.board <= 16);
    assert.equal(h.chef.art, "ruhe", "Danach ist erst einmal Ruhe");
  }
  {
    const { S, h, c } = bestellt(),
      vorher = c.board;
    antworteDemChef(S, h, "aussitzen");
    assert.equal(c.board, vorher - 3);
    antworteDemChef(S, h, "wort");
    assert.equal(versprechen(h), null, "Zweimal antworten geht nicht");
  }
  {
    const { S, h } = bestellt();
    ligaspiel(S, 0);
    assert.ok(h.news.some((t) => t.includes("vergeblich auf dich gewartet")));
    assert.equal(h.chef.art, "ruhe");
  }
});

test("Kein Versprechen reicht über das Saisonende, im Sommer und beim Vereinswechsel ist alles vergessen", () => {
  const i = mitTyp("gemuetlich");
  for (const [rd, art] of [
    [29, "termin"],
    [30, undefined],
  ]) {
    const S = spiel(i);
    vorspulen(S, rd);
    S.clubs[i].board = 20;
    ligaspiel(S, -1);
    assert.equal(S.hum[0].chef?.art, art);
    vorspulen(S, 34);
    neueSaison(S);
    assert.ok(!S.hum[0].chef);
  }
  const S = spiel(i);
  vorspulen(S, 8);
  S.hum[0].chef = { art: "wort", soll: 3, spiele: 0, punkte: 0 };
  S.clubs[i].board = 0;
  ligaspiel(S, -1);
  assert.ok(S.hum[0].club !== i && !S.hum[0].chef);
});

test("Der Spruch passt zur Laune und bleibt eine Woche lang gleich", () => {
  const S = spiel(0),
    [h] = S.hum,
    t = VORSTAND.typen[praesident(0).typ];
  for (const [board, laune] of [
    [90, "gut"],
    [70, "gut"],
    [50, "mittel"],
    [30, "mies"],
    [10, "ende"],
  ]) {
    S.clubs[0].board = board;
    assert.ok(t[laune].includes(vorstandsspruch(S, h)));
    assert.equal(vorstandsspruch(S, h), vorstandsspruch(S, h));
  }
});
