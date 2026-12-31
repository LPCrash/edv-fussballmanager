/* Büro: Zeitung, Sponsor, Ereignisse, Testspiel oder nächstes Spiel, Training, Mitarbeiter */
import { DORFPLATZ, EIGENSCHAFTEN, FANS, MITARBEITER, POKALE, SCHRANK, TESTSPIELE, TRAINING, VORSTAND } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import { zuschauertext } from "../kern/zuschauer.js";
import { $, alsMark, alsNote, alsStaerke, eingespieltzeile, hilfeknopf, kuerzel, launegruende, launezeile, listenname, scoutbericht, sicher, spielstandwahl, talentsterne, uebungsangabe, wirkungstext } from "../oberflaeche/bausteine.js";
import { BANKSEITEN, bankseite } from "../oberflaeche/einstellungen.js";
import { farbnummer, farbwahl } from "../oberflaeche/markierung.js";
import { trikotfarben, trikots } from "../oberflaeche/trikot.js";
import { trophaee, trophaeenname } from "../oberflaeche/trophaeen.js";
import { eingespieltheit } from "../kern/eingespieltheit.js";
import { elfStaerke } from "../kern/aufstellung.js";
import { DEUTSCHE_LIGEN, ligaVon, ligadaten, saisonziel, tabellenplatz } from "../kern/liga.js";
import { fanstufe, liebling, ohneLiebling } from "../kern/fans.js";
import { naechstesDatum } from "../kern/kalender.js";
import { naechstePartie } from "../kern/europa.js";
import { beantworte, ereignistexte } from "../kern/ereignisse.js";
import {
  abfindung,
  bewerber,
  entlasse,
  mitarbeiterAuf,
  personalkosten,
  stelleEin,
  wochengehalt,
} from "../kern/mitarbeiter.js";
import { schickeWeg, uebernimm, urteilUeber } from "../kern/jugend.js";
import { fehlendeSpieler, zugangVerboten } from "../kern/kader.js";
import { MANNSCHAFTSTEILE, gehaltVon } from "../kern/spieler.js";
import { hinweis as markthinweis } from "./markt.js";
import { istWinter, testgegner } from "../kern/vorbereitung.js";
import {
  antworteDemChef,
  praesident,
  terminspruch,
  versprechen,
  vorstandsspruch,
  vorstandsstufe,
} from "../kern/vorstand.js";
import { firmenspruch, halbserie, vertragstext, waehleSponsor } from "../kern/finanzen.js";

/** Der Platz eines Amateurvereins. Was er bewirkt und wem er liegt, verrät das Spiel nicht. */
export const platzbericht = (dorf) =>
  `<p>Dorfplatz: <span class="y">${DORFPLATZ.macken[dorf].name}</span>. ${DORFPLATZ.macken[dorf].spruch}</p>`;

export function naechstesSpiel() {
  const i = aktuellerManager().club,
    g = naechstePartie(zustand.spiel, i),
    hm = g.h === i,
    o = hm ? g.a : g.h,
    c = zustand.spiel.clubs[o],
    liga = ligaVon(zustand.spiel, o),
    fremd = liga !== ligaVon(zustand.spiel, i),
    wo = liga
      ? `Platz ${tabellenplatz(zustand.spiel, o)}${fremd ? ` der ${ligadaten(liga.id).name}${DEUTSCHE_LIGEN.includes(liga.id) ? "" : ` (${ligadaten(liga.id).land})`}` : ""}`
      : c.land === "Amateure"
        ? "Amateurverein"
        : `Meisterlich unbekannt, ${c.land}`,
    hu = zustand.spiel.hum.find((h) => h.club === o);
  return `<p class="c">${naechstesDatum(zustand.spiel)}</p>${g.titel ? `<p class="p">${sicher(g.titel)}</p>` : ""}<p>${g.neutral ? "Gegen" : hm ? "Heim gegen" : "Auswärts bei"} <span class="c">${sicher(c.n)}</span>${hu ? ` <span class="p">(${sicher(hu.n)}!)</span>` : ""}</p>${g.zusatz ? `<p>${sicher(g.zusatz)}</p>` : ""}${g.dorf ? platzbericht(g.dorf) : ""}<p class="dim">Gegner: ${sicher(wo)}, Elf-Stärke ${elfStaerke(c)}. Deine Elf: ${elfStaerke(aktuellerVerein())}.</p><p>Das erwarten die Fans: <span class="y">${g.erwartet}</span></p>`;
}

