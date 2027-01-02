/* „Es klopft“: Ereignisse im Büro passend zur Lage auswählen, Antworten buchen, Spätfolgen auslösen.
   Texte, Bedingungen und Wirkungen stehen in `ereignisse.json`. */
import { BERICHTE, EREIGNISSE, FORMATIONEN } from "../datenbank/index.js";
import { beschreibeTaktik } from "./spielweise.js";
import { irgendeinSchiri, schiriname } from "./schiri.js";
import { buche } from "./finanzen.js";
import { istFinalwoche, istImPokal, naechstesKonto } from "./europa.js";
import { sperre } from "./karten.js";
import { aendereEinstudiert } from "./einstudiert.js";
import { lehrgang } from "./lernen.js";
import { beginneMentor, mentorenpaar, passen } from "./mentor.js";
import { aendereWert, staehle } from "./werte.js";
import { begrenze, waehle, zufall, zufallszahl } from "./helfer.js";
import { SPIELTAGE, ligadaten, ligaVon, tabellenplatz } from "./liga.js";
import { milderung, mitarbeiterAuf } from "./mitarbeiter.js";
import { aendereForm, einsatzbereit, spielerVon, uebungsstand } from "./spieler.js";
import { begruesseRueckkehrer } from "./verletzung.js";
import { aendereUebung, lerneFaehigkeit, uebbar, verlerneFaehigkeit } from "./uebung.js";
import { aendereAlle, aendereStimmung } from "./verein.js";

const CHANCE = 0.75;
/** Ereignisse, die zur Lage passen, kommen häufiger als allgemeine. */
const VORRANG = 2.5;
/** Erst wenn alles Passende schon einmal da war, wird wiederholt, und zwar eines der ältesten. */
const ALT = 4;
/** Ab diesem Spieltag sagt der Tabellenplatz etwas aus. */
const TABELLE_AB = 5;
/** Kasse in Tausend Mark, in den unteren Ligen entsprechend weniger. */
const LEER = 250,
  VOLL = 3500;
const SERIE = 3;

/* ---------- Lage ---------- */

const liga = (S, h) => ligadaten(ligaVon(S, h.club).id);

/** Tordifferenzen der letzten Ligaspiele, das jüngste zuletzt. */
export function letzteSpiele(S, club, n = SERIE) {
  const l = ligaVon(S, club);
  return l.res.slice(-n).map((r, k) => {
    const partien = l.fx[Math.max(0, l.res.length - n) + k],
      j = partien.findIndex((f) => f.includes(club));
    return partien[j][0] === club ? r[j][0] - r[j][1] : r[j][1] - r[j][0];
  });
}

const imPokal = (S, k, club) => {
  const e = S.eu?.[k];
  return !!e && e.sieger == null && e.runden.at(-1).some((p) => p.a === club || p.b === club);
};

function ligagegner(S, h) {
  const p = ligaVon(S, h.club).fx[S.rd]?.find((q) => q.includes(h.club));
  return p?.find((ci) => ci !== h.club);
}

