/* Prüft Trophäen, Feiern nach dem Ligaspieltag, die Meisterrede und den Saisonabschluss */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.document = { querySelector: () => null };
const { LIGEN, POKALE, SAISON, TROPHAEEN } = await import("../src/datenbank/index.js"),
  { DEUTSCHE_LIGEN, SPIELTAGE, aktualisiereSpielstand, ligaVon, neueSaison, neuesSpiel, spieleHintergrund } = await import("../src/kern/liga.js"),
  { feieranlass } = await import("../src/kern/saisonfeier.js"),
  { starteSpieltag } = await import("../src/kern/spielberechnung.js"),
  { schliesseSpieltagAb } = await import("../src/kern/woche.js"),
  { aktionen: feier, zeigeFeier } = await import("../src/bereiche/siegerehrung.js"),
  { ansichtSaisonende, aktionen: ende, bilanz } = await import("../src/bereiche/saisonende.js"),
  { ansicht: buero, aktionen: aktionenBuero } = await import("../src/bereiche/buero.js"),
  { ansicht: stats } = await import("../src/bereiche/tabelle.js"),
  { uebernimmVerein } = await import("../src/kern/amt.js"),
  { zustand } = await import("../src/oberflaeche/zustand.js");

const VERBOTEN = /{\w}|undefined|NaN|\?\?/;
const text = (html) => html.replace(/<[^>]+>/g, " ");

/** Alle Ligen bis Spieltag `rd`. `punkte(k)` bestimmt das Ergebnis des ersten Managers: 1, 0 oder -1. */
function stand(rd, punkte, clubs = [0]) {
  const S = neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
  S.vorb = 0;
  for (const l of S.ligen) while (l.res.length < rd) spieleHintergrund(S, l);
  S.rd = rd;
  setze(S, clubs[0], punkte);
  zustand.spiel = S;
  zustand.partie = null;
  return S;
}
function setze(S, club, punkte) {
  const l = ligaVon(S, club);
  l.res.forEach((tag, k) =>
    tag.forEach((_, j) => {
      const s = l.fx[k][j].indexOf(club),
        w = punkte(k);
      if (s >= 0) tag[j] = s ? [w < 0 ? 3 : 0, w > 0 ? 3 : 0] : [w > 0 ? 3 : 0, w < 0 ? 3 : 0];
    }),
  );
}
/** Ein Spieltag, den jeder Manager mit Tordifferenz `d` beendet. */
function spieltag(S, d) {
  const day = starteSpieltag(S);
  for (const m of day) {
    const i = m.s.findIndex((x) => x.hu);
    if (i >= 0) m.g = i ? [Math.max(0, -d), Math.max(0, d)] : [Math.max(0, d), Math.max(0, -d)];
  }
  S.clubs[S.hum[0].club].board = 80;
  schliesseSpieltagAb(S, day);
}

