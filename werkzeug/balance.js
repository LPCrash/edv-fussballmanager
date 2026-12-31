/* Feste Balance-Simulation: spielt viele Saisons ohne Oberfläche und vergleicht die Kennzahlen mit ihrem
   Rahmen (balance-rahmen.json) oder mit einer anderen Fassung.
   node werkzeug/balance.js                      heutiger Stand gegen den Rahmen
   node werkzeug/balance.js --gegen 0.2.14.3     dazu der Vergleich mit einer Version, einem Branch oder Commit
   node werkzeug/balance.js --spiele 36          mehr Spielstände, genauere Zahlen (am besten Vielfache von 18)
   node werkzeug/balance.js --taktik             was jedes System, jede Spielweise usw. für sich bringt */
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { Worker } from "node:worker_threads";

const wurzel = fileURLToPath(new URL("..", import.meta.url)),
  heutige = new URL("../src/", import.meta.url);

export const SPIELE = 18,
  SAISONS = 3;

/** Reihenfolge und Beschriftung im Bericht, dazu die Nachkommastellen. */
export const KENNZAHLEN = {
  "tore.d1": ["Tore pro Spiel, 1. Liga", 2],
  "tore.d2": ["Tore pro Spiel, 2. Liga", 2],
  "tore.d3": ["Tore pro Spiel, 3. Liga", 2],
  heimsiege: ["Heimsiege, 1. Liga (%)", 1],
  remis: ["Unentschieden, 1. Liga (%)", 1],
  kantersiege: ["Siege mit 4+ Toren, 1. Liga (%)", 1],
  besteDifferenz: ["Beste Tordifferenz, 1. Liga", 1],
  schlechtesteDifferenz: ["Schlechteste Tordifferenz, 1. Liga", 1],
  vorsprung: ["Vorsprung des Meisters (Punkte)", 1],
  verletzte: ["Neue Verletzte pro Spiel", 3],
  fehlende: ["Verletzt fehlende Spieler je Manager", 2],
  platzverweise: ["Platzverweise pro Spiel", 3],
  vorpause: ["Nachspielzeit vor der Pause", 2],
  nachspielzeit: ["Nachspielzeit nach Minute 90", 2],
  entlassungen: ["Vom Vorstand entlassen, je Saison", 3],
  amateure: ["Abstieg zu den Amateuren, je Saison", 3],
  minus: ["Konto am Saisonende im Minus (%)", 1],
  "kasse.d1": ["Kasse nach der 1. Saison, 1. Liga (T)", 0],
  "kasse.d2": ["Kasse nach der 1. Saison, 2. Liga (T)", 0],
  "kasse.d3": ["Kasse nach der 1. Saison, 3. Liga (T)", 0],
};

/* ---------- Simulieren ---------- */

const spiele = (quelle, nr, saisons) =>
  new Promise((fertig, fehler) => {
    const w = new Worker(new URL("balance-spiel.js", import.meta.url), {
      workerData: { quelle: quelle.href, nr, saisons },
    });
    w.once("message", fertig);
    w.once("error", fehler);
    w.once("exit", (code) => fehler(new Error(`Spielstand ${nr} brach ab (${code})`)));
  });

/** Spielt `n` Spielstände, so viele gleichzeitig, wie der Rechner Kerne hat. Liefert je Spielstand die
    Kennzahlen als { name: [Summe, Anzahl] }. */
export async function simuliere(quelle = heutige, n = SPIELE, saisons = SAISONS) {
  const ergebnisse = Array(n);
  let naechster = 0;
  const arbeiter = async () => {
    while (naechster < n) {
      const nr = naechster++;
      ergebnisse[nr] = await spiele(quelle, nr, saisons);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, availableParallelism()) }, arbeiter));
  return ergebnisse;
}

/* ---------- Auswerten ---------- */

const mittel = (ergebnisse, k, ohne = -1) => {
  let s = 0,
    n = 0;
  ergebnisse.forEach((e, i) => {
    if (i === ohne || !e[k]) return;
    s += e[k][0];
    n += e[k][1];
  });
  return s / n;
};

/** Wert und Standardfehler. Er entsteht, indem reihum ein Spielstand fehlt (Jackknife). Mit `alt` geht es um
    den Unterschied beider Fassungen; beide spielen dieselben Vereine, deshalb paarweise. */
export function messe(neu, k, alt) {
  const f = (ohne) => mittel(neu, k, ohne) - (alt ? mittel(alt, k, ohne) : 0),
    teile = neu.map((_, i) => f(i)),
    m = teile.reduce((s, v) => s + v, 0) / teile.length;
  return { wert: f(), fehler: Math.sqrt(((teile.length - 1) / teile.length) * teile.reduce((s, v) => s + (v - m) ** 2, 0)) };
}