/** Jede Bedingung aus `wenn`; alle angegebenen müssen erfüllt sein. */
const BEDINGUNGEN = {
  rd: (S, h, [von, bis]) => S.rd >= von && S.rd <= bis,
  vorb: (S) => !!S.vorb && !S.rd,
  winter: (S) => !!S.vorb && S.rd > 0,
  folge: () => false,
  platz: (S, h, w) => {
    if (S.rd < TABELLE_AB) return false;
    const k = tabellenplatz(S, h.club);
    return w === "oben" ? k <= 3 : k >= 15;
  },
  kasse: (S, h, w) => {
    const { cash } = S.clubs[h.club],
      { geld } = liga(S, h);
    return w === "leer" ? cash < LEER * geld : cash > VOLL * geld;
  },
  serie: (S, h, w) => {
    const d = letzteSpiele(S, h.club, w === "remis" ? 2 : SERIE);
    if (d.length < 2) return false;
    if (w === "remis") return d.every((x) => x === 0);
    return d.length === SERIE && d.every((x) => (w === "siege" ? x > 0 : x < 0));
  },
  liga: (S, h, w) => w.includes(liga(S, h).id),
  pokal: (S, h, w) => (w === "deutsch" ? ["P"] : ["L", "C", "U"]).some((k) => imPokal(S, k, h.club)),
  finale: (S, h) => istFinalwoche(S, h.club),
  fan: (S, h, w) => (w === "tief" ? S.clubs[h.club].fan < 30 : S.clubs[h.club].fan > 80),
  /* Das nächste Ligaspiel ist zu Hause */
  heim: (S, h) => ligaVon(S, h.club).fx[S.rd]?.some(([heim]) => heim === h.club) ?? false,
  preis: (S, h, w) => S.clubs[h.club].price >= w,
  mehrere: (S) => S.hum.length > 1,
  sponsor: (S, h) => S.clubs[h.club].sp != null,
  person: (S, h, w) => Object.values(h.mit || {}).includes(w),
  posten: (S, h, w) => !!mitarbeiterAuf(h, w),
  /* Übliche Taktik des Vereins, zum Beispiel { aus: [1, 2] } */
  taktik: (S, h, w) => Object.entries(w).every(([k, werte]) => werte.includes(S.clubs[h.club].tac[k] ?? 0)),
  /* Ein Schiri fürs nächste Ligaspiel */
  schiri: (S) => !!S.schiris?.length && S.rd < SPIELTAGE,
  /* Im letzten Spiel gab es eine Fehlentscheidung: „opfer“ oder „nutzen“ */
  fehler: (S, h, w) => h.fehler === w,
  /* Der nächste Gegner in der Liga ist ein Computerverein */
  gegner: (S, h) => {
    const ci = ligagegner(S, h);
    return ci != null && !S.hum.some((x) => x.club === ci);
  },
  spieler: (S, h, w) => passendeSpieler(S.clubs[h.club], w).length > 0,
  /* Was zuletzt trainiert wurde, wie hart (-1 oder 1) und seit wie vielen Wochen dasselbe */
  training: (S, h, w) => w.includes(S.clubs[h.club].serie?.[0]),
  int: (S, h, w) => S.clubs[h.club].int === w && !!S.clubs[h.club].serie,
  eintoenig: (S, h, w) => S.clubs[h.club].serie?.[1] >= w && S.clubs[h.club].serie[0] !== "erholung",
  einzel: (S, h) => einzelschueler(S.clubs[h.club]).length > 0,
  /* „neu“: {q} könnte {p} unter seine Fittiche nehmen. „da“: Er tut es schon. */
  mentor: (S, h, w) => paareFuer(S, h, w).length > 0,
  /* Aus dem Trainingslager kommt genau ein Ereignis, siehe `zieheEreignis` */
  lager: () => false,
  punkt: () => false,
};

const einzelschueler = (c) => c.pl.filter((p) => !p.inj && c.einzel?.some(([id]) => id === p.id));

/** Paare [Junger, alter Hase] für die Ereignisse rund um den Mentor. */
function paareFuer(S, h, art) {
  const paar = mentorenpaar(S, h);
  if (art === "da") return paar ? [[paar.jung, paar.alt]] : [];
  if (paar) return [];
  const da = passendeSpieler(S.clubs[h.club]);
  return da.flatMap((alt) => da.filter((jung) => passen(alt, jung)).map((jung) => [jung, alt]));
}

/** Spieler, um die es gehen kann. Verletzte und Gesperrte nur, wenn es genau darum geht. */
const passendeSpieler = (c, w = {}) =>
  c.pl.filter(
    (p) =>
      (w.inj ? p.inj > 0 : einsatzbereit(p)) &&
      (!w.t || p.t === w.t) &&
      (!w.ohne || !p.t) &&
      (!w.pos || w.pos.includes(p.pos)) &&
      p.age >= (w.ab ?? 0) &&
      p.age <= (w.bis ?? 99) &&
      p.g >= (w.tore ?? 0) &&
      p.yel >= (w.gelb ?? 0) &&
      (w.form !== "gut" || p.form >= 1.5) &&
      (w.form !== "schlecht" || p.form <= -1.5),
  );

/** Spätfolgen müssen noch in dieser Saison eintreten. */
const zeitFuerFolgen = (S, e) =>
  e.antworten.every((a) => !a.spaeter || S.rd + a.spaeter.wochen[1] < SPIELTAGE);

const gilt = (S, h, wenn) => Object.entries(wenn || {}).every(([k, w]) => BEDINGUNGEN[k](S, h, w));

const passt = (S, h, e) =>
  /* In der Vorbereitung nur, was dorthin gehört */
  (!S.vorb || !!(e.wenn?.vorb || e.wenn?.winter)) &&
  gilt(S, h, e.wenn) &&
  zeitFuerFolgen(S, e);

