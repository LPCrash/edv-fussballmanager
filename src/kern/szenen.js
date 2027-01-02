/* Torszenen: welche Szene gespielt wird und welche Texte dazu passen.
   Ob ein Tor fällt, entscheidet allein die Spielberechnung. */
import { ABGEZOCKT, ALLE_VOR, MAUERN, PRESSING } from "./spielweise.js";
import { FORMATIONEN, SPIELTEXTE, SZENEN } from "../datenbank/index.js";
import { einstudiert } from "./einstudiert.js";
import { waehle, zufall } from "./helfer.js";
import { neulich, waehleFrisch } from "./spieltexte.js";
import { VERLAENGERUNG } from "./spielzeit.js";

/** Welche Szenen zu einer Chancenart gehören und wie oft, je nach Spielweise. */
const HAEUFIGKEIT = {
  schuss: {
    kurz: { kombi: 7, fern: 2, solo: 3, gewuehl: 2, patzer: 2, volley: 2, lang: 0 },
    flug: { kombi: 3, fern: 2, solo: 4, gewuehl: 3, patzer: 2, volley: 4, lang: 1 },
    konter: { kombi: 3, fern: 3, solo: 4, gewuehl: 2, patzer: 4, volley: 2, lang: 2 },
    lang: { kombi: 1, fern: 4, solo: 1, gewuehl: 4, patzer: 2, volley: 2, lang: 6 },
  },
  kopf: {
    kurz: { flanke: 4, ecke: 4, halbfeld: 2, einwurf: 0 },
    flug: { flanke: 7, ecke: 3, halbfeld: 1, einwurf: 1 },
    konter: { flanke: 3, ecke: 4, halbfeld: 3, einwurf: 1 },
    lang: { flanke: 3, ecke: 3, halbfeld: 3, einwurf: 3 },
  },
  konter: { alle: { konter: 3, allein: 2 } },
  frei: { alle: { frei: 1 } },
  elfer: { alle: { elfer: 1 } },
};

/** Wie oft Szene und Ausgang eigene Texte bekommen statt der allgemeinen. */
const EIGENE = 0.6;
/** Wie oft Spielstand, Minute oder Spieler den Text bestimmen, wenn sie etwas hergeben. */
const LAGE = 0.3,
  /** … und im Finale, auf dem Dorfplatz oder international */
  BESONDERS = 0.5;
/** So viele Texte lang ruht ein Text zur Lage, das sind etwa zwei Spiele. */
const RUHE = 150;

/** Szenen aus dem Spiel heraus, die mit jedem allgemeinen Aufbau beginnen können. */
const OFFEN = new Set(["kombi", "fern", "solo", "gewuehl", "volley", "lang", "flanke"]);

const KOPFBALL = [
  ...Object.keys(HAEUFIGKEIT.kopf.lang),
  ...Object.keys(SZENEN.szenen).filter((k) => SZENEN.szenen[k].art === "kopf"),
];

const FREISTOSS = Object.keys(SZENEN.szenen).filter((k) => k === "frei" || SZENEN.szenen[k].art === "frei");

/** Zieht einen Schlüssel aus { schluessel: gewicht }, bei einer Liste von Gewichten den Index. */
function ziehe(gewichte) {
  let z = zufall() * Object.values(gewichte).reduce((s, n) => s + n, 0);
  return Object.keys(gewichte).find((k) => (z -= gewichte[k]) < 0);
}

/** Anlässe, zu denen es eigene Szenen gibt. `europa` heißt: zwei Vereine aus verschiedenen Ländern. */
export const anlaesseVon = (m) =>
  Object.entries({ pokal: m.pokal, finale: m.finale, dorf: m.dorf, europa: istInternational(m) })
    .filter(([, ja]) => ja)
    .map(([k]) => k);

/** Dasselbe für die Taktik, aus Sicht des Angreifers `x`. */
export const taktikanlaesse = (x, y) =>
  Object.entries({
    pressing: x.tac.aus === PRESSING,
    ueberspielt: y.tac.aus === PRESSING,
    allevor: x.tac.aus === ALLE_VOR,
    beton: y.tac.aus === MAUERN,
    abgezockt: x.tac.ein === ABGEZOCKT,
    viererangriff: x.tac.f === "4-2-4",
    dreierangriff: FORMATIONEN[x.tac.f][2] === 3,
    einzelgaenger: FORMATIONEN[x.tac.f][2] === 1,
    mittelfeld: FORMATIONEN[x.tac.f][1] === 5,
    fuenferkette: FORMATIONEN[x.tac.f][0] === 5,
    kurz: x.tac.sw === "kurz",
    flug: x.tac.sw === "flug",
    lang: x.tac.sw === "lang",
    /* Was die Mannschaft unter der Woche geübt hat, und Standards, die richtig sitzen */
    einstudiert: einstudiert(x.c) >= SITZT,
    torschuss: x.c.woche?.t === "schuss",
    waldlauf: x.c.woche?.t === "lauf",
    zweikampf: x.c.woche?.t === "zwei",
    ballarbeit: x.c.woche?.t === "ball",
    trainingsspiel: x.c.woche?.t === "spiel",
  })
    .filter(([, ja]) => ja)
    .map(([k]) => k);

