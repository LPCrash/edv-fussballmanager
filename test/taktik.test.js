/* Prüft Spielweisen, Ausrichtung, Rufe und Halbzeitansprache */
import test from "node:test";
import assert from "node:assert/strict";
import { MITARBEITER, RUFE, SPIELTEXTE, SPIELWEISEN } from "../src/datenbank/index.js";
import { beobachte, bericht, planeGegner } from "../src/kern/beobachtung.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { RUFE_PRO_SPIEL, halteAnsprache, rufe, stimmwirkung, verhalle } from "../src/kern/rufe.js";
import { mannschaftswerte, spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { chancenfaktor, mittelGegen, planDesComputers, reagiere } from "../src/kern/spielweise.js";

function partie() {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
    i = m.s.findIndex((x) => x.hu);
  return { S, m, i, x: m.s[i], y: m.s[1 - i] };
}

test("Jede Spielweise schlägt genau eine andere und wird von einer geschlagen", () => {
  const alle = Object.keys(SPIELWEISEN),
    { x, y } = partie();
  assert.deepEqual(alle.map((k) => SPIELWEISEN[k].schlaegt).sort(), [...alle].sort());
  for (const k of alle) {
    assert.equal(SPIELWEISEN[mittelGegen(k)].schlaegt, k);
    const staerke = (sw) =>
      mannschaftswerte({ ...x, eing: 60, tac: { ...x.tac, sw } }, { ...y, tac: { ...y.tac, sw: k } }).M;
    for (const sw of alle.filter((q) => q !== mittelGegen(k)))
      assert.ok(staerke(mittelGegen(k)) > staerke(sw));
  }
});

test("Konter lebt von „Alle vor“, Kurzpass von Eingespieltheit", () => {
  const { x, y } = partie(),
    chancen = (aus) =>
      chancenfaktor({ ...x, tac: { sw: "konter", aus: 0 } }, { ...y, tac: { sw: "kurz", aus } }),
    normal = (aus) =>
      chancenfaktor({ ...x, tac: { sw: "kurz", aus: 0 } }, { ...y, tac: { sw: "kurz", aus } });
  assert.ok(
    chancen(1) / normal(1) > chancen(0) / normal(0) && chancen(0) / normal(0) > chancen(-1) / normal(-1),
  );
  const verhaeltnis = (eing) =>
    mannschaftswerte({ ...x, eing, tac: { ...x.tac, sw: "kurz" } }).M /
    mannschaftswerte({ ...x, eing, tac: { ...x.tac, sw: "flug" } }).M;
  assert.ok(verhaeltnis(30) < 1 && verhaeltnis(50) === 1);
});

test("Computervereine planen und reagieren auf den Spielstand", () => {
  const { S, x, y } = partie(),
    plan = planDesComputers(S, y.ci, x.ci);
  assert.ok(SPIELWEISEN[plan.sw] && [-1, 0, 1].includes(plan.aus));
  x.tac.sw = "kurz";
  y.tac = { ...y.tac, sw: "lang", aus: 0 };
  reagiere(y, x, -1);
  assert.deepEqual([y.tac.aus, y.tac.sw], [1, "flug"]);
});

test("Der Scout meldet das Übliche, meistens spielt der Gegner auch so", () => {
  const { S } = partie(),
    [h] = S.hum;
  h.mit = { scout: "lupe" };
  let wieGemeldet = 0;
  const N = 300;
  for (let n = 0; n < N; n++) {
    delete h.geg;
    planeGegner(S);
    const b = bericht(S, h),
      gegner = starteSpieltag(S)
        .flatMap((m) => m.s)
        .find((q) => q.ci === h.geg.ci);
    assert.deepEqual([gegner.tac.f, gegner.tac.sw, gegner.tac.aus], [h.geg.f, h.geg.sw, h.geg.aus]);
    wieGemeldet += b.sw === gegner.tac.sw && b.system === gegner.tac.f;
    /* Bericht und Wahrheit passen jeweils in sich zusammen */
    for (const q of [h.geg, h.geg.meld, h.geg.irrtum]) {
      if (q.s === "konter") assert.equal(q.aus, 1);
      if (q.s === "spitzen") assert.ok(["4-4-2", "3-5-2", "5-3-2"].includes(q.f), q.f);
    }
  }
  assert.ok(wieGemeldet > N * 0.7 && wieGemeldet < N * 0.9, `${wieGemeldet} von ${N}`);
});

test("Der Co-Trainer erkennt die Taktik irgendwann, der bessere früher", () => {
  const minuten = (co) => {
    const { S, m, x, y } = partie();
    S.hum[0].mit = co && { co };
    let summe = 0;
    for (let n = 0; n < 400; n++) {
      x.erkannt = undefined;
      let min = 0;
      while (min < 90 && !beobachte(S, m, ++min).length);
      summe += min;
      if (x.erkannt) assert.equal(x.erkannt.sw, y.tac.sw);
    }
    return summe / 400;
  };
  const nach = (k) => MITARBEITER.personen.find((p) => p.posten === "co" && p.koennen === k).id,
    [ohne, eins, zwei, drei] = [null, nach(1), nach(2), nach(3)].map(minuten);
  assert.equal(ohne, 90, "Ohne Co-Trainer erfährt man nichts");
  assert.ok(ohne > eins && eins > zwei && zwei > drei, [eins, zwei, drei].join(" "));

  const { S, m, x, y } = partie();
  S.hum[0].mit = { co: nach(3) };
  while (!beobachte(S, m, 1).length);
  assert.equal(beobachte(S, m, 2).length, 0, "Er sagt es nur einmal");
  const alt = x.erkannt.sw;
  y.tac = { ...y.tac, sw: alt === "lang" ? "flug" : "lang" };
  assert.equal(x.erkannt.sw, alt, "Bis er es merkt, gilt das Alte");
  let zeile = [];
  while (!zeile.length) zeile = beobachte(S, m, 3);
  assert.equal(x.erkannt.sw, y.tac.sw);
  assert.ok(!/[{}]/.test(zeile[0].t), zeile[0].t);
  assert.deepEqual(
    x.hinweise.map(({ min, sw }) => [min, sw]),
    [
      [1, alt],
      [3, y.tac.sw],
    ],
    "Alle Hinweise bleiben zum Nachlesen stehen",
  );
});

test("„Hinten dicht!“ senkt die Chancen beider Seiten, die des Gegners stärker", () => {
  const { m, x } = partie();
  for (const rest of [1, 0.5]) {
    rufe(m, x, "dicht");
    assert.ok(Math.abs(x.ruf.chancen - (1 - 0.25 * rest)) < 1e-9);
    assert.ok(Math.abs(x.ruf.gegner - (1 - 0.3 * rest)) < 1e-9);
  }
  /* Hundert Spiele lang ruft einer dauernd, der andere nie */
  const schuesse = (gegner) => {
    let summe = 0;
    for (let n = 0; n < 100; n++) {
      const { S, m, i, x } = partie();
      for (let min = 1; min <= 40; min++) {
        x.ruf = { rest: 9, kraft: 0, gegner };
        spieleMinute(S, m, min);
      }
      summe += m.s[1 - i].shots;
    }
    return summe;
  };
  /* Vor eigenen Kontern greift der Gegner weiter an, deshalb nicht ganz null */
  assert.ok(schuesse(0) < schuesse(1) / 3, "Der Ruf wirkt auf den Gegner, egal wer daheim spielt");
});

test("Für jede Lage gibt es passende Antworten auf Rufe", () => {
  const erreicht = new Set();
  for (const k of Object.keys(RUFE.rufe))
    for (const d of [-2, -1, 0, 1, 2])
      for (const [s, neutral] of [[0], [1], [0, true]])
        for (let n = 0; n < 12; n++) {
          const { m, x } = partie();
          m.s = s === m.s.indexOf(x) ? m.s : [...m.s].reverse();
          m.g = s ? [2, 2 + d] : [2 + d, 2];
          m.neutral = neutral;
          for (let mal = 1; mal <= RUFE_PRO_SPIEL; mal++) {
            const a = rufe(m, x, k);
            if (x.tribuene) break;
            assert.ok(a.t && !/undefined/.test(a.t), `${k} ${d} ${s}`);
            const schluessel = Object.keys(SPIELTEXTE).filter(
              (q) =>
                q.startsWith("ruf" + k) &&
                SPIELTEXTE[q].some((t) => t.split(/{\w}/).every((stueck) => a.t.includes(stueck))),
            );
            for (const q of schluessel) erreicht.add(q);
            const passt = schluessel.some((q) =>
              mal > 1 && q.endsWith("nochmal")
                ? true
                : !/(fuehrung|remis|rueckstand|heim|gast|neutral|nochmal)$/.test(q) ||
                  q.endsWith(d > 0 ? "fuehrung" : d < 0 ? "rueckstand" : "remis") ||
                  q.endsWith(neutral ? "neutral" : s ? "gast" : "heim"),
            );
            assert.ok(passt, `${a.t}: ${schluessel} bei ${d}, Seite ${s}, Mal ${mal}`);
          }
        }
  const alle = Object.keys(SPIELTEXTE).filter((q) => /^ruf(?!tribuene)/.test(q));
  assert.deepEqual(alle.filter((q) => !erreicht.has(q)), [], "Texte, die nie zu sehen sind");
});

test("„Schießt doch mal!“: Vorteil und Nachteil halbieren sich beim Wiederholen", () => {
  const { m, x } = partie();
  for (const rest of [1, 0.5, 0.25]) {
    rufe(m, x, "schiesst");
    assert.ok(Math.abs(x.ruf.chancen - (1 + 0.35 * rest)) < 1e-9);
    assert.ok(Math.abs(x.ruf.treffer - (1 - 0.15 * rest)) < 1e-9);
  }
});

test("Rufe hängen von der Lage ab, nutzen sich ab und sind begrenzt", () => {
  const wirkung = (k, eigene, gegner) => {
    const { m, i, x } = partie();
    m.g[i] = eigene;
    m.g[1 - i] = gegner;
    const erst = (rufe(m, x, k), stimmwirkung(x)),
      zweit = (rufe(m, x, k), stimmwirkung(x));
    return [erst, zweit];
  };
  const [a, b] = wirkung("auf", 0, 1);
  assert.ok(a > b && b > 1);
  assert.equal(wirkung("auf", 1, 0)[0], 1);
  assert.ok(wirkung("ruhig", 1, 0)[0] > 1);
  assert.equal(wirkung("ruhig", 0, 1)[0], 1);

  const { m, x } = partie(),
    fit = () => x.c.pl.filter((p) => x.xi.includes(p.id)).reduce((s, p) => s + p.fit, 0),
    vorher = fit();
  rufe(m, x, "lauft");
  for (let min = 1; min <= 12; min++) verhalle(x, min);
  assert.ok(!x.ruf && fit() < vorher, "Die Rechnung kommt nach zwölf Minuten");
  for (let n = 1; n < RUFE_PRO_SPIEL; n++) assert.ok(rufe(m, x, "ruhig"));
  assert.equal(rufe(m, x, "auf"), null);
});

test("Auf der Tribüne sind alle Rufe weg", () => {
  for (let n = 0; n < 200; n++) {
    const { m, x } = n ? { ...partie.letzte } : (partie.letzte = partie());
    Object.assign(x, { rufe: RUFE_PRO_SPIEL, gerufen: {}, tribuene: false });
    rufe(m, x, "schiri");
    if (!x.tribuene) continue;
    assert.equal(rufe(m, x, "auf"), null);
    return;
  }
  assert.fail("Der Schiri war 200-mal schwerhörig");
});

test("Ansprache wirkt einmal, nach Spielstand, und alle Antworten haben Texte", () => {
  const lage = (k, d) => {
    const { m, i, x } = partie();
    m.g[i] = 2 + d;
    m.g[1 - i] = 2;
    assert.ok(halteAnsprache(m, x, k).t);
    assert.equal(halteAnsprache(m, x, k), null);
    return stimmwirkung(x);
  };
  assert.ok(lage("loben", 1) > 1 && lage("loben", -1) < 1);
  assert.ok(lage("eimer", -1) > 1 && lage("eimer", 1) < 1);
});

test("Spielstand ohne Spielweisen bekommt welche", () => {
  const S = JSON.parse(JSON.stringify(neuesSpiel([{ n: "Anna", club: 0 }])));
  S.v = 6;
  S.vorb = 0;
  for (const c of S.clubs) delete c.tac.sw;
  S.hum[0].geg = { wann: "1/0/0/0", ci: 1, f: "4-4-2", s: "mitte", irrtum: "zart", r: 0 };
  const neu = aktualisiereSpielstand(S);
  assert.ok(neu.clubs.every((c) => SPIELWEISEN[c.tac.sw]));
  planeGegner(neu);
  for (const m of starteSpieltag(neu)) for (let min = 1; min <= 90; min++) spieleMinute(neu, m, min);
});
