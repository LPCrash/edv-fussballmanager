/* Transfermarkt: Fenster, Marktliste, Feilschen, Verkäufe, Gebote unter Managern, Handel der Computer.
   Geld geht immer durch `buche`, Spieler wechseln immer über `kader.js`. */
import { NAMEN_EUROPA, TRANSFERS } from "../datenbank/index.js";
import { besteElf, ergaenzeElf } from "./aufstellung.js";
import { naechstesKonto } from "./europa.js";
import { VERLUST_STAMM, VERLUST_ZUGANG, mischeKader } from "./eingespieltheit.js";
import { buche } from "./finanzen.js";
import { begrenze, mische, waehle, zufall, zufallszahl } from "./helfer.js";
import {
  abgangVerboten,
  besorgeErsatz,
  entferne,
  frischeIds,
  kenntNamen,
  lasseToreDa,
  marktwert,
  nimmAuf,
  ordneKader,
  rundeBetrag,
  schwaechster,
  zugangVerboten,
} from "./kader.js";
import { DEUTSCHE_LIGEN, SPIELTAGE, ligaVon, ligadaten } from "./liga.js";
import { gehaltVon, istUrgestein, neuerSpieler, spielerVon } from "./spieler.js";
import { aendereStimmung, vereinsstaerke } from "./verein.js";
import { werteVon } from "./werte.js";
import { vergissSpieler } from "./ereignisse.js";
import { trauereUmLiebling } from "./fans.js";

/** So viele Neue darf ein Manager je Fenster holen. */
export const ZUGAENGE_MAX = 4;

/** Marktliste: So viele Spieler je Position sieht jeder Manager mindestens. */
const LISTE = { T: 2, A: 4, M: 4, S: 4 };
/** Wer zum Verein passt, gemessen am Schnitt der besten Elf. Stars gehen nicht in die 3. Liga. */
const SCHWAECHER = 1,
  STAERKER = 1.4;
/** Anteil der Spieler, die aus dem Ausland kommen, und der Liste, die jede Woche wechselt. */
const AUSLAND = 0.35,
  WECHSEL = 0.5;
/** Forderung im Verhältnis zum Marktwert und die unterste Grenze im Verhältnis zur Forderung.
    Zusammen mit dem Handgeld kostet ein Spieler fast immer mehr, als er wieder einbringt. */
const FORDERUNG = [1.05, 1.35],
  GRENZE = [0.88, 0.98];
const GEDULD = 3;
/** Gebote zur Wahl, Anteil an der Forderung. */
export const GEBOTE = { voll: 1, fair: 0.92, frech: 0.75 };
const HANDGELD = 0.1;
const DRUECKEN_MAX = 2,
  NACHLASS = 0.7;

/** Angebote für eigene Spieler, Anteil am Marktwert, und wie weit der Käufer noch höher geht. */
const ANGEBOT_LISTE = [0.72, 1],
  ANGEBOT_ANRUF = [1, 1.2],
  SPIELRAUM = 0.15;
const ANRUF = 0.3;
/** Wer ablösefrei gehen muss, bekommt so viele Wochengehälter. */
const ABFINDUNG_WOCHEN = 4;
/** Transfers der Computervereine je Marktwoche. */
const COMPUTERWECHSEL = 4;
const MELDUNGEN = 14;

const zwischen = ([a, b]) => a + zufall() * (b - a);

/* ---------- Fenster ---------- */

/** Offen in beiden Wochen der Vorbereitung, im Sommer wie im Winter. `letzterTag`: In Spielständen bis
    0.2.12.1, die beim Laden schon in der Rückrunde waren, läuft das alte Winterfenster noch zu Ende. */
export const marktOffen = (S) => !!S.vorb || (S.markt?.letzterTag ?? -1) === S.rd;

/** „Woche 1 von 2“ */
export const marktwoche = (S) => S.vorb || 2;

/** Kennung des Fensters, damit frisch Verpflichtete nicht sofort weiterverkauft werden. */
const fenster = (S) => S.season + (S.rd < SPIELTAGE / 2 ? "s" : "w");

export const zugaenge = (S, h) => (h.zug?.f === fenster(S) ? h.zug.n : 0);

