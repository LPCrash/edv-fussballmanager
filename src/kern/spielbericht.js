/* Das letzte Ergebnis eines Managers für den Kasten in der Zeitung */
import { torminute } from "./spielzeit.js";

const EIGENTOR = " (Eigentor)";

/** „Müller (5., 90.+3), Kranz (Eigentor, 9.)“ für Seite `i`. */
function schuetzen(m, i) {
  const tore = new Map();
  for (const [min, seite, name] of m.sc) if (seite === i) tore.set(name, [...(tore.get(name) || []), torminute(min)]);
  return [...tore]
    .map(([n, minuten]) =>
      n.endsWith(EIGENTOR) ? `${n.slice(0, -1)}, ${minuten.join(", ")})` : `${n} (${minuten.join(", ")})`,
    )
    .join(", ");
}

/** Die Torschützen beider Seiten als Text. */
export const torschuetzen = (m) => [0, 1].map((i) => schuetzen(m, i));

/** Alles, was die Zeitung von der Partie `m` druckt, ohne Verweise auf Vereine: Der Manager kann bis
    dahin entlassen sein, und Dorfvereine gibt es nur im Testspiel. `anlass` steht über dem Ergebnis, `i` ist
    die Seite des Managers. */
export const spielbericht = (m, anlass, i) => ({
  anlass,
  s: m.s.map(({ c }) => ({ n: c.n, s: c.s, land: c.land, c1: c.c1 || "#ffffff", c2: c.c2 || "#111111" })),
  g: [...m.g],
  /** Fehlt bei Testspielen */
  zu: m.zu,
  zusatz: m.elf ? `${m.elf.join(":")} n.E.` : m.nv ? "n.V." : "",
  tore: torschuetzen(m),
  /** Spieler des Spiels, mit Verein nur, wenn er vom Gegner kommt. Fehlt bei Testspielen */
  held: m.noten && { ...m.noten, s: m.noten.seite === i ? "" : m.s[m.noten.seite].c.s },
});
