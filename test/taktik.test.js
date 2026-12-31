/* Prüft Spielweisen, Ausrichtung, Rufe und Halbzeitansprache */
import test from "node:test";
import assert from "node:assert/strict";
import { MITARBEITER, RUFE, SPIELTEXTE, SPIELWEISEN } from "../src/datenbank/index.js";
import { beobachte, bericht, planeGegner } from "../src/kern/beobachtung.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { denkeNach } from "../src/kern/gegnertrainer.js";
import { RUFE_PRO_SPIEL, halteAnsprache, merkeAnlass, rufe, stimmwirkung, verhalle, waereFalsch } from "../src/kern/rufe.js";
import { mannschaftswerte, spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { PRESSING, beschreibeTaktik, chancenfaktor, mittelGegen, planDesComputers } from "../src/kern/spielweise.js";

function partie() {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
    i = m.s.findIndex((x) => x.hu);
  return { S, m, i, x: m.s[i], y: m.s[1 - i] };
}

/** Wie `partie`, aber immer aus demselben Spiel kopiert. Für Tests mit vielen Wiederholungen. */
let muster;
function kopie() {
  muster ??= partie();
  const s = muster.m.s.map((x) => ({
    ...structuredClone({ ...x, c: null, played: null }),
    played: new Set(x.played),
    c: { ...x.c, pl: x.c.pl.map((p) => ({ ...p })) },
  }));
  return { ...muster, m: { ...muster.m, s, g: [0, 0], sc: [] }, x: s[muster.i], y: s[1 - muster.i] };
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
      chancenfaktor({ ...x, tac: { sw: "konter", aus: 0 } }, { ...y, tac: { sw: "kurz", aus, ein: 0 } }),
    normal = (aus) =>
      chancenfaktor({ ...x, tac: { sw: "kurz", aus: 0 } }, { ...y, tac: { sw: "kurz", aus, ein: 0 } });
  assert.ok(
    chancen(1) / normal(1) > chancen(0) / normal(0) && chancen(0) / normal(0) > chancen(-1) / normal(-1),
  );
  const verhaeltnis = (eing) =>
    /* 5-3-2 passt zu keiner von beiden */
    mannschaftswerte({ ...x, eing, tac: { ...x.tac, f: "5-3-2", sw: "kurz" } }).M /
    mannschaftswerte({ ...x, eing, tac: { ...x.tac, f: "5-3-2", sw: "flug" } }).M;
  assert.ok(verhaeltnis(30) < 1 && verhaeltnis(50) === 1);
});

test("Computervereine planen und reagieren auf den Spielstand", () => {
  const { S, x, y } = partie(),
    plan = planDesComputers(S, y.ci, x.ci);
  assert.ok(SPIELWEISEN[plan.sw] && [-1, 0, 1, PRESSING].includes(plan.aus));
  x.tac.sw = "kurz";
  y.tac = { ...y.tac, sw: "lang", aus: 0 };
  for (let n = 0; n < 50; n++) denkeNach(y, x, -1, 70, () => 0);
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
      if (q.s === "konter") assert.ok([1, 2].includes(q.aus));
      if (q.s === "spitzen") assert.ok(["4-4-2", "3-5-2", "5-3-2"].includes(q.f), q.f);
    }
  }
  assert.ok(wieGemeldet > N * 0.7 && wieGemeldet < N * 0.9, `${wieGemeldet} von ${N}`);
});

