/* Das letzte Ergebnis eines Managers für den Kasten in der Zeitung */

/** „Müller (2), Kranz“ für Seite `i`. */
function schuetzen(m, i) {
  const tore = new Map();
  for (const [, seite, name] of m.sc) if (seite === i) tore.set(name, (tore.get(name) || 0) + 1);
  return [...tore].map(([n, zahl]) => (zahl > 1 ? `${n} (${zahl})` : n)).join(", ");
}

/** Alles, was die Zeitung von der Partie `m` druckt, ohne Verweise auf Vereine: Der Manager kann bis
    dahin entlassen sein, und Dorfvereine gibt es nur im Testspiel. `anlass` steht über dem Ergebnis. */
export const spielbericht = (m, anlass) => ({
  anlass,
  s: m.s.map(({ c }) => ({ s: c.s, c1: c.c1 || "#ffffff", c2: c.c2 || "#111111" })),
  g: [...m.g],
  /** Fehlt bei Testspielen */
  zu: m.zu,
  zusatz: m.elf ? `${m.elf.join(":")} n.E.` : m.nv ? "n.V." : "",
  tore: [0, 1].map((i) => schuetzen(m, i)),
});