/** In der Vorbereitung: Testgegner der Woche wählen. */
function testspielwahl() {
  const h = aktuellerManager();
  return `<h2>Testspiel diese Woche</h2><div class="row">${Object.entries(TESTSPIELE.arten)
    .map(
      ([k, t]) =>
        `<button data-a="test" data-v="${k}" class="kachel ${h.test.wahl === k ? "on" : ""}">${t.name}<small>${sicher(testgegner(zustand.spiel, h, k)) || "Beine hoch"}</small></button>`,
    )
    .join("")}</div><p class="dim" style="margin-top:8px">${TESTSPIELE.arten[h.test.wahl].wirkung}.</p>`;
}

const sterne = (p) => `<span class="y">${"★".repeat(p.koennen)}</span>`;

/** Einstellungen des Managers, jederzeit zu ändern: seine Farbe und auf welcher Seite die Trainerbank sitzt. */
function einstellungen(h) {
  const { spiel } = zustand,
    vergeben = Object.fromEntries(
      spiel.hum.flatMap((h, i) => (i === spiel.turn ? [] : [[farbnummer(spiel, i), sicher(h.n)]])),
    );
  return `<div class="box einstellungen"><h2>Einstellungen</h2><p>Deine Farbe</p>${farbwahl("farbe", farbnummer(spiel, spiel.turn), vergeben)}<p class="dim">So steht dein Verein unter „Stats“ und in der Konferenz. Wäscht sich auch bei 60 Grad nicht raus.</p><p>Trainerbank am Spieltag</p><div class="row">${Object.entries(BANKSEITEN)
    .map(
      ([k, { name }]) =>
        `<button data-a="bankseite" data-v="${k}" class="${bankseite(h) === k ? "on" : ""}" aria-pressed="${bankseite(h) === k}">${name}</button>`,
    )
    .join("")}</div><p class="dim">${BANKSEITEN[bankseite(h)].spruch}${spiel.hum.length > 1 ? " Spielt ihr gleichzeitig, stehen die Bänke brav nebeneinander." : ""}</p></div>`;
}

/** Vier Posten; ein Tipp klappt Bewerber oder den Angestellten auf. */
function personal() {
  const S = zustand.spiel,
    h = aktuellerManager(),
    offen = zustand.posten,
    summe = personalkosten(S, h),
    p = offen && mitarbeiterAuf(h, offen);
  let detail = "";
  if (offen) {
    detail = `<p class="dim" style="margin:10px 0 8px">${MITARBEITER.posten[offen].nutzen}</p>`;
    detail += p
      ? `<p>${sicher(p.name)} ${sterne(p)}, ${alsMark(wochengehalt(S, h, p))} pro Woche. Macke: ${sicher(p.macke.kurz)}.</p><button data-a="entlassen" data-v="${offen}" style="width:100%;margin-top:8px">Entlassen (Abfindung ${alsMark(abfindung(S, h, p))})</button>`
      : bewerber(S, offen)
          .map(
            (b) =>
              `<button data-a="einstellen" data-v="${b.id}" class="bewerber">${sicher(b.name)} ${sterne(b)}<span>${alsMark(wochengehalt(S, h, b))}</span><small>${sicher(b.macke.kurz)}</small></button>`,
          )
          .join("");
  }
  return `<div class="box"><h2>Mitarbeiter</h2><div class="row">${Object.entries(MITARBEITER.posten)
    .map(([k, { name }]) => {
      const m = mitarbeiterAuf(h, k);
      return `<button data-a="posten" data-v="${k}" aria-expanded="${offen === k}" class="kachel ${offen === k ? "on" : ""}">${name}<small>${m ? sicher(m.name) : "unbesetzt"}</small></button>`;
    })
    .join(
      "",
    )}</div>${detail}${offen ? "" : `<p class="dim" style="margin-top:8px">${summe ? `Kosten: ${alsMark(summe)} pro Woche.` : "Posten antippen, um Bewerber zu sehen. Es geht auch ohne."}</p>`}</div>`;
}

