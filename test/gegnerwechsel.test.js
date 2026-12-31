/* Prüft, dass der Ticker zeigt, wer beim Computergegner für einen Verletzten kommt */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { spielerVon } from "../src/kern/spieler.js";

globalThis.document = { querySelector: () => null };
const { zeigeZeile } = await import("../src/bereiche/spieltag.js"),
  { zeilentext } = await import("../src/oberflaeche/bausteine.js"),
  { zustand } = await import("../src/oberflaeche/zustand.js");

/** Spielt Partien, bis sich beim Computer (`hu` false) oder beim Manager jemand verletzt. */
function bisVerletzung(hu, subs) {
  for (;;) {
    const S = neuesSpiel([{ n: "Anna", club: 0 }]);
    S.vorb = 0;
    const d = starteSpieltag(S),
      g = d.findIndex((m) => m.s.some((x) => x.hu)),
      m = d[g],
      x = m.s.find((q) => !!q.hu === hu);
    if (subs != null) x.subs = subs;
    for (let min = 1; min <= 60; min++) {
      const vorher = [...x.xi],
        l = spieleMinute(S, m, min).find((q) => q.ci === x.ci && /^Verletzt/.test(q.kurz?.t));
      if (l) return { S, d, g, x, l, vorher };
    }
  }
}

test("Der Ersatz des Gegners steht gleich nach der Verletzung im Ticker", () => {
  let mit = 0;
  for (let n = 0; n < 12; n++) {
    const { S, d, g, x, l, vorher } = bisVerletzung(false);
    assert.equal(!!l.ersatz, x.off.includes(l.wen), "Zeile genau dann, wenn wirklich gewechselt wurde");
    if (!l.ersatz) continue;
    mit++;
    /* Nicht über den Platz suchen: In derselben Minute kann der Co-Trainer das System umgestellt haben */
    const neue = x.xi.filter((id) => !vorher.includes(id)).map((id) => spielerVon(x.c, id)?.n),
      rein = l.ersatz.rein,
      raus = spielerVon(x.c, l.wen).n;
    assert.ok(neue.includes(rein), `${rein} ist neu auf dem Platz`);
    zustand.spiel = S;
    zustand.partie = {
      d, min: l.min, lines: [], q: [], hg: [g], sc: d.map(() => [0, 0]), ball: d.map(() => 50), schuesse: d.map(() => [0, 0]),
      elf: d.map(() => null), trikots: d.map(() => [["#fff", "#000"], ["#000", "#fff"]]), leer: {}, show: g,
    };
    zeigeZeile(JSON.parse(JSON.stringify({ ...l, g, hu: true })));
    const [a, b] = zustand.partie.lines;
    assert.match(a.t, /^Verletzt/);
    assert.deepEqual([b.ci, b.min, b.g], [x.ci, l.min, g]);
    const html = zeilentext(b);
    assert.ok(html.indexOf("▲") < html.indexOf(rein) && html.indexOf(rein) < html.indexOf("▼") && html.indexOf("▼") < html.indexOf(raus), html);
  }
  assert.ok(mit, "Mindestens ein Wechsel");
});

test("Ohne Wechsel oder beim Manager steht kein Ersatz da", () => {
  assert.equal(bisVerletzung(false, 0).l.ersatz, undefined);
  assert.equal(bisVerletzung(true).l.ersatz, undefined);
});