/* ---------- Auswahl ---------- */

const ausDemLager = (h, lager, wenn) => !!wenn?.lager?.includes(lager) && (!wenn.punkt || wenn.punkt === h.lagerPunkt);

/** Nummer eines passenden Ereignisses. `S.evh` merkt sich für alle Manager, was schon da war. Mit `lager` nur etwas
    aus diesem Trainingslager, auch passend zum Schwerpunkt. */
function waehleEreignis(S, h, lager) {
  const passend = EREIGNISSE.map((_, i) => i).filter((i) => (lager ? ausDemLager(h, lager, EREIGNISSE[i].wenn) : passt(S, h, EREIGNISSE[i]))),
    /* Vor einem Endspiel redet niemand über etwas anderes */
    endspiel = passend.filter((i) => EREIGNISSE[i].wenn?.finale),
    alle = endspiel.length ? endspiel : passend,
    neu = alle.filter((i) => !S.evh.includes(i));
  if (!neu.length) {
    const alt = alle.sort((a, b) => S.evh.indexOf(a) - S.evh.indexOf(b));
    return waehle(alt.slice(0, ALT));
  }
  const gewicht = (i) => EREIGNISSE[i].gewicht ?? (EREIGNISSE[i].wenn ? VORRANG : 1);
  let x = zufall() * neu.reduce((s, i) => s + gewicht(i), 0);
  return neu.find((i) => (x -= gewicht(i)) < 0) ?? neu.at(-1);
}

/** Legt fest, um wen es geht. Die Namen stehen im Spielstand, damit sie bis zuletzt stimmen. */
function richteEin(S, h, i) {
  const e = EREIGNISSE[i],
    c = S.clubs[h.club],
    paar = e.wenn?.mentor && waehle(paareFuer(S, h, e.wenn.mentor)),
    auswahl = e.wenn?.einzel ? einzelschueler(c) : passendeSpieler(c, e.wenn?.spieler),
    p = paar?.[0] || waehle(auswahl.length ? auswahl : c.pl),
    andere = passendeSpieler(c).filter((x) => x !== p),
    q = paar?.[1] || waehle(andere.length ? andere : c.pl.filter((x) => x !== p)),
    m = Object.keys(h.mit || {})
      .map((k) => mitarbeiterAuf(h, k))
      .find((x) => x && (x.id === e.wenn?.person || x.posten === e.wenn?.posten)),
    r = waehle(S.hum.filter((x) => x !== h));
  if (e.wenn?.schiri) h.schiri = { i: irgendeinSchiri(S), rd: S.rd, saison: S.season, laune: 0 };
  const gegner = S.clubs[ligagegner(S, h)],
    /* Ein System, das die Mannschaft gerade nicht spielt */
    f = waehle(Object.keys(FORMATIONEN).filter((k) => k !== c.tac.f));
  return {
    i,
    p: p.id,
    q: q.id,
    n: {
      p: p.n,
      q: q.n,
      m: m?.name,
      r: r?.n,
      s: e.wenn?.schiri && schiriname(h.schiri.i),
      g: gegner?.n,
      f,
      v: c.n,
      sponsor: c.sp?.name,
      platz: tabellenplatz(S, h.club),
      alter: p.age,
      tore: p.g,
      gelb: p.yel,
    },
    done: null,
  };
}

export function zieheEreignis(S, h) {
  h.ev = null;
  if (zufall() >= CHANCE && !h.lagerVon && !istFinalwoche(S, h.club)) return;
  S.evh ??= [];
  const i = waehleEreignis(S, h, h.lagerVon);
  if (i == null) return;
  S.evh = [...S.evh.filter((x) => x !== i), i];
  h.ev = richteEin(S, h, i);
  delete h.lagerVon;
  delete h.lagerPunkt;
}

/** Der Tag ist vorbei: Was beantwortet ist, verschwindet vom Schreibtisch. Offenes bleibt liegen. */
export function raeumeEreignis(h) {
  if (h.ev?.done) h.ev = null;
}

/** So sehr kränkt es, wenn niemand aufmacht: den Spieler, um den es ging, sonst die Fans. */
const GEKRAENKT = -0.6,
  VERSTIMMT = -2;

