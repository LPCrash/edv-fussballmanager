/* Finanzen: Trikotsponsor, Bandenwerbung, Fernsehgeld, laufende Kosten und die Saisonübersicht.
   Alle Beträge in Tausend Mark und für die 1. Liga; `geld` und `tv` in `ligen.json` rechnen sie um. */
import { BANDEN, POKALE, SPONSOREN } from "../datenbank/index.js";
import { kioskfaktor } from "./fans.js";
import { begrenze, mische, zufall } from "./helfer.js";
import { SPIELTAGE, ligadaten, ligaVon } from "./liga.js";
import { aendereStimmung, gehaelter } from "./verein.js";

const ANGEBOTE = 3;
/** Kein Angebot gleicht dem anderen: So weit schwanken die Beträge eines Vertrags. */
const SPANNE = 0.08;
/** Zur Rückrunde gelten neue Bandenverträge. */
export const rueckrundeBeginnt = (S) => S.rd === SPIELTAGE / 2;
export const halbserie = (S) => (S.rd < SPIELTAGE / 2 ? "Hinrunde" : "Rückrunde");

/** Bandenwerbung pro Heimspiel und Wirkung auf die Fans. „Volle Hütte“ zahlt nach Auslastung. */
const BANDE = { ort: { geld: 85, fan: 1 }, huette: { geld: 155, fan: 0 }, kleister: { geld: 135, fan: -2 } };
/** Fernsehgeld pro Spieltag: Sockel und Zuschlag für jeden Platz vor dem Letzten. */
const TV_SOCKEL = 40,
  TV_PLATZ = 4;
/** Mark, die jeder Zuschauer für Wurst, Bier und Schals ausgibt, je nach Laune der Fans. */
const KIOSK = 1,
  KIOSK_LAUNE = 2;
/** Ordner, Flutlicht und Rasen: Kosten pro Heimspiel je 1.000 Plätze. */
const BETRIEB = 5;
/** Prämie der Mannschaft für einen Ligasieg, Anteil an den Wochengehältern. */
const MANNSCHAFT = 0.35;

/** Posten der Saisonübersicht, Einnahmen vor Ausgaben. */
export const POSTEN = {
  eintritt: "Eintritt",
  tv: "Fernsehen",
  sponsor: "Trikotsponsor",
  bande: "Banden",
  kiosk: "Wurst, Bier, Schals",
  pokal: "Pokalprämien",
  verkauf: "Spielerverkäufe",
  kauf: "Spielerkäufe",
  gehalt: "Gehälter",
  praemie: "Siegprämien",
  personal: "Mitarbeiter",
  betrieb: "Stadionbetrieb",
  ausbau: "Stadionausbau",
  sonst: "Sonstiges",
};

const liga = (S, club) => ligadaten(ligaVon(S, club).id);

const runde5 = (v) => Math.round(v / 5) * 5;

/* ---------- Buchen ---------- */

/** Beginnt eine neue Saisonübersicht; `ab` ist der erste Spieltag, der darin steckt. */
export const neuesKassenbuch = (S) => ({ season: S.season, ab: S.rd + 1, posten: {} });

/** Jede Mark geht hier durch, sonst stimmt die Saisonübersicht nicht. */
export function buche(S, h, posten, betrag) {
  if (!betrag) return;
  S.clubs[h.club].cash += betrag;
  h.buch.posten[posten] = (h.buch.posten[posten] || 0) + betrag;
}

/** Bucht eine Abrechnung aus Zeilen `[Text, Betrag, Posten]`. */
export function bucheAbrechnung(S, h, zeilen) {
  for (const [, betrag, posten] of zeilen) buche(S, h, posten, betrag);
  h.bill = zeilen;
}

/* ---------- Firmen ---------- */