/** Ab hier sieht man den Standards an, dass sie geübt sind. */
const SITZT = 60;

export const istInternational = (m) => !!m.pokal && m.wb !== "P" && m.s[0].c.land !== m.s[1].c.land;

/** Wählt zur Chancenart (`schuss`, `kopf`, `konter`, `frei`, `elfer`) eine Szene. Dazu kommen die aus `szenen.json`
    mit dieser `art`. Tragen sie ein `nur`, dann bloß bei einem passenden Anlass aus `anlaesse`. */
export function waehleSzene(art, sw, anlaesse = []) {
  const eigene = Object.entries(SZENEN.szenen).filter(([, s]) => s.art === art && (!s.nur || anlaesse.includes(s.nur)));
  return ziehe({
    ...(HAEUFIGKEIT[art][sw] || HAEUFIGKEIT[art].alle),
    ...Object.fromEntries(eigene.map(([k, s]) => [k, s.gewicht])),
  });
}

/** Wählt eine überraschende Wendung, die zur Szene passt. Über den Ausgang sagt sie nichts. */
export const waehleWendung = (szene) =>
  ziehe(
    Object.fromEntries(
      Object.entries(SZENEN.wendungen)
        .filter(([k]) => !SZENEN.szenen[szene].ohne?.includes(k))
        .map(([k, w]) => [k, w.gewicht]),
    ),
  );

/** Alle Lagen, die gerade zutreffen, als Schlüssel aus `lagen` in szenen.json. `stand` sind die Tore
    vor der Szene aus Sicht von `x`, `a` ist der Schütze, `b` sein Mitspieler, `k` der Torwart,
    `dorf` die Lagen auf dem Dorfplatz (siehe dorfplatz.js). */
export function lagenVon({ x, y, stand: [e, g], min, pokal, finale, europa, reise, dorf = [], a, b, k, szene }) {
  const d = e - g,
    verl = min > VERLAENGERUNG[0],
    kopfball = KOPFBALL.includes(szene),
    ausDemSpiel = !SZENEN.szenen[szene].standard,
    leute = (q) => q.xi.filter((id) => id != null).length;
  const gilt = Object.entries({
    frueh: min <= 6,
    spaet: min >= 83 && min <= 90 && Math.abs(d) < 2,
    nachspiel: min > 90 && !verl,
    verlaengerung: verl,
    nullnull: min >= 60 && !e && !g,
    zurueck: d < 0 && d > -3,
    klatsche: d <= -3,
    deutlich: d >= 3,
    unterzahl: leute(x) < leute(y),
    ueberzahl: leute(x) > leute(y),
    pokal: !!pokal,
    finale: !!finale,
    europa: !!europa,
    reise: !!reise,
    kurz: x.tac.sw === "kurz",
    flug: x.tac.sw === "flug",
    langeweise: x.tac.sw === "lang",
    vor: x.tac.aus === ALLE_VOR,
    pressing: x.tac.aus === PRESSING,
    mauer: x.tac.aus === MAUERN,
    schinden: x.tac.ein === ABGEZOCKT,
    tod: a?.t === "tod",
    diva: a?.t === "diva",
    joker: !!a && x.on.includes(a.id),
    heiss: a?.t === "heiss",
    lunge: a?.t === "lunge" && ausDemSpiel,
    chef: a?.t === "chef",
    kopfstark: a?.t === "kopf" && kopfball,
    freistossgott: a?.t === "frei" && FREISTOSS.includes(szene),
    hart: x.c.woche?.int === 1 && a?.fit < 75 && ausDemSpiel,
    platt: a?.fit < 50 && ausDemSpiel,
    glas: a?.t === "glas",
    schlitzohr: a?.t === "ohr",
    urgestein: a?.t === "stein",
    allrounder: a?.t === "all",
    zauberfuss: a?.t === "zauber" && ausDemSpiel,
    knipser: a?.t === "knips",
    turbo: a?.t === "turbo" && (szene === "konter" || szene === "allein"),
    flankengott: b?.t === "flanke" && kopfball,
    strafraum: k?.t === "raum" && kopfball,
    katze: k?.t === "katze" && !kopfball,
    fliege: k?.t === "fliege",
  })
    .filter(([, ja]) => ja)
    .map(([k]) => k);
  return [...gilt, ...dorf];
}

/** Beim Elfmeter gelten dieselben Texte wie im Elfmeterschießen. */
const ELFMETER = { mom: "momelf", nix: "elfnix" };

