/* Prüft die Torszenen: Texte, Zuordnung, Abwechslung */
import test from "node:test";
import assert from "node:assert/strict";
import { SPIELWEISEN, SZENEN } from "../src/datenbank/index.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { waehleFrisch } from "../src/kern/spieltexte.js";
import { waehleFall, waehleSzene, waehleWendung } from "../src/kern/szenen.js";

const listen = ["szenen", "wendungen", "lagen"].flatMap((art) =>
  Object.entries(SZENEN[art]).flatMap(([name, s]) =>
    Object.entries(s)
      .filter(([k, l]) => Array.isArray(l) && k !== "ohne" && k !== "faelle")
      .map(([schritt, texte]) => ({ wo: `${art}.${name}.${schritt}`, schritt, texte })),
  ),
);
const faelle = Object.entries(SZENEN.wendungen).flatMap(([name, w]) => (w.faelle || []).map((f) => ({ name, ...f })));
listen.push(
  ...faelle.flatMap(({ name, text, tor = [], nix = [] }) =>
    Object.entries({ text: [text], tor, nix }).map(([schritt, texte]) => ({ wo: `wendungen.${name}.${schritt}`, schritt, texte })),
  ),
);
listen.push(
  ...Object.entries(SZENEN.umschalten).map(([k, texte]) => ({ wo: "umschalten." + k, schritt: "kipp", texte })),
);
listen.push(...Object.entries(SZENEN.alle).map(([schritt, texte]) => ({ wo: "alle." + schritt, schritt, texte })));

/** Längster Text je Schritt, damit er in der Anzeigezeit zu lesen ist und am Handy nicht springt. */
const LAENGE = { auf: 72, chance: 74, mom: 72, text: 72, kipp: 74, tor: 85, nix: 85, aus: 85 };

test("Szenentexte haben gültige Platzhalter, passende Länge und keine Doppelten", () => {
  const alle = listen.flatMap((l) => l.texte);
  for (const { wo, schritt, texte } of listen)
    for (const t of texte) {
      assert.doesNotMatch(t.replace(schritt === "kipp" ? /{[abvkdgsth]}/g : /{[abvkdg]}/g, ""), /[{}]/, `${wo}: ${t}`);
      assert.ok(t.length <= LAENGE[schritt], `${wo} ist zu lang (${t.length}): ${t}`);
      assert.doesNotMatch(t, /{\w}s\b/, `Genitiv geht nicht mit jedem Namen: ${t}`);
      if (["auf", "chance", "mom", "text", "kipp"].includes(schritt)) assert.match(t, /…$/, `${wo}: ${t}`);
    }
  const stellen = {};
  for (const t of alle) stellen[t] = (stellen[t] || 0) + 1;
  /* Kurze Zwischentexte dürfen in mehreren Szenen stehen */
  for (const l of listen.filter((q) => q.schritt !== "mom"))
    for (const t of l.texte) assert.equal(stellen[t], 1, t);
});

test("Jeder Aufbau und jedes Tor nennt den Verein, jedes Tor den Schützen", () => {
  for (const { wo, schritt, texte } of listen)
    for (const t of texte) {
      if (["auf", "tor", "kipp"].includes(schritt)) assert.match(t, /{v}/, `${wo}: ${t}`);
      if (schritt === "tor") assert.match(t, SZENEN.wendungen[wo.split(".")[1]]?.eigentor ? /{d}/ : /{a}/, t);
    }
});

test("Jede Szene und jede Wendung kommt vor und ist vollständig", () => {
  const szenen = new Set(),
    wendungen = new Set();
  for (let n = 0; n < 4000; n++)
    for (const sw of Object.keys(SPIELWEISEN))
      for (const art of ["schuss", "kopf", "konter", "frei", "elfer"]) {
        assert.ok(!SZENEN.szenen[waehleSzene(art, sw)].nur, "Szenen zu einem Anlass nur dann");
        const s = waehleSzene(art, sw, [...new Set(Object.values(SZENEN.szenen).flatMap((q) => q.nur || []))]),
          w = waehleWendung(s);
        szenen.add(s);
        wendungen.add(w);
        assert.ok(!SZENEN.szenen[s].ohne?.includes(w));
      }
  assert.deepEqual([...szenen].sort(), Object.keys(SZENEN.szenen).sort());
  assert.deepEqual([...wendungen].sort(), Object.keys(SZENEN.wendungen).sort());
  for (const [k, s] of Object.entries(SZENEN.szenen)) assert.ok(s.auf && s.chance && s.tor, k);
});

test("Ein Text kommt erst wieder, wenn die meisten anderen dran waren", () => {
  const texte = Array.from({ length: 10 }, (_, i) => "Probe " + i),
    folge = Array.from({ length: 200 }, () => waehleFrisch(texte));
  for (let i = 0; i < folge.length; i++)
    assert.ok(!folge.slice(Math.max(0, i - 6), i).includes(folge[i]), `${i}: ${folge[i]}`);
});

test("Eigentore zählen für den Gegner, aber nicht für den Schützen", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]),
    eigen = [];
  let tore = 0;
  for (let runde = 0; runde < 60; runde++) {
    for (const c of spiel.clubs) for (const p of c.pl) Object.assign(p, { inj: 0, sus: 0, red: 0, fit: 100, g: 0 });
    const partien = starteSpieltag(spiel);
    for (const m of partien) {
      const zeilen = [];
      for (let min = 1; min <= 90; min++) zeilen.push(...spieleMinute(spiel, m, min));
      const t = zeilen.filter((l) => l.sc),
        e = t.filter((l) => l.eigentor);
      tore += t.length;
      eigen.push(...e);
      assert.equal(t.length, m.g[0] + m.g[1]);
      for (const l of e) {
        const y = m.s.find((x) => x.ci !== l.ci);
        assert.ok(y.c.pl.some((p) => p.n === l.who), l.who);
      }
      const schuetzen = m.s.flatMap((x) => x.c.pl).reduce((s, p) => s + p.g, 0);
      assert.equal(schuetzen, t.length - e.length);
    }
  }
  assert.ok(eigen.length > tore * 0.01 && eigen.length < tore * 0.06, `${eigen.length} von ${tore}`);
});