/** Warnung in der Vorbereitung, wenn der Kader für die Saison zu klein ist. */
function kaderluecke() {
  const fehlen = zustand.spiel.vorb ? fehlendeSpieler(aktuellerVerein()) : [];
  if (!fehlen.length) return "";
  const liste = [...new Set(fehlen)]
    .map((pos) => `${fehlen.filter((x) => x === pos).length} × ${kuerzel(pos)}`)
    .join(", ");
  return `<div class="box"><h2>Dein Kader ist zu klein</h2><p>Es fehlt: ${liste}. Von selbst rückt niemand nach.</p><p class="dim">${istWinter(zustand.spiel) ? "Hol noch in der Winterpause Ersatz, danach ist der Transfermarkt bis zum Sommer zu." : "Hol bis zum Ende der Vorbereitung Ersatz vom Transfermarkt oder aus der Jugend. Sonst hilft die Thekenmannschaft aus, und so spielt sie auch."}</p><button data-a="tab" data-v="markt" class="breit">Zum Transfermarkt</button></div>`;
}

/** Wer aus der eigenen Jugend übernommen werden möchte, bis zum Ende der Vorbereitung. */
function jugend() {
  const h = aktuellerManager(),
    c = aktuellerVerein();
  if (!h.jugend?.length) return "";
  const wer = mitarbeiterAuf(h, "jugend")?.name || "Platzwart",
    offen = h.jugend.some((a) => !a.done);
  return `<div class="box"><h2>Aus der eigenen Jugend</h2>${h.jugend
    .map((a, i) => {
      if (a.done) return `<div class="akte"><p class="g">${sicher(a.done)}</p></div>`;
      const { p } = a,
        nein = zugangVerboten(c, p),
        eigene = c.pl.filter((q) => q.pos === p.pos),
        besser = eigene.filter((q) => q.s < p.s).length;
      return `<div class="akte"><p>${kuerzel(p.pos)} <span class="y">${sicher(p.n)}</span>, ${p.age} Jahre</p><p>Stärke <span class="y">${alsStaerke(p.s)}</span> <span class="fest">Talent ca. ${talentsterne(p, "jugend")}</span></p>${wirkungstext(p)}<p class="spruch"><span class="c">${sicher(wer)}:</span> „${sicher(a.auf)} ${sicher(urteilUeber(h, a))}“</p><p class="dim">${MANNSCHAFTSTEILE[p.pos]}: ${besser ? `schon besser als ${besser} deiner ${eigene.length} Spieler` : `noch schwächer als deine ${eigene.length} Spieler`}. Gehalt ${alsMark(Math.max(1, gehaltVon(p)))} pro Woche.</p>${nein ? `<p class="r">${nein}</p>` : ""}<div class="row"><button data-a="jja" data-v="${i}" class="go" ${nein ? "disabled" : ""}>Übernehmen</button><button data-a="jnein" data-v="${i}">Absagen</button></div></div>`;
    })
    .join("")}${offen ? `<p class="dim">Kostet keine Ablöse und bleibt mindestens eine Saison. Viel Talent heißt: wächst schneller. Genau weiß das niemand, ${mitarbeiterAuf(h, "jugend") ? "auch der Jugendleiter schätzt nur" : "und ohne Jugendleiter rät der Platzwart"}. Je heller die Sterne, desto sicherer. Entscheide dich bis zum Ende der Vorbereitung.</p>` : ""}</div>`;
}

