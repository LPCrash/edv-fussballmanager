/* Spieltag: Ablauf, Torszenen, Trainerbank */
import {
  $,
  app,
  alsStaerke,
  alsNote,
  aufstellungsliste,
  faehigkeitszeile,
  kuerzel,
  tauschhinweis,
  listenname,
  fussleiste,
  kachelleiste,
  mannschaftszeile,
  namensschild,
  raenge,
  reiter,
  scoutbericht,
  systemwahl,
  sicher,
  spieluebersicht,
  kartenzeile,
  notenliste,
  taktikwahl,
  zeilentext,
} from "../oberflaeche/bausteine.js";
import { NOTEN, POKALE, RUFE } from "../datenbank/index.js";
import {
  elfmeterschiessen,
  elfmeterschiessenMaximum,
  offeneEndspiele,
  rundenname,
  rundennummer,
  schuetzenfolge,
  siegerVon,
  starteEuropa,
  starteVerlaengerung,
} from "../kern/europa.js";
import { eingespieltImSpiel } from "../kern/eingespieltheit.js";
import { bankspieler, ersetzeVerletzte, spieleMinute, starteSpieltag } from "../kern/spielberechnung.js";
import { bankansicht, enthuelle, enthuelleAlles, fuehreAus, gezeigt, merkeStand } from "../kern/bank.js";
import { mitHerkunft, schiriansage } from "../kern/schiri.js";
import { platzansage } from "../kern/dorfplatz.js";
import { einlauf } from "../kern/finale.js";
import { aktionen as ehrung, bild, endspiele, zeigeEhrung } from "./siegerehrung.js";
import { platzbericht } from "./buero.js";
import { liveansicht, platzpfeil } from "./tabelle.js";
import { beobachte, planeGegner, ratlos } from "../kern/beobachtung.js";
import { naechstesDatum } from "../kern/kalender.js";
import { SPIELTAGE, ligadaten, ligaVon } from "../kern/liga.js";
import { livetabelle } from "../kern/livetabelle.js";
import { mitarbeiterAuf } from "../kern/mitarbeiter.js";
import { effektiveStaerke, spielerVon } from "../kern/spieler.js";
import { beschreibeTaktik } from "../kern/spielweise.js";
import { kurzerWechsel } from "../kern/kurztexte.js";
import { trainiereVorDemSpiel } from "../kern/training.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../kern/woche.js";
import { kartenIm } from "../kern/karten.js";
import { alsZeile, bester, meldeAusfall, merkeNotenstand, noteVon, notenblatt, spielerDesSpiels, zeigeNoten } from "../kern/noten.js";
import { schlussminute, setzeNachspielzeit, spieleNach } from "../kern/nachspielzeit.js";
import { VERLAENGERUNG, spielminute, zusatzminute } from "../kern/spielzeit.js";
import { ordneTabellenseite, speicher, zustand } from "../oberflaeche/zustand.js";
import { halteAnsprache, merkeAnlass, rufe } from "../kern/rufe.js";
import { zufallszahl } from "../kern/helfer.js";
import { anlass, leerlauf, schlusswort } from "../kern/leerlauf.js";
import { kopfzuschauer, zuschauerspruch } from "../kern/zuschauer.js";
import { zeichne } from "../oberflaeche/anzeige.js";
import { standardsAufDerBank } from "../oberflaeche/standards.js";
import { bankseite } from "../oberflaeche/einstellungen.js";
import { trikotfarben, trikots } from "../oberflaeche/trikot.js";

/** Mehr gleichzeitige Partien gibt es nur in der 1. Runde des deutschen Pokals. */
const VIELE_PARTIEN = 30;

export function anpfiff() {
  speicher.set();
  planeGegner(zustand.spiel);
  trainiereVorDemSpiel(zustand.spiel);
  const d = zustand.spiel.europawoche ? starteEuropa(zustand.spiel) : starteSpieltag(zustand.spiel);
  zustand.partie = {
    d,
    trikots: d.map((m) => trikots(m.s[0].c, m.s[1].c)),
    min: 0,
    q: [],
    sc: d.map(() => [0, 0]),
    hg: d.map((m, i) => i).filter((i) => d[i].s.some((x) => x.hu)),
    show: 0,
    pause: false,
    fast: false,
    bench: null,
    lines: [],
    half: false,
    end: false,
    /** 0 reguläre Spielzeit, 1 Verlängerung, 2 Elfmeterschießen */
    abschnitt: 0,
    elf: d.map(() => null),
    /** Mannschaften der Manager, die vor dem Elfmeterschießen noch ihre Schützen wählen */
    elfwahl: null,
    nw: -1,
    tm: 0,
    note: "",
    wait: 1200,
    /* Wie lange wirklich nachgespielt wird, steht erst nach Minute 90 fest, siehe `zeigeNachspielzeit` */
    max: 91,
    sz: null,
    ball: d.map(() => 50),
    schuesse: d.map(() => [0, 0]),
    /** Je Partie und Seite die gezeigten Platzverweise: { id, art } */
    verweise: d.map(() => [[], []]),
    /** Je Partie eines Managers der Spruch für ruhige Minuten: { seit, zeile } */
    leer: {},
  };
  setzeAnlass("anpfiff", 0);
  zustand.partie.show = zustand.partie.hg[0];
  /* Vor dem Anpfiff: wie voll es ist, für jede Partie eines Managers eine Zeile */
  zustand.partie.q = zustand.partie.hg.flatMap((g) => {
    const m = d[g];
    /* Auf dem Dorfplatz kommt die Macke des Platzes dazu, im Finale der Einlauf */
    return [{ t: zuschauerspruch(m) }, ...(m.schiri ? [{ t: schiriansage(m) }] : []), ...(m.dorf ? [platzansage(m)] : []), ...(m.finale ? einlauf(m) : [])].map((l) => ({
      ...l,
      g,
      hu: true,
      vor: true,
      w: l.bild ? 4000 : 2600,
    }));
  });
  zeigeZeile(zustand.partie.q.shift());
  zeichne();
  taktgeber();
}

/** So lange (in Millisekunden) dauert eine Spielminute, in der nichts passiert. */
const RUHIGE_MINUTE = 380,
  /** Das eigene Spiel ist aus, anderswo läuft die Nachspielzeit: Zeit für einen Blick auf die Tabelle. */
  ZITTERMINUTE = 1000;

/** So viele Millisekunden bleibt ein Szenentext stehen: lange genug zum Lesen, mindestens `w`.
    Hinweise des Co-Trainers bleiben mit `dauer` 2 doppelt so lange. */
export const lesezeit = (l) => Math.max(l.w || 1600, 800 + 26 * l.t.length) * (l.dauer || 1);

/** Plant den nächsten Schritt, solange nicht pausiert ist. */
export function taktgeber() {
  clearTimeout(zustand.partie.tm);
  if (zustand.partie.pause || zustand.partie.end || zustand.partie.bench || zustand.abpfifffrage) return;
  zustand.partie.tm = setTimeout(
    naechsterSchritt,
    (zustand.partie.wait * (zustand.partie.hg.length > 1 ? 0.85 : 1)) / (zustand.partie.fast ? 2.2 : 1),
  );
}

/** Alle Partien der Manager zeigen einen Spruch zu einem festen Anlass. Ohne `seit` weicht er in der
    nächsten Spielminute einem neuen. */
function setzeAnlass(art, seit = -Infinity) {
  const P = zustand.partie,
    t = anlass(art);
  for (const g of P.hg)
    if (!P.d[g].aus) P.leer[g] = { seit, zeile: { t: P.d[g].pokal ? anlass(art, P.d[g]) : t } };
}

/** Neuer Spruch für ruhige Minuten, passend zum Spielstand, der gerade angezeigt wird. */
function neuerLeerlauf(g) {
  const P = zustand.partie,
    m = P.d[g];
  if (P.skip || m.aus || P.abschnitt === 2 || vorbei(g) || inPause(g)) return;
  const finale = !!m.pokal && pokalrunde(m) === "Finale";
  P.leer[g] = {
    seit: P.min,
    zeile: { ...leerlauf({ m: { ...m, s: m.s.map(gezeigt) }, stand: P.sc[g], min: P.min, rd: zustand.spiel.rd, finale }), g },
  };
}

