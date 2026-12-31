/* Entscheidet, welche Seite zu sehen ist */
import { aktuellerManager, aktuellerVerein, neueMarktseite, ordneTabellenseite, zustand } from "./zustand.js";
import { alsMark, app, fussleiste, sicher, spielstandwahl } from "./bausteine.js";
import { anpfiff, zeichneSpieltag } from "../bereiche/spieltag.js";
import { ansicht as buero, passeZeitungskopfAn } from "../bereiche/buero.js";
import { ansicht as geld } from "../bereiche/geld.js";
import { ansicht as markt } from "../bereiche/markt.js";
import { ansicht as start } from "../bereiche/start.js";
import { ansicht as tabelle } from "../bereiche/tabelle.js";
import { ansicht as team } from "../bereiche/team.js";
import { ansichtEndspiele, ansichtErgebnis, ansichtTestspiele } from "../bereiche/saison.js";
import { ansichtSaisonende } from "../bereiche/saisonende.js";
import { zeigeFeier } from "../bereiche/siegerehrung.js";
import { POKALE } from "../datenbank/index.js";
import { ansicht as auslosung } from "../bereiche/auslosung.js";
import { SPIELTAGE } from "../kern/liga.js";
import { heute } from "../kern/kalender.js";
import { planeGegner } from "../kern/beobachtung.js";
import { istDeutschePokalwoche, istFinalwoche, naechsterDran, offeneAuslosungen, vorErsterAuslosung } from "../kern/europa.js";
import { waehleSponsor } from "../kern/finanzen.js";
import { WOCHEN, istWinter, spieleVorbereitungswoche } from "../kern/vorbereitung.js";
import { maleTitelbild } from "./titelbild.js";

/** Die Reiter der Woche. Ein neuer Bereich braucht nur eine Datei und eine Zeile hier. */
export const BEREICHE = {
  buero: { titel: "Büro", ansicht: buero },
  team: { titel: "Team", ansicht: team },
  markt: { titel: "Markt", ansicht: markt },
  geld: { titel: "Geld", ansicht: geld },
  tab: { titel: "Stats", ansicht: () => tabelle("spiele") },
};

export function kopfzeile() {
  const h = aktuellerManager(),
    c = aktuellerVerein();
  return `<div class="head woche"><span><b class="y" style="font-weight:400">${sicher(h.n)}</b> · ${sicher(c.n)}</span><span class="c">${heute(zustand.spiel, WOCHEN)}</span><span>Saison ${zustand.spiel.season} · ${zustand.spiel.vorb ? `${istWinter(zustand.spiel) ? "Winterpause" : "Vorbereitung"} ${zustand.spiel.vorb}/${WOCHEN}` : zustand.spiel.europawoche ? (istFinalwoche(zustand.spiel, h.club) ? "Finalwoche" : istDeutschePokalwoche(zustand.spiel) ? "Pokalwoche" : "Europawoche") : `Tag ${zustand.spiel.rd + 1}/${SPIELTAGE}`} · <span class="${c.cash < 0 ? "r" : "g"}">${alsMark(c.cash)}</span></span></div>
 <div class="tabs" role="tablist">${Object.entries(BEREICHE)
   .map(
     ([k, { titel: n }]) =>
       `<button role="tab" data-a="tab" data-v="${k}" aria-selected="${zustand.reiter === k}">${n}</button>`,
   )
   .join("")}</div>`;
}

export function ansichtUebergabe() {
  return `<div class="box" style="margin-top:20vh;text-align:center"><h1>${sicher(aktuellerManager().n)} ist dran</h1><p style="margin:10px 0 16px">${sicher(aktuellerVerein().n)}. Alle anderen schauen bitte unauffällig weg.</p><button class="go" data-a="ready" style="width:100%">Büro aufschließen</button></div><div class="box" style="text-align:center">${spielstandwahl()}</div>`;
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
    const danach = naechsterDran(zustand.spiel, zustand.spiel.turn + 1);
    h =
      kopfzeile() +
      BEREICHE[zustand.reiter].ansicht() +
      fussleiste(
        `<button class="go" data-a="done">${danach < 0 ? (zustand.spiel.vorb ? "Woche abschließen" : zustand.spiel.europawoche ? (istFinalwoche(zustand.spiel, aktuellerManager().club) ? "Zum Endspiel" : istDeutschePokalwoche(zustand.spiel) ? `Zum ${POKALE.P.name}` : "Zum Europapokal") : "Zum Spieltag") : "Fertig, weiter an " + sicher(zustand.spiel.hum[danach].n)}</button>`,
      );
  }
  app.innerHTML = h;
  maleTitelbild();
  passeZeitungskopfAn();
  scrollTo(0, keep ? y : 0);
}

/** Hält das angetippte Spiel unter „Stats“ nach dem Zeichnen an seiner Stelle `oben`, auch wenn darüber ein anderes
    zugeklappt ist. Passen seine Einzelheiten nicht mehr über die Fußleiste, rückt es so weit wie nötig hoch. */
export function haltSpielImBlick(name, oben) {
  const RAND = 8,
    knopf = app.querySelector(`[data-a="spieldetails"][data-v="${name}"]`);
  if (!knopf) return;
  const lage = knopf.getBoundingClientRect(),
    details = knopf.getAttribute("aria-expanded") === "true" ? knopf.nextElementSibling : knopf,
    ziel = Math.max(RAND, oben),
    ende = details.getBoundingClientRect().bottom - lage.top + ziel,
    zuTief = Math.max(0, ende + RAND - app.querySelector(".foot").getBoundingClientRect().top);
  scrollBy(0, lage.top - Math.max(RAND, ziel - zuTief));
}

export const aktionen = {
  tab(v) {
    zustand.reiter = v;
    zustand.hilfe = false;
    ordneTabellenseite();
    neueMarktseite();
    zustand.markiert = null;
    zustand.standard = null;
  },
  ready() {
    zustand.bereit = true;
    zustand.reiter = "buero";
  },
  done() {
    neueMarktseite();
    zustand.markiert = null;
    zustand.standard = null;
    zustand.posten = null;
    zustand.laune = null;
    zustand.schrank = false;
    zustand.hilfe = false;
    /* Wer keinen Sponsor aussucht, bekommt den ersten */
    waehleSponsor(zustand.spiel, aktuellerManager(), 0);
    zustand.bereit = false;
    zustand.reiter = "buero";
    const danach = naechsterDran(zustand.spiel, zustand.spiel.turn + 1);
    if (danach < 0) return zustand.spiel.vorb ? spieleVorbereitungswoche(zustand.spiel) : anpfiff();
    zustand.spiel.turn = danach;
  },
};
