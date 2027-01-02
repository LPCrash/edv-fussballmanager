/* Team: „Training“ mit den ausführlichen Berichten, „Aufstellung“ mit dem Spielsystem, „Taktik“ mit Standards und Scout */
import { EIGENSCHAFTEN, LAGER, TESTSPIELE, TRAINING } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import {
  aufstellungsliste,
  eingespieltzeile,
  hilfeknopf,
  scoutbericht,
  sicher,
  systemwahl,
  taktikwahl,
  tauschhinweis,
  tendenz,
  tippeSpielerAn,
  uebungsangabe,
} from "../oberflaeche/bausteine.js";
import { standardsImTeam } from "../oberflaeche/standards.js";
import { eingespieltheit } from "../kern/eingespieltheit.js";
import { naechstesKonto } from "../kern/europa.js";
import { aufzaehlung, befinden, physioBericht, trainingsbericht } from "../kern/kabine.js";
import { merkeSystemVor } from "../kern/bank.js";
import { aktionen as trainingsaktionen, UEBUNGEN, einzeltraining, intensitaetswahl, lagerwahl } from "./training.js";
import { mitarbeiterAuf } from "../kern/mitarbeiter.js";
import { besteElf, elfStaerke, ergaenzeElf, positionenIn } from "../kern/aufstellung.js";
import { wertnamen } from "../kern/werte.js";
import { faehrtInsLager, trainingDerWoche } from "../kern/trainingslager.js";
import { testgegner } from "../kern/vorbereitung.js";

/** Wer gesperrt ist, hängt vom Wettbewerb des nächsten Spiels ab. */
const konto = () => naechstesKonto(zustand.spiel, aktuellerManager().club);

/* ---------- Training ---------- */

/** In der Vorbereitung: Testgegner der Woche wählen. */
function testspielwahl() {
  const h = aktuellerManager();
  return `<div class="box"><h2>Testspiel der Woche</h2><div class="row">${Object.entries(TESTSPIELE.arten)
    .map(
      ([k, t]) =>
        `<button data-a="test" data-v="${k}" class="kachel ${h.test.wahl === k ? "on" : ""}">${t.name}<small>${sicher(testgegner(zustand.spiel, h, k)) || "Beine hoch"}</small></button>`,
    )
    .join("")}</div><p class="dim" style="margin-top:8px">${TESTSPIELE.arten[h.test.wahl].wirkung}.</p></div>`;
}

/** Wessen Fähigkeiten das gewählte Training verändert: Können aufbauen, Macken abgewöhnen. */
function geuebte(c, training) {
  const wer = c.pl.filter((p) => EIGENSCHAFTEN[p.t]?.training === training),
    liste = (l) =>
      l.map((p) => `<span class="fest">${sicher(p.n)}</span> (${EIGENSCHAFTEN[p.t].name}, ${uebungsangabe(p)})`).join(", "),
    macken = wer.filter((p) => EIGENSCHAFTEN[p.t].macke),
    koenner = wer.filter((p) => !macken.includes(p));
  return (
    (koenner.length ? `<p class="uebt"><span class="g">Wird besser:</span> ${liste(koenner)}</p>` : "") +
    (macken.length ? `<p class="uebt"><span class="y">Gewöhnt sich ab:</span> ${liste(macken)}</p>` : "")
  );
}

/** „Technik, beim Torwart Spieleröffnung“: woran ein Training arbeitet. */
function schult({ werte }) {
  if (!werte) return "";
  if (werte === "alle") return "von allem etwas";
  const [feld, tor] = ["M", "T"].map((pos) => wertnamen({ pos }).filter((k) => werte.includes(k)).map((k) => UEBUNGEN[k][0]));
  return [...feld, ...tor.map((n) => `beim Torwart ${n}`)].join(", ");
}