function setzeSchlusswort() {
  const P = zustand.partie;
  /* Wer schon früher fertig war, hat sein Schlusswort */
  for (const g of P.hg)
    if (P.leer[g].schluss !== P.sc[g].join()) P.leer[g] = { seit: P.min, zeile: { ...schlusswort(P.d[g], P.sc[g]), g } };
}

/** Je Partie eines Managers der Spieler des Spiels. */
function meldeHelden() {
  const P = zustand.partie;
  for (const g of P.hg) {
    const held = spielerDesSpiels(P.d[g]);
    if (held) P.lines.push({ min: P.max, k: "y", t: `Spieler des Spiels: ${held.p.n} (${P.d[g].s[held.seite].c.s}), Note ${alsNote(held.note)}` });
  }
}

/** Beide Mannschaften jeder Partie eines Managers. */
const inPartienDerManager = (f) => zustand.partie.hg.forEach((g) => zustand.partie.d[g].s.forEach(f));

/** Die letzte Zeile im Ticker. */
function meldeAbpfiff() {
  const P = zustand.partie,
    alleFrueher = P.hg.every((g) => !P.d[g].elf && P.max > schlussminute(P.d[g], P.d[g].nv ? "verlaengert" : "nach"));
  P.lines.push({ min: P.max, k: "y", t: alleFrueher ? "Jetzt ist überall Schluss!" : "Abpfiff!" });
}

/** Hat Partie `g` diese Halbzeit, die reguläre Zeit oder die Verlängerung schon hinter sich, während anderswo
    noch gespielt wird? */
const fertig = (g, art) => zustand.partie.min > schlussminute(zustand.partie.d[g], art);
const inPause = (g) => !zustand.partie.half && zustand.partie.min > 45 && zustand.partie.min < 46 && fertig(g, "pause");
const vorbei = (g) => {
  const { end, abschnitt, d } = zustand.partie;
  return !end && !d[g].aus && abschnitt < 2 && fertig(g, abschnitt ? "verlaengert" : "nach");
};

const paarung = (m) => m.s.map((x) => x.c.s).join(" – ");

/** Am Ende eines Abschnitts: Jeder Schiri zeigt an, wie lange es bei ihm noch dauert. Liefert die längste
    Nachspielzeit, auf die gewartet wird. Es zählt jede Partie, die ein Manager in der Konferenz sieht. */
function zeigeNachspielzeit(art) {
  const P = zustand.partie,
    dran = P.d.filter((m) => !m.aus),
    eigene = P.hg.filter((g) => !P.d[g].aus),
    zu = new Set(eigene.map((g) => P.d[g].wb));
  for (const m of dran) setzeNachspielzeit(m, art);
  const laengste = Math.max(...dran.filter((m) => zu.has(m.wb)).map((m) => m[art]));
  for (const m of dran) m[art] = Math.min(m[art], laengste);
  for (const g of eigene) {
    const m = P.d[g],
      minuten = `${m[art]} Minute${m[art] > 1 ? "n" : ""}`,
      spruch = art !== "nach" ? anlass("nachspielzeit" + art) : m.finale ? anlass("nachspielzeit", m) : anlass("nachspielzeit" + m.nachgrund);
    if (!m[art]) continue;
    P.lines.push({
      min: art === "pause" ? 45 : art === "nach" ? 90 : VERLAENGERUNG[1],
      k: "y",
      t: P.hg.length > 1 ? `${paarung(m)}: ${minuten} Nachspielzeit.` : `Nachspielzeit: ${minuten}.`,
    });
    P.leer[g] = { seit: P.min, zeile: { t: spruch } };
  }
  return laengste;
}

/** Eine Partie der Manager ist aus oder hat Pause, die anderen Plätze spielen noch. */
function pfeifeAb(g, art) {
  const P = zustand.partie,
    m = P.d[g],
    min = schlussminute(m, art),
    bei = P.hg.length > 1 ? ` bei ${paarung(m)}` : "",
    warten = (t) => ({ seit: P.min, zeile: { t } });
  P.lines.push({ min, k: "y", t: `${art === "pause" ? "Halbzeit" : "Abpfiff"}${bei || "! Andere spielen noch."}${bei && "!"}` });
  if (art === "pause") P.leer[g] = warten("Halbzeit! Der Tee ist schon da, die anderen noch nicht.");
  else if (siegerVon(m) === -1)
    P.leer[g] = warten(art === "nach" ? "Unentschieden. Gleich geht es in die Verlängerung." : "Unentschieden. Gleich geht es zum Elfmeterschießen.");
  else P.leer[g] = { seit: P.min, schluss: P.sc[g].join(), zeile: { ...schlusswort(m, P.sc[g]), g } };
}

/** Ist jetzt überall Halbzeit? Fragt nach Minute 45 erst die Schiris. */
function istPausenreif() {
  const P = zustand.partie;
  if (P.half || P.min < 45 || P.min >= 46) return false;
  P.pausenende ??= zusatzminute(45, zeigeNachspielzeit("pause"));
  return P.min >= P.pausenende;
}

/** Die nächste Minute, vor der Pause und nach der Verlängerung auch in der Nachspielzeit. */
function naechsteMinute() {
  const P = zustand.partie,
    nachspiel = (P.min >= 45 && P.min < 46 && !P.half && !istPausenreif()) || P.min >= VERLAENGERUNG[1];
  return nachspiel ? zusatzminute(P.min, 1) : Math.floor(P.min) + 1;
}

/** Gezeigte Platzverweise der Partie `g`, je Seite. Ein Spielstand von vor 0.2.16.4 mitten im Spiel hat sie
    sich nicht gemerkt, dann zählt, wer schon vom Platz ist. */
function verweiseIn(g) {
  const P = zustand.partie;
  P.verweise ??= P.d.map((m) =>
    m.s.map((x) => x.off.map((id) => ({ id, art: spielerVon(x.c, id)?.red })).filter((v) => v.art)),
  );
  return P.verweise[g];
}

export function zeigeZeile(l) {
  if (l.sc) {
    zustand.partie.sc[l.g] = l.sc;
    zustand.partie.nw = l.g;
  }
  if (l.schuesse) zustand.partie.schuesse[l.g] = l.schuesse;
  if (l.rot && l.hu) {
    const liste = verweiseIn(l.g)[seiteVon(l)];
    if (!liste.some((v) => v.id === l.wen)) liste.push({ id: l.wen, art: l.rot });
  }
  if (l.es) zustand.partie.elf[l.g] = l.es;
  if (l.kurz) {
    const { min, g, hu, ci, k } = l;
    zustand.partie.lines.push({ min, g, hu, ci, k, sc: l.sc || l.es, ...l.kurz });
    /* Danach stimmt der alte Spruch vielleicht nicht mehr */
    if (hu) neuerLeerlauf(g);
  }
  if (l.hu) zeigeGegnerwechsel(l.g, l.min, l.wechsel);
  if (l.hu) zustand.partie.show = l.g;
  if (l.hu && l.ball) zustand.partie.ball[l.g] = l.ball;
  zustand.partie.wait = l.hu ? lesezeit(l) : l.w || 500;
  zustand.partie.sz = l.hu ? l : null;
  zustand.partie.fresh = !!l.hu;
  const x = l.hu && l.ci != null && zustand.partie.d[l.g].s.find((q) => q.ci === l.ci);
  if (x) enthuelle(x, l);
  if (l.hu) for (const q of zustand.partie.d[l.g].s) if (q.hu) merkeAnlass(q, l);
  if (!zustand.partie.q.length) {
    fuerManager(enthuelleAlles);
    inPartienDerManager(zeigeNoten);
  }
  /* „Zum Abpfiff“: Der Co-Trainer wechselt nach der Szene. Sonst entfällt die Frage, wenn der Verletzte
     ohnehin schon ausgewechselt werden soll. */
  if (l.stop && !zustand.partie.skip && (l.wen == null || bankansicht(l.stop).xi.includes(l.wen))) {
    zustand.partie.pause = true;
    zustand.partie.note =
      zustand.spiel.hum.find((h) => h.club === l.stop.ci).n + ": Verletzung! Willst du wechseln?";
  }
}