/** Eigengewächse bleiben mindestens die erste Saison, sonst wäre die Jugend eine Gelddruckmaschine. */
export const inDerLehre = (S, p) => p.lehre === S.season;

export const istFrisch = (S, p) => p.seit === fenster(S) || inDerLehre(S, p);

const managerVon = (S, club) => S.hum.find((h) => h.club === club);

const verein = (S, h) => S.clubs[h.club];

/** Vereine, die der Computer führt, in den drei deutschen Ligen. */
const computervereine = (S) =>
  S.ligen
    .filter((l) => DEUTSCHE_LIGEN.includes(l.id))
    .flatMap((l) => l.cl)
    .filter((i) => !managerVon(S, i));

const auslandsvereine = (S) => S.ligen.filter((l) => !DEUTSCHE_LIGEN.includes(l.id)).flatMap((l) => l.cl);

function melde(S, text) {
  S.markt.meldungen = [text, ...S.markt.meldungen].slice(0, MELDUNGEN);
}

const mark = (v) => v.toLocaleString("de") + " T";

/* ---------- Marktliste ---------- */

/** Der Spieler hinter einem Eintrag, undefined wenn er nicht mehr zu haben ist. */
export function spielerAufListe(S, e) {
  if (e.p) return e.p;
  return managerVon(S, e.club) ? undefined : spielerVon(S.clubs[e.club], e.id);
}

const passtZum = (c, p) => {
  const s = p.s - vereinsstaerke(c);
  return s >= -SCHWAECHER && s <= STAERKER && !kenntNamen(c, p);
};

/** Was ein Manager auf der Marktliste sieht: { e, p }. Laufende Verhandlungen bleiben sichtbar. */
export const angebotFuer = (S, h) =>
  S.markt.liste
    .map((e) => ({ e, p: spielerAufListe(S, e) }))
    .filter(({ e, p }) => p && (passtZum(verein(S, h), p) || h.verh?.[e.nr]));

/** Setzt einen Spieler der gewünschten Stärke auf die Liste, aus Deutschland oder dem Ausland. */
function setzeAufListe(S, c, pos) {
  const ziel = begrenze(vereinsstaerke(c) - 0.7 + zufall() * 1.9, 1.5, 9.8),
    schon = new Set(S.markt.liste.map((e) => e.id).filter(Boolean));
  let e = null;
  if (zufall() >= AUSLAND) {
    const wahl = computervereine(S).flatMap((club) =>
      S.clubs[club].pl
        .filter(
          (p) =>
            p.pos === pos &&
            Math.abs(p.s - ziel) < 0.3 &&
            !p.inj &&
            p.age < 35 &&
            !istFrisch(S, p) &&
            !schon.has(p.id) &&
            passtZum(c, p),
        )
        .map((p) => ({ club, id: p.id })),
    );
    if (wahl.length) e = waehle(wahl);
  }
  if (!e) {
    const nah = (i) => Math.abs(S.clubs[i].base - ziel),
      club = waehle(
        mische(auslandsvereine(S))
          .sort((a, b) => nah(a) - nah(b))
          .slice(0, 25),
      ),
      p = neuerSpieler(pos, 5, zufallszahl(19, 32), NAMEN_EUROPA[ligadaten(ligaVon(S, club).id).land], [
        ...c.pl,
        ...S.markt.liste.map((x) => x.p).filter(Boolean),
      ], S.clubs[club].base);
    p.s = +ziel.toFixed(1);
    werteVon(p);
    e = { club, id: p.id, p };
  }
  const p = spielerAufListe(S, e),
    forderung = rundeBetrag(marktwert(p) * zwischen(FORDERUNG));
  S.markt.liste.push({
    ...e,
    nr: S.markt.nr++,
    forderung,
    grenze: rundeBetrag(forderung * zwischen(GRENZE)),
    grund: zufallszahl(0, TRANSFERS.gruende.length - 1),
    berater: zufallszahl(0, TRANSFERS.berater.length - 1),
  });
}

function fuelleListe(S) {
  for (const h of S.hum)
    for (const [pos, n] of Object.entries(LISTE)) {
      const da = angebotFuer(S, h).filter(({ p }) => p.pos === pos).length;
      for (let i = da; i < n; i++) setzeAufListe(S, verein(S, h), pos);
    }
}

/* ---------- Kaufen ---------- */