/** Erklärt alle Trainings. Welche Fähigkeiten dazugehören, kommt aus `eigenschaften.json`. */
function hilfeTraining() {
  const namen = (k, macke) =>
    Object.values(EIGENSCHAFTEN)
      .filter((e) => e.training === k && !!e.macke === macke)
      .map((e) => `<span class="fest">${e.name}</span>`)
      .join(", ");
  return `<div class="hilfe"><p>Du wählst ein Training für die ganze Woche, in Pokalwochen also für beide Spiele. Trainiert wird am Montag.</p><p>Was ein Spieler dabei lernt, behält er. Junge lernen schneller, Talente am schnellsten, und wer regelmäßig spielt, lernt mehr als einer, der nur zuschaut. Verletzte setzen aus. Torschuss, Zweikampf und Standards geben außerdem Schwung bis zum nächsten Ligaspiel.</p><p>Immer dasselbe wird irgendwann langweilig und bringt dann weniger.</p><p><span class="c">Intensität:</span> Locker schont die Beine, dafür bleibt weniger hängen. Hart bringt mehr, kostet aber Kraft, und es verletzt sich eher jemand. In Pokalwochen ist das besonders anstrengend.</p><p>Fährt die Mannschaft ins Trainingslager, ersetzt dessen Schwerpunkt das Training dieser Woche.</p><p class="c ueber">Die Trainings</p>${Object.entries(TRAINING)
    .map(([k, t]) => {
      const uebt = namen(k, false),
        ab = namen(k, true);
      return `<div class="erklaert"><p class="y">${t.name}</p><p>${t.erklaerung}</p>${schult(t) ? `<p class="dim"><span class="c">Schult:</span> ${schult(t)}</p>` : ""}${uebt ? `<p class="dim"><span class="g">Übt die Fähigkeit:</span> ${uebt}</p>` : ""}${ab ? `<p class="dim"><span class="y">Gewöhnt ab:</span> ${ab}</p>` : ""}</div>`;
    })
    .join("")}<p class="c ueber">Werte und Fähigkeiten</p><p>Technik, Zweikampf und die anderen Werte ergeben zusammen die Stärke eines Spielers. Was sie bedeuten, steht beim Einzeltraining hinter dem Fragezeichen.</p><p>Besondere Fähigkeiten wie „${EIGENSCHAFTEN.kopf.name}“ hat nicht jeder. Sie wachsen mit dem passenden Training, ohne lassen sie langsam nach. Mit etwas Glück lernt jemand eine neue.</p></div>`;
}

/** „3 müde, 1 verletzt, 2 außer Form“, ein Tipp zeigt die Namen. */
function mannschaftszeile(c) {
  const { muede, verletzt, ausserForm } = befinden(c),
    teile = [
      [muede, "müde", "Müde"],
      [verletzt, "verletzt", "Verletzt"],
      [ausserForm, "außer Form", "Außer Form"],
    ].filter(([l]) => l.length);
  if (!teile.length) return '<p class="g">Alle gesund, munter und in Form.</p>';
  return `<button data-a="befinden" aria-expanded="${zustand.befinden}" class="breit">${teile.map(([l, wort]) => `<span class="fest">${l.length} ${wort}</span>`).join(", ")}</button>${zustand.befinden ? `<div class="akte">${teile.map(([l, , titel]) => `<p><span class="y">${titel}:</span> ${sicher(aufzaehlung(l.map((p) => p.n)))}</p>`).join("")}</div>` : ""}`;
}

function trainingswahl(h, c) {
  const fest = !!h.trainiert,
    S = zustand.spiel;
  if (faehrtInsLager(S, h))
    return `<div class="box"><div class="blatt links"><h2>Training der Woche</h2>${hilfeknopf("training")}</div>${zustand.hilfe === "training" ? hilfeTraining() : ""}<p class="g">Diese Woche wird im Trainingslager geschwitzt.</p><p class="dim">Trainiert wird der Schwerpunkt: ${LAGER.punkte[h.lager.punkt].name}. Danach geht es zu Hause mit „${TRAINING[c.tr].name}“ weiter.</p>${geuebte(c, trainingDerWoche(S, h))}</div>`;
  return `<div class="box"><div class="blatt links"><h2>Training der Woche</h2>${hilfeknopf("training")}</div>${zustand.hilfe === "training" ? hilfeTraining() : ""}<div class="row">${Object.entries(TRAINING)
    .map(
      ([k, t]) =>
        `<button data-a="train" data-v="${k}" class="${c.tr === k ? "on" : ""}" style="flex:1 1 130px;padding-inline:4px" ${fest ? "disabled" : ""}>${t.name}</button>`,
    )
    .join("")}</div>${fest ? '<p class="g" style="margin-top:8px">Für diese Woche ist trainiert. Die Leibchen hängen schon auf der Leine.</p>' : ""}<p class="dim" style="margin-top:8px">${TRAINING[c.tr].wirkung}.</p>${intensitaetswahl(h, c)}${c.tr === "taktik" ? eingespieltzeile(c.tac.f, eingespieltheit(c)) : ""}${fest ? "" : geuebte(c, c.tr)}</div>`;
}