test("Im Duell zweier Manager verrät der Co-Trainer auf dem Schirm nichts", () => {
  const { S, m, x, y } = partie();
  y.hu = true;
  S.hum[0].mit = { co: MITARBEITER.personen.find((p) => p.posten === "co" && p.koennen === 3).id };
  for (let n = 0; n < 30; n++) {
    x.erkannt = undefined;
    let zeilen = [];
    while (!zeilen.length) zeilen = beobachte(S, m, 1);
    const alles = zeilen[0].t + zeilen[0].kurz.t;
    assert.ok(!alles.includes(y.tac.f) && !alles.includes(beschreibeTaktik(y.tac)), alles);
    assert.ok(!/[{}]/.test(alles), alles);
    assert.equal(x.hinweise.at(-1).f, y.tac.f, "steht auf der Trainerbank");
  }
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
  const { m, i, x } = kopie();
  m.g[i] = 1;
  x.tac.aus = 0;
  for (const rest of [1, 0.5]) {
    rufe(m, x, "dicht");
    assert.ok(x.ruf.chancen < 1 && x.ruf.chancen >= 1 - 0.25 * 1.3 * rest);
    assert.ok(x.ruf.gegner < x.ruf.chancen);
  }
  /* Hundert Spiele lang ruft einer dauernd, der andere nie */
  const schuesse = (gegner) => {
    let summe = 0;
    for (let n = 0; n < 100; n++) {
      const { S, m, i, x } = kopie();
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
        for (let n = 0; n < 150; n++) {
          const { m, x } = kopie(),
            eins = (liste) => liste[Math.floor(Math.random() * liste.length)];
          x.tac.aus = eins([-1, 0, 1, 2]);
          x.tac.sw = eins(["flug", "kurz"]);
          for (const p of x.c.pl) p.fit = eins([50, 75, 90]);
          x.c.fan = [10, 60, 90][n % 3];
          x.anlass = eins([{}, { aerger: 79, gegentor: 78 }, { aerger: 29, schuss: 29 }, { betrogen: 25 }]);
          m.s = s === m.s.indexOf(x) ? m.s : [...m.s].reverse();
          m.g = s ? [2, 2 + d] : [2 + d, 2];
          m.neutral = neutral;
          for (let mal = 1; mal <= RUFE_PRO_SPIEL; mal++) {
            const a = rufe(m, x, k, m.g, n % 2 ? 80 : 30);
            if (x.tribuene) break;
            assert.ok(a.t && !/undefined/.test(a.t), `${k} ${d} ${s}`);
            const schluessel = Object.keys(SPIELTEXTE).filter(
              (q) =>
                (q.startsWith("ruf" + k) || /^ruf(gut|matt|nix|schlecht)$/.test(q)) &&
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

test("Ein Ruf wirkt nicht jedes Mal gleich stark und gleich lang", () => {
  const kraft = new Set(),
    dauer = new Set();
  for (let n = 0; n < 60; n++) {
    const { m, i, x } = kopie();
    m.g[1 - i] = 1;
    x.tac.aus = 0;
    rufe(m, x, "auf");
    assert.ok(x.ruf.kraft >= 0.7 * 0.12 - 1e-9 && x.ruf.kraft <= 1.3 * 0.12 + 1e-9, `${x.ruf.kraft}`);
    assert.ok(x.ruf.rest >= 7 && x.ruf.rest <= 15);
    kraft.add(x.ruf.kraft);
    dauer.add(x.ruf.rest);
  }
  assert.ok(kraft.size > 30 && dauer.size > 5);
});

test("Rufe müssen zu Spielstand, Minute und Taktik passen", () => {
  const schnitt = (k, d, tac, min) => {
    let summe = 0;
    for (let n = 0; n < 40; n++) {
      const { m, i, x } = kopie();
      m.g[i] = 3 + d;
      m.g[1 - i] = 3;
      Object.assign(x.tac, { aus: 0, sw: "flug" }, tac);
      for (const p of x.c.pl) p.fit = tac.fit ?? 90;
      rufe(m, x, k, m.g, min);
      summe += k === "dicht" ? 1 - x.ruf.gegner : x.ruf.kraft;
    }
    return summe / 40;
  };
  assert.ok(schnitt("auf", -1, { aus: 1 }, 80) > schnitt("auf", -1, { aus: -1 }, 30));
  assert.equal(schnitt("auf", 1, {}, 30), 0, "Verpufft");
  assert.ok(schnitt("auf", 1, {}, 80) < 0, "Bei später Führung ganz falsch");
  assert.ok(schnitt("dicht", 1, { aus: -1 }, 80) > schnitt("dicht", 1, { aus: 2 }, 30));
  assert.equal(schnitt("dicht", 1, { aus: 1 }, 80), 0, "Mit „Alle vor“ ist hinten nichts dicht");
  assert.ok(schnitt("ruhig", -1, {}, 80) < 0);
  assert.ok(schnitt("lauft", 0, { aus: 2 }, 30) > schnitt("lauft", 0, {}, 30));
  assert.ok(schnitt("lauft", 0, { fit: 50 }, 80) < 0, "Müde Beine laufen nicht schneller");
});

test("Rufe hängen von der Lage ab, nutzen sich ab und sind begrenzt", () => {
  const wirkung = (k, eigene, gegner) => {
    const { m, i, x } = kopie();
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
  assert.ok(wirkung("ruhig", 0, 2)[0] < 1, "Komplett falsch schadet");

  const { m, x } = partie(),
    fit = () => x.c.pl.filter((p) => x.xi.includes(p.id)).reduce((s, p) => s + p.fit, 0),
    vorher = fit();
  rufe(m, x, "lauft");
  for (let min = 1; min <= 15; min++) verhalle(x, min);
  assert.ok(!x.ruf && fit() < vorher, "Die Rechnung kommt, wenn der Ruf verhallt");
  for (let n = 1; n < RUFE_PRO_SPIEL; n++) assert.ok(rufe(m, x, "ruhig"));
  assert.equal(rufe(m, x, "auf"), null);
});

test("„Schiri, Brille!“ braucht einen Anlass", () => {
  const probe = (gast, anlass, mal = 0) => {
    let tribuene = 0,
      kraft = 0,
      karten = 0,
      da = 0;
    for (let n = 0; n < 150; n++) {
      const { m, x } = kopie();
      m.s = [x, m.s.find((q) => q !== x)];
      if (gast) m.s.reverse();
      x.gerufen.schiri = mal;
      if (anlass) merkeAnlass(x, { min: 40, ci: x.ci, k: "y", wen: x.xi[3] });
      assert.equal(waereFalsch(m, x, "schiri", m.g, 43), (gast && !anlass) || mal > 0);
      rufe(m, x, "schiri", m.g, 43);
      if (x.tribuene) tribuene++;
      else {
        da++;
        kraft += x.ruf.kraft;
        karten += x.ruf.karten;
      }
    }
    return { tribuene: tribuene / 150, kraft: kraft / da, karten: karten / da };
  };
  const passend = probe(false, true),
    halb = probe(false, false),
    falsch = probe(true, false);
  assert.ok(passend.tribuene < halb.tribuene && halb.tribuene < falsch.tribuene);
  assert.ok(passend.kraft > halb.kraft && halb.kraft > 0 && falsch.kraft < 0);
  assert.ok(passend.karten < 1 && falsch.karten > 1);
  assert.ok(probe(true, true).kraft < passend.kraft, "Auswärts ist der Schub kleiner");
  assert.ok(probe(false, true, 1).kraft < 0, "Beim zweiten Mal ist er beleidigt");
});

test("Auf der Tribüne sind alle Rufe weg", () => {
  for (let n = 0; n < 200; n++) {
    const { m, x } = n ? { ...partie.letzte } : (partie.letzte = kopie());
    Object.assign(x, { rufe: RUFE_PRO_SPIEL, gerufen: {}, tribuene: false });
    rufe(m, x, "schiri");
    if (!x.tribuene) continue;
    assert.equal(rufe(m, x, "auf"), null);
    return;
  }
  assert.fail("Der Schiri war 200-mal schwerhörig");
});

test("Ansprachen: passend hilft, unpassend verpufft oder schadet, nie fest", () => {
  const rede = (k, d, vorbereiten = () => {}) => {
    const { m, i, x, y } = kopie();
    m.g[i] = 3 + d;
    m.g[1 - i] = 3;
    vorbereiten(x, y);
    const a = halteAnsprache(m, x, k);
    assert.ok(a.t && !/undefined|[{}]/.test(a.t + a.kurz), a.t);
    assert.ok(a.kurz.length <= 36, a.kurz);
    assert.equal(halteAnsprache(m, x, k), null);
    return stimmwirkung(x) - 1;
  };
  for (let n = 0; n < 40; n++) {
    assert.ok(rede("loben", 1) > 0 && rede("loben", -2) < 0);
    assert.ok(rede("eimer", -1) > 0 && rede("eimer", 1) < 0);
    assert.ok(rede("warnen", 3) > 0 && rede("warnen", -1) < 0);
    assert.equal(rede("warnen", 0), 0);
    assert.ok(rede("tafel", 0, (x) => (x.tac.sw = x.c.tac.sw === "kurz" ? "lang" : "kurz")) > 0);
    assert.ok(rede("tafel", 3) < 0);
    rede("tee", 0, (x) => x.c.pl.forEach((p) => (p.fit = [60, 78, 88, 99][n % 4])));
  }
  const schweigen = Array.from({ length: 200 }, () => rede("schweigen", 0));
  assert.ok(schweigen.some((k) => k > 0.03) && schweigen.some((k) => k < -0.02) && schweigen.includes(0));
  assert.ok(new Set(schweigen).size > 50, "Jedes Mal anders stark");
});

test("Jeder Text für Ansprachen kann vorkommen", () => {
  const toene = ["gut", "matt", "nix", "schlecht"],
    lagen = ["", "fuehrung", "remis", "rueckstand"];
  for (const q of Object.keys(SPIELTEXTE).filter((k) => k.startsWith("rede")))
    assert.ok(
      Object.keys(RUFE.ansprachen).some((k) => toene.some((t) => lagen.some((l) => q === "rede" + k + t + l || q === "rede" + t))),
      q,
    );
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
