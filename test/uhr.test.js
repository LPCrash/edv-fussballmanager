/* Prüft Uhr und Torschüsse auf der Spieltagsseite */
import test from "node:test";
import assert from "node:assert/strict";

const app = { innerHTML: "", querySelector: () => null };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { querySelector: (q) => (q === "#app" ? app : null), activeElement: null };
globalThis.scrollY = 0;
globalThis.scrollTo = () => {};
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, anpfiff, taktgeber, zeichneSpieltag, zeigeZeile } = await import("../src/bereiche/spieltag.js"),
  { aktionen: buero } = await import("../src/bereiche/buero.js"),
  { neuesSpiel } = await import("../src/kern/liga.js");

const text = (von, bis) => app.innerHTML.split(von)[1].split(bis)[0].replace(/<[^>]*>/g, " ");

test("Uhr unter dem Spielstand, Torschüsse in der Statistik", () => {
  for (const manager of [[0], [0, 1]]) {
    zustand.spiel = neuesSpiel(manager.map((club) => ({ n: "M" + club, club })));
    delete zustand.spiel.vorb;
    anpfiff();
    const P = zustand.partie;
    clearTimeout(P.tm);
    P.sz = null;
    aktionen.nebenan("statistik");
    P.schuesse[P.show] = [7, 4];
    for (const [stand, uhr] of [
      [{ min: 67 }, "67. Min."],
      [{ min: 93 }, "90+3. Min."],
      [{ min: 215, abschnitt: 1 }, "105. Min."],
      [{ abschnitt: 2 }, "Elfmeter"],
      [{ end: true }, "Endstand"],
    ]) {
      Object.assign(P, stand);
      zeichneSpieltag();
      assert.equal(text('class="uhr">', "</small>"), uhr);
      assert.match(text('class="vergleich">', "</div>"), /7\s+Torschüsse\s+4/);
      assert.doesNotMatch(text('class="head woche">', "</div>"), /Schüsse|Min/);
    }
    P.schuesse[P.show] = [0, 0];
    zeichneSpieltag();
    assert.match(app.innerHTML, /class="leer" style="--anteil:50%/);
    aktionen.nebenan("ticker");
  }
});

test("Ticker, Spieltag und in der Liga die Live-Tabelle lassen sich umschalten", () => {
  zustand.spiel = neuesSpiel([{ n: "M", club: 0 }]);
  delete zustand.spiel.vorb;
  anpfiff();
  const P = zustand.partie,
    zeilen = () => (app.innerHTML.match(/<tr/g) || []).length,
    /* Reiter am Handy, der gewählte mit Stern */
    reiter = () =>
      [...app.innerHTML.split('class="reiter-schmal">')[1].split("</div>")[0].matchAll(/aria-selected="(\w+)"[^>]*>([^<]+)/g)]
        .map(([, an, n]) => (an === "true" ? "*" : "") + n)
        .join(" ");
  clearTimeout(P.tm);
  P.sz = null;
  zeichneSpieltag();
  assert.equal(zeilen(), 0);
  assert.equal(reiter(), "*Ticker Spieltag Tabelle Statistik", "Zuerst ist der Ticker zu sehen");
  assert.match(app.innerHTML, /zeigt-ticker/);
  aktionen.nebenan("tabelle");
  zeichneSpieltag();
  assert.equal(zeilen(), 19);
  assert.equal(reiter(), "Ticker Spieltag *Tabelle Statistik");
  assert.doesNotMatch(app.innerHTML, /zeigt-ticker/);
  P.d[P.show] = { ...P.d[P.show], wb: "P", pokal: { einzeln: true } };
  zeichneSpieltag();
  assert.equal(zeilen(), 0);
  assert.equal(reiter(), "Ticker *Spieltag Statistik");
  aktionen.nebenan("ticker");
});

test("Abpfiff fragt erst nach, die Uhr steht solange", () => {
  zustand.spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
  delete zustand.spiel.vorb;
  anpfiff();
  aktionen.skip();
  zeichneSpieltag();
  assert.match(app.innerHTML, /Wirklich abpfeifen\?/);
  zustand.partie.tm = null;
  taktgeber();
  assert.equal(zustand.partie.tm, null, "kein nächster Schritt geplant");
  aktionen.weiterspielen();
  zeichneSpieltag();
  assert.doesNotMatch(app.innerHTML, /Wirklich abpfeifen/);
  assert.ok(zustand.partie.tm, "läuft weiter");
  assert.equal(zustand.partie.end, false);
  aktionen.skip();
  aktionen.abpfeifen();
  assert.equal(zustand.partie.end, true);
  assert.doesNotMatch(app.innerHTML, /Wirklich abpfeifen/);
});

test("Allein steht die Trainerbank rechts neben Abpfiff und Schneller, zu mehreren darüber", () => {
  let wahl;
  const knoepfe = (...clubs) => {
    zustand.spiel = neuesSpiel(clubs.map((club) => ({ n: "M" + club, club })));
    delete zustand.spiel.vorb;
    if (wahl) buero.bankseite(wahl);
    anpfiff();
    clearTimeout(zustand.partie.tm);
    zustand.partie.sz = null;
    zeichneSpieltag();
    return [...app.innerHTML.split('class="spielknoepfe')[1].split("</div>")[0].matchAll(/data-a="(\w+)"/g)].map((t) => t[1]).join(" ");
  };
  assert.equal(knoepfe(0), "skip fast bench");
  wahl = "links";
  assert.equal(knoepfe(0), "bench fast skip", "nach Wahl im Büro gespiegelt");
  assert.equal(knoepfe(0, 1), "bench bench skip fast");
  for (const clubs of [[0, 1, 2], [0, 1, 2, 3]]) {
    assert.equal(knoepfe(...clubs), `${"bench ".repeat(clubs.length)}skip fast`);
    assert.ok(app.innerHTML.includes(`--baenke:${clubs.length}`), "Alle Bänke teilen sich eine Zeile");
  }
});

test("In der Übersicht stehen die Spiele aller Manager oben, auch aus anderen Ligen, und keines doppelt", () => {
  zustand.spiel = neuesSpiel([0, 5, 20].map((club) => ({ n: "M" + club, club })));
  delete zustand.spiel.vorb;
  anpfiff();
  const P = zustand.partie;
  clearTimeout(P.tm);
  aktionen.nebenan("konferenz");
  for (const g of P.hg) {
    P.show = g;
    P.sz = null;
    zeichneSpieltag();
    const [oben, rest] = app.innerHTML.split('class="managerspiele">')[1].split("</div></div>"),
      zahl = (t) => (t.match(/class="gm /g) || []).length,
      liga = P.d.filter((m) => m.wb === P.d[g].wb).length,
      eigene = P.hg.filter((q) => P.d[q].wb === P.d[g].wb).length;
    assert.equal(zahl(oben), P.hg.length);
    assert.equal(zahl(app.innerHTML), P.hg.length + liga - eigene);
    assert.ok(rest);
  }
  aktionen.nebenan("ticker");
});

test("Platzverweise stehen über dem Spielstand, aber erst mit ihrer Szene", () => {
  zustand.spiel = neuesSpiel([{ n: "M", club: 0 }]);
  delete zustand.spiel.vorb;
  anpfiff();
  const P = zustand.partie,
    g = P.show,
    m = P.d[g],
    tafel = () => (zeichneSpieltag(), app.innerHTML.split('class="stand">')[1].split("<b>")[0]),
    zeile = (i, rot) => {
      const x = m.s[i],
        p = x.c.pl.find((q) => q.id === x.xi[4 + x.off.length]);
      x.xi[x.xi.indexOf(p.id)] = null;
      x.off.push(p.id);
      p.red = rot;
      return { g, hu: true, ci: x.ci, k: "r", t: "Rot", wen: p.id, rot, p };
    };
  clearTimeout(P.tm);
  P.q = [];
  assert.equal(tafel(), "");
  const heim = zeile(0, "gelbrot"),
    gast = zeile(1, "foul");
  assert.equal(tafel(), "", "vor der Szene verrät die Tafel nichts");
  zeigeZeile(heim);
  zeigeZeile(gast);
  const [links, rechts] = tafel().split("</div><div>");
  assert.ok(links.includes(`Gelb-Rot für ${heim.p.n}`));
  assert.ok(rechts.includes(`"Rot für ${gast.p.n}`));
  /* Älterer Spielstand mitten im Spiel: Es zählt, wer schon vom Platz ist, und keiner doppelt */
  const vorher = tafel();
  delete P.verweise;
  zeigeZeile(gast);
  assert.equal(tafel(), vorher);
});