export const beraterVon = (e) => TRANSFERS.berater[e.berater];

/** Stand der Verhandlung: { stufe 1 Verein, 2 Berater, forderung, geduld, spruch, abloese, hand, aus } */
export const verhandlung = (h, e) =>
  h.verh?.[e.nr] || {
    stufe: 1,
    forderung: e.forderung,
    geduld: GEDULD,
    spruch: TRANSFERS.verkaeufer.auf[e.nr % TRANSFERS.verkaeufer.auf.length],
  };

const eintrag = (S, nr) => S.markt.liste.find((e) => e.nr === nr);

/** Warum gerade nicht gekauft werden kann, sonst "". */
export function kaufhindernis(S, h, p) {
  if (!marktOffen(S)) return "Das Transferfenster ist zu.";
  if (zugaenge(S, h) >= ZUGAENGE_MAX) return `Mehr als ${ZUGAENGE_MAX} Neue je Transferfenster erlaubt der Verband nicht.`;
  return zugangVerboten(verein(S, h), p);
}

export const gebotshoehe = (v, art) => rundeBetrag(v.forderung * GEBOTE[art]);

/** Erste Runde: mit dem Verein um die Ablöse feilschen. */
export function biete(S, h, nr, art) {
  const e = eintrag(S, nr),
    p = e && spielerAufListe(S, e);
  if (!p || kaufhindernis(S, h, p)) return;
  const v = verhandlung(h, e),
    gebot = gebotshoehe(v, art),
    t = TRANSFERS.verkaeufer;
  if (v.stufe !== 1 || v.aus || gebot > verein(S, h).cash) return;
  h.verh = { ...h.verh, [nr]: v };
  if (gebot >= e.grenze || art === "voll") {
    const b = beraterVon(e);
    Object.assign(v, {
      stufe: 2,
      abloese: gebot,
      hand: rundeBetrag(marktwert(p) * HANDGELD * b.faktor * (0.85 + zufall() * 0.3)),
      gedrueckt: 0,
      spruch: b.auf,
    });
    return;
  }
  v.geduld -= art === "frech" ? zufallszahl(1, GEDULD) : 1;
  if (v.geduld <= 0) Object.assign(v, { aus: true, spruch: waehle(t.aus) });
  else {
    v.forderung = Math.max(e.grenze, rundeBetrag(v.forderung - (v.forderung - e.grenze) * (0.3 + zufall() * 0.4)));
    v.spruch = waehle(art === "frech" ? t.frech : t.runter);
  }
}

/** Zweite Runde: das Handgeld des Beraters drücken. Das kann schiefgehen. */
export function drueckeHandgeld(S, h, nr) {
  const e = eintrag(S, nr),
    v = h.verh?.[nr];
  if (!e || !v || v.stufe !== 2 || v.aus || v.gedrueckt >= DRUECKEN_MAX) return;
  const b = beraterVon(e),
    w = zufall();
  v.gedrueckt++;
  if (w < b.platzt) Object.assign(v, { aus: true, spruch: b.aus });
  else if (w < b.platzt + (1 - b.platzt) * b.weich)
    Object.assign(v, { hand: rundeBetrag(v.hand * NACHLASS), spruch: b.ja });
  else v.spruch = b.nein;
}

export const drueckbar = (v) => v.gedrueckt < DRUECKEN_MAX;

/** Wenn ein Vereinsurgestein geht, trauern die Fans, egal wie gut es noch spielt. */
const FANTRAUER = 8;
const abschiedstext = (c, p) =>
  istUrgestein(p) ? ` Die Fans von ${c.s} trauern um ihr Vereinsurgestein.` : "";

/** Bester Spieler des Kaders? Darüber freuen oder ärgern sich die Fans. */
const istStar = (c, p) => c.pl.filter((q) => q !== p && q.s >= p.s).length < 3;

function begruesse(S, h, p) {
  const c = verein(S, h);
  if (istStar(c, p)) aendereStimmung(c, "fan", 3, `${p.n} ist da`);
  frischeIds(S);
  nimmAuf(c, p);
  p.seit = fenster(S);
  mischeKader(c, VERLUST_ZUGANG);
  h.zug = { f: fenster(S), n: zugaenge(S, h) + 1 };
  ergaenzeElf(c, naechstesKonto(S, h.club));
}