/** Ruft `f` für jede Mannschaft eines Managers auf, deren Spiel noch läuft. */
function fuerManager(f) {
  const P = zustand.partie;
  for (const g of P.hg) if (!P.d[g].aus) for (const x of P.d[g].s) if (x.hu) f(x, g);
}

const wechselnamen = ({ raus, rein, f }) =>
  f ? [`Umstellung auf ${f}`] : [{ n: rein.n, pfeil: "rein" }, " ", { n: raus.n, pfeil: "raus" }];

/** Tickerzeilen zu Wechseln von Computervereinen, siehe `wechsel` in `spieleMinute`. */
function zeigeGegnerwechsel(g, min, wechsel = []) {
  for (const w of wechsel) {
    const s = zustand.partie.d[g].s.findIndex((x) => x.ci === w.ci);
    zustand.partie.lines.push({ min, g, hu: true, ci: w.ci, k: "", ...kurzerWechsel(w.rein, w.raus, s) });
  }
}

/** Die Szene ist vorbei, das Spiel unterbrochen: Jetzt kommen die vorgemerkten Wechsel. Wer zum Abpfiff
    springt, überlässt dem Co-Trainer die für Verletzte. */
function wechsleJetzt() {
  const P = zustand.partie;
  fuerManager((x, g) => {
    enthuelleAlles(x);
    const umgestellt = !!x.vor?.length,
      wechsel = fuehreAus(x);
    if (P.skip && (P.abschnitt < 2 || P.elfwahl)) wechsel.push(...ersetzeVerletzte(x));
    for (const w of wechsel)
      P.lines.push(
        w.geplatzt
          ? mannschaftszeile(x, "r", ["Wechsel geplatzt: ", { n: w.raus.n }, " sah Rot"])
          : mannschaftszeile(x, "g", wechselnamen(w)),
      );
    /* Danach passt der alte Spruch vielleicht nicht mehr */
    if (umgestellt && !inDerKabine()) neuerLeerlauf(g);
  });
}

const menschlich = (g) => zustand.partie.hg.includes(g);

/** Verlängerung und Elfmeterschießen auf Plätzen ohne Manager: Darauf muss niemand warten. */
function entscheideNebenan() {
  const P = zustand.partie;
  P.abschnitt = 2;
  P.d.forEach((m, g) => {
    if (m.aus) return;
    for (let min = VERLAENGERUNG[0] + 1; min <= VERLAENGERUNG[1]; min++) spieleMinute(zustand.spiel, m, min);
    spieleNach(zustand.spiel, [m], "verlaengert");
    P.sc[g] = [...m.g];
    if (siegerVon(m) === -1) elfmeterschiessen(m, 120);
  });
}

/** Geht es nach dem Ende eines Abschnitts weiter? Erst Verlängerung, dann Elfmeterschießen. */
function naechsterAbschnitt() {
  const P = zustand.partie;
  if (P.abschnitt === 0 && starteVerlaengerung(zustand.spiel, P.d)) {
    if (!P.d.some((m, g) => !m.aus && menschlich(g))) {
      entscheideNebenan();
      return false;
    }
    const ende = P.max,
      bisZuletzt = P.hg.some((g) => 90 + (P.d[g].nach ?? Infinity) >= ende);
    P.abschnitt = 1;
    [P.min, P.max] = VERLAENGERUNG;
    setzeAnlass("verlaengerung");
    const g = P.hg.filter((i) => !P.d[i].aus);
    if (g.length) {
      P.show = g[0];
      P.pause = !P.skip;
      P.note = anlass(P.d[g[0]].pokal.einzeln ? "verlaengerungsonst" : "verlaengerunghinrueck");
      /* Wer schon früher fertig war, hat seine Zeile von `pfeifeAb` */
      if (bisZuletzt) P.lines.push({ min: ende, k: "y", t: "Abpfiff!" });
      P.lines.push({ min: ende, k: "y", t: "Verlängerung!" });
    }
    return true;
  }
  if (P.abschnitt === 1 && P.max === VERLAENGERUNG[1] && !P.nachgelegt) {
    P.nachgelegt = true;
    P.max = zusatzminute(P.max, zeigeNachspielzeit("verlaengert"));
    if (P.max > P.min) return true;
  }
  if (P.abschnitt < 2) {
    const offen = P.d.map((m, g) => g).filter((g) => siegerVon(P.d[g]) === -1);
    P.abschnitt = 2;
    if (offen.length) {
      setzeAnlass("elfmeterschiessen");
      P.lines.push({ min: P.max, k: "y", t: "Elfmeterschießen!" });
      P.elfwahl = offen.flatMap((g) => P.d[g].s.filter((x) => x.hu));
      if (P.skip || !P.elfwahl.length) return starteElfmeter();
      for (const x of P.elfwahl) x.schuetzen = [];
      P.pause = true;
      P.note = anlass("elfmeterhinweis");
      P.show = offen.find(menschlich);
      return true;
    }
  }
  /* „Zum Abpfiff“, während noch Schützen gesucht werden: Der Co-Trainer schreibt den Zettel */
  return !!P.elfwahl && P.skip && starteElfmeter();
}

/** Alle Schützen stehen fest, die Elfmeter werden geschossen. */
function starteElfmeter() {
  const P = zustand.partie;
  P.elfwahl = null;
  inPartienDerManager(merkeNotenstand);
  P.d.forEach((m, g) => {
    if (siegerVon(m) !== -1) return;
    P.q.push(...elfmeterschiessen(m, P.max).map((l) => ({ ...l, g, hu: menschlich(g) })));
  });
  P.note = "";
  P.show = P.q.find((l) => l.hu)?.g ?? P.show;
  return P.q.length > 0;
}

export function berechneMinute() {
  zustand.partie.min = naechsteMinute();
  zustand.partie.wait = RUHIGE_MINUTE;
  zustand.partie.sz = null;
  if (zustand.partie.min === 1) {
    zustand.partie.show = zustand.partie.hg[0];
    zustand.partie.lines.push({ min: 0, k: "y", t: `${naechstesDatum(zustand.spiel)}: Anpfiff auf allen Plätzen!` });
  }
  /* Jeder Spruch bleibt sechs Minuten stehen, sonst kann ihn keiner lesen */
  for (const g of zustand.partie.hg)
    if (zustand.partie.min - zustand.partie.leer[g].seit >= 6) neuerLeerlauf(g);
  if (zustand.partie.min === 91) zustand.partie.max = 90 + zeigeNachspielzeit("nach");
  for (const g of zustand.partie.hg) {
    const art = inPause(g) ? "pause" : !vorbei(g) ? null : zustand.partie.abschnitt ? "verlaengert" : "nach";
    if (!art || zustand.partie.d[g].pfiff === art) continue;
    zustand.partie.d[g].pfiff = art;
    pfeifeAb(g, art);
  }
  if (zustand.partie.hg.every(vorbei)) zustand.partie.wait = ZITTERMINUTE;
  fuerManager(merkeStand);
  inPartienDerManager(merkeNotenstand);
  zustand.partie.d.forEach((m, g) => {
    if (m.aus || vorbei(g) || inPause(g)) return;
    const ls = spieleMinute(zustand.spiel, m, zustand.partie.min);
    if (menschlich(g)) {
      zeigeGegnerwechsel(g, zustand.partie.min, ls.wechsel);
      ls.push(...beobachte(zustand.spiel, m, zustand.partie.min));
      if (!ls.length) ls.push(...meldeAusfall(zustand.spiel, m, zustand.partie.min));
    }
    zustand.partie.ball[g] = m.ball;
    const hu = menschlich(g);
    for (const l of ls) {
      l.g = g;
      l.hu = hu;
      if (!hu && !l.sc) continue;
      if (hu) zustand.partie.q.push(l);
      else if (zustand.partie.d.length > VIELE_PARTIEN) {
        /* Bei so vielen Plätzen läuft nur die Konferenz mit, sonst käme der Ticker nicht hinterher */
        zustand.partie.sc[g] = l.sc;
        zustand.partie.nw = g;
      } else if (zustand.partie.hg.some((i) => zustand.partie.d[i].wb === m.wb)) {
        zustand.partie.q.push({
          ...l,
          k: "dim",
          kurz: { t: `${m.s[0].c.s} – ${m.s[1].c.s} ${l.sc.join(":")}`, teile: null },
        });
      }
    }
  });
  if (!zustand.partie.q.length) {
    fuerManager(enthuelleAlles);
    inPartienDerManager(zeigeNoten);
  }
}

