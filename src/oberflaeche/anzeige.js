/* Entscheidet, welche Seite zu sehen ist */
import { aktuellerManager, aktuellerVerein, neueMarktseite, ordneTabellenseite, zeigeBereich, zustand } from "./zustand.js";
import { alsMark, app, fussleiste, PUNKT, reiter, sicher, spielstandwahl } from "./bausteine.js";
import { anpfiff, zeichneSpieltag } from "../bereiche/spieltag.js";
import { ansicht as buero, ansichtManager, ansichtPersonal, passeZeitungskopfAn } from "../bereiche/buero.js";
import { punkte } from "../bereiche/hinweise.js";
import { ansichtGeld, ansichtStadion } from "../bereiche/verein.js";
import { ansicht as markt } from "../bereiche/markt.js";
import { ansicht as start } from "../bereiche/start.js";
import { ansicht as tabelle } from "../bereiche/tabelle.js";
import { ansichtAufstellung, ansichtTaktik, ansichtTraining } from "../bereiche/team.js";
import { ansichtEndspiele, ansichtErgebnis, ansichtTestspiele } from "../bereiche/saison.js";
import { ansichtSaisonende } from "../bereiche/saisonende.js";
import { zeigeFeier } from "../bereiche/siegerehrung.js";
import { POKALE } from "../datenbank/index.js";
import { ansicht as auslosung } from "../bereiche/auslosung.js";
import { SPIELTAGE } from "../kern/liga.js";
import { raeumeEreignis } from "../kern/ereignisse.js";
import { heute } from "../kern/kalender.js";
import { planeGegner } from "../kern/beobachtung.js";
import { hatMontag, istDeutschePokalwoche, istFinalwoche, istImPokal, naechsterDran, offeneAuslosungen, vorErsterAuslosung } from "../kern/europa.js";
import { waehleSponsor } from "../kern/finanzen.js";
import { trainiereJetzt } from "../kern/training.js";
import { WOCHEN, istWinter, spieleVorbereitungswoche } from "../kern/vorbereitung.js";
import { maleTitelbild } from "./titelbild.js";

/** Die Reiter der Woche mit ihren Unterreitern als [Name, Ansicht]. Ein Bereich beginnt mit dem ersten, oder was `start`
    sagt. Ein neuer Unterreiter braucht nur eine Zeile hier. „Stats“ zeichnet seine eigenen. */
export const BEREICHE = {
  buero: { titel: "Büro", teile: { woche: ["Diese Woche", buero], personal: ["Personal", ansichtPersonal], manager: ["Manager", ansichtManager] } },
  team: {
    titel: "Team",
    teile: { training: ["Training", ansichtTraining], aufstellung: ["Aufstellung", ansichtAufstellung], taktik: ["Taktik", ansichtTaktik] },
    start: () => (aktuellerManager().trainiert ? "aufstellung" : "training"),
  },
  markt: { titel: "Markt", ansicht: markt },
  verein: { titel: "Verein", teile: { geld: ["Geld", ansichtGeld], stadion: ["Stadion", ansichtStadion] } },
  tab: { titel: "Stats", ansicht: () => tabelle("spiele") },
};

/** Der offene Unterreiter, leer bei Bereichen ohne. */
function offenerTeil() {
  const { teile, start } = BEREICHE[zustand.reiter];
  if (!teile) return "";
  return teile[zustand.unterreiter] ? zustand.unterreiter : (start?.() ?? Object.keys(teile)[0]);
}

/** Der offene Bereich, darüber seine Unterreiter. Die Punkte kommen zuletzt: Die Aufstellung füllt Lücken, wenn sie
    sich zeigt, danach gibt es dort nichts mehr zu entscheiden. */
