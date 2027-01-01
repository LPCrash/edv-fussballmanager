/* Prüft Vorstand, Entlassung, Abstieg aus der 3. Liga, Karriereende, Karten, Physio, Torjäger,
   Elfmeterschützen und Wechsel für Verletzte */
import test from "node:test";
import assert from "node:assert/strict";
import { EREIGNISSE, MITARBEITER, VEREINE } from "../src/datenbank/index.js";
import { beendeteSaison, torjaeger } from "../src/kern/archiv.js";
import { elfmeterschiessen, schuetzenfolge } from "../src/kern/europa.js";
import { neueEreigniswoche } from "../src/kern/ereignisse.js";
import { JE_POSITION, KADER_MIN, anzahl, entferne, fehlendeSpieler, lasseToreDa } from "../src/kern/kader.js";
import {
  SPIELTAGE,
  amateure,
  aufUndAbstieg,
  berechneTabelle,
  ligaVon,
  neueSaison,
  neuesSpiel,
  spieleHintergrund,
} from "../src/kern/liga.js";
import { ersetzeVerletzte, starteSpieltag } from "../src/kern/spielberechnung.js";
import { lasseZiehen } from "../src/kern/transfers.js";
import { naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { hoertAuf, schliesseSpieltagAb } from "../src/kern/woche.js";

const spiel = (...clubs) => {
  const S = neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
  S.vorb = 0;
  return S;
};
const physio = (k) => MITARBEITER.personen.find((p) => p.posten === "physio" && p.koennen === k).id;

/** Spielt alle Ligen im Hintergrund bis zum Spieltag `rd`. */
function vorspulen(S, rd) {
  for (const l of S.ligen) while (l.res.length < rd) spieleHintergrund(S, l);
  S.rd = rd;
}

/** Schließt einen Spieltag ab, an dem alle Manager 0:3 verlieren. */
function verliere(S) {
  const d = starteSpieltag(S);
  for (const m of d) m.g = m.s[0].hu ? [0, 3] : [3, 0];
  schliesseSpieltagAb(S, d);
}

test("Rot nach der fünften Gelben: zwei Spiele Pause, zurück auf vier Gelbe", () => {
  const S = spiel(0),
    [a, b, c] = S.clubs[0].pl;
  Object.assign(a, { yel: 5, red: 1 });
  Object.assign(b, { yel: 5 });
  Object.assign(c, { yel: 2, red: 1 });
  schliesseSpieltagAb(S, starteSpieltag(S));
  assert.deepEqual([a.sus, a.yel, b.sus, b.yel, c.sus, c.yel], [2, 4, 1, 0, 2, 2], "Rot ohne Grund stammt aus älteren Spielständen");
});

test("Ein Physio lindert ab und zu frische Verletzungen, ohne ihn heilt frisch nichts", () => {
  const S = spiel(0),
    [h] = S.hum,
    p = S.clubs[0].pl[4],
    N = 150;
  const frischGelindert = (mit) => {
    h.mit = mit;
    let n = 0,
      gemeldet = 0;
    for (let i = 0; i < N; i++) {
      S.rd = 0;
      S.clubs[0].board = 60;
      for (const l of S.ligen) l.res.length = 0;
      Object.assign(p, { inj: 3, nu: 1 });
      schliesseSpieltagAb(S, starteSpieltag(S));
      n += p.inj === 2;
      gemeldet += h.kabine.texte.some((t) => t.includes(p.n) && t.includes(MITARBEITER.personen.find((q) => q.id === mit?.physio)?.name));
      assert.ok([2, 3].includes(p.inj) && !p.nu);
    }
    assert.ok(gemeldet >= n, "Steht im Bericht vom Physio");
    return n / N;
  };
  assert.equal(frischGelindert({}), 0);
  const gut = frischGelindert({ physio: physio(3) });
  assert.ok(gut > 0.07 && gut < 0.36, `${gut}`);
});

test("Bei 0 % ist nach jedem Ligaspiel Schluss, auch nach dem letzten", () => {
  for (const rd of [9, SPIELTAGE - 1]) {
    const S = spiel(0),
      [h] = S.hum;
    vorspulen(S, rd);
    S.clubs[0].board = 1;
    verliere(S);
    assert.notEqual(h.club, 0);
    assert.equal(S.clubs[h.club].board, 55);
    assert.match(h.news[0], /ENTLASSEN/);
    if (rd < SPIELTAGE - 1) continue;
    assert.equal(S.phase, "end");
    assert.equal(h.gefeuert.von, S.clubs[0].n);
    assert.ok(berechneTabelle(S, S.ligen[0]).slice(-3).every((z) => z.i !== h.club), "Er landet nicht beim Absteiger");
    neueSaison(S);
    assert.ok(!h.gefeuert && !h.vorbuch && S.clubs[h.club].board === 55);
  }
});

test("Wer bleiben darf, bekommt im Sommer zehn Punkte dazu", () => {
  const S = spiel(0, 1),
    [a, b] = S.hum;
  vorspulen(S, SPIELTAGE);
  S.clubs[a.club].board = 7;
  S.clubs[b.club].board = 95;
  neueSaison(S);
  assert.deepEqual([S.clubs[0].board, S.clubs[1].board], [17, 100]);
});

test("Aus der 3. Liga steigen drei Vereine ab, Amateure kommen nach, Absteiger können zurückkehren", () => {
  const S = spiel(0);
  let zurueck = 0;
  const warUnten = new Set();
  for (let n = 0; n < 12; n++) {
    vorspulen(S, SPIELTAGE);
    const w = aufUndAbstieg(S).at(-1);
    assert.deepEqual(aufUndAbstieg(S).at(-1), w, "Das Los gilt bis zur neuen Saison");
    assert.deepEqual([w.oben, w.auf.length, w.ab.length], ["d3", 3, 3]);
    neueSaison(S);
    for (const i of w.auf) {
      assert.equal(ligaVon(S, i).id, "d3");
      assert.equal(S.clubs[i].pl.length, 18);
      assert.ok(!S.clubs[i].land && S.clubs[i].cap >= 8000);
      zurueck += warUnten.has(i);
    }
    for (const i of w.ab) {
      assert.ok(amateure(S).includes(i));
      assert.equal(S.clubs[i].land, "Amateure");
      warUnten.add(i);
    }
    assert.equal(amateure(S).length, 24);
    assert.equal(new Set(S.eu.P.runden[0].flatMap((p) => [p.a, p.b])).size, 64, "Niemand doppelt im DAU-Pokal");
  }
  assert.ok(zurueck > 0);
});

test("Steigt ein Manager aus der 3. Liga ab, sitzt er danach bei einem Aufsteiger", () => {
  const dritte = VEREINE.flatMap((v, i) => (v.liga === "d3" ? [i] : [])),
    S = spiel(...dritte.slice(0, 4)),
    l = S.ligen.find((q) => q.id === "d3");
  vorspulen(S, SPIELTAGE);
  /* Drei der vier Manager verlieren jedes Spiel */
  const verlierer = dritte.slice(0, 3);
  l.res = l.fx.map((tag) =>
    tag.map(([h, a]) => (verlierer.includes(h) ? [0, 1] : verlierer.includes(a) ? [1, 0] : [0, 0])),
  );
  S.phase = "end";
  const { auf, ab } = aufUndAbstieg(S).at(-1);
  assert.deepEqual([...ab].sort(), [...verlierer].sort());
  neueSaison(S);
  assert.deepEqual(S.hum.slice(0, 3).map((h) => h.club).sort(), [...auf].sort());
  assert.equal(S.hum[3].club, dritte[3]);
  for (const h of S.hum.slice(0, 3)) {
    assert.match(h.news[0], /ENTLASSEN/);
    assert.equal(ligaVon(S, h.club).id, "d3");
  }
});

test("Karriereende: im Winter angekündigt, im Sommer rückt bei Managern niemand nach", () => {
  const S = spiel(0),
    [h] = S.hum,
    c = S.clubs[0];
  for (const p of c.pl) p.age = 25;
  const alte = c.pl.filter((p) => p.pos === "T");
  for (const p of alte) p.age = 35;
  vorspulen(S, SPIELTAGE / 2 - 1);
  c.board = 90;
  verliere(S);
  for (const p of alte) {
    assert.ok(h.news.some((t) => t.includes(p.n) && t.includes("Im Sommer hören")), h.news.join("|"));
    assert.ok(hoertAuf(S, p));
  }
  vorspulen(S, SPIELTAGE);
  neueSaison(S);
  assert.equal(c.pl.length, 16);
  assert.equal(anzahl(c, "T"), 0);
  for (const p of alte) assert.ok(h.news.some((t) => t.includes(p.n)));
  assert.deepEqual(fehlendeSpieler(c), ["T", "T"]);
  h.jugend = [];
  while (S.vorb) {
    spieleVorbereitungswoche(S);
    naechsteVorbereitungswoche(S);
  }
  assert.equal(anzahl(c, "T"), 2);
  assert.ok(c.pl.filter((p) => p.pos === "T").every((p) => p.s <= 2));
  assert.equal(h.news.filter((t) => t.startsWith("Notnagel")).length, 2);
});

test("Fehlende Spieler zählen je Position und bis zur Mindestgröße", () => {
  const c = spiel(0).clubs[0];
  for (const pos of "AMS") while (anzahl(c, pos) > JE_POSITION[pos][0]) entferne(c, c.pl.find((p) => p.pos === pos));
  assert.equal(c.pl.length, 15);
  assert.equal(fehlendeSpieler(c).length, KADER_MIN - 15);
  entferne(c, c.pl.find((p) => p.pos === "S"));
  assert.ok(fehlendeSpieler(c).includes("S") && fehlendeSpieler(c).length === 2);
});

test("Tore bleiben in der Liga, in der sie gefallen sind", () => {
  const S = spiel(0),
    [eins, zwei] = S.ligen,
    [a, b] = eins.cl,
    p = S.clubs[a].pl.find((q) => q.pos === "S");
  p.g = 40;
  lasseToreDa(S, a, p, b);
  assert.equal(p.g, 40, "Innerhalb der Liga nimmt er sie mit");
  lasseToreDa(S, a, p, zwei.cl[0]);
  assert.equal(p.g, 0);
  assert.deepEqual(torjaeger(S, eins)[0], [p.n, a, 40]);
  assert.ok(torjaeger(S, zwei).every((z) => z[0] !== p.n || z[2] !== 40));
  p.g = 3;
  lasseToreDa(S, a, p);
  assert.ok(torjaeger(S, eins).some((z) => z[2] === 3), "Auch bei einem Verkauf ins Ausland");
  vorspulen(S, SPIELTAGE);
  neueSaison(S);
  assert.deepEqual(beendeteSaison(S, S.season - 1).tore.d1[0], [p.n, a, 40]);
  assert.equal(torjaeger(S, S.ligen[0]).length, 0);
});

test("Elfmeterschießen in der gewählten Reihenfolge, die Stärke zählt ein wenig", () => {
  const S = spiel(0),
    m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
    x = m.s.find((q) => q.hu),
    i = m.s.indexOf(x),
    vorschlag = schuetzenfolge(x),
    wahl = [...vorschlag].reverse().slice(0, 5);
  assert.equal(vorschlag.length, 10);
  x.schuetzen = wahl.map((p) => p.id);
  assert.deepEqual(schuetzenfolge(x).slice(0, 5), wahl);
  assert.equal(new Set(schuetzenfolge(x)).size, 10);
  const zeilen = elfmeterschiessen(m, 120).filter((z) => z.es && z.ci === x.ci);
  zeilen.slice(0, 5).forEach((z, n) => assert.ok(z.kurz.t.includes(wahl[n].n), z.kurz.t));

  for (const p of x.c.pl) Object.assign(p, { t: "", form: 0, fit: 85, s: 5 });
  const [gut, schlecht] = vorschlag;
  Object.assign(gut, { s: 8 });
  Object.assign(schlecht, { s: 2 });
  const quote = (p) => {
    x.schuetzen = [p.id];
    let drin = 0;
    for (let n = 0; n < 4000; n++) drin += elfmeterschiessen(m, 120).find((z) => z.es && z.ci === x.ci).drin;
    return drin / 4000;
  };
  const d = quote(gut) - quote(schlecht);
  assert.ok(d > 0.1 && d < 0.22, `${d}`);
  assert.ok(i >= 0);
});

test("Verletzte werden ersetzt, Gesunde bleiben auf dem Platz", () => {
  const S = spiel(0),
    x = starteSpieltag(S)
      .flatMap((m) => m.s)
      .find((q) => q.hu),
    vorher = [...x.xi],
    p = x.c.pl.find((q) => q.id === x.xi[6]);
  p.inj = 2;
  const [w, ...rest] = ersetzeVerletzte(x);
  assert.equal(w.raus, p);
  assert.equal(x.xi[6], w.rein.id);
  assert.equal(rest.length, 0);
  assert.equal(x.subs, 2);
  assert.deepEqual(
    x.xi.filter((_, i) => i !== 6),
    vorher.filter((_, i) => i !== 6),
  );
  assert.equal(ersetzeVerletzte(x).length, 0);
});

test("Bratwurst und Stadionsprecher kommen nur vor Heimspielen", () => {
  const S = spiel(0),
    [h] = S.hum,
    heim = EREIGNISSE.flatMap((e, i) => (e.wenn?.heim ? [i] : []));
  assert.ok(heim.length >= 2);
  let gesehen = 0;
  for (let n = 0; n < 1500; n++) {
    S.rd = n % SPIELTAGE;
    S.evh = [];
    neueEreigniswoche(S, h);
    if (!h.ev || !heim.includes(h.ev.i)) continue;
    gesehen++;
    assert.ok(ligaVon(S, 0).fx[S.rd].some(([a]) => a === 0));
  }
  assert.ok(gesehen > 0);
});

test("Die Abfindung eines Spielers steht unter Gehälter", () => {
  const S = spiel(0),
    [h] = S.hum,
    c = S.clubs[0];
  S.vorb = 1;
  assert.ok(lasseZiehen(S, h, c.pl.find((p) => p.pos === "A").id));
  assert.ok(h.buch.posten.gehalt < 0 && !h.buch.posten.personal);
});

test("Trennstellen ergeben ohne Strich wieder den Vereinsnamen", () => {
  for (const v of VEREINE) {
    if (v.silben) assert.equal(v.silben.replaceAll("|", ""), v.kurz);
    /* Bei großer Handyschrift passen zehn Zeichen neben den Spielstand, der Trennstrich zählt mit. */
    const teile = (v.silben || v.kurz).replaceAll("|", "-|").split(/\||\s|(?<=[^|]-)(?=[^|])/);
    for (const wort of teile) assert.ok(wort.length <= 10, v.kurz);
  }
});