/** Stürzt der Browser ab, fehlen höchstens so viele Millisekunden. Nicht bei jedem Schritt, das würde
    langsame Handys bremsen. */
const SICHERN_ALLE = 2000;
let gesichert = 0;

function sichereZwischendurch() {
  if (Date.now() - gesichert < SICHERN_ALLE) return;
  speicher.set();
  gesichert = Date.now();
}

export function naechsterSchritt() {
  const inDerSzene = zustand.partie.q.length > 0;
  if (!inDerSzene) wechsleJetzt();
  if (inDerSzene) zeigeZeile(zustand.partie.q.shift());
  else if (istPausenreif()) {
    zustand.partie.half = true;
    zustand.partie.pause = true;
    setzeAnlass("halbzeit");
    zustand.partie.note = anlass("halbzeithinweis");
    zustand.partie.lines.push({
      min: zustand.partie.min,
      k: "y",
      t: zustand.partie.hg.every((g) => zustand.partie.d[g].pfiff === "pause") ? "Jetzt ist überall Halbzeit!" : "Halbzeit!",
    });
  } else if (zustand.partie.min >= zustand.partie.max && !naechsterAbschnitt()) {
    zustand.partie.end = true;
    zustand.partie.sz = null;
    setzeSchlusswort();
    meldeHelden();
    meldeAbpfiff();
  } else if (!zustand.partie.pause) {
    zustand.partie.nw = -1;
    berechneMinute();
    if (zustand.partie.q.length) zeigeZeile(zustand.partie.q.shift());
  }
  zeichneSpieltag();
  sichereZwischendurch();
  taktgeber();
}

export function springeZumAbpfiff() {
  zustand.partie.skip = true;
  clearTimeout(zustand.partie.tm);
  /* Erst die laufende Szene zu Ende, dann die Wechsel */
  const zeigeRest = () => {
    while (zustand.partie.q.length) zeigeZeile(zustand.partie.q.shift());
    wechsleJetzt();
  };
  do {
    zeigeRest();
    while (zustand.partie.min < zustand.partie.max) {
      berechneMinute();
      zeigeRest();
    }
  } while (naechsterAbschnitt());
  zustand.partie.note = "";
  zustand.partie.end = true;
  zustand.partie.sz = null;
  setzeSchlusswort();
  zustand.partie.pause = false;
  meldeHelden();
  meldeAbpfiff();
  zeichneSpieltag();
}

const pokalrunde = (m) => rundenname(m.wb, rundennummer(zustand.spiel, m.wb));

/** Oben in der Kopfzeile: Liga und Spieltag oder Pokal, Runde und Hin- oder Rückspiel. */
export function wettbewerb(m) {
  if (!m.pokal) return `${ligadaten(m.wb).name}, ${zustand.spiel.rd + 1}. Spieltag`;
  const { hin, einzeln } = m.pokal;
  return `${POKALE[m.wb].name}, ${pokalrunde(m)}${einzeln ? "" : hin ? ", Rückspiel" : ", Hinspiel"}`;
}

/** Unterzeile im Pokal, wenn es etwas zu sagen gibt: Hinspiel, Elfmeterschießen, Entscheidung. */
function pokalzeile(m, elf) {
  if (!m.pokal) return "";
  const { hin } = m.pokal,
    w = zustand.partie.end ? siegerVon(m) : null,
    teile = [];
  if (hin) teile.push(`Hinspiel ${hin[1]}:${hin[0]}`);
  if (elf) teile.push(`<span class="y">Elfmeterschießen ${elf.join(":")}</span>`);
  if (w === 0 || w === 1) teile.push(`<span class="g">${sicher(m.s[w].c.s)} ${pokalrunde(m) === "Finale" ? "holt den Pokal" : "ist weiter"}</span>`);
  if (!teile.length) return "";
  return `<p class="box" style="margin-top:0;padding:6px 14px;text-align:center">${teile.join(" · ")}</p>`;
}

/** Seite der Mannschaft, um die es in der Zeile geht: 0 Heim, 1 Gast, -1 für Allgemeines. */
const seiteVon = (l) => (l.hu && l.ci != null ? zustand.partie.d[l.g].s.findIndex((x) => x.ci === l.ci) : -1);

/** Gehört die Zeile zur Mannschaft eines Managers? */
const eigene = (l) => zustand.partie.d[l.g].s.some((x) => x.hu && x.ci === l.ci);

/** Unter dem Torschützen: Bedeutung des Tors und Zähler. Mit Spruch steht der Zähler allein, sonst wird es
    bei großer Schrift auf dem Handy zu eng. */
const torzeile = ({ lab, zaehler = "" }) =>
  zaehler.length > 40 ? zaehler : [lab, zaehler].filter(Boolean).join(". ");

/** Das große Feld: oben der Absender, darunter der Text der Szene. */
function szene(l) {
  const P = zustand.partie;
  if (!l)
    return `<div id="sz">${P.min < 6 && !P.abschnitt ? `<p class="wer c">${naechstesDatum(zustand.spiel)}</p>` : ""}<p class="t dim">${zeilentext(P.leer[P.show].zeile)}</p></div>`;
  if (l.vor)
    return `<div id="sz" class="${l.bild ? "mitbild" : ""}">${l.bild ? (l.bild === "fans" ? raenge(l.g) : bild(l.bild)) : `<p class="wer c">${naechstesDatum(zustand.spiel)}</p>`}<p class="t" id="ty">${zeilentext(l)}</p></div>`;
  const s = seiteVon(l),
    trikot = P.trikots[l.g][s],
    schild = namensschild(P.d[l.g].s[s].c.s, trikot),
    own = eigene(l),
    feld = (klasse, absender, inhalt) =>
      `<div id="sz" class="${klasse} ${s ? "gast" : "heim"}" style="${trikotfarben(trikot)}"><p class="wer ${own ? "y" : "p"}">${absender}</p>${inhalt}</div>`,
    text = `<p class="t ${l.k}" id="ty">${zeilentext(l)}</p>`;
  if (l.es)
    return feld(
      l.drin ? (own ? "tor" : "geg") : "",
      schild,
      `<p class="t">${zeilentext(l)}</p><p class="t">Elfmeterschießen ${l.es.join(":")}</p>`,
    );
  if (!l.st) return feld("", schild, `<p class="t ${l.k}">${zeilentext(l)}</p>`);
  if (l.sc)
    return feld(
      own ? "tor" : "geg",
      `Tor für ${schild}`,
      `<p class="big ${l.zaehler ? "eng" : ""}">${own ? "TOOOR!" : "Gegentor"}</p><p class="t">${namensschild(l.who, l.eigentor ? P.trikots[l.g][1 - s] : trikot)}${l.eigentor ? " (Eigentor)" : ""}, ${spielminute(l.min)}. Minute</p><p class="dazu">${sicher(torzeile(l))}</p>`,
    );
  const ruhig = l.end || l.calm,
    balken = [1, 2, 3, 4].map((n) => `<i class="${!ruhig && n <= l.st ? "f" : ""}"></i>`).join("");
  return feld(
    ruhig ? "" : "s" + l.st,
    `${schild} ${l.calm ? "jubelt" : P.abschnitt === 2 ? "schießt" : l.konter ? "kontert!" : "greift an"}`,
    l.calm
      ? text + raenge(l.g, s)
      : `<div class="bar ${l.st > 2 ? "hot" : ""}" aria-hidden="true">${balken}</div>${text}`,
  );
}