/** `nach` ist der neue Verein, leer bei einem Abgang ohne Ziel. */
function verabschiede(S, h, p, nach) {
  const c = verein(S, h);
  const trauer = trauereUmLiebling(c, p);
  h.news.push(...trauer);
  if (!trauer.length && istStar(c, p)) aendereStimmung(c, "fan", -4, `${p.n} ist weg`);
  if (istUrgestein(p)) aendereStimmung(c, "fan", -FANTRAUER, `${p.n} ist weg`);
  if (c.xi.includes(p.id)) mischeKader(c, VERLUST_STAMM);
  vergissSpieler(h, p.id);
  /* Alle anderen Angebote für ihn sind hinfällig */
  h.kauf = (h.kauf || []).filter((a) => a.id !== p.id);
  S.markt.gebote = S.markt.gebote.filter((g) => g.id !== p.id || g.club !== h.club);
  lasseToreDa(S, h.club, p, nach);
  entferne(c, p);
  ergaenzeElf(c, naechstesKonto(S, h.club));
}

/** Handgeld zahlen, unterschreiben, fertig. */
export function unterschreibe(S, h, nr) {
  const e = eintrag(S, nr),
    v = h.verh?.[nr],
    p = e && spielerAufListe(S, e);
  if (!p || !v || v.stufe !== 2 || v.aus || kaufhindernis(S, h, p)) return false;
  const c = verein(S, h),
    preis = v.abloese + v.hand,
    alt = S.clubs[e.club];
  if (c.cash < preis) return false;
  const abschied = abschiedstext(alt, p);
  buche(S, h, "kauf", -preis);
  S.markt.liste = S.markt.liste.filter((x) => x !== e);
  for (const q of S.hum) if (q.verh) delete q.verh[nr];
  if (!e.p) {
    if (istUrgestein(p)) aendereStimmung(alt, "fan", -FANTRAUER);
    lasseToreDa(S, e.club, p, h.club);
    entferne(alt, p);
    frischeIds(S);
    besorgeErsatz(alt, p);
  }
  begruesse(S, h, p);
  const text = `${p.n} (${p.age}) wechselt für ${mark(v.abloese)} von ${alt.s} zu ${c.s}.${abschied}`;
  melde(S, text);
  for (const q of S.hum) if (q !== h) q.news.push(text);
  return true;
}

/* ---------- Verkaufen an Computervereine ---------- */

/** Ein Verein, der den Spieler brauchen kann, oder null. */
function interessent(S, p) {
  const daheim = computervereine(S).filter((i) => {
    const c = S.clubs[i],
      q = schwaechster(c, p.pos);
    return Math.abs(vereinsstaerke(c) - p.s) <= 1 && q.s + 0.3 < p.s && !kenntNamen(c, p, q);
  });
  if (daheim.length && zufall() >= AUSLAND) return waehle(daheim);
  const ausland = auslandsvereine(S).filter((i) => Math.abs(S.clubs[i].base - p.s) <= 1.2);
  return waehle(ausland.length ? ausland : daheim) ?? null;
}

function neuesAngebot(S, h, p, spanne) {
  const club = interessent(S, p);
  if (club == null || (h.kauf || []).some((a) => a.id === p.id && a.club === club)) return;
  const betrag = rundeBetrag(marktwert(p) * zwischen(spanne));
  (h.kauf ??= []).push({
    nr: S.markt.nr++,
    id: p.id,
    club,
    betrag,
    max: rundeBetrag(betrag * (1 + zufall() * SPIELRAUM)),
    spruch: waehle(TRANSFERS.kaeufer.auf),
  });
}

/** Das Telefon klingelt höchstens einmal je Spieler und Woche. */
function frageHerum(S, h, p) {
  if (!marktOffen(S) || istFrisch(S, p) || p.gefragt === S.markt.woche) return;
  p.gefragt = S.markt.woche;
  for (const chance of p.age > 32 ? [0.4] : [0.75, 0.4]) if (zufall() < chance) neuesAngebot(S, h, p, ANGEBOT_LISTE);
}