/** Wessen Fähigkeiten das gewählte Training verändert: Können aufbauen, Macken abgewöhnen. */
function geuebte(c) {
  const wer = c.pl.filter((p) => EIGENSCHAFTEN[p.t]?.training === c.tr),
    liste = (l) =>
      l.map((p) => `<span class="fest">${sicher(p.n)}</span> (${EIGENSCHAFTEN[p.t].name} ${uebungsangabe(p)})`).join(", "),
    macken = wer.filter((p) => EIGENSCHAFTEN[p.t].macke),
    koenner = wer.filter((p) => !macken.includes(p));
  return (
    (koenner.length ? `<p class="uebt"><span class="g">Wird besser:</span> ${liste(koenner)}</p>` : "") +
    (macken.length ? `<p class="uebt"><span class="y">Gewöhnt sich ab:</span> ${liste(macken)}</p>` : "")
  );
}

/** Erklärt alle Trainings. Welche Fähigkeiten dazugehören, kommt aus `eigenschaften.json`. */
function hilfeTraining() {
  const namen = (k, macke) =>
    Object.values(EIGENSCHAFTEN)
      .filter((e) => e.training === k && !!e.macke === macke)
      .map((e) => `<span class="fest">${e.name}</span>`)
      .join(", ");
  return `<div class="hilfe">${Object.entries(TRAINING)
    .map(([k, t]) => {
      const uebt = namen(k, false),
        ab = namen(k, true);
      return `<div class="erklaert"><p class="y">${t.name}</p><p>${t.erklaerung}</p>${uebt ? `<p class="dim"><span class="g">Übt:</span> ${uebt}</p>` : ""}${ab ? `<p class="dim"><span class="y">Gewöhnt ab:</span> ${ab}</p>` : ""}</div>`;
    })
    .join("")}<p>In Pokalwochen bleibt nur Zeit für die Hälfte.</p><p>Fähigkeiten wachsen mit dem passenden Training, ohne lassen sie langsam nach. Mit etwas Glück lernt jemand eine neue. Abwechslung lohnt sich also.</p></div>`;
}

/** Hält den Zeitungskopf in einer Zeile. Gemessen statt gerechnet: Handys vergrößern Schrift, ohne dass
    CSS davon weiß. Weil sie kleine Schrift anders vergrößern können, wird nachgemessen. */
export function passeZeitungskopfAn() {
  const kopf = $(".zeitung .kopf"),
    text = kopf?.firstElementChild;
  if (!text) return;
  let groesse = 20;
  for (let i = 0; i < 4; i++) {
    text.style.fontSize = groesse + "px";
    const passt = kopf.clientWidth / text.getBoundingClientRect().width;
    if (!(passt < 1)) return;
    groesse *= passt * 0.995;
  }
}

/** Das letzte Ergebnis, klein zwischen Zeitungskopf und Schlagzeile. Fehlt bis zum ersten Spiel. */
function ergebniskasten(b) {
  if (!b) return "";
  const farben = trikots(...b.s),
    streifen = (i) => `<i style="${trikotfarben(farben[i])}"></i>`,
    name = (i) => `<span>${listenname(b.s[i])}</span>`,
    tore = b.tore.filter(Boolean).map(sicher).join(" – "),
    { held } = b;
  return `<div class="ergebnis"><p>${sicher(b.anlass)}</p><div>${streifen(0)}${name(0)}<b>${b.g.join(":")}</b>${name(1)}${streifen(1)}</div>${b.zusatz ? `<p>${b.zusatz}</p>` : ""}${tore ? `<p>Tore: ${tore}</p>` : ""}${b.zu ? `<p>${zuschauertext(b)}</p>` : ""}${held ? `<p>Spieler des Spiels: ${sicher(held.n)}${held.s ? ` (${sicher(held.s)})` : ""}, Note ${alsNote(held.note)}. ${held.spruch}</p>` : ""}</div>`;
}