const wechseltext = (w, g, s) => zeilentext({ g, teile: wechselnamen(w).map((q) => (q.n == null ? q : { ...q, s })) });

/** Der Ticker: eine kurze Zeile je Ereignis. Heim links, Gast rechts, Allgemeines in der Mitte.
    Die Minute steht in einer eigenen Spalte, beim Gast am rechten Rand. */
function ticker() {
  const P = zustand.partie,
    mehrere = P.hg.length > 1,
    name = (g, s) => P.d[g].s[s].c.s;
  let davor = -1;
  const zeilen = P.lines
    .slice(-60)
    .reverse()
    .map((l) => {
      const s = seiteVon(l);
      if (s < 0)
        return `<p class="mitte ${l.k}">${l.min ? `<span class="dim">${spielminute(l.min)}.</span> ` : ""}${zeilentext(l)}</p>`;
      /* Bei mehreren Partien steht über jedem Wechsel, welche gemeint ist */
      const kopf =
        mehrere && l.g !== davor
          ? `<p class="partie">${sicher(name(l.g, 0))} – ${sicher(name(l.g, 1))}</p>`
          : "";
      davor = l.g;
      const klasse = l.k === "tor" && !eigene(l) ? "tor geg" : l.k;
      return `${kopf}<p class="${s ? "gast" : "heim"} ${klasse}" style="${trikotfarben(P.trikots[l.g][s])}"><span class="min">${spielminute(l.min)}.</span> <span class="was">${zeilentext(l)}${l.sc ? "\u00a0" + l.sc.join(":") : ""}</span></p>`;
    })
    .join("");
  /* Vorgemerkte Wechsel der gezeigten Partie stehen ganz oben, bis sie ausgeführt sind */
  const gleich = P.d[P.show].s
    .flatMap((x, s) => (x.hu && x.vor ? bankansicht(x).geplant.map((w) => ({ s, w })) : []))
    .map(
      ({ s, w }) =>
        `<p class="${s ? "gast" : "heim"} gleich" style="${trikotfarben(P.trikots[P.show][s])}"><span class="min">…</span> <span class="was">Gleich: ${wechseltext(w, P.show, s)}</span></p>`,
    )
    .join("");
  return `<div class="ticker"><div id="tick" role="log">${gleich}${zeilen}</div></div>`;
}

/** Lässt den Ballbalken von der alten zur neuen Stelle gleiten, obwohl die Seite neu gezeichnet wird. */
function bewegeBall(vorher) {
  const f = $(".field");
  if (!f || !vorher || vorher.show !== zustand.partie.show) return;
  const ziel = f.style.getPropertyValue("--ball");
  f.style.setProperty("--ball", vorher.ball + "%");
  f.querySelector("b").getBoundingClientRect();
  f.style.setProperty("--ball", ziel);
}

/** Wo der Ball gerade zu sehen ist, auch mitten in der Bewegung. */
function ballstelle() {
  const f = $(".field"),
    b = f?.querySelector("b");
  if (!b || !f.clientWidth) return null;
  return { show: +f.dataset.partie, ball: (parseFloat(getComputedStyle(b).left) / f.clientWidth) * 100 };
}

const partieMit = (x) => zustand.partie.d.find((m) => m.s.includes(x));

/** Antwort der Mannschaft auf Ruf oder Ansprache: in den Ticker und zurück an den Trainer. */
function hoereAntwort(x, a) {
  const P = zustand.partie;
  P.lines.push({
    min: P.min,
    g: P.d.indexOf(partieMit(x)),
    ci: x.ci,
    hu: true,
    k: a.gut ? "g" : "r",
    t: a.kurz,
  });
}

/** Die Rufe, solange der Schiri den Trainer auf der Bank duldet. */
function rufwahl(x) {
  if (x.tribuene)
    return '<h2>Rufe</h2><p class="r">Du sitzt auf der Tribüne. Von hier hört dich nur der Wurstverkäufer. Taktik und Wechsel gehen noch per Handzeichen.</p>';
  const m = partieMit(x);
  return `<h2>Rufe <small>noch ${x.rufe}</small></h2>${kachelleiste(
    "ruf",
    x.ruf && x.zuletzt,
    Object.entries(RUFE.rufe).map(([k, r]) => [
      k,
      r.name,
      r.wirkung + (x.gerufen[k] ? '<span class="gerufen">Zieht nicht mehr so</span>' : ""),
      !x.rufe,
    ]),
    "rufe",
  )}<p class="dim erklaerung">Der richtige Ruf zur richtigen Zeit hilft, der falsche schadet.${m.schiri ? ` Heute pfeift ${sicher(mitHerkunft(m.schiri))}.` : ""}</p>`;
}

/** Auf der Trainerbank: was vorgemerkt ist und wann es gilt. */
function vorgemerkt(x, v) {
  if (!x.vor?.length) return "";
  const m = partieMit(x),
    g = zustand.partie.d.indexOf(m),
    wann = inDerKabine() ? "sobald du zurück zum Spiel gehst" : "bei der nächsten Unterbrechung";
  return `<div class="vorgemerkt" role="status"><p class="g">Vorgemerkt, gilt ${wann}:</p>${v.geplant.map((w) => `<p>${wechseltext(w, g, m.s.indexOf(x))}</p>`).join("") || "<p>Umstellung auf dem Platz</p>"}</div>`;
}

/** Unter den Systemen: was ein Wechsel bedeutet oder dass er vorgemerkt ist. */
const systemhinweis = (x, v) =>
  v.tac.f === x.tac.f
    ? '<p class="dim erklaerung">Umstellen kostet keinen Wechsel.</p>'
    : `<p class="g erklaerung" role="status">${v.tac.f} ist vorgemerkt, die Elf unten steht schon so.</p>`;

const managerVon = (x) => zustand.spiel.hum.find((h) => h.club === x.ci);

/** Beim Öffnen der Trainerbank: der Spruch des Co-Trainers, falls er noch nichts erkannt hat. */
const ratlosigkeit = (x) => (mitarbeiterAuf(managerVon(x), "co") && !gezeigt(x).erkannt ? ratlos(managerVon(x)) : "");

/** Alle Hinweise des Co-Trainers in diesem Spiel, der letzte gilt. Stellt der Gegner um, steht das Alte
    da, bis er es merkt. */
function gegnerblick(x) {
  const g = sicher(partieMit(x).s.find((q) => q !== x).c.s),
    { hinweise, erkannt } = gezeigt(x);
  if (hinweise?.length)
    return `<p class="c">Hinweise des Co-Trainers zu ${g}:</p><ul class="hinweise">${hinweise
      .map(
        (h, i) =>
          `<li class="${i < hinweise.length - 1 ? "dim" : ""}"><span>${spielminute(h.min)}. Min.</span><span>Spielt ${h.f} ${beschreibeTaktik(h)}</span></li>`,
      )
      .join("")}</ul>`;
  /* Vor Version 0.2.10 unterbrochene Spiele kennen nur den letzten Stand */
  return erkannt
    ? `<p class="c">Co-Trainer: ${g} spielt ${erkannt.f ? erkannt.f + " " : ""}${beschreibeTaktik(erkannt)}.</p>`
    : zustand.partie.ratlos
      ? `<p class="c">Co-Trainer: <span class="dim">${sicher(zustand.partie.ratlos)}</span></p>`
      : `<p class="dim">Was ${g} vorhat, könnte dir ein Co-Trainer sagen. Du hast keinen.</p>`;
}

