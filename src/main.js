/* Start des Spiels: Klicks und Eingaben annehmen, erste Seite zeichnen */
import { $, app } from "./oberflaeche/bausteine.js";
import { aktionen as anzeige, zeichne } from "./oberflaeche/anzeige.js";
import { aktuellerVerein, speicher, zustand } from "./oberflaeche/zustand.js";
import { aktualisiereSpielstand } from "./kern/liga.js";
import { aktionen as buero } from "./bereiche/buero.js";
import { aktionen as geld } from "./bereiche/geld.js";
import { aktionen as markt } from "./bereiche/markt.js";
import { aktionen as saison } from "./bereiche/saison.js";
import { aktionen as spieltag } from "./bereiche/spieltag.js";
import { aktionen as start } from "./bereiche/start.js";
import { aktionen as tabelle } from "./bereiche/tabelle.js";
import { aktionen as team } from "./bereiche/team.js";

/** Jeder Knopf trägt data-a="name" und ruft damit die gleichnamige Aktion auf. */
const AKTIONEN = { ...anzeige, ...start, ...buero, ...team, ...geld, ...markt, ...tabelle, ...spieltag, ...saison };

/** Nach diesen Aktionen bleibt die Seite an ihrer Scrollposition. */
const OHNE_SPRUNG = [
  "num",
  "start",
  "sumb",
  "sfrag",
  "szu",
  "sname",
  "sweg",
  "spon",
  "bande",
  "ev",
  "train",
  "form",
  "aus",
  "ein",
  "sw",
  "auto",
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
];

app.addEventListener("click", (e) => {
  const knopf = e.target.closest("[data-a]");
  if (!knopf || knopf.disabled) return;
  const a = knopf.dataset.a;
  AKTIONEN[a](knopf.dataset.v);
  if (zustand.spiel && !zustand.partie) speicher.set();
  zeichne(OHNE_SPRUNG.includes(a) && !(a === "start" && zustand.spiel));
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

speicher.liesAlle();

/* Nur im Claude-Artefakt vorhanden: Stand beim Aktualisieren der Seite behalten */
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({
  platz: zustand.platz,
  S: zustand.partie ? speicher.get() : zustand.spiel,
  setup: zustand.einrichtung,
  tab: zustand.reiter,
  ready: zustand.partie ? false : zustand.bereit,
}));
const starte = (d) => {
  if (d && d.setup) {
    zustand.einrichtung = d.setup;
    zustand.spiel = aktualisiereSpielstand(d.S) || null;
    zustand.platz = d.platz || 0;
    zustand.reiter = d.tab || "buero";
    zustand.bereit = !!d.ready;
  }
  zeichne();
};
if (hot?.ready) hot.ready(starte);
else starte(hot?.data);