/** Es hat geklopft, und niemand hat geantwortet. Auch das hat Folgen. Liefert die Zeile für die Zeitung. */
export function ignoriere(S, h) {
  if (!h.ev || h.ev.done) return [];
  const c = S.clubs[h.club],
    p = EREIGNISSE[h.ev.i].text.includes("{p}") && spielerVon(c, h.ev.p);
  if (p) aendereForm(p, GEKRAENKT);
  else aendereStimmung(c, "fan", VERSTIMMT, "Niemand öffnet die Tür");
  return [waehle(BERICHTE.ignoriert[p ? "spieler" : "sonst"]).replace("{p}", p?.n)];
}

/** Nach jedem Liga-Spieltag: erst fällige Spätfolgen, dann vielleicht ein neues Ereignis. */
export function neueEreigniswoche(S, h) {
  const uebergangen = S.rd < SPIELTAGE ? ignoriere(S, h) : [];
  h.ev = null;
  if (S.rd >= SPIELTAGE) return;
  h.news.push(...uebergangen);
  const offen = h.folgen || [],
    faellig = offen.filter((f) => f.rd <= S.rd);
  h.folgen = offen.filter((f) => f.rd > S.rd);
  for (const f of faellig) {
    const { ereignis, faelle } = EREIGNISSE[f.i].antworten[f.a - 1].spaeter;
    if (!ereignis) {
      const fall = waehleFall(faelle.filter((x) => gilt(S, h, x.wenn)));
      h.news.push(fuelle(S, h, fall.meldung, f.n, fall.wirkung));
      wende(S, h, fall.wirkung, f);
    } else if (h.ev) h.folgen.push({ ...f, rd: S.rd + 1 });
    else
      h.ev = richteEin(
        S,
        h,
        EREIGNISSE.findIndex((e) => e.id === ereignis),
      );
  }
  if (!h.ev) zieheEreignis(S, h);
}

/** Ein Spieler verlässt den Verein: Folgen, in denen er vorkommt, verfallen. */
export function vergissSpieler(h, id) {
  const handeltVon = (f, k) =>
    f[k] === id && JSON.stringify(EREIGNISSE[f.i].antworten[f.a - 1].spaeter).includes(`{${k}}`);
  h.folgen = (h.folgen || []).filter((f) => !handeltVon(f, "p") && !handeltVon(f, "q"));
}

/* ---------- Texte und Wirkung ---------- */

function waehleFall(faelle) {
  const g = (f) => f.gewicht ?? 1;
  let x = zufall() * faelle.reduce((s, f) => s + g(f), 0);
  return faelle.find((f) => (x -= g(f)) < 0) ?? faelle.at(-1);
}

/** Beträge gelten für die 1. Liga, darunter wird alles billiger. */
const betrag = (S, h, v = 0) =>
  v && Math.sign(v) * Math.max(5, Math.round((Math.abs(v) * liga(S, h).geld) / 5) * 5);

const fuelle = (S, h, text, n, wirkung) =>
  text.replace(/{(\w+)}/g, (_, k) =>
    k === "geld" ? `${Math.abs(betrag(S, h, wirkung?.geld))} T` : (n[k] ?? "?"),
  );

/** Ereignisse reden vom Ligaspiel „am Samstag“. Bleiben sie bis dahin liegen, heißt es „heute“. */
const wannGenau = (S, h, text) =>
  h.trainiert && !istImPokal(S, h.club) ? text.replaceAll("Am Samstag", "Heute").replaceAll("am Samstag", "heute") : text;

/** Alles, was das Büro vom laufenden Ereignis zeigt. `ergebnis` fehlt, solange niemand geantwortet hat. */
export function ereignistexte(S, h) {
  const { i, p, n, done, aus } = h.ev,
    e = EREIGNISSE[i],
    c = S.clubs[h.club],
    /* Spielstände vor 2.2 kennen nur die Nummer des Spielers */
    namen = n || { p: (spielerVon(c, p) || c.pl[0]).n },
    a = done && e.antworten[done - 1],
    fall = a?.faelle?.[aus ?? 0];
  return {
    text: wannGenau(S, h, fuelle(S, h, e.text, namen)),
    antworten: e.antworten.map((x) => ({
      knopf: fuelle(S, h, x.knopf, namen),
      geld: betrag(S, h, x.wirkung.geld),
    })),
    ergebnis: a ? wannGenau(S, h, fuelle(S, h, fall?.ergebnis ?? a.ergebnis, namen, fall?.wirkung)) : null,
  };
}