const inDerKabine = () => {
  const P = zustand.partie;
  return P.half && P.min >= 45 && P.min < 46 && P.pause && !P.q.length;
};

/** Halbzeitansprache, für jeden Manager eine eigene. */
const ansprachen = (hs, nm) =>
  hs
    .map(
      (x) =>
        `<div class="box"><h2>${hs.length > 1 ? nm(x) + ": " : ""}Halbzeitansprache</h2>${
          x.rede
            ? `<p class="${x.redeantwort.gut ? "g" : "r"}">${sicher(x.redeantwort.t)}</p>`
            : kachelleiste(
                "rede",
                null,
                Object.entries(RUFE.ansprachen).map(([k, r]) => [
                  `${x.ci}/${k}`,
                  r.name,
                  r.wirkung,
                ]),
                "rufe",
              ) + '<p class="dim erklaerung">Du hast nur einen Versuch.</p>'
        }</div>`,
    )
    .join("");

/** Ohne fünf Feldspieler schießen eben alle, die noch da sind. */
const anzahlSchuetzen = (x) => Math.min(elfmeterschiessenMaximum, schuetzenfolge(x).length);

/** Vor dem Elfmeterschießen wählt jeder Manager seine fünf Schützen in der Reihenfolge des Antippens. */
const schuetzenwahl = (nm) =>
  zustand.partie.elfwahl
    .map((x) => {
      const n = anzahlSchuetzen(x),
        da = x.schuetzen.length,
        /* Die Liste bleibt beim Antippen stehen, wie sie ist */
        liste = schuetzenfolge({ ...x, schuetzen: [] });
      return `<div class="box"><h2>${zustand.partie.elfwahl.length > 1 ? nm(x) + ": " : ""}Wer schießt?</h2><p>${da < n ? `Tippe Schütze Nummer ${da + 1} von ${n} an.` : "Der Zettel ist voll. Noch mal antippen streicht einen Namen."}</p><p class="dim erklaerung">Stärke, Form und frische Beine helfen vom Punkt, manche Fähigkeit noch mehr. Danach geht es mit den übrigen weiter.</p><div class="schuetzen">${liste
        .map((p) => {
          const k = x.schuetzen.indexOf(p.id);
          return `<button class="pl ${k < 0 ? "" : "passt"}" data-a="elfer" data-v="${x.ci}/${p.id}" aria-pressed="${k >= 0}" ${k < 0 && da >= n ? "disabled" : ""}><b class="y">${k < 0 ? "–" : k + 1 + "."}</b><span>${kuerzel(p.pos)} ${sicher(p.n)}</span><i class="y" title="Stärke heute">${alsStaerke(effektiveStaerke(p, ""))}</i>${faehigkeitszeile(p)}</button>`;
        })
        .join("")}</div><div class="row"><button data-a="elfauto" data-v="${x.ci}">Vorschlag übernehmen</button></div></div>`;
    })
    .join("");

/** Klein unter dem Vereinsnamen: im Ligaspiel der Platz, der sich mit jedem Tor ändert, und ein Pfeil mit den
    Plätzen seit dem Anpfiff. Vor dem Anpfiff am 1. Spieltag gibt es keinen. Im deutschen Pokal die Liga, in
    Europa das Land. `live` kommt aus livetabelle.js. */
export function unterzeile(S, m, i, live) {
  const l = ligaVon(S, i);
  if (m.pokal) return sicher(l ? ligadaten(l.id)[m.wb === "P" ? "name" : "land"] : S.clubs[i].land || "Amateure");
  if (!S.rd && !zustand.partie?.min) return "";
  const pfeil = platzpfeil(live.wechsel?.get(i));
  return `${live.tabelle.findIndex((t) => t.i === i) + 1}. Platz${pfeil && " " + pfeil}`;
}

/** Karten über dem Spielstand, links die der Heimelf, rechts die der Gäste: eine rote für Rot, eine
    schräg geteilte für Gelb-Rot. Ohne Platzverweis steht dort nichts. */
function verweiskarten(g) {
  const seiten = verweiseIn(g);
  if (!seiten.some((s) => s.length)) return "";
  const karte = (c, { id, art }) => {
    const gelbrot = art === "gelbrot",
      text = `${gelbrot ? "Gelb-Rot" : "Rot"} für ${sicher(spielerVon(c, id)?.n || "einen Spieler")} (${sicher(c.s)})`;
    return `<i class="${gelbrot ? "gelbrot" : ""}" role="img" aria-label="${text}" title="${text}"></i>`;
  };
  return `<div class="verweise">${seiten.map((s, i) => `<div>${s.map((v) => karte(zustand.partie.d[g].s[i].c, v)).join("")}</div>`).join("")}</div>`;
}

/** Die Uhr unter dem Spielstand. Kurz gehalten, damit sie den Vereinsnamen keinen Platz wegnimmt. */
function uhr() {
  const { end, abschnitt, min } = zustand.partie;
  if (inPause(zustand.partie.show)) return "Halbzeit";
  if (vorbei(zustand.partie.show)) return siegerVon(zustand.partie.d[zustand.partie.show]) === -1 ? "Abpfiff" : "Endstand";
  return end ? "Endstand" : abschnitt === 2 ? "Elfmeter" : `${spielminute(min)}. Min.`;
}

/** Abpfiff, Schneller und Trainerbank. Ein einzelner Manager hat alles in einer Zeile, die Bank rechts oder
    nach Wahl im Büro links. Bei mehreren stehen die Bänke darüber in einer Zeile, bei vieren reicht der Platz nur für „Bank“. Am Handy liegt alles auf dem Raster der Reiter darunter: im Pokal
    drei gleich breite Spalten, in der Liga vier, von denen die Bank zwei bekommt. */
function spielknoepfe(hs, nm, live) {
  const { end, abschnitt, fast } = zustand.partie,
    baenke =
      end || abschnitt === 2
        ? []
        : zustand.spiel.hum.map((h) => hs.find((x) => x.ci === h.club)).filter((x) => x && !partieMit(x).aus && !vorbei(zustand.partie.d.indexOf(partieMit(x)))),
    bank = baenke
      .map(
        (x) =>
          `<button class="bank" data-a="bench" data-v="${x.ci}" ${hs.length > 1 ? `aria-label="${nm(x)}, Trainerbank"` : ""}>${hs.length > 1 ? `<span>${nm(x)}</span> <small>${baenke.length > 3 ? "Bank" : "Trainerbank"}</small>` : "Trainerbank"}</button>`,
      )
      .join(""),
    eine = baenke.length === 1 && hs.length === 1,
    links = eine && bankseite(zustand.spiel.hum.find((h) => h.club === baenke[0].ci)) === "links",
    /* Links ist alles gespiegelt: Schneller bleibt in der Mitte, Abpfiff liegt weit weg vom Daumen */
    tempo = [`<button data-a="skip">Abpfiff</button>`, `<button data-a="fast" class="${fast ? "on" : ""}">Schneller</button>`],
    knoepfe = end ? [] : links ? [bank, ...tempo.reverse()] : eine ? [...tempo, bank] : [bank, ...tempo];
  return `<div class="spielknoepfe ${eine ? "eine-zeile" : ""} ${live ? "liga" : ""}" style="--baenke:${baenke.length || 1}">${knoepfe.join("")}</div>`;
}

const ABPFIFFSPRUECHE = [
  "Der Schiri hat die Pfeife schon im Mund.",
  "Der Busfahrer lässt schon mal den Motor warmlaufen.",
  "Der Platzwart steht mit dem Lichtschalter bereit.",
  "Vielleicht war es ja nur ein nervöser Daumen.",
  "Die Fans hätten noch Bratwurst übrig.",
];