test("Konter kippen von einer Mannschaft zur anderen, je nach Taktik", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
  const spiele = (sw, aus) => {
    let kipper = 0;
    for (let runde = 0; runde < 250; runde++) {
      for (const c of spiel.clubs.slice(0, 54)) for (const p of c.pl) Object.assign(p, { inj: 0, red: 0, fit: 100 });
      const m = starteSpieltag(spiel).find((q) => q.s.some((x) => x.hu)),
        x = m.s.find((q) => q.hu),
        y = m.s.find((q) => q !== x);
      x.tac.sw = sw;
      y.tac.aus = aus;
      for (let min = 1; min <= 69; min++) {
        const z = spieleMinute(spiel, m, min);
        z.forEach((l, i) => {
          if (!l.konter || z[i - 1]?.konter) return;
          assert.notEqual(z[i - 1].ci, l.ci, "Vorher griff der andere an");
          assert.equal(z[i + 1].ci, l.ci, "Danach hat der Konternde die Chance");
          if (l.ci === x.ci) kipper++;
        });
      }
    }
    return kipper;
  };
  assert.ok(spiele("konter", 1) > 2 * spiele("kurz", 0));
});

test("Der Ticker bekommt je Ereignis eine kurze Zeile, die zur Szene passt", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]),
    sorten = new Set();
  for (let runde = 0; runde < 150; runde++) {
    for (const c of spiel.clubs.slice(0, 54))
      for (const p of c.pl) Object.assign(p, { inj: 0, sus: 0, red: 0, fit: 100 });
    const m = starteSpieltag(spiel).find((q) => q.s.some((x) => x.hu));
    for (let min = 1; min <= 90; min++)
      for (const l of spieleMinute(spiel, m, min)) {
        if (l.sc) assert.ok(l.kurz, "Jedes Tor steht im Ticker");
        if (l.schuesse && !l.konter && l.fehler == null) assert.ok(!l.kurz, "Die Zeile verrät den Ausgang nicht vorher");
        if (!l.kurz) continue;
        assert.ok(l.kurz.t.length <= 36, l.kurz.t);
        assert.doesNotMatch(l.kurz.t, /[{}?]|undefined/, l.kurz.t);
        const seite = m.s.findIndex((x) => x.ci === (l.kurz.ci ?? l.ci));
        for (const x of l.kurz.teile.filter((q) => q.n))
          assert.equal(x.s, /igentor/i.test(l.kurz.t) ? 1 - seite : seite, l.kurz.t);
        if (l.end && /gehalten/.test(l.kurz.t)) assert.doesNotMatch(l.t, /vorbei!|drüber/i);
        sorten.add(l.kurz.teile.map((x) => (x.n ? "X" : x)).join(""));
      }
  }
  for (const s of ["TOR X", "TOR X, Konter", "Kopfball X, gehalten", "Schuss X, vorbei", "Gelb X"])
    assert.ok(sorten.has(s), s);
});

test("Schusszähler und Ticker erzählen dasselbe", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
  for (let runde = 0; runde < 40; runde++) {
    for (const c of spiel.clubs.slice(0, 54)) for (const p of c.pl) Object.assign(p, { inj: 0, red: 0, fit: 100 });
    const m = starteSpieltag(spiel).find((q) => q.s.some((x) => x.hu)),
      chancen = [0, 0];
    for (let min = 1; min <= 90; min++)
      for (const l of spieleMinute(spiel, m, min))
        if (l.kurz && (l.sc || (l.end && l.fehler == null) || l.kurz.ci != null))
          chancen[m.s.findIndex((x) => x.ci === (l.kurz.ci ?? l.ci))]++;
    assert.deepEqual(chancen, m.s.map((x) => x.shots));
  }
});

test("Nach Pfosten und Latte kommt nur, was zum ersten Text passt, und so oft wie vorgesehen", () => {
  const TORE = 0.28,
    N = 60000;
  for (const wendung of ["pfosten", "latte"]) {
    const zahl = {};
    for (let n = 0; n < N; n++) {
      const trifft = Math.random() < TORE,
        f = waehleFall(wendung, "kombi", trifft, false),
        vorlage = SZENEN.wendungen[wendung].faelle.find((q) => q.text === f.text);
      assert.deepEqual([f.tor, f.nix], [vorlage.tor, vorlage.nix]);
      const z = (zahl[f.text] ??= [0, 0]);
      z[0]++;
      z[1] += trifft;
    }
    for (const { text, torquote } of SZENEN.wendungen[wendung].faelle)
      assert.ok(Math.abs((100 * zahl[text][1]) / zahl[text][0] - torquote) < 7, `${text} ${zahl[text]}`);
  }
});

test("Kein Abstauber des Schützen beim direkten Freistoß, kein Abseits nach Fehlpass des Gegners", () => {
  for (const wendung of ["pfosten", "latte"]) {
    const verboten = SZENEN.wendungen[wendung].faelle.filter((f) => f.abstauber).map((f) => f.text);
    assert.ok(verboten.length);
    for (let n = 0; n < 500; n++) assert.ok(!verboten.includes(waehleFall(wendung, "frei", n % 2 > 0, n % 3 > 0).text));
  }
  assert.ok(SZENEN.szenen.patzer.ohne.includes("abseits"));
});
