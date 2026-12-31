/* Archiv: jede beendete Saison mit allen Spieltagen, Pokalrunden und Torjägern, platzsparend im Spielstand */
import { DEUTSCHE_LIGEN, SPIELTAGE, berechneTabelle } from "./liga.js";
import { entpackeLandespokale, packeLandespokale } from "./landespokale.js";
import { rueckblick } from "./vorsaison.js";

/** So viele Torjäger stehen je Liga in der Liste. */
const TORJAEGER = 15;

/** Torjäger einer Liga als [Name, Vereinsnummer, Tore], die besten zuerst. `weg` sind Spieler, die die
    Liga während der Saison verlassen haben, mit ihrem Verein von damals. */
export const torjaeger = (S, liga) =>
  liga.cl
    .flatMap((i) => S.clubs[i].pl.filter((p) => p.g).map((p) => [p.n, i, p.g]))
    .concat(liga.weg || [])
    .sort((a, b) => b[2] - a[2])
    .slice(0, TORJAEGER);

/* ---------- Packen ---------- */

/** Jede Zahl wird ein Zeichen, zur Basis 36. */
const zeichen = (n) => Math.min(n, 35).toString(36),
  zahl = (z) => parseInt(z, 36);

/** Vereine in der Reihenfolge der Abschlusstabelle, Paarungen der Hinrunde und alle Ergebnisse. Die
    Rückrunde ist die Hinrunde mit getauschtem Heimrecht. */
function packeLiga(liga, tab) {
  const cl = tab.map((z) => z.i),
    nr = new Map(cl.map((i, k) => [i, k])),
    text = (tage, f) =>
      tage
        .flat(2)
        .map((x) => zeichen(f(x)))
        .join("");
  return [cl, text(liga.fx.slice(0, liga.fx.length / 2), (i) => nr.get(i)), text(liga.res, (x) => x)];
}

function entpackeLiga(id, [cl, hinrunde, ergebnisse]) {
  /* Zwei Zeichen je Partie, eine Partie je zwei Vereine */
  const tage = (text, f) =>
      (text.match(new RegExp(`.{${cl.length}}`, "g")) || []).map((tag) =>
        tag.match(/../g).map((p) => [...p].map((z) => f(zahl(z)))),
      ),
    hin = tage(hinrunde, (k) => cl[k]);
  return {
    id,
    cl,
    /* Bei Gleichstand zählt die Reihenfolge von `cl`, denn die Vereinsstärke von damals fehlt */
    fest: true,
    fx: hin.concat(hin.map((g) => g.map(([a, b]) => [b, a]))),
    res: tage(ergebnisse, (x) => x),
  };
}

const packePokale = (eu) =>
  eu &&
  Object.fromEntries(
    Object.entries(eu).map(([k, e]) => [
      k,
      e.runden.map((r) => r.map((p) => [p.a, p.b, p.hin, p.rueck, p.w, p.zus])),
    ]),
  );

const entpackePokale = (eu, sieger, frueh, spaet) =>
  eu &&
  Object.fromEntries(
    Object.entries(eu).map(([k, runden]) => [
      k,
      {
        sieger: sieger[k],
        ...(k === "P" && frueh && { frueh }),
        ...(spaet && { spaet }),
        runden: runden.map((r) => r.map(([a, b, hin, rueck, w, zus]) => ({ a, b, hin, rueck, w, zus }))),
      },
    ]),
  );

/** Packt eine beendete Saison. `S` braucht nur Vereine, Ligen, Pokale und Manager, `vor` ist ihr
    Rückblick aus vorsaison.js. */
export function packeSaison(S, { tab, ...vor }) {
  return {
    ...vor,
    hum: S.hum.map((h) => [h.club, h.n]),
    ligen: Object.fromEntries(S.ligen.map((l) => [l.id, packeLiga(l, tab[l.id])])),
    eu: packePokale(S.eu),
    ...(S.landespokale && { land: packeLandespokale(S.landespokale) }),
    /* Zuschauer und Plätze der Partien mit Manager, siehe `merkeBesuch` */
    ...(S.besuch && { besuch: S.besuch }),
    /* Tore und Noten derselben Partien, siehe `vergibNoten` */
    ...(S.noten && { noten: S.noten }),
    /* Termine der 1. Runde im deutschen Pokal und der Endspiele, siehe `pokaltermine` */
    ...(S.eu?.P?.frueh && { frueh: 1 }),
    ...(S.eu?.P?.spaet && { spaet: 1 }),
    tore: Object.fromEntries(
      S.ligen.filter((l) => DEUTSCHE_LIGEN.includes(l.id)).map((l) => [l.id, torjaeger(S, l)]),
    ),
  };
}

/* ---------- Lesen ---------- */

/** Alle beendeten Saisons, die älteste zuerst. Spielstände bis Version 0.2.5 kennen nur den Rückblick auf
    die letzte. */
export const archivVon = (S) => (S.archiv ??= S.vor ? [S.vor] : []);

/** Die Saisons, durch die man blättern kann. */
export const saisons = (S) => [...archivVon(S).map((a) => a.season), S.season];

/* Beim Zeichnen wird dieselbe Saison oft gelesen */
const gelesen = new WeakMap();

/** Eine beendete Saison mit Tabellen `tab`, Ligen und Pokalen im selben Aufbau wie die laufende.
    `ligen` und `eu` fehlen, wenn nur der Rückblick vorhanden ist. */
export function beendeteSaison(S, season) {
  const a = archivVon(S).find((x) => x.season === season);
  if (!a?.ligen) return a;
  if (!gelesen.has(a)) {
    const ligen = Object.entries(a.ligen).map(([id, l]) => entpackeLiga(id, l));
    gelesen.set(a, {
      ...a,
      ligen,
      tab: Object.fromEntries(ligen.map((l) => [l.id, berechneTabelle(S, l)])),
      landespokale: a.land && entpackeLandespokale(a.land),
      eu: entpackePokale(a.eu, a.sieger, a.frueh, a.spaet),
    });
  }
  return gelesen.get(a);
}

/** Alle Titel, die neueste Saison zuerst: `meister` je Liga, `sieger` je Pokal der Datenbank, `pokal` je
    Land als [Sieger, Finalist]. Die laufende Saison ist dabei, sobald ein Titel vergeben ist. */
export function ehrentafel(S) {
  const erste = (ligen, f) => Object.fromEntries(Object.entries(ligen).map(([id, l]) => [id, f(l)])),
    tafel = archivVon(S).map((a) => ({
      season: a.season,
      hum: a.hum || [],
      sieger: a.sieger,
      pokal: a.pokal || {},
      /* Die Vereine einer gepackten Liga stehen in der Reihenfolge der Abschlusstabelle */
      meister: a.ligen ? erste(a.ligen, ([cl]) => cl[0]) : erste(a.tab, (t) => t[0].i),
    })),
    hum = S.hum.map((h) => [h.club, h.n]);
  if (S.phase === "end" || S.rd >= SPIELTAGE) {
    const { tab, sieger, pokal } = rueckblick(S);
    tafel.push({ season: S.season, hum, sieger, pokal, meister: erste(tab, (t) => t[0].i) });
  } else {
    const sieger = erste(S.eu || {}, (e) => e.sieger);
    if (Object.values(sieger).some((i) => i != null))
      tafel.push({ season: S.season, hum, sieger, pokal: {}, meister: {} });
  }
  return tafel.reverse();
}