/** Liegt der Wert im Rahmen [von, bis]? */
export const urteil = (wert, [von, bis]) => (wert < von ? "ZU NIEDRIG" : wert > bis ? "ZU HOCH" : "ok");

/** Ab so vielen Standardfehlern ist ein Unterschied zwischen zwei Fassungen kaum noch Zufall. Bei wenigen
    Spielständen ist der Fehler selbst zu ungenau für ein Urteil. */
const DEUTLICH = 3,
  GENUG_SPIELE = 9;

function drucke(zeilen) {
  const breite = zeilen[0].map((_, i) => Math.max(...zeilen.map((z) => z[i].length)));
  for (const z of zeilen) console.log(z.map((t, i) => (i ? t.padStart(breite[i]) : t.padEnd(breite[i]))).join("  "));
}

/* ---------- Andere Fassungen ---------- */

const git = (...args) => execFileSync("git", args, { cwd: wurzel, encoding: "utf8", maxBuffer: 1e9 }).trim();

/** Commit zu einer Versionsnummer, einem Branch oder Commit. */
function findeCommit(name) {
  if (/^\d+(\.\d+)+$/.test(name))
    for (const h of git("log", "--format=%H", "--", "package.json").split("\n"))
      if (JSON.parse(git("show", `${h}:package.json`)).version === name) return h;
  try {
    return git("rev-parse", "--verify", "--quiet", `${name}^{commit}`);
  } catch {
    throw new Error(`„${name}“ ist weder Version noch Branch noch Commit. Fehlt die Historie: git fetch --unshallow`);
  }
}

/** Packt den Quelltext einer anderen Fassung in einen eigenen Ordner aus. */
async function hole(name) {
  const commit = findeCommit(name),
    ordner = await mkdtemp(join(tmpdir(), "edv-balance-"));
  git("archive", "-o", join(ordner, "fassung.tar"), commit, "src", "package.json");
  execFileSync("tar", ["-xf", "fassung.tar"], { cwd: ordner });
  /* Seit 0.2.16.8 braucht das Archiv eine Bibliothek */
  await symlink(join(wurzel, "node_modules"), join(ordner, "node_modules"), "junction");
  return ordner;
}

/* ---------- Bericht ---------- */

async function haupt() {
  const { values } = parseArgs({
    options: { gegen: { type: "string" }, spiele: { type: "string" }, saisons: { type: "string" }, taktik: { type: "boolean" } },
  });
  if (values.taktik) return (await import("./balance-taktik.js")).berichte();
  const anzahl = (k, standard, min) => {
    const n = values[k] == null ? standard : Number(values[k]);
    if (!Number.isInteger(n) || n < min) throw new Error(`--${k} braucht eine ganze Zahl ab ${min}`);
    return n;
  };
  const n = anzahl("spiele", SPIELE, 2),
    saisons = anzahl("saisons", SAISONS, 1),
    rahmen = JSON.parse(await readFile(new URL("balance-rahmen.json", import.meta.url), "utf8")),
    { version } = JSON.parse(await readFile(join(wurzel, "package.json"), "utf8")),
    ordner = values.gegen && (await hole(values.gegen));
  console.log(`Version ${version}: ${n} Spielstände mit je ${saisons} Saisons und drei Managern`);
  let neu, alt;
  try {
    neu = await simuliere(heutige, n, saisons);
    alt = ordner && (await simuliere(pathToFileURL(join(ordner, "src/")), n, saisons));
  } finally {
    if (ordner) await rm(ordner, { recursive: true });
  }
  let daneben = 0;
  const zeilen = Object.entries(KENNZAHLEN).map(([k, [name, stellen]]) => {
    const zahl = (v) => v.toFixed(stellen).replace(".", ","),
      { wert, fehler } = messe(neu, k),
      u = urteil(wert, rahmen[k]);
    if (u !== "ok") daneben++;
    const zeile = [name, zahl(wert), `± ${zahl(fehler)}`, rahmen[k].map(zahl).join(" bis "), u];
    if (alt) {
      const d = messe(neu, k, alt);
      zeile.push(zahl(wert - d.wert), (d.wert > 0 ? "+" : "") + zahl(d.wert), n >= GENUG_SPIELE && Math.abs(d.wert) > DEUTLICH * d.fehler ? "deutlich" : "");
    }
    return zeile;
  });
  drucke([
    ["", "Wert", "Fehler", "Rahmen", "Urteil", ...(alt ? [values.gegen, "Änderung", ""] : [])],
    ...zeilen,
  ]);
  console.log(daneben ? `\n${daneben} Werte außerhalb des Rahmens.` : "\nAlles im Rahmen.");
  if (daneben) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await haupt().catch((e) => {
    console.error(e.message);
    process.exitCode = 2;
  });