/** Zieht Firmen, die lange keiner gesehen hat. `S.firmen` gilt für alle Manager gemeinsam. */
function zieheFirmen(S, vorrat, n) {
  S.firmen ??= [];
  const alt = (f) => S.firmen.indexOf(f),
    wahl = mische(vorrat)
      .sort((a, b) => alt(a) - alt(b))
      .slice(0, n);
  S.firmen = [...S.firmen.filter((f) => !wahl.includes(f)), ...wahl];
  return wahl;
}

const firmennamen = (peinlich) =>
  SPONSOREN.firmen.filter((f) => !!f.peinlich === peinlich).map((f) => f.name);

/* ---------- Trikotsponsor ---------- */

/** Ein Vertrag mit fertigen Beträgen. Er steht so im Spielstand und ändert sich nicht mehr. */
function vertrag(S, club, art, name, faktor) {
  const { geld } = liga(S, club),
    rest = (SPIELTAGE - S.rd) / SPIELTAGE,
    v = { name, art };
  for (const [k, w] of Object.entries(SPONSOREN.vertraege[art].werte))
    v[k] =
      k === "fan"
        ? w
        : Math.max(5, runde5(w * geld * faktor * (k === "sofort" || k === "ziel" ? rest : 1)));
  return v;
}

/** Drei Firmen mit drei verschiedenen Vertragsarten, die sonst keinem Manager vorliegen. */
function sponsorenangebote(S, club) {
  return mische(Object.keys(SPONSOREN.vertraege))
    .slice(0, ANGEBOTE)
    .map((art) =>
      vertrag(
        S,
        club,
        art,
        zieheFirmen(S, firmennamen(art === "peinlich"), 1)[0],
        1 - SPANNE + zufall() * 2 * SPANNE,
      ),
    );
}

export const vertragstext = (v) =>
  SPONSOREN.vertraege[v.art].text.replace(/{(\w+)}/g, (_, k) => v[k].toLocaleString("de"));

export const firmenspruch = (v) => SPONSOREN.firmen.find((f) => f.name === v.name)?.spruch ?? "";

export function waehleSponsor(S, h, nr) {
  const c = S.clubs[h.club],
    v = h.angebote?.[nr];
  if (c.sp || !v) return;
  c.sp = v;
  delete h.angebote;
  buche(S, h, "sponsor", v.sofort);
}

/** Was der Sponsor für einen Spieltag überweist. */
const sponsorengeld = (sp, tore, sieg, fan) =>
  sp.woche + (sieg ? sp.sieg || 0 : 0) + tore * (sp.tor || 0) + Math.round(((sp.kurve || 0) * fan) / 100);

/* ---------- Bandenwerbung ---------- */

const bandenangebote = (S) => {
  const arten = Object.keys(BANDEN.arten),
    namen = zieheFirmen(S, BANDEN.firmen, 2 * arten.length);
  return Object.fromEntries(arten.map((k, i) => [k, namen.slice(2 * i, 2 * i + 2)]));
};

export const bandengeld = (S, club, art, auslastung = 1) =>
  Math.round(runde5(BANDE[art].geld * liga(S, club).geld) * (art === "huette" ? auslastung ** 2 : 1));

export function waehleBande(S, h, art) {
  const c = S.clubs[h.club];
  if (c.bande || !h.banden?.[art]) return;
  c.bande = { art, namen: h.banden[art] };
  delete h.banden;
}

/** Zur Rückrunde sind die Banden wieder frei. */
export function neueBandenrunde(S, h) {
  delete S.clubs[h.club].bande;
  h.banden = bandenangebote(S);
}

/** Neuer Verein oder neue Saison: Alle Verträge sind offen. */
export function neueVertraege(S, h) {
  S.clubs[h.club].sp = null;
  h.angebote = sponsorenangebote(S, h.club);
  neueBandenrunde(S, h);
}

/* ---------- Fernsehen und Abrechnung ---------- */

export const fernsehgeld = (S, club, platz) =>
  Math.round((TV_SOCKEL + TV_PLATZ * (ligaVon(S, club).cl.length - platz)) * liga(S, club).tv);