/** Vorlage für einen Schritt der Szene: `auf`, `chance`, `mom`, `tor`, `nix` oder `aus` (Fehlalarm). */
export function szenentext(szene, schritt, lagen, sichtbar) {
  const s = SZENEN.szenen[szene],
    eigene = s[schritt] || (szene === "elfer" && SPIELTEXTE[ELFMETER[schritt]]) || [],
    /* Eigene Fehlalarme gelten allein: Nach einem Eckball stolpert niemand mehr im Mittelfeld */
    allgemeine = szene === "elfer" || (s.aus && schritt === "aus") ? [] : SZENEN.alle[schritt] || [];
  const lageErlaubt = schritt === "auf" ? OFFEN.has(szene) : szene !== "elfer";
  if (lageErlaubt && zufall() < (["dorf", "finale", "europa"].some((k) => lagen.includes(k)) ? BESONDERS : LAGE)) {
    const passend = lagen
      .flatMap((k) => SZENEN.lagen[k][schritt] || [])
      .filter((t) => !sichtbar || !neulich(t, RUHE));
    if (passend.length) return waehleFrisch(passend, sichtbar);
  }
  const liste = eigene.length && (!allgemeine.length || zufall() < EIGENE) ? eigene : allgemeine;
  return waehleFrisch(liste, sichtbar);
}

/** Texte für eine Wendung: `text`, dazu die passenden Ausgänge `tor` und `nix`. Hat sie mehrere
    `faelle`, hängt die Wahl davon ab, ob ein Tor fällt (`trifft`): So folgt auf den Innenpfosten öfter
    eins als auf einen Abpraller, ohne dass sich die Zahl der Tore ändert. */
export function waehleFall(wendung, szene, trifft, sichtbar) {
  const w = SZENEN.wendungen[wendung];
  if (!w.faelle) return { ...w, text: waehleFrisch(w.text, sichtbar) };
  /* Beim direkten Freistoß darf der Schütze den Abpraller vom Aluminium nicht selbst verwerten */
  const moeglich = w.faelle.filter((f) => !(f.abstauber && FREISTOSS.includes(szene))),
    quote = (f) => f.torquote ?? 50,
    fall = moeglich[ziehe(moeglich.map((f) => (trifft ? quote(f) : 100 - quote(f))))];
  return {
    text: fall.text,
    tor: [...(w.tor || []), ...(fall.tor || [])],
    nix: [...(w.nix || []), ...(fall.nix || [])],
  };
}

/** Manche Szenen brauchen in einer Rolle (`a`, `b` oder `d`) jemanden aus einem bestimmten Mannschaftsteil. */
export const ausTeil = (szene, rolle) => SZENEN.szenen[szene]?.dabei?.[rolle];

export const istEigentor = (wendung) => !!SZENEN.wendungen[wendung]?.eigentor;

/** Szene für einen Angriff, der im Sande verläuft. Weil dieselben Szenen vorkommen wie bei echten
    Chancen, verrät der Aufbau nicht, ob es gefährlich wird. */
export const waehleFehlalarm = (tac, anlaesse) =>
  waehleSzene(ziehe({ schuss: 11, kopf: 5, konter: 2, frei: 1, elfer: 1 }), tac.sw, anlaesse);

/** Wie oft ein Konter aus einem Angriff des Gegners entsteht, der erst wie dessen Chance aussieht. */
const UMSCHALTEN = 0.35,
  /** … und wie viel öfter, wenn man auf Konter lauert oder der Gegner alle nach vorn wirft. */
  LAUERT = 0.25,
  LEER_HINTEN = 0.25,
  /** … oder man früh stört. */
  GESTOERT = 0.2;

/** Kippt die Szene von `y` zu `x`? Zahl und Güte der Chancen ändern sich dadurch nicht. */
export const kippt = (x, y) =>
  zufall() < UMSCHALTEN + (x.tac.sw === "konter" ? LAUERT : 0) + (y.tac.aus === ALLE_VOR ? LEER_HINTEN : 0) + (x.tac.aus === PRESSING ? GESTOERT : 0);

/** Der Angriff, mit dem alles anfängt. Er sieht aus wie jeder andere: mal nur der Aufbau, mal samt
    Chance. Nach einer Standardsituation gehört die Chance immer dazu. */
export function waehleScheinangriff(tac, anlaesse) {
  const szene = waehleSzene(zufall() < 0.7 ? "schuss" : "kopf", tac.sw, anlaesse);
  return { szene, mitChance: !!SZENEN.szenen[szene].standard || zufall() < 0.5 };
}

/** Vorlage für einen Konter, den der eigene Torwart einleitet. */
export const abwurftext = (sichtbar) => waehleFrisch(SZENEN.umschalten.abwurf, sichtbar);

/** Vorlage für den Moment, in dem `x` den Ball gewinnt. */
export function umschalttext(x, y, mitChance, sichtbar) {
  const u = SZENEN.umschalten,
    taktik = [...(y.tac.aus === ALLE_VOR ? u.allevor : []),
      ...(x.tac.aus === PRESSING ? u.pressing : []), ...(x.tac.sw === "konter" ? u.lauer : [])];
  return waehleFrisch(
    taktik.length && zufall() < LAGE ? taktik : mitChance ? u.chance : u.aufbau,
    sichtbar,
  );
}
