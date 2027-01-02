/* Klickt das fertige Spiel (index.html) in einem echten Browser durch: node werkzeug/klicktest.js
   1. Fester Ablauf: Jeder wichtige Knopf wird gedrückt und seine Wirkung im Spielstand geprüft.
   2. Streifzüge: Ein Affe klickt sich durch verschiedene Abschnitte der Saison. Es darf nichts abstürzen, kein Unsinn
      im Text stehen, nichts breiter als der Bildschirm sein und kein Knopf wirkungslos bleiben.
   Braucht Chrome. Liegt er an ungewöhnlicher Stelle, hilft die Umgebungsvariable CHROME. */
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { beginneWoche, schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";
import { SPEICHERNAMEN } from "../src/oberflaeche/zustand.js";
import { baue } from "./build.js";

const datei = fileURLToPath(new URL("../index.html", import.meta.url)),
  PLATZ1 = SPEICHERNAMEN[0],
  HANDY = { width: 360, height: 780 },
  /* So oft klickt der Affe je Streifzug */
  KLICKS = 700;

const fehler = [];
let geprueft = 0;
function pruefe(gut, text) {
  geprueft++;
  if (!gut) fehler.push(text);
}

/* ---------- Browser ---------- */

/** Läuft vor dem Spiel in der Seite: fester Zufall, schnelle Uhr, und zwei Klicks gelten nie als Doppeltipp. */
function richteEin(startwert) {
  let stand = startwert;
  Math.random = () => {
    stand = (stand + 0x6d2b79f5) | 0;
    let t = Math.imul(stand ^ (stand >>> 15), 1 | stand);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const spaeter = window.setTimeout.bind(window);
  window.setTimeout = (f, zeit, ...rest) => spaeter(f, (zeit || 0) / 200, ...rest);
  let uhr = 0;
  Object.defineProperty(Event.prototype, "timeStamp", { get: () => (uhr += 1000) });
}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" });

/** Öffnet das Spiel mit eigenem, leerem Speicher. `S` ist ein Spielstand für Platz 1. */
async function oeffne(name, startwert, S) {
  const kontext = await browser.newContext({ viewport: HANDY }),
    seite = await kontext.newPage();
  seite.setDefaultTimeout(4000);
  seite.on("pageerror", (e) => fehler.push(`${name}: Absturz „${e.message}“`));
  await seite.addInitScript(richteEin, startwert);
  await seite.goto(pathToFileURL(datei).href);
  if (S) {
    await seite.evaluate(([k, text]) => localStorage.setItem(k, text), [PLATZ1, JSON.stringify(S)]);
    await seite.reload();
    await seite.click('[data-a="load"]');
  }
  return seite;
}

/* ---------- Spielstände ---------- */

/** Zwei Manager mit vollen Kassen, gespielt bis zum Spieltag `tag`. */
function spielstand(tag) {
  const S = neuesSpiel([
    { n: "Anna", club: 12, farbe: 0 },
    { n: "Bert", club: 25, farbe: 1 },
  ]);
  while (S.rd < tag) {
    if (S.phase === "result") beginneWoche(S);
    if (S.vorb) {
      spieleVorbereitungswoche(S);
      naechsteVorbereitungswoche(S);
    } else if (S.europawoche) schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
    else {
      const partien = starteSpieltag(S);
      for (let min = 1; min <= 92; min++) for (const m of partien) spieleMinute(S, m, min);
      schliesseSpieltagAb(S, partien);
    }
  }
  for (const h of S.hum) S.clubs[h.club].cash = 9000;
  return S;
}

/* ---------- 1. Fester Ablauf ---------- */

async function festerAblauf() {
  const seite = await oeffne("Fester Ablauf", 1),
    lies = () => seite.evaluate((k) => JSON.parse(localStorage.getItem(k)), PLATZ1),
    knopf = (a, v) => `[data-a="${a}"]${v == null ? "" : `[data-v="${v}"]`}:not([disabled])`,
    da = (a, v) => seite.locator(knopf(a, v)).count(),
    /** Drückt den ersten passenden Knopf und liefert den Spielstand danach. */
    druecke = async (a, v) => {
      await seite.locator(knopf(a, v)).first().click();
      return lies();
    },
    /** Öffnet einen Unterreiter über seinen Hauptreiter. */
    gehe = async (ziel) => {
      await druecke("tab", ziel.split("/")[0]);
      await druecke("tab", ziel);
    },
    steht = async (text) => (await seite.locator("#app").innerText()).includes(text),
    ich = (S) => S.hum[S.turn],
    verein = (S) => S.clubs[ich(S).club],
    abschnitt = async (name, f) => {
      try {
        await f();
      } catch (e) {
        fehler.push(`${name}: ${e.message.split("\n")[0]}`);
      }
    };

  await abschnitt("Startseite", async () => {
    await seite.click(knopf("num", 2));
    await seite.fill("#nm0", "Anna");
    await seite.fill("#nm1", "Bert");
    await seite.fill("#stand", "Klicktest");
    const S = await druecke("start");
    pruefe(S?.name === "Klicktest" && S.hum.map((h) => h.n).join() === "Anna,Bert", "„Anpfiff“ legt kein Spiel mit beiden Managern an");
    /* Volle Kassen, damit sich alles kaufen lässt */
    for (const h of S.hum) S.clubs[h.club].cash = 9000;
    await seite.evaluate(([k, text]) => localStorage.setItem(k, text), [PLATZ1, JSON.stringify(S)]);
    await seite.reload();
    await druecke("load", 0);
    await druecke("ready");
  });

  await abschnitt("Büro", async () => {
    await gehe("team/training");
    for (const t of ["lauf", "ball"]) pruefe(verein(await druecke("train", t)).tr === t, `Training „${t}“ wirkt nicht`);
    /* Was beim Antippen stehen bleibt, darf nicht unter dem Finger wegrutschen */
    const springt = async (a, v) => {
      const oben = () => seite.locator(knopf(a, v)).first().evaluate((k) => k.getBoundingClientRect().top);
      await seite.locator(knopf(a, v)).first().evaluate((k) => k.scrollIntoView({ block: "center" }));
      const vorher = await oben();
      await druecke(a, v);
      return Math.abs((await oben()) - vorher) > 2;
    };
    for (const [a, v] of [["int", 1], ["train", "ball"], ["lager", "harz"], ["lagerpunkt", "geist"], ["einzel", 0]])
      pruefe((await da(a)) && !(await springt(a, v)), `Die Seite springt bei „${a}“`);
    pruefe(!(await da("train")) && !(await da("int")), "Im Trainingslager steht noch das normale Training zur Wahl");
    await seite.locator('[data-a="einzelwer"]').last().click();
    const platz = await seite.locator(knopf("einzel", 0)).evaluate((k) => k.getBoundingClientRect().top);
    pruefe(platz >= 0 && platz < HANDY.height, "Nach der Spielerwahl ist das Einzeltraining nicht mehr zu sehen");
    const wert = await seite.locator('[data-a="einzelwert"]').first().getAttribute("data-v");
    pruefe(verein(await druecke("einzelwert", wert)).einzel?.length === 1, "Einzeltraining wirkt nicht");
    pruefe((await seite.evaluate(() => scrollY)) > 0, "Die Seite springt nach der Wahl der Übung");
    await gehe("buero/personal");
    await druecke("posten", "scout");
    const vorher = JSON.stringify(ich(await lies()));
    pruefe(JSON.stringify(ich(await druecke("einstellen"))) !== vorher, "Mitarbeiter einstellen wirkt nicht");
    pruefe(await da("entlassen"), "Eingestellter Mitarbeiter lässt sich nicht entlassen");
    await gehe("buero/manager");
    pruefe(ich(await druecke("bankseite", "links")).bankseite === "links", "Seite der Trainerbank wirkt nicht");
    pruefe(ich(await druecke("farbe", 5)).farbe === 5, "Managerfarbe wirkt nicht");
  });

  await abschnitt("Team", async () => {
    await gehe("team/aufstellung");
    pruefe(verein(await druecke("form", "4-3-3")).tac.f === "4-3-3", "Spielsystem wirkt nicht");
    const { xi } = verein(await lies());
    await druecke("pl", xi[9]);
    pruefe(verein(await druecke("pl", xi[10])).xi[9] === xi[10], "Zwei Spieler tauschen wirkt nicht");
    await gehe("team/taktik");
    for (const [a, name] of [["aus", "Ausrichtung"], ["ein", "Einsatz"], ["sw", "Spielweise"]]) {
      const alt = verein(await lies()).tac[a],
        wahl = await seite.locator(knopf(a)).evaluateAll((l) => l.map((e) => e.dataset.v)),
        neu = wahl.find((v) => v !== String(alt));
      pruefe(String(verein(await druecke(a, neu)).tac[a]) === neu, `${name} wirkt nicht`);
    }
    await druecke("std");
    pruefe(verein(await druecke("stdwer")).standards, "Schützen wählen wirkt nicht");
  });

  await abschnitt("Verein", async () => {
    /* Der Kontostand in der Kopfzeile führt zum Geld */
    await seite.locator(".konto").click();
    pruefe(verein(await druecke("spon", 1)).sp, "Sponsor wählen wirkt nicht");
    pruefe(verein(await druecke("bande")).bande, "Bandenwerbung wirkt nicht");
    await gehe("verein/stadion");
    const vorher = verein(await lies()),
      nachher = verein(await druecke("bau"));
    pruefe(nachher.cap === vorher.cap + 1000, "Stadionausbau bringt keine Plätze");
    pruefe(nachher.cash < vorher.cash, "Stadionausbau kostet nichts");
    await seite.locator("#price").fill("22");
    pruefe(verein(await lies()).price === 22, "Eintrittspreis wirkt nicht");
  });

  await abschnitt("Markt", async () => {
    await druecke("tab", "markt");
    const vorher = verein(await lies());
    await druecke("moffen");
    await druecke("mgebot");
    const nachher = verein(await druecke("mkauf"));
    pruefe(nachher.pl.length === vorher.pl.length + 1, "„Unterschreiben“ bringt keinen Spieler");
    pruefe(nachher.cash < vorher.cash, "„Unterschreiben“ kostet nichts");

    await druecke("mteil", "verkaufen");
    const { id } = nachher.pl[0];
    await druecke("moffen", `v${id}`);
    pruefe(verein(await druecke("mliste", id)).pl.some((p) => p.id === id && p.vk), "Verkaufsliste wirkt nicht");

    await druecke("mteil", "kollegen");
    const S = await lies(),
      begehrt = S.clubs[S.hum[1].club].pl.find((q) => q.pos === "M").id;
    await druecke("moffen", `h${begehrt}`);
    await druecke("mstufe", 1);
    pruefe((await druecke("msend", begehrt)).markt.gebote.length === 1, "Gebot an den Kollegen kommt nicht an");
  });

  await abschnitt("Stats", async () => {
    await druecke("tab", "tab");
    for (const g of ["ligen", "pokale", "ehre", "spiele"]) {
      await druecke("gruppe", g);
      pruefe(await seite.locator(`${knopf("gruppe", g)}[aria-selected="true"]`).count(), `Stats: „${g}“ öffnet nicht`);
    }
    await druecke("gruppe", "pokale");
    await seite.selectOption('[data-wahl="wb"]', "pokal-fr");
    pruefe(await steht("Frankreich"), "Stats: Die Auswahlliste öffnet keinen Landespokal");
    await druecke("gruppe", "ligen");
    await seite.selectOption('[data-wahl="saisonwahl"]', "0");
    pruefe(await steht("Saison 0") && (await seite.locator("#app table tbody tr").count()) === 18, "Stats: Die Tabelle von Saison 0 fehlt");
  });

  await abschnitt("Übergabe an den zweiten Manager", async () => {
    pruefe((await druecke("done")).turn === 1, "Der zweite Manager wird übersprungen");
    pruefe(await steht("Bert ist dran"), "Bert wird nicht aufgerufen");
    await druecke("ready");
    await druecke("mhin");
    await druecke("mteil", "kollegen");
    const vorher = await lies(),
      S = await druecke("mja"),
      [mehr, weniger] = S.hum.map((h) => S.clubs[h.club].pl.length - vorher.clubs[h.club].pl.length),
      bert = S.hum[1].club;
    pruefe(mehr === 1 && weniger === -1, "„Gebot annehmen“ bewegt keinen Spieler");
    pruefe(S.clubs[bert].cash > vorher.clubs[bert].cash, "„Gebot annehmen“ bringt kein Geld");
    await gehe("team/training");
    await druecke("done");
    pruefe((await lies()).phase === "test", "Nach beiden Managern beginnt keine Testspielwoche");
  });

  await abschnitt("Spieltag", async () => {
    let trainiert = false;
    /* Weiter bis zum ersten Pflichtspiel */
    for (let i = 0; i < 80 && !(await da("skip")); i++)
      for (const a of ["ready", "vorb", "losalles", "losfertig", "week", "trainieren", "done", "tab"])
        if (await da(a)) {
          /* Der große Knopf führt in der Vorbereitung zum Training, am Spieltag zur Aufstellung */
          const S = await druecke(a, a === "tab" ? (ich(await lies()).trainiert ? "team/aufstellung" : "team/training") : undefined);
          if (a !== "trainieren") break;
          if (!trainiert && S.hum.every((h) => h.trainiert)) {
            trainiert = true;
            if (await da("ready")) await druecke("ready");
            pruefe(await steht("Aus der Kabine"), "Nach „Woche starten“ fehlt das Büro");
            await gehe("team/training");
            pruefe(await steht("Bericht vom Training"), "Nach „Woche starten“ fehlt der Bericht vom Training");
            pruefe(!(await da("train")), "Nach „Woche starten“ lässt sich das Training noch ändern");
            await seite.reload();
            await druecke("load", 0);
            if (await da("ready")) await druecke("ready");
            pruefe(await steht("Zur Aufstellung"), "Nach dem Neuladen ist das Training vergessen");
          }
          break;
        }
    pruefe(trainiert, "Vor dem ersten Pflichtspiel wird nicht trainiert");
    await druecke("bench");
    pruefe(await da("ruf"), "Die Trainerbank öffnet nicht");
    await druecke("ruf");
    await druecke("back");
    await druecke("skip");
    await druecke("weiterspielen");
    pruefe(await da("skip"), "„Weiterspielen“ kehrt nicht zum Spiel zurück");
    await druecke("skip");
    await druecke("abpfeifen");
    pruefe(await steht("Spieler des Spiels"), "Nach „Abpfiff“ fehlt der Spieler des Spiels im Ticker");
    for (let i = 0; i < 9 && !(await da("fin")); i++) await druecke((await da("ehrung")) ? "ehrung" : "ehrungende");
    const S = await druecke("fin");
    pruefe(S.phase === "result" && !S.live && Object.keys(S.noten || {}).length > 0, "Das Ergebnis ist nach dem Spiel nicht gespeichert");
    await seite.reload();
    await druecke("load", 0);
    pruefe(await da("week"), "Nach dem Neuladen ist die Ergebnisseite weg");
    pruefe((await druecke("week")).phase === "office", "Nach dem Ergebnis geht es nicht ins Büro");
  });

  await abschnitt("Spielstände", async () => {
    for (const a of ["losalles", "losfertig", "losalles", "losfertig"]) if (await da(a)) await druecke(a);
    if (await da("ready")) await druecke("ready");
    await gehe("buero/manager");
    await druecke("menue");
    await seite.evaluate((k) => localStorage.setItem(k, "kaputt"), SPEICHERNAMEN[1]);
    await seite.reload();
    pruefe(await steht("Platz 2: nicht lesbar"), "Ein beschädigter Spielstand wird nicht gemeldet");
    for (const [platz, name] of [[0, /^EDV-Platz-1-Klicktest-Saison-\d+\.json$/], [1, /^EDV-Platz-2-nicht-lesbar\.json$/]]) {
      const [datei] = await Promise.all([seite.waitForEvent("download"), druecke("sdatei", platz)]),
        { inhalt } = JSON.parse(await readFile(await datei.path(), "utf8"));
      pruefe(name.test(datei.suggestedFilename()), `Die Datei heißt „${datei.suggestedFilename()}“`);
      pruefe(inhalt === (await seite.evaluate((k) => localStorage.getItem(k), SPEICHERNAMEN[platz])), "Die Datei enthält nicht den Spielstand");
    }
    await seite.fill("#nm0", "Cleo");
    await druecke("start");
    const kaputt = () => seite.evaluate((k) => localStorage.getItem(k), SPEICHERNAMEN[1]);
    pruefe((await kaputt()) === "kaputt", "Ein neues Spiel überschreibt einen beschädigten Spielstand");
    if (await da("ready")) await druecke("ready");
    await gehe("buero/manager");
    await druecke("menue");
    await druecke("sfrag", 1);
    await druecke("szu");
    pruefe((await kaputt()) === "kaputt", "„Behalten“ löscht trotzdem");
    await druecke("sfrag", 1);
    await druecke("sweg", 1);
    pruefe((await kaputt()) === null, "„Freigeben“ macht den Platz nicht frei");
  });
  await seite.context().close();
}

/* ---------- 2. Streifzüge ---------- */

/** Der Affe. Läuft in der Seite und liefert je Aktion, wie oft sie gedrückt wurde und wie oft sich etwas tat. */
async function streife({ klicks, platz }) {
  const aktionen = {},
    maengel = {},
    /* Damit der Streifzug nicht auf der Startseite endet */
    TABU = ["menue", "sweg"],
    warte = (ms) => new Promise((f) => setTimeout(f, ms * 200)),
    melde = (art, wo) => (maengel[art] ??= wo.replace(/\s+/g, " ")),
    bild = () => document.querySelector("#app").innerHTML + scrollY + localStorage.getItem(platz);
  let leer = 0;
  for (let n = 0; n < klicks; ) {
    const alle = [...document.querySelectorAll("#app [data-a]")].filter((e) => !e.disabled && e.offsetParent && !TABU.includes(e.dataset.a)),
      kasten = alle.filter((e) => e.closest("dialog[open]")),
      wahl = kasten.length ? kasten : alle;
    if (!wahl.length) {
      if (++leer > 400) return { aktionen, maengel: { ...maengel, Sackgasse: document.querySelector("#app").innerText.slice(0, 200) } };
      await warte(10);
      continue;
    }
    leer = 0;
    /* Meistens das, was am seltensten dran war, oft aber der Knopf, mit dem es weitergeht */
    const weiter = wahl.filter((e) => e.classList.contains("go")),
      selten = [...wahl].sort((a, b) => (aktionen[a.dataset.a]?.[0] || 0) - (aktionen[b.dataset.a]?.[0] || 0))[0],
      wuerfel = Math.random(),
      e = weiter.length && wuerfel < 0.4 ? weiter[0] : wuerfel < 0.6 ? selten : wahl[Math.floor(Math.random() * wahl.length)],
      a = (aktionen[e.dataset.a] ??= [0, 0]),
      vorher = bild();
    a[0]++;
    e.click();
    n++;
    if (bild() !== vorher) a[1]++;
    const text = document.body.innerText,
      unsinn = text.match(/.{0,40}(undefined|NaN|\[object|Infinity|\{[a-zäöü]+\}).{0,20}/);
    if (unsinn) melde(`Unsinn im Text (${unsinn[1]})`, unsinn[0]);
    if (document.documentElement.scrollWidth > innerWidth + 1) melde("Breiter als der Bildschirm", `nach „${e.dataset.a}“`);
    if (Math.random() < 0.3) await warte(1);
  }
  return { aktionen, maengel };
}

const gedrueckt = {};
async function streifzug(name, startwert, S) {
  const seite = await oeffne(name, startwert, S);
  try {
    const { aktionen, maengel } = await seite.evaluate(streife, { klicks: KLICKS, platz: PLATZ1 });
    for (const [art, wo] of Object.entries(maengel)) fehler.push(`${name}: ${art}: ${wo}`);
    for (const [a, [n, wirkung]] of Object.entries(aktionen)) {
      const g = (gedrueckt[a] ??= [0, 0]);
      g[0] += n;
      g[1] += wirkung;
    }
  } catch (e) {
    fehler.push(`${name}: ${e.message.split("\n")[0]}`);
  }
  await seite.context().close();
}

/* ---------- Ablauf ---------- */

try {
  pruefe((await readFile(datei, "utf8")) === (await baue()).webseite, "index.html ist veraltet, erst „npm run build“");
  await festerAblauf();
  await Promise.all([
    streifzug("Vorbereitung", 11, spielstand(0)),
    streifzug("Hinrunde", 12, spielstand(5)),
    streifzug("Winterpause", 13, spielstand(16)),
    streifzug("Saisonende", 14, spielstand(33)),
  ]);
  for (const [a, [n, wirkung]] of Object.entries(gedrueckt)) pruefe(n < 3 || wirkung, `Knopf „${a}“ tut nie etwas (${n}-mal gedrückt)`);
} finally {
  await browser.close();
}
const klicks = Object.values(gedrueckt).reduce((s, [n]) => s + n, 0);
console.log(`${geprueft} Prüfungen, ${klicks} Klicks auf ${Object.keys(gedrueckt).length} verschiedene Knöpfe`);
if (process.argv.includes("--knoepfe")) console.log(Object.entries(gedrueckt).map(([a, [n, w]]) => `${a} ${w}/${n}`).join(", "));
if (fehler.length) {
  console.log(`\n${fehler.length} Fehler:\n${[...new Set(fehler)].map((f) => "- " + f).join("\n")}`);
  process.exitCode = 1;
} else console.log("Alles in Ordnung.");