/** Rückfrage vor dem Sprung zum Abpfiff, gegen Fehltipps */
const abpfiffkasten = () =>
  zustand.abpfifffrage
    ? `<dialog class="rueckfrage" aria-labelledby="abpfifftitel"><h2 id="abpfifftitel">Wirklich abpfeifen?</h2><p>${zustand.abpfifffrage}</p><p class="dim">Der Rest läuft ohne dich durch.</p><button data-a="abpfeifen">Ja, Abpfiff!</button><button class="go" data-a="weiterspielen" autofocus>Weiterspielen</button></dialog>`
    : "";

function oeffneRueckfrage() {
  const kasten = $(".rueckfrage");
  if (!kasten) return;
  kasten.showModal?.();
  /* Die Zurück-Taste oder Escape heißt weiterspielen */
  kasten.addEventListener("cancel", (e) => {
    e.preventDefault();
    aktionen.weiterspielen();
    zeichneSpieltag();
  });
}

/** Eine Zeile der Statistik: links der Wert der Heimelf, rechts der Gäste, darunter ein Balken in ihren Farben. */
function vergleich(name, [a, b], [ta, tb]) {
  const anteil = a + b ? (100 * a) / (a + b) : 50;
  return `<div class="vergleich"><p><b>${a}</b><span>${name}</span><b>${b}</b></p><div class="${a + b ? "" : "leer"}" style="--anteil:${anteil}%;--heim:${ta.flaeche};--gast:${tb.flaeche}" aria-hidden="true"><i></i></div></div>`;
}

/** Zahlen zur Partie auf der Anzeigetafel, nur was schon zu sehen war. Neue Werte kommen als weitere Zeile dazu. */
function statistik() {
  const { schuesse, show, trikots: t } = zustand.partie;
  return vergleich("Torschüsse", schuesse[show], t[show]) + noten(show);
}

/** Tore Vorsprung der Seite `i`, wie sie auf der Anzeigetafel stehen. */
const vorsprung = (g, i) => zustand.partie.sc[g][i] - zustand.partie.sc[g][1 - i];

/** Karten je Seite, nur was schon zu sehen war. Computervereine haben keinen Stand vor der Minute, ihre Karten
    erscheinen deshalb erst, wenn alle Zeilen der Minute durch sind. */
function gezeigteKarten(m) {
  const { q, min } = zustand.partie;
  return m.s.map((x) => (x.hu ? kartenIm(gezeigt(x)) : kartenIm(x, q.length ? min : Infinity)));
}

/** Die eigene Elf mit Schulnoten und Karten, vom Gegner nur der Beste und die Karten. Im Duell zweier Manager steht bis zum Abpfiff von
    beiden nur der Beste da, der andere schaut ja mit. */
function noten(g) {
  const { d, end } = zustand.partie,
    m = d[g],
    duell = m.s.every((x) => x.hu),
    karten = gezeigteKarten(m),
    blatt = (i, auch) => notenblatt(gezeigt(m.s[i]), vorsprung(g, i), auch),
    folge = m.s[0].hu ? [0, 1] : [1, 0];
  if (!folge.some((i) => blatt(i).length))
    return `<div class="noten"><p class="dim">${NOTEN.warten}</p>${folge.map((i) => kartenzeile(`Karten, ${sicher(m.s[i].c.s)}`, karten[i])).join("")}</div>`;
  const held = end && spielerDesSpiels(m),
    kasten = (x, i) => {
      if (x.hu && (end || !duell))
        return notenliste(`Noten, ${x.c.s}`, blatt(i, karten[i].map(([n]) => n)).map(alsZeile), karten[i]);
      const beste = [bester(blatt(i))].filter(Boolean);
      return `${beste.length ? notenliste(`Bester, ${x.c.s}`, beste.map(alsZeile)) : ""}${kartenzeile(`Karten, ${sicher(x.c.s)}`, karten[i])}`;
    };
  return `<div class="noten">${held ? `<p>Spieler des Spiels: <span class="y">${sicher(held.p.n)}</span></p>` : ""}${folge.map((i) => kasten(m.s[i], i)).join("")}</div>`;
}

/** Alle Spiele im Wettbewerb der gezeigten Partie. Ganz oben stehen die der Manager, auch aus anderen Ligen. */
function uebersicht(wb) {
  const { d, sc, nw, hg } = zustand.partie,
    zeile = (g) => ({ wb: d[g].wb, h: d[g].s[0].ci, a: d[g].s[1].ci, erg: sc[g], neu: nw === g, aus: vorbei(g) }),
    andere = d.map((_, g) => g).filter((g) => d[g].wb === wb && !menschlich(g));
  return spieluebersicht(hg.map(zeile), andere.map(zeile));
}

/** Unter den Knöpfen: Ticker, Spieltag (alle Partien), in der Liga die Live-Tabelle und die Statistik. Am Handy schaltet man
    zwischen allen um. Auf breiten Schirmen steht der Ticker immer links, umgeschaltet wird nur rechts daneben.
    Welche Teile zu sehen sind, regelt `.spielteile` in stil.css. */
function unten(m, live) {
  const teile = (tabelle) => [["konferenz", "Spieltag"], ...(live ? [["tabelle", tabelle]] : []), ["statistik", "Statistik"]],
    teil = !live && zustand.nebenan === "tabelle" ? "konferenz" : zustand.nebenan,
    rechts = teil === "ticker" ? "konferenz" : teil;
  return `<div class="cols spielteile ${teil === "ticker" ? "zeigt-ticker" : ""}"><div class="reiter-schmal">${reiter("nebenan", teil, [["ticker", "Ticker"], ...teile("Tabelle")])}</div>${ticker()}<div class="box daneben"><div class="reiter-breit">${reiter("nebenan", rechts, teile("Live-Tabelle"))}</div>${
    rechts === "tabelle"
      ? liveansicht(m.wb, live)
      : rechts === "statistik"
        ? statistik()
        : uebersicht(m.wb)
  }</div></div>`;
}