/** Auf die Verkaufsliste oder wieder herunter. */
export function schalteVerkauf(S, h, id) {
  const p = spielerVon(verein(S, h), id);
  if (!p) return;
  if (p.vk) delete p.vk;
  else {
    p.vk = 1;
    frageHerum(S, h, p);
  }
}

/** Angebote mit Spieler: { a, p } */
export const angeboteAn = (S, h) =>
  (h.kauf || []).map((a) => ({ a, p: spielerVon(verein(S, h), a.id) })).filter(({ p }) => p);

export function lehneAb(h, nr) {
  h.kauf = (h.kauf || []).filter((a) => a.nr !== nr);
}

export const NACHFORDERN = 1.08;

/** Mehr verlangen: Der Käufer legt drauf, bleibt hart oder packt den Koffer wieder ein. */
export function verlangeMehr(S, h, nr) {
  const a = (h.kauf || []).find((x) => x.nr === nr),
    t = TRANSFERS.kaeufer;
  if (!a || a.fest || a.aus) return;
  const mehr = rundeBetrag(a.betrag * NACHFORDERN);
  if (mehr <= a.max) Object.assign(a, { betrag: mehr, spruch: waehle(t.mehr) });
  else if (zufall() < 0.4) Object.assign(a, { aus: true, spruch: t.aus });
  else Object.assign(a, { fest: true, spruch: waehle(t.fest) });
}

export function verkaufe(S, h, nr) {
  const a = (h.kauf || []).find((x) => x.nr === nr),
    c = verein(S, h),
    p = a && spielerVon(c, a.id);
  if (!p || a.aus || !marktOffen(S) || istFrisch(S, p) || abgangVerboten(c, p)) return false;
  const neu = S.clubs[a.club],
    abschied = abschiedstext(c, p);
  verabschiede(S, h, p, a.club);
  buche(S, h, "verkauf", a.betrag);
  /* Deutsche Vereine sortieren dafür jemanden aus, im Ausland gibt es keine festen Kader */
  if (computervereine(S).includes(a.club)) {
    const q = neu.pl.find((x) => x.pos === p.pos && kenntNamen({ pl: [x] }, p)) || schwaechster(neu, p.pos);
    lasseToreDa(S, a.club, q);
    entferne(neu, q);
    frischeIds(S);
    nimmAuf(neu, p);
    p.seit = fenster(S);
    neu.xi = besteElf(neu);
  }
  const text = `${p.n} (${p.age}) wechselt für ${mark(a.betrag)} von ${c.s} zu ${neu.s}.${abschied}`;
  melde(S, text);
  for (const q of S.hum) if (q !== h) q.news.push(text);
  return true;
}

export const abfindungFuer = (p) => Math.max(5, Math.round(gehaltVon(p) * ABFINDUNG_WOCHEN));

/** Ablösefrei ziehen lassen: kostet eine Abfindung, spart das Gehalt. */
export function lasseZiehen(S, h, id) {
  const c = verein(S, h),
    p = spielerVon(c, id);
  if (!p || !marktOffen(S) || abgangVerboten(c, p)) return false;
  verabschiede(S, h, p);
  buche(S, h, "gehalt", -abfindungFuer(p));
  melde(S, `${p.n} (${p.age}) verlässt ${c.s} mit einem Blumenstrauß.${abschiedstext(c, p)}`);
  return true;
}

/* ---------- Handel unter Managern ----------
   Ein Gebot: { nr, id, club Verkäufer, von Käufer, betrag, dran }, `von` und `dran` sind Vereine.
   Wer dran ist, nimmt an, lehnt ab oder nennt einen anderen Betrag und gibt es zurück. */

const GRENZEN_GEBOT = [0.1, 4];

export const geboteFuer = (S, h) =>
  S.markt.gebote
    .filter((g) => g.club === h.club || g.von === h.club)
    .map((g) => ({
      g,
      p: spielerVon(S.clubs[g.club], g.id),
      kaeufer: managerVon(S, g.von),
      verkaeufer: managerVon(S, g.club),
    }))
    .filter((x) => x.p && x.kaeufer && x.verkaeufer);

/** Ein Schritt nach oben oder unten, vom Marktwert aus begrenzt. */
export function aendereGebot(p, betrag, richtung) {
  const [a, b] = GRENZEN_GEBOT.map((f) => rundeBetrag(marktwert(p) * f)),
    neu = rundeBetrag(betrag * (richtung > 0 ? 1.1 : 1 / 1.1));
  return begrenze(neu === betrag ? betrag + 5 * richtung : neu, a, b);
}

