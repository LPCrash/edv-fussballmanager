/* Prüft Uhr und Torschüsse auf der Spieltagsseite */
import test from "node:test";
import assert from "node:assert/strict";

const app = { innerHTML: "", querySelector: () => null };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { querySelector: (q) => (q === "#app" ? app : null), activeElement: null };
globalThis.scrollY = 0;
globalThis.scrollTo = () => {};
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, anpfiff, zeichneSpieltag } = await import("../src/bereiche/spieltag.js"),
  { neuesSpiel } = await import("../src/kern/liga.js");

const text = (von, bis) => app.innerHTML.split(von)[1].split(bis)[0].replace(/<[^>]*>/g, " ");

test("Uhr unter dem Spielstand, Torschüsse im Kopf des Tickers", () => {
  for (const manager of [[0], [0, 1]]) {
    zustand.spiel = neuesSpiel(manager.map((club) => ({ n: "M" + club, club })));
    delete zustand.spiel.vorb;
    anpfiff();
    const P = zustand.partie;
    clearTimeout(P.tm);
    P.sz = null;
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
      assert.match(text('class="schuesse">', "</div>"), /Schüsse\s+7:4/);
      assert.doesNotMatch(text('class="head woche">', "</div>"), /Schüsse|Min/);
    }
  }
});

test("In der Liga lässt sich die Konferenz auf die Live-Tabelle umschalten, im Pokal nicht", () => {
  zustand.spiel = neuesSpiel([{ n: "M", club: 0 }]);
  delete zustand.spiel.vorb;
  anpfiff();
  const P = zustand.partie,
    zeilen = () => (app.innerHTML.match(/<tr/g) || []).length;
  clearTimeout(P.tm);
  P.sz = null;
  zeichneSpieltag();
  assert.equal(zeilen(), 0);
  aktionen.nebenan("tabelle");
  zeichneSpieltag();
  assert.equal(zeilen(), 19);
  P.d[P.show] = { ...P.d[P.show], wb: "P", pokal: { einzeln: true } };
  zeichneSpieltag();
  assert.equal(zeilen(), 0);
  assert.match(app.innerHTML, /<h2>Konferenz<\/h2>/);
  aktionen.nebenan("konferenz");
});