function berichtVomTraining(h) {
  const zeilen = trainingsbericht(zustand.spiel, h),
    co = mitarbeiterAuf(h, "co");
  if (!zeilen.length) return "";
  return `<div class="box"><h2>Bericht vom Training</h2><p class="dim">${co ? `Aufgeschrieben von ${sicher(co.name)}, Co-Trainer` : "Aufgeschrieben vom Zeugwart, auf der Rückseite einer Wäscheliste"}</p>${zeilen
    .map(({ titel, text, d }) => `<p>${titel ? `<span class="c">${titel}:</span> ` : ""}${sicher(text)}${d ? ` ${tendenz(d * 3)}` : ""}</p>`)
    .join("")}</div>`;
}

function berichtVomPhysio(h) {
  const { wer, zeilen } = physioBericht(zustand.spiel, h);
  return `<div class="box"><h2>Aus dem Wartezimmer</h2><p class="c">${sicher(wer)}${mitarbeiterAuf(h, "physio") ? ", Physio" : ""}</p>${zeilen.map((z) => `<p>${sicher(z)}</p>`).join("")}</div>`;
}

export function ansichtTraining() {
  const h = aktuellerManager(),
    c = aktuellerVerein();
  const wahl = `<div>${lagerwahl(zustand.spiel, h)}${zustand.spiel.vorb ? testspielwahl() : ""}${trainingswahl(h, c)}${einzeltraining(zustand.spiel, h, c)}</div>`,
    lage = `<div><div class="box"><h2>So steht es um die Mannschaft</h2>${mannschaftszeile(c)}</div>${berichtVomTraining(h)}${berichtVomPhysio(h)}</div>`;
  /* Ist trainiert, zählen die Berichte mehr als die Auswahl */
  return `<div class="cols">${h.trainiert ? lage + wahl : wahl + lage}</div>`;
}

/* ---------- Aufstellung und Taktik ---------- */

export function ansichtAufstellung() {
  const c = aktuellerVerein(),
    sl = positionenIn(c.tac.f);
  ergaenzeElf(c, konto());
  const bank = c.pl.filter((p) => !c.xi.includes(p.id));
  return `<div class="box"><h2>Spielsystem</h2><p>Und wie gut es sitzt</p>${systemwahl(c.tac.f, (f) => eingespieltheit(c, f))}<p class="dim erklaerung">Was nicht geübt wird, rostet ein.</p><button data-a="auto" style="width:100%">Beste Elf aufstellen (jetzt ${elfStaerke(c)})</button></div>
 <p style="margin-top:12px" class="y">${tauschhinweis(c.xi, sl, c, bank) || "Zwei Spieler antippen, um sie zu tauschen."}</p>${aufstellungsliste(
   c.xi,
   sl,
   c,
   bank,
 )}`;
}

export function ansichtTaktik() {
  const c = aktuellerVerein(),
    notiz = scoutbericht(aktuellerManager());
  return `<div class="cols"><div>${notiz ? `<div class="box"><h2>Bericht vom Scout</h2>${notiz}</div>` : ""}<div class="box"><h2>Taktik</h2>${taktikwahl(c.tac)}</div></div><div>${standardsImTeam(konto())}</div></div>`;
}

export const aktionen = {
  ...trainingsaktionen,
  test(v) {
    aktuellerManager().test.wahl = v;
  },
  train(v) {
    if (!aktuellerManager().trainiert) aktuellerVerein().tr = v;
  },
  befinden() {
    zustand.befinden = !zustand.befinden;
  },
  form(v) {
    /* Auf der Trainerbank wird nur vorgemerkt, damit das System nicht mitten in einer Szene wechselt */
    if (zustand.partie) {
      merkeSystemVor(zustand.partie.bench, v);
      zustand.markiert = null;
      return;
    }
    const c = aktuellerVerein();
    c.tac.f = v;
    c.xi = besteElf(c, konto());
    zustand.markiert = null;
  },
  auto() {
    const c = aktuellerVerein();
    c.xi = besteElf(c, konto());
    zustand.markiert = null;
  },
  aus(v) {
    (zustand.partie ? zustand.partie.bench : aktuellerVerein()).tac.aus = +v;
  },
  ein(v) {
    (zustand.partie ? zustand.partie.bench : aktuellerVerein()).tac.ein = +v;
  },
  sw(v) {
    (zustand.partie ? zustand.partie.bench : aktuellerVerein()).tac.sw = v;
  },
  pl(v) {
    tippeSpielerAn(+v);
  },
};