function inhalt() {
  const r = zustand.reiter,
    { teile, ansicht } = BEREICHE[r];
  if (!teile) return ansicht();
  const t = offenerTeil(),
    seite = teile[t][1](),
    offen = punkte();
  return (
    reiter(
      "tab",
      `${r}/${t}`,
      Object.entries(teile).map(([k, [name]]) => [`${r}/${k}`, name, offen.has(`${r}/${k}`)]),
      "unter",
    ) + seite
  );
}

/** Welcher Tag für diesen Manager gerade ist. */
const heuteFuer = (h) => heute(zustand.spiel, WOCHEN, !!h.trainiert, istImPokal(zustand.spiel, h.club));

export function kopfzeile() {
  const h = aktuellerManager(),
    c = aktuellerVerein(),
    offen = punkte();
  return `<div class="head woche"><span><b class="y" style="font-weight:400">${sicher(h.n)}</b> · ${sicher(c.n)}</span><span class="c">${heuteFuer(h)}</span><span>Saison ${zustand.spiel.season} · ${zustand.spiel.vorb ? `${istWinter(zustand.spiel) ? "Winterpause" : "Vorbereitung"} ${zustand.spiel.vorb}/${WOCHEN}` : istImPokal(zustand.spiel, h.club) ? (istFinalwoche(zustand.spiel, h.club) ? "Finalwoche" : istDeutschePokalwoche(zustand.spiel) ? "Pokalwoche" : "Europawoche") : `Tag ${zustand.spiel.rd + 1}/${SPIELTAGE}`} · <button data-a="tab" data-v="verein/geld" class="konto ${c.cash < 0 ? "r" : "g"}" aria-label="Kontostand, zum Geld">${alsMark(c.cash)}</button></span></div>
 <div class="tabs" role="tablist">${Object.entries(BEREICHE)
   .map(
     ([k, { titel: n }]) =>
       `<button role="tab" data-a="tab" data-v="${k}" aria-selected="${zustand.reiter === k}">${n}${offen.has(k) ? PUNKT : ""}</button>`,
   )
   .join("")}</div>`;
}

export function ansichtUebergabe() {
  return `<div class="box" style="margin-top:20vh;text-align:center"><h1>${sicher(aktuellerManager().n)} ist dran</h1><p class="c">${heuteFuer(aktuellerManager())}</p><p style="margin:10px 0 16px">${sicher(aktuellerVerein().n)}. Alle anderen schauen bitte unauffällig weg.</p><button class="go" data-a="ready" style="width:100%">Büro aufschließen</button></div><div class="box" style="text-align:center">${spielstandwahl()}</div>`;
}

/** Der Knopf unten. Montag: Trainieren, dann der nächste Manager. Beim letzten heißt er „Woche starten“. Spieltag: über die Aufstellung zum Spiel oder zum nächsten
    Manager. Vorbereitung: „Woche starten“ führt von jeder Seite zum Testspiel, vorher kommen die anderen Manager dran. */
function weiterknopf() {
  const S = zustand.spiel,
    danach = naechsterDran(S, S.turn + 1),
    wo = `${zustand.reiter}/${offenerTeil()}`,
    weiter = (i) => `Fertig, weiter an ${sicher(S.hum[i].n)}`,
    hin = (ziel, name) => `<button class="go" data-a="tab" data-v="${ziel}">${name}</button>`;
  if (!S.vorb && !aktuellerManager().trainiert) {
    const montag = S.hum.findIndex((h, i) => i !== S.turn && hatMontag(S, h));
    return `<button class="go" data-a="trainieren">${montag < 0 ? "Woche starten" : weiter(montag)}</button>`;
  }
  if (!S.vorb && !["team/aufstellung", "team/taktik"].includes(wo)) return hin("team/aufstellung", "Zur Aufstellung");
  const ziel = S.vorb
    ? "Woche starten"
    : !S.europawoche
      ? "Zum Spieltag"
      : istFinalwoche(S, aktuellerManager().club)
        ? "Zum Endspiel"
        : istDeutschePokalwoche(S)
          ? `Zum ${POKALE.P.name}`
          : "Zum Europapokal";
  return `<button class="go" data-a="done">${danach < 0 ? ziel : weiter(danach)}</button>`;
}