export function zeichneSpieltag() {
  if (zustand.partie.ehrung) {
    app.innerHTML = zeigeEhrung();
    scrollTo(0, 0);
    return;
  }
  const m = zustand.partie.d[zustand.partie.show],
    [a, b] = m.s,
    show = zustand.partie.show,
    [ta, tb] = zustand.partie.trikots[show],
    sh = (t) => `<i class="shirt" style="${trikotfarben(t)}"></i>`,
    hs = zustand.partie.hg.flatMap((g) => zustand.partie.d[g].s.filter((x) => x.hu)),
    nm = (x) => sicher(zustand.spiel.hum.find((h) => h.club === x.ci).n),
    l = zustand.partie.sz,
    live = m.pokal ? null : livetabelle(zustand.spiel, zustand.partie, m.wb),
    seite = (x, t) => {
      const u = unterzeile(zustand.spiel, m, x.ci, live);
      return `<span>${sh(t)}${listenname(x.c)}${u ? `<small>${u}</small>` : ""}</span>`;
    };
  const board = `<div class="score ${l && l.sc ? "new" : ""}">${seite(a, ta)}<div class="stand">${verweiskarten(show)}<b>${zustand.partie.sc[show].join(":")}</b><small class="uhr">${uhr()}</small></div>${seite(b, tb)}</div><div class="field" data-partie="${show}" style="--ball:${zustand.partie.ball[show]}%;--heim:${ta.flaeche};--gast:${tb.flaeche}"><i></i><b></b></div>${pokalzeile(m, zustand.partie.elf[zustand.partie.show])}${zustand.partie.bench || zustand.partie.elfwahl || inDerKabine() ? "" : szene(l)}`;
  const y = scrollY,
    top = `<div class="head woche"><span class="y">${wettbewerb(m)}</span>${m.zu ? `<span class="c">${kopfzuschauer(m)}</span>` : ""}</div>${board}`;
  let h;
  if (zustand.partie.bench) {
    const x = zustand.partie.bench,
      /* So steht die Mannschaft nach den vorgemerkten Wechseln da */
      v = bankansicht(x);
    h =
      top +
      `<div class="box"><h2>${nm(x)}, Trainerbank</h2>${scoutbericht(zustand.spiel.hum.find((h) => h.club === x.ci))}${gegnerblick(x)}${m.dorf ? platzbericht(m.dorf) : ""}</div><div class="box">${rufwahl(x)}${zustand.partie.note && !x.tribuene ? `<p class="${x.echo ? "g" : "r"}" role="status">${sicher(zustand.partie.note)}</p>` : ""}</div><div class="box"><h2>Taktik</h2><p>Spielsystem</p>${systemwahl(v.tac.f, (f) => eingespieltImSpiel(x.c, f))}${systemhinweis(x, v)}${taktikwahl(x.tac)}</div><div class="box"><h2>Wechsel</h2><p class="y">Noch ${v.subs} Wechsel. ${tauschhinweis(v.xi, v.sl, v.c, bankspieler(v), !v.subs) || "Zwei Spieler antippen zum Tauschen oder Einwechseln."}</p>${vorgemerkt(x, v)}</div>${aufstellungsliste(v.xi, v.sl, v.c, bankspieler(v), !v.subs, (p) => noteVon(v, p, vorsprung(show, m.s.indexOf(x))))}${standardsAufDerBank(v, managerVon(x))}${fussleiste('<button class="go" data-a="back">Zurück zum Spiel</button>')}`;
  } else
    h =
      top +
      (zustand.partie.note && !(inDerKabine() && hs.some((x) => !x.rede))
        ? `<p class="box y">${sicher(zustand.partie.note)}</p>`
        : "") +
      (inDerKabine() ? ansprachen(hs, nm) : "") +
      (zustand.partie.elfwahl ? schuetzenwahl(nm) : "") +
      `${spielknoepfe(hs, nm, live)}
 ${unten(m, live)}${fussleiste(zustand.partie.end ? `<button class="go" data-a="${endspiele().length ? "ehrung" : "fin"}">${endspiele().length ? "Zur Siegerehrung" : !m.pokal && zustand.spiel.rd + 1 === SPIELTAGE && !offeneEndspiele(zustand.spiel).length ? "Zum Saisonende" : "Zu den Ergebnissen"}</button>` : zustand.partie.elfwahl ? `<button class="go" data-a="elfstart" ${zustand.partie.elfwahl.every((x) => x.schuetzen.length === anzahlSchuetzen(x)) ? "" : "disabled"}>Zum Elfmeterschießen</button>` : `<button class="go" data-a="pause">${zustand.partie.pause ? (inDerKabine() ? "Zweite Halbzeit" : "Weiter") : "Pause"}</button>`)}`;
  const { a: fa, v: fv } = document.activeElement?.dataset || {};
  const ball = ballstelle();
  app.innerHTML = h + abpfiffkasten();
  bewegeBall(ball);
  scrollTo(0, y);
  if (zustand.partie.fresh) tippeText();
  zustand.partie.fresh = false;
  if (fa)
    /* Die Reiter gibt es für schmale und breite Schirme, nur einer davon ist zu sehen */
    ([...app.querySelectorAll(`[data-a="${fa}"][data-v="${fv}"]`)].find((e) => e.offsetParent) || app.querySelector(`[data-a="${fa}"]`))?.focus({
      preventScroll: true,
    });
  oeffneRueckfrage();
}

let schreibtakt = 0;

/** Schreibt den Text der Torszene Buchstabe für Buchstabe. Namensschilder erscheinen am Stück. */
export function tippeText() {
  clearInterval(schreibtakt);
  const e = $("#ty");
  if (!e || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  let laenge = 0;
  const stuecke = [...e.childNodes].map((k) => {
    const t = k.textContent,
      ab = laenge;
    laenge += t.length;
    if (k.nodeType !== Node.TEXT_NODE) return (n) => (k.style.opacity = n > ab ? 1 : 0);
    const a = document.createElement("span"),
      b = document.createElement("span");
    b.style.opacity = 0;
    k.replaceWith(a, b);
    return (n) => {
      a.textContent = t.slice(0, Math.max(0, n - ab));
      b.textContent = t.slice(Math.max(0, n - ab));
    };
  });
  let n = 0;
  const f = () => {
    n += zustand.partie && zustand.partie.fast ? 4 : 2;
    for (const zeige of stuecke) zeige(n);
    if (n >= laenge) clearInterval(schreibtakt);
  };
  f();
  schreibtakt = setInterval(f, 50);
}

export const aktionen = {
  ...ehrung,
  bench(v) {
    zustand.partie.bench = zustand.partie.d.flatMap((m) => m.s).find((x) => x.ci == v);
    zustand.partie.show = zustand.partie.d.findIndex((m) => m.s.includes(zustand.partie.bench));
    zustand.partie.ratlos = ratlosigkeit(zustand.partie.bench);
    zustand.partie.note = "";
    zustand.markiert = null;
    zustand.standard = null;
    clearTimeout(zustand.partie.tm);
  },
  back() {
    zustand.hilfe = false;
    /* In der Pause läuft keine Szene */
    if (inDerKabine()) wechsleJetzt();
    /* Nach Wechsel oder neuer Taktik passt der alte Spruch vielleicht nicht mehr */
    if (!inDerKabine()) neuerLeerlauf(zustand.partie.show);
    zustand.partie.bench = null;
    zustand.partie.note = "";
    zustand.markiert = null;
    zustand.standard = null;
    if (!inDerKabine()) zustand.partie.pause = false;
    taktgeber();
  },
  ruf(k) {
    const x = zustand.partie.bench,
      m = partieMit(x),
      a = rufe(m, x, k, zustand.partie.sc[zustand.partie.d.indexOf(m)], zustand.partie.min);
    if (!a) return;
    x.zuletzt = x.tribuene ? null : k;
    x.echo = a.gut;
    zustand.partie.note = a.t;
    hoereAntwort(x, a);
  },
  rede(v) {
    const [ci, k] = v.split("/"),
      x = zustand.partie.d.flatMap((m) => m.s).find((q) => q.ci === +ci),
      a = halteAnsprache(partieMit(x), x, k);
    if (!a) return;
    x.redeantwort = a;
    hoereAntwort(x, a);
  },
  elfer(v) {
    const [ci, id] = v.split("/").map(Number),
      x = zustand.partie.elfwahl.find((q) => q.ci === ci);
    x.schuetzen = x.schuetzen.includes(id) ? x.schuetzen.filter((q) => q !== id) : [...x.schuetzen, id];
  },
  elfauto(v) {
    const x = zustand.partie.elfwahl.find((q) => q.ci === +v);
    x.schuetzen = schuetzenfolge({ ...x, schuetzen: [] })
      .slice(0, anzahlSchuetzen(x))
      .map((p) => p.id);
  },
  elfstart() {
    starteElfmeter();
    zustand.partie.pause = false;
    taktgeber();
  },
  pause() {
    zustand.partie.pause = !zustand.partie.pause;
    zustand.partie.note = "";
    taktgeber();
  },
  fast() {
    zustand.partie.fast = !zustand.partie.fast;
    taktgeber();
  },
  nebenan(teil) {
    zustand.nebenan = teil;
  },
  /** Fragt erst nach, die Uhr steht so lange. Sind alle Partien der Manager aus, gibt es nichts zu verlieren. */
  skip() {
    if (zustand.partie.hg.every(vorbei)) return springeZumAbpfiff();
    zustand.abpfifffrage = ABPFIFFSPRUECHE[zufallszahl(0, ABPFIFFSPRUECHE.length - 1)];
    clearTimeout(zustand.partie.tm);
  },
  abpfeifen() {
    zustand.abpfifffrage = null;
    springeZumAbpfiff();
  },
  weiterspielen() {
    zustand.abpfifffrage = null;
    taktgeber();
  },
  fin() {
    clearTimeout(zustand.partie.tm);
    const d = zustand.partie.d;
    zustand.partie = null;
    ordneTabellenseite();
    if (zustand.spiel.europawoche) schliesseEuropawocheAb(zustand.spiel, d);
    else schliesseSpieltagAb(zustand.spiel, d);
    speicher.set();
  },
};
