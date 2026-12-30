/* Taktiklabor zu balance.js: Was bringt jede Wahl, wenn sonst alles gleich ist?
   node werkzeug/balance.js --taktik     System, Spielweise, Ausrichtung und Einsatz, gut eine Minute */
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";

const GRUND = { f: "4-4-2", sw: "flug", aus: 0, ein: 0 },
  /* Je Wahl so viele Spiele, verteilt auf alle Gegner */
  SPIELE = 4800,
  SPIELTAGE = 34;

/** Punkte, die Mannschaften mit so vielen Toren pro Spiel im Schnitt holen. Schwankt nur halb so stark wie
    gezählte Punkte. */
export function punkte(tore, gegen) {
  let summe = 0,
    a = Math.exp(-tore);
  for (let i = 0; i < 16; a *= tore / ++i)
    for (let j = 0, b = Math.exp(-gegen); j < 16; b *= gegen / ++j) summe += a * b * (i > j ? 3 : i === j ? 1 : 0);
  return summe;
}

/** Spielt jede Paarung [eigene Taktik, gegnerische] `spiele`-mal. Liefert Durchschnitte je Paarung. */
export async function spielePaare(paare, spiele, quelle = new URL("../src/", import.meta.url)) {
  const faeden = availableParallelism(),
    teile = await Promise.all(
      Array.from(
        { length: faeden },
        (_, i) =>
          new Promise((fertig, fehler) => {
            const w = new Worker(new URL("balance-taktik-spiel.js", import.meta.url), {
              workerData: { quelle: quelle.href, paare, spiele: Math.ceil(spiele / faeden), startwert: i + 1 },
            });
            w.once("message", fertig);
            w.once("error", fehler);
          }),
      ),
    );
  return paare.map((_, k) => {
    const s = {};
    for (const t of teile) for (const q in t[k]) s[q] = (s[q] || 0) + t[k][q];
    for (const q in s) if (q !== "n") s[q] /= s.n;
    return { ...s, punkte: punkte(s.tore, s.gegen) };
  });
}

/** Alle Möglichkeiten einer Taktikwahl gegeneinander. */
async function vergleiche(art, wahl) {
  const paare = wahl.flatMap((a) => wahl.map((b) => [{ ...GRUND, [art]: a }, { ...GRUND, [art]: b }])),
    werte = await spielePaare(paare, SPIELE / wahl.length),
    je = wahl.map((_, i) => werte.slice(i * wahl.length, (i + 1) * wahl.length)),
    mittel = (l, k) => l.reduce((s, q) => s + q[k], 0) / l.length,
    schnitt = mittel(werte, "punkte");
  return wahl.map((a, i) => ({
    a,
    saison: (mittel(je[i], "punkte") - schnitt) * SPIELTAGE,
    ...Object.fromEntries(["tore", "gegen", "fit", "karten"].map((k) => [k, mittel(je[i], k)])),
    gegner: je[i].map((q) => q.punkte),
  }));
}

export async function berichte() {
  const { FORMATIONEN, SPIELWEISEN } = await import("../src/datenbank/index.js"),
    zahl = (v, n) => v.toFixed(n).replace(".", ",");
  console.log(
    `Zwei gleich starke Mannschaften, neutraler Platz, niemand stellt um. „Saison“: Punkte über dem Schnitt in\n${SPIELTAGE} Spielen (Fehler rund 0,4). Karten: Rot zählt dreifach. Dahinter Punkte pro Spiel gegen jede Wahl.`,
  );
  for (const [name, art, wahl] of [
    ["System", "f", Object.keys(FORMATIONEN)],
    ["Spielweise", "sw", Object.keys(SPIELWEISEN)],
    ["Ausrichtung", "aus", [-1, 0, 2, 1]],
    ["Einsatz", "ein", [-1, 0, 2, 1]],
  ]) {
    console.log(`\n${name.padEnd(12)}Saison  Tore  Gegen  Müde  Karten  gegen ${wahl.join(" ")}`);
    for (const z of await vergleiche(art, wahl))
      console.log(
        `${String(z.a).padEnd(12)}${zahl(z.saison, 1).padStart(6)}  ${zahl(z.tore, 2)}  ${zahl(z.gegen, 2).padStart(5)}  ${zahl(z.fit, 1).padStart(4)}  ${zahl(z.karten, 2).padStart(6)}  ${z.gegner.map((p) => zahl(p, 2)).join("  ")}`,
      );
  }
}
