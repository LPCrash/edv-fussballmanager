/* Start des Spiels: Klicks und Eingaben annehmen, erste Seite zeichnen */
import { $, app } from "./oberflaeche/bausteine.js";
import { BEREICHE, aktionen as anzeige, haltSpielImBlick, zeigeEinzeltraining, zeichne } from "./oberflaeche/anzeige.js";
import { aktuellerVerein, fuerSpeicher, setzeSpiel, speicher, zeigeBereich, zustand } from "./oberflaeche/zustand.js";
import { aktualisiereSpielstand } from "./kern/liga.js";
import { aktionen as auslosung } from "./bereiche/auslosung.js";
import { aktionen as buero, passeZeitungskopfAn } from "./bereiche/buero.js";
import { aktionen as markt } from "./bereiche/markt.js";
import { aktionen as saison } from "./bereiche/saison.js";
import { aktionen as saisonende } from "./bereiche/saisonende.js";
import { aktionen as spieltag } from "./bereiche/spieltag.js";
import { aktionen as standards } from "./oberflaeche/standards.js";
import { aktionen as start, chefzeile } from "./bereiche/start.js";
import { aktionen as tabelle } from "./bereiche/tabelle.js";
import { aktionen as team } from "./bereiche/team.js";
import { aktionen as verein } from "./bereiche/verein.js";

/** Jeder Knopf trägt data-a="name" und ruft damit die gleichnamige Aktion auf. */
const AKTIONEN = { ...anzeige, ...start, ...auslosung, ...buero, ...team, ...standards, ...verein, ...markt, ...tabelle, ...spieltag, ...saison, ...saisonende };

/** Nach diesen Aktionen bleibt die Seite an ihrer Scrollposition. */
const OHNE_SPRUNG = [
  "num",
  "startfarbe",
  "farbe",
  "bankseite",
  "spielplan",
  "spieldetails",
  "start",
  "sumb",
  "sfrag",
  "szu",
  "sname",
  "sweg",
  "sdatei",
  "spon",
  "geraeumt",
  "bande",
  "ev",
  "chef",
  "train",
  "int",
  "einzel",
  "einzelwer",
  "einzelwert",
  "lager",
  "lagerpunkt",
  "schrank",
  "form",
  "aus",
  "ein",
  "sw",
  "auto",
  "std",
  "stdwer",
  "stdauto",
  "pl",
  "bau",
  "wb",
  "gruppe",
  "teil",
  "saisonwahl",
  "tagwahl",
  "elfer",
  "hilfe",
  "runde",
  "posten",
  "laune",
  "befinden",
  "einstellen",
  "entlassen",
  "test",
  "jja",
  "jnein",
  "mpos",
  "mkollege",
  "moffen",
  "mgebot",
  "mhand",
  "mliste",
  "mfrei",
  "mmehr",
  "mnein",
  "mstufe",
  "mgegen",
  "mgegenab",
  "mende",
  "losziehen",
  "losweiter",
  "nebenan",
];

/** Nach einem Seitenwechsel liegt oft an derselben Stelle wieder ein Knopf. Ein doppelter Tipp würde sonst eine
    ganze Seite überspringen, etwa das Ergebnis des Testspiels vor der Auslosung. Zeit in Millisekunden,
    Abstand in Pixeln. */
const DOPPELTIPP = { zeit: 500, abstand: 40 };
let letzterWechsel = null;

const istDoppeltipp = (e) =>
  letzterWechsel &&
  e.timeStamp - letzterWechsel.zeit < DOPPELTIPP.zeit &&
  Math.hypot(e.clientX - letzterWechsel.x, e.clientY - letzterWechsel.y) < DOPPELTIPP.abstand;

app.addEventListener("click", (e) => {
  const knopf = e.target.closest("[data-a]");
  if (!knopf || knopf.disabled) return;
  const a = knopf.dataset.a;
  if (istDoppeltipp(e)) return;
  if (!OHNE_SPRUNG.includes(a)) letzterWechsel = { zeit: e.timeStamp, x: e.clientX, y: e.clientY };
  const oben = knopf.getBoundingClientRect().top;
  AKTIONEN[a](knopf.dataset.v);
  if (zustand.spiel) speicher.set();
  zeichne(OHNE_SPRUNG.includes(a) && !(a === "start" && zustand.spiel));
  if (a === "spieldetails") haltSpielImBlick(knopf.dataset.v, oben);
  if (a === "einzelwer") zeigeEinzeltraining();
  if (zustand.partie && ["bench", "back", "done"].includes(a)) scrollTo(0, 0);
});

app.addEventListener("input", (e) => {
  const feld = e.target,
    i = +feld.id.slice(2);
  if (feld.id === "price") {
    aktuellerVerein().price = +feld.value;
    $("#prv").textContent = feld.value + " Mark";
    speicher.set();
  } else if (feld.id === "stand") zustand.einrichtung.stand = feld.value;
  else if (feld.id === "umbau") zustand.umbau.name = feld.value;
  else if (feld.id.startsWith("nm")) zustand.einrichtung.names[i] = feld.value;
  else if (feld.id.startsWith("cl")) {
    zustand.einrichtung.cl[i] = +feld.value;
    $("#chef" + i).innerHTML = chefzeile(+feld.value);
    zustand.hinweis = $("#hinweis").textContent = "";
  }
});

/* Auswahllisten zum Blättern tragen data-wahl="name" statt data-a */
app.addEventListener("change", (e) => {
  const { wahl } = e.target.dataset;
  if (!wahl) return;
  AKTIONEN[wahl](e.target.value);
  zeichne(true);
});

/* Beim Neuladen, Schließen oder Wegwischen das laufende Spiel auf die Minute genau sichern. Nicht erst
   bei pagehide: Chrome findet sonst in der als Datei geöffneten Fassung nach dem Neuladen manchmal gar
   keinen Spielstand. Aus demselben Grund zählt visibilitychange nicht mehr, sobald beforeunload kam. */
let verlassen = 0;
addEventListener("beforeunload", () => {
  if (zustand.partie) speicher.set();
  verlassen = Date.now();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && zustand.partie && Date.now() - verlassen > 1000) speicher.set();
});

/* Dreht jemand das Handy oder kommt die Schrift erst nach der ersten Seite an, ändert sich die Breite */
addEventListener("resize", passeZeitungskopfAn);
document.fonts?.ready.then(passeZeitungskopfAn);

speicher.liesAlle();

/* Nur im Claude-Artefakt vorhanden: Stand beim Aktualisieren der Seite behalten */
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({
  platz: zustand.platz,
  S: fuerSpeicher(),
  setup: zustand.einrichtung,
  tab: zustand.reiter,
  teil: zustand.unterreiter,
  ready: zustand.partie ? false : zustand.bereit,
}));
const starte = (d) => {
  if (d && d.setup) {
    Object.assign(zustand.einrichtung, d.setup);
    setzeSpiel(aktualisiereSpielstand(d.S) || null);
    zustand.platz = d.platz || 0;
    zeigeBereich(BEREICHE[d.tab] ? d.tab : "buero", d.teil);
    zustand.bereit = !!d.ready;
  }
  zeichne();
};
if (hot?.ready) hot.ready(starte);
else starte(hot?.data);