/** So viel Übung lassen Ereignisse mindestens übrig. */
const REST = 5;

function wendeAufSpielerAn(S, h, p, w) {
  if (!p || !w) return;
  if (w.form) aendereForm(p, w.form);
  if (w.fit) p.fit = begrenze(p.fit + w.fit, 30, 100);
  if (w.s) p.s = +begrenze(p.s + w.s, 1.5, 9.9).toFixed(1);
  if (w.inj) {
    const verletzt = p.inj > 0;
    p.inj = w.inj > 0 ? Math.max(p.inj, w.inj) : Math.max(0, p.inj + w.inj);
    if (verletzt && !p.inj) h.news.push(...begruesseRueckkehrer([p], milderung(h)));
  }
  for (const [k, v] of Object.entries(w.w || {})) aendereWert(p, k, v);
  if (w.nv) staehle(p, w.nv);
  if (w.sus) sperre(p, naechstesKonto(S, h.club), w.sus);
  if (w.gelb) p.yel = Math.max(0, p.yel + w.gelb);
  /* Ganz weg ist eine Fähigkeit nur, wenn der Text es sagt, sonst bleibt ein Rest */
  if (w.ks && uebbar(p)) aendereUebung(p, Math.max(w.ks, Math.min(0, REST - uebungsstand(p))));
  if (w.weg && p.t === w.weg) verlerneFaehigkeit(p);
  if (w.neu) lerneFaehigkeit(p, w.neu);
}

/** Bucht eine Wirkung: Geld, Stimmung, Mannschaft, Eingespieltheit (`system` im System {f}), Laune des Schiris,
    Eintritt und die Spieler p und q. `lern` sind Trainingswochen je Wert (siehe werte.js) für alle, `einst` einstudierte
    Standards, `frisch` vertreibt die Eintönigkeit, `mentor` bringt q und p zusammen. `zettel` verrät, was der nächste Gegner spielt. */
function wende(S, h, w, wer) {
  if (!w) return;
  const c = S.clubs[h.club],
    f = c.tac.f;
  buche(S, h, "sonst", betrag(S, h, w.geld));
  for (const k of ["fan", "board"]) if (w[k]) aendereStimmung(c, k, w[k], "Ereignis im Büro");
  for (const k of ["form", "fit"]) if (w[k]) aendereAlle(c, k, w[k]);
  if (w.eing) c.eing[f] = +begrenze(c.eing[f] + w.eing, Math.min(20, c.eing[f]), 100).toFixed(1);
  for (const [k, wochen] of Object.entries(w.lern || {})) lehrgang(c, wochen, k);
  if (w.einst) aendereEinstudiert(c, w.einst);
  if (w.frisch) delete c.serie;
  if (w.mentor) beginneMentor(h, spielerVon(c, wer.q), spielerVon(c, wer.p));
  if (w.mentor === false) delete h.mentor;
  if (w.system) c.eing[wer.n.f] = +begrenze(c.eing[wer.n.f] + w.system, 20, 100).toFixed(1);
  if (w.schiri && h.schiri) h.schiri.laune = w.schiri;
  if (w.zettel && h.geg) wer.n.taktik = `${h.geg.f} ${beschreibeTaktik({ ...h.geg, ein: 0 })}`;
  if (w.preis) c.price = begrenze(c.price + w.preis, 5, 35);
  wendeAufSpielerAn(S, h, spielerVon(c, wer.p), w.p);
  wendeAufSpielerAn(S, h, spielerVon(c, wer.q), w.q);
}

/** Der Manager wählt Antwort 1 oder 2. */
export function beantworte(S, h, nr) {
  const ev = h.ev;
  if (!ev || ev.done) return;
  const { wirkung, faelle, spaeter } = EREIGNISSE[ev.i].antworten[nr - 1];
  wende(S, h, wirkung, ev);
  if (faelle) {
    const fall = waehleFall(faelle);
    ev.aus = faelle.indexOf(fall);
    wende(S, h, fall.wirkung, ev);
  }
  if (spaeter)
    (h.folgen ??= []).push({
      i: ev.i,
      a: nr,
      p: ev.p,
      q: ev.q,
      n: ev.n,
      rd: S.rd + zufallszahl(...spaeter.wochen),
    });
  ev.done = nr;
}