test("Jede Liga und jeder Pokal hat eine eigene Trophäe", () => {
  assert.deepEqual(Object.keys(TROPHAEEN).sort(), [...LIGEN.map((l) => l.id), ...LIGEN.filter((l) => l.pokal).map((l) => `pokal-${l.id}`), ...Object.keys(POKALE)].sort());
  assert.equal(new Set(Object.values(TROPHAEEN).map((t) => t.name)).size, 25);
  assert.equal(new Set(Object.values(TROPHAEEN).map((t) => t.bild.join())).size, 25);
  for (const [id, { bild, farben, hoch = [] }] of Object.entries(TROPHAEEN)) {
    /* Im Ausland arbeitet kein Manager, dort wird keine Trophäe übergeben */
    assert.ok(hoch.length >= 2 || LIGEN.some((l) => l.pokal && id.endsWith(l.id)), id);
    for (const t of hoch) assert.doesNotMatch(t.replace(/{[av]}/g, ""), /[{}]/);
    assert.ok(bild.every((z) => z.length === bild[0].length));
    for (const z of new Set(bild.join(""))) assert.ok(z === "." || /^#[0-9a-f]{6}$/.test(farben[z]), z);
  }
});

test("Vorzeitiger Meister: einmal Bierdusche, die Trophäe erst am Ende", () => {
  const S = stand(20, () => 1);
  let wann = null;
  while (S.rd < SPIELTAGE) {
    S.phase = "office";
    S.europawoche = false;
    spieltag(S, 3);
    const f = S.feiern[0];
    if (S.rd < SPIELTAGE && f) {
      assert.equal(wann, null, "Nur einmal");
      wann = S.rd;
      assert.equal(f.art, "vorzeitig");
      assert.doesNotMatch(f.schritte.map((l) => l.t).join(), VERBOTEN);
      assert.match(S.hum[0].news[0], new RegExp(S.clubs[0].s));
    }
  }
  assert.ok(wann);
  assert.equal(S.feiern[0].art, "meister");
  assert.ok(!S.feiern[0].schritte.some((l) => l.bild === "dusche"), "Schon nass");
});

test("Meister hält eine Rede, sie wirkt in der neuen Saison", () => {
  for (const nr of [0, 1, 2]) {
    const S = stand(33, () => 1);
    spieltag(S, 3);
    assert.equal(S.phase, "end");
    feier.feierende();
    assert.match(zeigeFeier(), /data-a="meisterrede"/);
    const vorher = S.feiern[0].schritte.length;
    feier.meisterrede(String(nr));
    assert.equal(S.feiern[0].schritte.length, vorher);
    assert.doesNotMatch(text(zeigeFeier()), VERBOTEN);
    assert.doesNotMatch(zeigeFeier(), /data-a="meisterrede"/);
    const { wirkung } = SAISON.reden[nr].faelle[S.hum[0].rede.fall];
    feier.feierende();
    assert.equal(S.feiern.length, 0);
    S.clubs[0].board = 100;
    S.clubs[0].fan = 50;
    ende.season();
    assert.equal(S.clubs[0].board, Math.min(100, 100 + (wirkung.board || 0)));
    assert.equal(S.clubs[0].fan, 50 + (wirkung.fan || 0));
    assert.ok(S.hum[0].news.some((t) => t.includes("Meisterrede")));
    assert.equal(S.hum[0].rede, undefined);
    assert.equal(S.feiern, undefined);
  }
});

test("Abstieg, Aufstieg und Rettung werden erkannt", () => {
  const ab = stand(33, () => -1);
  spieltag(ab, -3);
  if (!ab.hum[0].gefeuert) assert.deepEqual([ab.feiern[0].art, ab.feiern[0].schritte.length], ["abstieg", 1]);
  const drei = stand(34, () => 1, [40]);
  assert.equal(feieranlass(drei, 40), "meister");
  const arten = new Set();
  /* Die Gegner spielen zufällig, eine Rettung kommt nicht in jedem Durchgang vor */
  for (let n = 0; n < 35 * 10 && arten.size < 5; n++) {
    const siege = n % 35,
      S = stand(34, (k) => (k >= 34 - siege ? 1 : -1), [20]);
    arten.add(feieranlass(S, 20));
  }
  for (const a of ["abstieg", "aufstieg", "meister", "rettung"]) assert.ok(arten.has(a), a);
  assert.ok(arten.has(null), "Im Mittelfeld gibt es nichts zu feiern");
});

test("Saisonabschluss: eine Seite je Manager, Titel, Tabelle, dann die neue Saison", () => {
  const S = stand(33, () => 1, [0, 20]);
  spieltag(S, 2);
  while (S.feiern.length) feier.feierende();
  const seiten = [];
  for (let n = 0; n < 4; n++) {
    const html = ansichtSaisonende();
    assert.doesNotMatch(text(html), VERBOTEN);
    seiten.push(html);
    if (n < 3) ende.abschluss("1");
  }
  assert.match(seiten[0], /M0/);
  assert.match(seiten[0], /Die goldene Festplatte/);
  assert.match(seiten[1], /M1/);
  for (const t of Object.values(TROPHAEEN)) assert.ok(seiten[2].includes(t.name), t.name);
  assert.match(seiten[3], /data-a="season"/);
  ende.abschluss("1");
  assert.equal(S.seite, 3);
  ende.abschluss("-1");
  assert.equal(S.seite, 2);
  const b = bilanz(ligaVon(S, 0), 0);
  assert.equal(b.s + b.u + b.n, SPIELTAGE);
  assert.equal(JSON.parse(JSON.stringify(S)).seite, 2);
  neueSaison(S);
  assert.equal(S.seite, undefined);
});

test("Entlassene Manager feiern nicht und lesen es auf ihrer Seite", () => {
  const S = stand(33, () => 1);
  spieltag(S, 1);
  S.feiern = [];
  S.hum[0].gefeuert = { season: S.season, von: "SV Probe" };
  assert.match(ansichtSaisonende(), /ENTLASSEN/);
  assert.doesNotMatch(text(ansichtSaisonende()), VERBOTEN);
});

test("Trophäenschrank: Titel gehören dem Manager und kommen in alten Spielständen aus dem Archiv", () => {
  const S = stand(33, () => 1, [0, 1]);
  assert.match(text(buero()), /Trophäenschrank[^]*(Erna|gewebt)/);
  spieltag(S, 3);
  assert.deepEqual(S.hum[0].titel, [["d1", 1, 0]]);
  S.eu.P.sieger = S.hum[1].club;
  const alt = () => {
    const T = JSON.parse(JSON.stringify(S));
    for (const h of T.hum) delete h.titel;
    return aktualisiereSpielstand(T).hum.map((h) => h.titel);
  };
  assert.deepEqual(alt(), [[["d1", 1, 0]], [["P", 1, 1]]]);
  S.hum[1].gefeuert = { season: 1, von: "X" };
  assert.deepEqual(alt()[1], []);
  delete S.hum[1].gefeuert;
  neueSaison(S);
  assert.deepEqual(alt(), [[["d1", 1, 0]], [["P", 1, 1]]]);
  uebernimmVerein(S, S.hum[0], 5);
  assert.deepEqual(S.hum[0].titel, [["d1", 1, 0]]);
  aktionenBuero.schrank();
  const seite = text(buero());
  assert.match(seite, /Die goldene Festplatte Saison 1, 1. Liga, /);
  assert.match(seite, /Bei den anderen/);
  assert.doesNotMatch(seite, VERBOTEN);
  zustand.schrank = false;
});

test("Stats: Das Fragezeichen zeigt die Trophäe jeder Liga und jedes Pokals", () => {
  stand(0, () => 1);
  zustand.hilfe = true;
  for (const [k, t] of Object.entries(TROPHAEEN)) {
    zustand.wettbewerb = k.replace("pokal-", "");
    zustand.tabellenteil = k.startsWith("pokal-") ? "pokal" : "tabelle";
    assert.ok(stats().includes(`</small>${t.name}</div>`), k);
  }
  Object.assign(zustand, { hilfe: false, wettbewerb: null, tabellenteil: "tabelle" });
});