/** Der Präsident hat den Manager einbestellt: Punkte versprechen oder aussitzen. */
function cheftermin(h) {
  return `<div class="box verwarnung"><h2><span class="karte" aria-hidden="true"></span> Gelbe Karte vom Chef</h2><p class="spruch"><span class="c">${sicher(praesident(h.club).name)}:</span> „${sicher(terminspruch(h))}“</p><p>Versprich ihm ${h.chef.soll} Punkte aus den nächsten drei Ligaspielen. Hältst du Wort, gibt das Vertrauen, sonst kostet es genauso viel.</p><div class="row" style="margin-top:10px"><button data-a="chef" data-v="wort" class="go">${h.chef.soll} Punkte versprechen</button><button data-a="chef" data-v="aussitzen">Aussitzen</button></div><p class="dim" style="margin-top:8px">Aussitzen kostet ein wenig Vertrauen. Keine Antwort gilt auch als Aussitzen.</p></div>`;
}

/** Bei vollem Speicher sind alte Daten gewichen. Das steht da, bis es jemand gelesen hat. */
function speicherhinweis() {
  const g = zustand.spiel.geraeumt;
  if (!g) return "";
  const bis = (n) => (n ? `bis Saison ${n}` : "der Saison 0");
  return `<div class="box verwarnung"><h2>Speicher voll</h2><p>Der Browser hat keinen Platz mehr. Damit es weitergeht, hat der Zeugwart das Archiv entrümpelt.</p>${
    g.noten == null ? "" : `<p>Weg sind Noten, Karten und Torschützen ${bis(g.noten)}.${g.saison == null ? " Tabellen und Ergebnisse sind noch da." : ""}</p>`
  }${g.saison == null ? "" : `<p>Ganz weg sind die Saisons ${bis(g.saison)}.</p>`}<p class="dim">Wer einen Spielstand löscht, den er nicht mehr braucht, schafft wieder Platz.</p><button data-a="geraeumt" class="breit">Verstanden</button></div>`;
}

/** Steht der Vorstand auf der untersten Stufe oder läuft ein Versprechen, fällt das oben im Büro auf. */
function chefwarnung(h, c) {
  const w = versprechen(h),
    letzte = vorstandsstufe(c) === 0;
  if (h.chef?.art === "termin") return cheftermin(h);
  if (!w && !letzte) return "";
  return `<div class="box verwarnung">${letzte ? `<p><span class="r">${VORSTAND.stufen[0].name}:</span> Noch so eine Pleite, und du könntest deinen Job los sein.</p>` : ""}${w ? `<p>Dein Wort an den Präsidenten: <span class="y">${w.soll} Punkte</span>. Bisher ${w.punkte}, noch ${w.rest === 1 ? "ein Ligaspiel" : `${w.rest} Ligaspiele`}.</p>` : ""}</div>`;
}

/** Je eine Zeile für Vorstand und Fans mit Stufe und Pfeil. Ein Tipp klappt die Einzelheiten auf. */
function stimmung(h, c) {
  const S = zustand.spiel,
    p = praesident(h.club),
    star = liebling(c),
    kurve = fanstufe(c),
    teile = {
      vorstand: {
        zeile: launezeile("Vorstand", VORSTAND.stufen, vorstandsstufe(c), c.gruende?.board),
        mehr: () =>
          `<p><span class="y">${sicher(p.name)}</span>, <span class="c">${p.titel}</span></p><p class="spruch">„${sicher(vorstandsspruch(S, h))}“</p><p class="dim">${p.regel} ${p.gegner}</p>${launegruende(c.gruende?.board)}`,
      },
      fans: {
        zeile: launezeile("Fans", FANS.stufen, kurve, c.gruende?.fan),
        mehr: () =>
          `<p>${FANS.stufen[kurve].text}</p><p class="dim">${FANS.stufen[kurve].wirkung}</p>${star ? `<p>Liebling der Kurve: <span class="liebling">${sicher(star.n)}</span></p>` : `<p class="dim">${ohneLiebling(S, c)}</p>`}${launegruende(c.gruende?.fan)}`,
      },
    };
  return `<div class="box"><h2>Stimmung</h2>${Object.entries(teile)
    .map(([k, { zeile, mehr }]) => {
      const offen = zustand.laune === k;
      return `<button data-a="laune" data-v="${k}" aria-expanded="${offen}" class="launezeile">${zeile}</button>${offen ? `<div class="akte">${mehr()}</div>` : ""}`;
    })
    .join("")}<p class="dim">Ziel: Platz ${saisonziel(S, h.club)}${S.rd ? `, aktuell Platz ${tabellenplatz(S, h.club)}` : ""}.</p></div>`;
}