/** Fernsehgeld für einen Pokalabend, mit jeder Runde mehr. */
export const pokalfernsehgeld = (k, runde) => POKALE[k].tv[0] + POKALE[k].tv[1] * runde;

const kioskgeld = (c, zuschauer) =>
  Math.round((zuschauer * (KIOSK + (KIOSK_LAUNE * c.fan) / 100) * kioskfaktor(c)) / 1000);

/** Heimspiel: Eintritt, Banden und Kiosk gegen Stadionbetrieb. */
export function heimspielzeilen(S, h, zuschauer) {
  const c = S.clubs[h.club];
  /* Wer nichts aussucht, bekommt die Bäckerei von nebenan */
  waehleBande(S, h, "ort");
  const { art } = c.bande,
    zeilen = [
      [zuschauer.toLocaleString("de") + " Zuschauer", Math.round((zuschauer * c.price) / 1000), "eintritt"],
      ["Bandenwerbung", bandengeld(S, h.club, art, begrenze(zuschauer / c.cap, 0, 1)), "bande"],
      [POSTEN.kiosk, kioskgeld(c, zuschauer), "kiosk"],
      [POSTEN.betrieb, -betriebskosten(c), "betrieb"],
    ];
  aendereStimmung(c, "fan", BANDE[art].fan, "Werbebanden");
  return zeilen;
}

export const betriebskosten = (c) => Math.round((c.cap * BETRIEB) / 1000);

/** Jeder Ligaspieltag: Fernsehen und Sponsor gegen Gehälter und Prämien. */
export function spieltagszeilen(S, h, { platz, tore, sieg, zielErreicht }) {
  const c = S.clubs[h.club],
    /* Spielstände ohne gewählten Sponsor: Der Vorstand unterschreibt */
    sp = c.sp || (waehleSponsor(S, h, 0), c.sp),
    zeilen = [
      ["Fernsehen, Platz " + platz, fernsehgeld(S, h.club, platz), "tv"],
      ["Sponsor " + sp.name, sponsorengeld(sp, tore, sieg, c.fan), "sponsor"],
    ];
  if (sp.fan) aendereStimmung(c, "fan", sp.fan, "Trikotsponsor");
  if (sp.ziel && S.rd === SPIELTAGE - 1 && zielErreicht)
    zeilen.push(["Erfolgsprämie vom Sponsor", sp.ziel, "sponsor"]);
  zeilen.push([POSTEN.gehalt, -gehaelter(c), "gehalt"]);
  if (sieg) zeilen.push(["Siegprämie fürs Team", -Math.round(gehaelter(c) * MANNSCHAFT), "praemie"]);
  return zeilen;
}

/* ---------- Ältere Spielstände ---------- */

/** Vor Version 8 war der Sponsor eine Nummer. Laufende Verträge gelten mit alten Beträgen weiter. */
export function uebernimmVertraege(S) {
  const alt = [
    { name: "Möbel Wackel", art: "fest", woche: 110 },
    { name: "Prösterchen Pils", art: "sieg", woche: 60, sieg: 130 },
    { name: "Kleingedruckt Versicherung", art: "sofort", woche: 45, sofort: 1900 },
  ];
  for (const c of S.clubs) {
    if (typeof c.sp !== "number") continue;
    const i = S.clubs.indexOf(c),
      v = alt[c.sp] || alt[0],
      { geld = 1 } = ligadaten(ligaVon(S, i)?.id) || {};
    c.sp = { ...v };
    for (const k of ["woche", "sieg", "sofort"]) if (v[k]) c.sp[k] = runde5(v[k] * geld);
  }
  for (const h of S.hum) {
    h.buch = neuesKassenbuch(S);
    if (!S.clubs[h.club].sp) h.angebote = sponsorenangebote(S, h.club);
    neueBandenrunde(S, h);
  }
}
