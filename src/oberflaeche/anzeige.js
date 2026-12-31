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
import { POKALE, TRAINING } from "../datenbank/index.js";
import { ansicht as auslosung } from "../bereiche/auslosung.js";
import { SPIELTAGE } from "../kern/liga.js";
import { heute } from "../kern/kalender.js";
import { planeGegner } from "../kern/beobachtung.js";
import { istDeutschePokalwoche, istFinalwoche, naechsterDran, offeneAuslosungen, vorErsterAuslosung } from "../kern/europa.js";
import { waehleSponsor } from "../kern/finanzen.js";
import { trainiereJetzt } from "../kern/training.js";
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

/** Der Knopf unten: erst trainieren, dann weiter zum nächsten Manager oder zum Spiel. In der Vorbereitung laufen
    Training und Testspiel zusammen beim Abschluss der Woche. */
function weiterknopf() {
  const S = zustand.spiel,
    danach = naechsterDran(S, S.turn + 1);
  if (!S.vorb && !aktuellerManager().trainiert)
    return `<button class="go" data-a="trainieren">Trainieren: ${TRAINING[aktuellerVerein().tr].name}</button>`;
  const ziel = S.vorb
    ? "Woche abschließen"
    : !S.europawoche
      ? "Zum Spieltag"
      : istFinalwoche(S, aktuellerManager().club)
        ? "Zum Endspiel"
        : istDeutschePokalwoche(S)
          ? `Zum ${POKALE.P.name}`
          : "Zum Europapokal";
  return `<button class="go" data-a="done">${danach < 0 ? ziel : "Fertig, weiter an " + sicher(S.hum[danach].n)}</button>`;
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
    h =
      kopfzeile() +
      BEREICHE[zustand.reiter].ansicht() +
      fussleiste(weiterknopf());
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
    /* Nach dem Neuladen geht es dort weiter, wo das Training aufgehört hat */
    zustand.reiter = aktuellerManager().trainiert ? "team" : "buero";
  },
  trainieren() {
    trainiereJetzt(zustand.spiel, aktuellerManager());
    aktionen.tab("team");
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