/** Eine Trophäe je Sorte, bei mehreren mit Anzahl. */
const regal = (titel) =>
  [...new Set(titel.map(([id]) => id))]
    .map((id) => {
      const n = titel.filter((t) => t[0] === id).length;
      return `<span>${trophaee(id)}${n > 1 ? `×${n}` : ""}</span>`;
    })
    .join("");

const SPINNE = '<span class="spinne" aria-hidden="true">/\\(oo)/\\</span>';

/** Der Trophäenschrank: eine Zeile, ein Tipp zeigt alle Titel und die Schränke der anderen Manager. */
function schrank(h) {
  const { hum, clubs, season } = zustand.spiel,
    titel = h.titel || [],
    andere = hum.filter((x) => x !== h),
    leer = SCHRANK.leer[(season + hum.indexOf(h)) % SCHRANK.leer.length],
    inhalt = titel.length ? regal(titel) : `${SPINNE}<span>${leer}</span>`,
    liste = titel
      .map(
        ([id, saison, club]) =>
          `<li>${trophaee(id)}<div>${trophaeenname(id)}<small>Saison ${saison}, ${POKALE[id]?.name || ligadaten(id).name}, ${sicher(clubs[club].n)}</small></div></li>`,
      )
      .reverse()
      .join(""),
    vergleich = andere
      .map((x) => `<div class="nebenan"><span class="c">${sicher(x.n)}:</span> ${x.titel?.length ? regal(x.titel) : `${SPINNE} <span class="dim">leer</span>`}</div>`)
      .join(""),
    mehr = `${titel.length ? `<ul class="titel">${liste}</ul>` : ""}${titel.length === 1 ? `<p class="dim">${SCHRANK.erster}</p>` : ""}${vergleich ? `<p class="y">Bei den anderen</p>${vergleich}` : ""}`;
  return `<div class="box"><h2>Trophäenschrank</h2>${mehr ? `<button data-a="schrank" aria-expanded="${zustand.schrank}" class="schrank">${inhalt}</button>${zustand.schrank ? `<div class="akte">${mehr}</div>` : ""}` : `<p class="schrank">${inhalt}</p>`}</div>`;
}