/** Warum dieser Handel nicht geht, sonst "". */
export function handelshindernis(S, kaeufer, verkaeufer, p) {
  if (inDerLehre(S, p)) return "Der kommt aus der eigenen Jugend und bleibt mindestens diese Saison.";
  if (istFrisch(S, p)) return "Er hat gerade erst unterschrieben und noch nicht ausgepackt.";
  return (
    abgangVerboten(verein(S, verkaeufer), p) ||
    (zugaenge(S, kaeufer) >= ZUGAENGE_MAX ? `Mehr als ${ZUGAENGE_MAX} Neue je Transferfenster gehen nicht.` : "") ||
    zugangVerboten(verein(S, kaeufer), p)
  );
}

export function bieteManager(S, h, club, id, betrag) {
  const v = managerVon(S, club),
    p = spielerVon(S.clubs[club], id);
  if (!v || v === h || !p || !marktOffen(S) || betrag > verein(S, h).cash || handelshindernis(S, h, v, p)) return;
  S.markt.gebote = S.markt.gebote.filter((g) => !(g.von === h.club && g.id === id && g.club === club));
  S.markt.gebote.push({ nr: S.markt.nr++, id, club, von: h.club, betrag, dran: club });
}

/** Gegenvorschlag: Der andere ist wieder am Zug. */
export function antworteMitBetrag(S, h, nr, betrag) {
  const g = S.markt.gebote.find((x) => x.nr === nr);
  if (!g || g.dran !== h.club || (g.von === h.club && betrag > verein(S, h).cash)) return;
  g.betrag = betrag;
  g.dran = g.dran === g.club ? g.von : g.club;
}

/** Ablehnen oder zurückziehen. */
export function beendeGebot(S, h, nr) {
  const g = S.markt.gebote.find((x) => x.nr === nr);
  if (!g || (g.club !== h.club && g.von !== h.club)) return;
  S.markt.gebote = S.markt.gebote.filter((x) => x !== g);
  const p = spielerVon(S.clubs[g.club], g.id),
    andere = managerVon(S, g.club === h.club ? g.von : g.club);
  if (p && andere) andere.news.push(`${h.n} winkt ab: Der Handel um ${p.n} ist geplatzt.`);
}

/** Annehmen. Liefert "" oder warum es nicht klappt. */
export function schlageEin(S, h, nr) {
  const x = geboteFuer(S, h).find((y) => y.g.nr === nr);
  if (!x || x.g.dran !== h.club) return "Das Gebot gibt es nicht mehr.";
  const { g, p, kaeufer, verkaeufer } = x,
    nein = handelshindernis(S, kaeufer, verkaeufer, p);
  if (nein) return nein;
  if (verein(S, kaeufer).cash < g.betrag) return `Der Scheck von ${kaeufer.n} ist nicht gedeckt.`;
  const abschied = abschiedstext(S.clubs[g.club], p);
  verabschiede(S, verkaeufer, p, kaeufer.club);
  buche(S, verkaeufer, "verkauf", g.betrag);
  buche(S, kaeufer, "kauf", -g.betrag);
  begruesse(S, kaeufer, p);
  const text = `${p.n} (${p.age}) wechselt für ${mark(g.betrag)} von ${S.clubs[g.club].s} zu ${S.clubs[g.von].s}.${abschied}`;
  melde(S, text);
  for (const q of S.hum) if (q !== h) q.news.push(text);
  return "";
}

/* ---------- Handel der Computervereine ---------- */

/** Ein starker Spieler geht zu einem besseren Verein, der gibt jemanden derselben Position ab.
    Vereinsurgesteine wechseln nicht zu einem besseren Verein.
    So bleiben Kadergröße und Gesamtstärke der Ligen gleich. */
