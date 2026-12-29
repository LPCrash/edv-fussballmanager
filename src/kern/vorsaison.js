/* Vorsaison: Abschlusstabellen, Meister, Pokalsieger, Auf- und Absteiger der letzten Saison */
import { mische } from "./helfer.js";
import { deutschesFinale, spieleAuslandspokale, spielePokaleDurch } from "./europa.js";
import {
  AMATEURE,
  AUFSTEIGER,
  amateure,
  DEUTSCHE_LIGEN,
  aufUndAbstieg,
  berechneTabelle,
  nachStaerke,
  neueLiga,
  spieleHintergrund,
} from "./liga.js";

const pokalsieger = (eu) => Object.fromEntries(Object.entries(eu || {}).map(([k, e]) => [k, e.sieger]));

/** Hält eine Saison fest. `tab` sind die Tabellen je Liga, `wechsel` kommt aus aufUndAbstieg.
    `pokal` nennt je erster Liga Sieger und Finalist des Landespokals. */
const saisonrueckblick = (season, tab, wechsel, eu, ausland) => ({
  season,
  tab,
  auf: wechsel.flatMap((w) => w.auf),
  ab: wechsel.flatMap((w) => w.ab),
  sieger: pokalsieger(eu),
  pokal: { d1: deutschesFinale(eu), ...ausland },
});

/** Rückblick auf die laufende, zu Ende gespielte Saison. */
export const rueckblick = (S) =>
  saisonrueckblick(
    S.season,
    Object.fromEntries(S.ligen.map((l) => [l.id, berechneTabelle(S, l)])),
    aufUndAbstieg(S),
    S.eu,
    (S.auslandspokal ??= spieleAuslandspokale(S)),
  );

/** Setzt Auf- und Absteiger auf ihre Plätze. Die Vereine tauschen nur die Zeilen, deshalb bleibt es
    die Tabelle einer wirklich gespielten Saison. */
function ordne(tabelle, auf, ab) {
  const mitte = tabelle.map((t) => t.i).filter((i) => !auf.includes(i) && !ab.includes(i)),
    gruppe = (g) => tabelle.map((t) => t.i).filter((i) => g.includes(i)),
    folge = [...gruppe(auf), ...mitte, ...gruppe(ab)];
  return tabelle.map((t, k) => ({ ...t, i: folge[k] }));
}

/** Saison 0 für ein neues Spiel. Sie wird rückwärts aufgebaut: Die schwächsten Vereine einer Liga sind
    gerade aufgestiegen, die stärksten der Liga darunter gerade abgestiegen, bei den Amateuren drei
    zufällige. So führt die Saison 0 genau
    zu den Ligen der Saison 1. Gespielt wird sie im Hintergrund, bei jedem neuen Spiel anders.
    Liefert den Rückblick `vor` und die gespielte Saison `damals`. */
export function erfindeVorsaison(S) {
  const deutsch = DEUTSCHE_LIGEN.map((id) => S.ligen.find((l) => l.id === id)),
    reihen = deutsch.map((l) => nachStaerke(S, l)),
    wechsel = deutsch.map((oben, k) => ({
      oben: oben.id,
      unten: deutsch[k + 1]?.id || AMATEURE,
      auf: reihen[k].slice(-AUFSTEIGER),
      ab: (reihen[k + 1] || mische(amateure(S))).slice(0, AUFSTEIGER),
    })),
    /* Dieselben Vereine und Kader, aber die Ligen von damals */
    damals = {
      clubs: S.clubs,
      hum: [],
      eu: null,
      ligen: S.ligen.map((l) => {
        const rauf = wechsel.find((w) => w.unten === l.id),
          runter = wechsel.find((w) => w.oben === l.id),
          weg = [...(rauf?.ab || []), ...(runter?.auf || [])];
        return neueLiga(l.id, l.cl.filter((i) => !weg.includes(i)).concat(rauf?.auf || [], runter?.ab || []));
      }),
    },
    tab = {};
  for (const l of damals.ligen) {
    while (l.res.length < l.fx.length) spieleHintergrund(damals, l);
    const gespielt = berechneTabelle(damals, l);
    tab[l.id] = ordne(
      gespielt,
      wechsel.find((w) => w.unten === l.id)?.auf || [],
      wechsel.find((w) => w.oben === l.id)?.ab || [],
    );
    /* Auch im Spielplan tauschen die Vereine ihre Plätze */
    const statt = new Map(gespielt.map((z, k) => [z.i, tab[l.id][k].i]));
    l.fx = l.fx.map((tag) => tag.map((p) => p.map((i) => statt.get(i))));
  }
  spielePokaleDurch(damals);
  return {
    vor: saisonrueckblick(S.season - 1, tab, wechsel, damals.eu, spieleAuslandspokale(damals)),
    damals,
  };
}

/** Was ein Verein in der Vorsaison erreicht hat: "meister", "pokal" (Landespokal im Ausland), "auf",
    "ab" und die Kürzel der Pokale.
    Als Meister zählt nur, wer eine erste Liga gewonnen hat. `v` ist der Rückblick auf diese Vorsaison. */
export function vorjahreserfolge(S, i, v = S.vor) {
  if (!v) return [];
  return [
    ...(Object.entries(v.tab).some(([id, t]) => DEUTSCHE_LIGEN.indexOf(id) < 1 && t[0].i === i)
      ? ["meister"]
      : []),
    ...(Object.entries(v.pokal || {}).some(([id, p]) => id !== "d1" && p[0] === i) ? ["pokal"] : []),
    ...Object.keys(v.sieger).filter((k) => v.sieger[k] === i),
    ...(v.auf.includes(i) ? ["auf"] : []),
    ...(v.ab.includes(i) ? ["ab"] : []),
  ];
}