export function ansicht() {
  const h = aktuellerManager(),
    c = aktuellerVerein(),
    e = h.ev;
  let ev = "";
  if (e) {
    const t = ereignistexte(zustand.spiel, h),
      betrag = (v) => (v ? ` <span class="fest">(${v > 0 ? "+" : ""}${alsMark(v)})</span>` : "");
    ev = `<div class="box"><h2>Es klopft</h2><p style="margin-bottom:10px">${sicher(t.text)}</p>${t.ergebnis == null ? `<div class="row">${t.antworten.map((a, k) => `<button data-a="ev" data-v="${k + 1}">${sicher(a.knopf)}${betrag(a.geld)}</button>`).join("")}</div>` : `<p class="g">${sicher(t.ergebnis)}</p>`}</div>`;
  }
  const fertig = !!h.trainiert;
  return `<div class="cols"><div><div class="box zeitung" data-a="tab" data-v="tab"><p class="kopf"><span>Der Abstauber · Fachblatt für Halbwissen</span></p>${ergebniskasten(h.bericht)}<p style="font-size:30px;line-height:1;margin-top:8px">${sicher(h.news[0])}</p>${h.news
    .slice(1)
    .map((n) => `<p style="margin-top:8px">${sicher(n)}</p>`)
    .join("")}<button data-a="tab" data-v="tab">Mehr unter Stats ►</button></div>
 ${speicherhinweis()}${chefwarnung(h, c)}${
   !c.sp && h.angebote
     ? `<div class="box"><h2>Trikotsponsor wählen</h2><p class="dim" style="margin-bottom:8px">Gilt für die ganze Saison. T steht für Tausend Mark.</p>${h.angebote
         .map(
           (v, i) =>
             `<button data-a="spon" data-v="${i}" class="angebot"><span class="y">${sicher(v.name)}</span><small>„${sicher(firmenspruch(v))}“</small>${sicher(vertragstext(v))}</button>`,
         )
         .join("")}</div>`
     : ""
 }${
   h.banden
     ? `<div class="box"><h2>Werbebanden frei</h2><p style="margin-bottom:8px">Wer darf in der ${halbserie(zustand.spiel)} an den Spielfeldrand?</p><button data-a="tab" data-v="geld" style="width:100%">Angebote ansehen</button></div>`
     : ""
 }${kaderluecke()}${jugend()}${ev}${markthinweis()}</div>
 <div><div class="box">${zustand.spiel.vorb ? testspielwahl() : `<h2>Nächstes Spiel</h2>${naechstesSpiel()}${scoutbericht(h)}`}</div>
 <div class="box"><div class="blatt links"><h2>Training ${zustand.spiel.vorb ? "diese Woche" : "vor dem Spiel"}</h2>${hilfeknopf()}</div>${zustand.hilfe ? hilfeTraining() : ""}<div class="row">${Object.entries(TRAINING)
   .map(
     ([k, t]) =>
       `<button data-a="train" data-v="${k}" class="${c.tr === k ? "on" : ""}" style="flex:1 1 150px;padding-inline:4px" ${fertig ? "disabled" : ""}>${t.name}</button>`,
   )
   .join(
     "",
   )}</div>${fertig ? `<p class="g" style="margin-top:8px">Für dieses Spiel ist trainiert. Die Leibchen hängen schon auf der Leine.</p>` : ""}<p class="dim" style="margin-top:8px">${TRAINING[c.tr].wirkung}.${zustand.spiel.europawoche ? " In der Pokalwoche bleibt nur Zeit für die Hälfte." : ""}</p>${c.tr === "taktik" ? eingespieltzeile(c.tac.f, eingespieltheit(c)) : ""}${fertig ? "" : geuebte(c)}</div>${personal()}${stimmung(h, c)}${schrank(h)}${einstellungen(h)}<div class="box">${spielstandwahl()}</div></div></div>`;
}

export const aktionen = {
  geraeumt() {
    delete zustand.spiel.geraeumt;
  },
  spon(v) {
    waehleSponsor(zustand.spiel, aktuellerManager(), +v);
  },
  ev(v) {
    beantworte(zustand.spiel, aktuellerManager(), +v);
  },
  chef(v) {
    antworteDemChef(zustand.spiel, aktuellerManager(), v);
  },
  jja(v) {
    uebernimm(zustand.spiel, aktuellerManager(), +v);
  },
  jnein(v) {
    schickeWeg(aktuellerManager(), +v);
  },
  test(v) {
    aktuellerManager().test.wahl = v;
  },
  laune(v) {
    zustand.laune = zustand.laune === v ? null : v;
  },
  schrank() {
    zustand.schrank = !zustand.schrank;
  },
  posten(v) {
    zustand.posten = zustand.posten === v ? null : v;
  },
  einstellen(v) {
    stelleEin(zustand.spiel, aktuellerManager(), v);
  },
  entlassen(v) {
    entlasse(zustand.spiel, aktuellerManager(), v);
  },
  farbe(v) {
    const { spiel } = zustand;
    if (spiel.hum.some((_, i) => i !== spiel.turn && farbnummer(spiel, i) === +v)) return;
    aktuellerManager().farbe = +v;
  },
  bankseite(v) {
    aktuellerManager().bankseite = v;
  },
  train(v) {
    if (!aktuellerManager().trainiert) aktuellerVerein().tr = v;
  },
};