export function zeichne(keep) {
  const y = scrollY;
  let h;
  if (!zustand.spiel) h = start();
  else if (zustand.partie) return zeichneSpieltag();
  else if (zustand.spiel.feiern?.length) h = zeigeFeier();
  else if (zustand.spiel.phase === "result") h = ansichtErgebnis();
  else if (zustand.spiel.phase === "finals") h = ansichtEndspiele();
  else if (zustand.spiel.phase === "test") h = ansichtTestspiele();
  else if (zustand.spiel.phase === "end") h = ansichtSaisonende();
  else if (!vorErsterAuslosung(zustand.spiel) && offeneAuslosungen(zustand.spiel).length) h = auslosung();
  else if (zustand.spiel.hum.length > 1 && !zustand.bereit) h = ansichtUebergabe();
  else {
    /* Spielstände von früher kennen ihren nächsten Gegner noch nicht */
    planeGegner(zustand.spiel);
    /* Erst der Inhalt, sonst stehen oben Punkte von gestern */
    const seite = inhalt();
    h = kopfzeile() + seite + fussleiste(weiterknopf());
  }
  app.innerHTML = h;
  maleTitelbild();
  passeZeitungskopfAn();
  scrollTo(0, keep ? y : 0);
}

/** Hält das angetippte Spiel unter „Stats“ nach dem Zeichnen genau an seiner Stelle `oben`, auch wenn darüber ein
    anderes zugeklappt ist. Es rückt auch dann nicht hoch, wenn die Einzelheiten unten hinausragen: Das wirkt am
    Handy wie ein Sprung. */
export function haltSpielImBlick(name, oben) {
  const knopf = app.querySelector(`[data-a="spieldetails"][data-v="${name}"]`);
  if (knopf) scrollBy(0, knopf.getBoundingClientRect().top - oben);
}

/** Ist die lange Spielerliste zu, steht das Einzeltraining sonst oberhalb des Bildschirms. */
export function zeigeEinzeltraining() {
  const oben = app.querySelector('[data-a="einzel"]')?.getBoundingClientRect().top;
  if (oben < 0) scrollBy(0, oben - 12);
}

/** Der nächste Manager findet alles zugeklappt vor und wird erst aufgerufen. */
function raeumeTisch() {
  neueMarktseite();
  Object.assign(zustand, {
    markiert: null,
    standard: null,
    einzel: null,
    posten: null,
    laune: null,
    schrank: false,
    hilfe: false,
    befinden: false,
    bereit: false,
  });
  zeigeBereich("buero");
}

export const aktionen = {
  tab(v) {
    zeigeBereich(...v.split("/"));
    zustand.hilfe = false;
    ordneTabellenseite();
    neueMarktseite();
    zustand.markiert = null;
    zustand.standard = null;
    zustand.einzel = null;
  },
  ready() {
    zustand.bereit = true;
    zeigeBereich("buero");
  },
  trainieren() {
    const S = zustand.spiel,
      vorher = S.turn;
    trainiereJetzt(S, aktuellerManager());
    raeumeEreignis(aktuellerManager());
    S.turn = naechsterDran(S, 0);
    if (S.turn !== vorher) raeumeTisch();
    else aktionen.tab("buero");
  },
  done() {
    raeumeEreignis(aktuellerManager());
    /* Wer keinen Sponsor aussucht, bekommt den ersten */
    waehleSponsor(zustand.spiel, aktuellerManager(), 0);
    raeumeTisch();
    const danach = naechsterDran(zustand.spiel, zustand.spiel.turn + 1);
    if (danach < 0) return zustand.spiel.vorb ? spieleVorbereitungswoche(zustand.spiel) : anpfiff();
    zustand.spiel.turn = danach;
  },
};