function computerwechsel(S) {
  const vereine = computervereine(S),
    von = waehle(vereine),
    a = S.clubs[von],
    kandidaten = a.pl.filter((p) => !p.inj && p.age < 32 && !istFrisch(S, p) && !istUrgestein(p)).sort((x, y) => y.s - x.s),
    p = kandidaten[0];
  if (!p) return "";
  const ziele = vereine.filter((i) => {
    const b = S.clubs[i],
      q = schwaechster(b, p.pos),
      d = vereinsstaerke(b) - vereinsstaerke(a);
    return i !== von && d > 0.2 && d < 1.6 && q.s < p.s - 0.3 && !kenntNamen(b, p, q) && !kenntNamen(a, q, p);
  });
  if (!ziele.length) return "";
  const nach = waehle(ziele),
    b = S.clubs[nach],
    q = schwaechster(b, p.pos),
    betrag = rundeBetrag(marktwert(p) * zwischen(ANGEBOT_ANRUF));
  lasseToreDa(S, von, p, nach);
  lasseToreDa(S, nach, q, von);
  entferne(a, p);
  entferne(b, q);
  frischeIds(S);
  nimmAuf(b, p);
  nimmAuf(a, q);
  p.seit = q.seit = fenster(S);
  for (const c of [a, b]) c.xi = besteElf(c);
  const text = `${p.n} (${p.age}) wechselt für ${mark(betrag)} von ${a.s} zu ${b.s}. ${q.n} geht den umgekehrten Weg.`;
  melde(S, text);
  return text;
}

/* ---------- Woche für Woche ---------- */

/** Leerer Markt für neue und ältere Spielstände. */
export const neuerMarkt = () => ({ nr: 1, woche: 0, liste: [], gebote: [], meldungen: [] });

/** Nach jedem Liga-Spieltag und jeder Woche der Vorbereitung. `leise`: ältere Spielstände, dort
    wechselt beim Laden noch niemand den Verein. */
export function neueMarktwoche(S, leise = false) {
  S.markt ??= neuerMarkt();
  const m = S.markt,
    offen = marktOffen(S);
  if (m.letzterTag < S.rd || !S.rd) delete m.letzterTag;
  m.woche++;
  for (const h of S.hum) {
    h.verh = {};
    h.kauf = [];
  }
  /* Unter Managern gilt ein Gebot noch eine Woche länger, damit jeder antworten kann */
  m.gebote = m.gebote.filter((g) => offen || !g.nachfrist);
  if (!offen) {
    m.liste = [];
    for (const g of m.gebote) g.nachfrist = 1;
    return;
  }
  frischeIds(S);
  if (marktwoche(S) === 1) m.meldungen = [];
  if (!leise) {
    const texte = Array.from({ length: COMPUTERWECHSEL }, () => computerwechsel(S)).filter(Boolean);
    if (texte.length) for (const h of S.hum) h.news.push(texte[0]);
  }
  m.liste = m.liste.filter((e) => {
    const p = spielerAufListe(S, e);
    return p && !p.inj && marktwoche(S) > 1 && zufall() >= WECHSEL;
  });
  fuelleListe(S);
  for (const h of S.hum) {
    const c = verein(S, h);
    if (marktwoche(S) === 1)
      h.news.push(
        !S.rd
          ? "Der Transfermarkt ist offen. Zwei Wochen lang klingeln die Telefone."
          : "Winterpause: Der Transfermarkt ist zwei Wochen offen. Die Berater haben neue Mäntel.",
      );
    for (const p of c.pl) if (p.vk) frageHerum(S, h, p);
    if (zufall() < ANRUF) {
      const gefragt = c.pl.filter((p) => !p.vk && !p.inj && !istFrisch(S, p) && p.age < 33);
      if (gefragt.length)
        neuesAngebot(S, h, waehle([...gefragt].sort((a, b) => b.s - a.s).slice(0, 6)), ANGEBOT_ANRUF);
    }
    if (h.kauf.length)
      h.news.push("Auf dem Schreibtisch liegt ein Angebot für einen deiner Spieler. Es riecht nach Zigarre.");
  }
}

/** Nach einer Entlassung: Der alte Verein gehört wieder dem Computer, alle Gespräche enden. */
export function raeumeMarkt(S, h, alterVerein) {
  if (!S.markt) return;
  frischeIds(S);
  ordneKader(S, alterVerein);
  h.verh = {};
  h.kauf = [];
  delete h.zug;
  S.markt.gebote = S.markt.gebote.filter((g) => ![g.club, g.von].some((i) => i === alterVerein || i === h.club));
}
