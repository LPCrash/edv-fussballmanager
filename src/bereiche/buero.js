/* Büro: „Diese Woche“ mit Zeitung, Ereignissen, nächstem Spiel und Berichten, dazu „Personal“ und „Manager“ */
import { DORFPLATZ, FANS, LAGER, MITARBEITER, POKALE, SCHRANK, TESTSPIELE, TRAINING, VORSTAND } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import { zuschauertext } from "../kern/zuschauer.js";
import { $, alsMark, alsNote, alsStaerke, kuerzel, launegruende, launezeile, listenname, sicher, spielstandwahl, talentsterne, urteil, wirkungstext } from "../oberflaeche/bausteine.js";
import { BANKSEITEN, bankseite } from "../oberflaeche/einstellungen.js";
import { farbnummer, farbwahl } from "../oberflaeche/markierung.js";
import { trikotfarben, trikots } from "../oberflaeche/trikot.js";
import { trophaee, trophaeenname } from "../oberflaeche/trophaeen.js";
import { elfStaerke } from "../kern/aufstellung.js";
import { DEUTSCHE_LIGEN, ligaVon, ligadaten, saisonziel, tabellenplatz } from "../kern/liga.js";
import { fanstufe, liebling, ohneLiebling } from "../kern/fans.js";
import { naechstesDatum } from "../kern/kalender.js";
import { istImPokal, naechstePartie } from "../kern/europa.js";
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
import { zugangVerboten } from "../kern/kader.js";
import { MANNSCHAFTSTEILE, gehaltVon } from "../kern/spieler.js";
import { hinweise } from "./hinweise.js";
import { faehrtInsLager } from "../kern/trainingslager.js";
import { physioKurz, scoutKurz, trainingKurz, zeitung } from "../kern/kabine.js";
import { testgegner } from "../kern/vorbereitung.js";
import {
  antworteDemChef,
  praesident,
  terminspruch,
  versprechen,
  vorstandsspruch,
  vorstandsstufe,
} from "../kern/vorstand.js";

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
  return `<p class="c">${naechstesDatum(zustand.spiel, istImPokal(zustand.spiel, i))}</p>${g.titel ? `<p class="p">${sicher(g.titel)}</p>` : ""}<p>${g.neutral ? "Gegen" : hm ? "Heim gegen" : "Auswärts bei"} <span class="c">${sicher(c.n)}</span>${hu ? ` <span class="p">(${sicher(hu.n)}!)</span>` : ""}</p>${g.zusatz ? `<p>${sicher(g.zusatz)}</p>` : ""}${g.dorf ? platzbericht(g.dorf) : ""}<p class="dim">Gegner: ${sicher(wo)}, Elf-Stärke ${elfStaerke(c)}. Deine Elf: ${elfStaerke(aktuellerVerein())}.</p><p>Das erwarten die Fans: <span class="y">${g.erwartet}</span></p>`;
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
      return `<div class="akte"><p>${kuerzel(p.pos)} <span class="y">${sicher(p.n)}</span>, ${p.age} Jahre</p><p>Stärke <span class="y">${alsStaerke(p.s)}</span> <span class="fest">Talent ca. ${talentsterne(p, "jugend")}</span></p>${urteil(p, "jugend")}${wirkungstext(p)}<p class="spruch"><span class="c">${sicher(wer)}:</span> „${sicher(a.auf)} ${sicher(urteilUeber(h, a))}“</p><p class="dim">${MANNSCHAFTSTEILE[p.pos]}: ${besser ? `schon besser als ${besser} deiner ${eigene.length} Spieler` : `noch schwächer als deine ${eigene.length} Spieler`}. Gehalt ${alsMark(Math.max(1, gehaltVon(p)))} pro Woche.</p>${nein ? `<p class="r">${nein}</p>` : ""}<div class="row"><button data-a="jja" data-v="${i}" class="go" ${nein ? "disabled" : ""}>Übernehmen</button><button data-a="jnein" data-v="${i}">Absagen</button></div></div>`;
    })
    .join("")}${offen ? `<p class="dim">Kostet keine Ablöse und bleibt mindestens eine Saison. Viel Talent heißt: wächst schneller. Genau weiß das niemand, ${mitarbeiterAuf(h, "jugend") ? "auch der Jugendleiter schätzt nur" : "und ohne Jugendleiter rät der Platzwart"}. Je heller die Sterne, desto sicherer. Entscheide dich bis zum Ende der Vorbereitung.</p>` : ""}</div>`;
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
  if (!g) return zustand.ungesichert ? `<div class="box verwarnung">${spielstandwahl()}</div>` : "";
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

/** „Es klopft“: das Ereignis der Woche, mit Antworten oder dem Ergebnis der Antwort. */
function ereignis(h) {
  if (!h.ev) return "";
  const e = ereignistexte(zustand.spiel, h),
    betrag = (v) => (v ? ` <span class="fest">(${v > 0 ? "+" : ""}${alsMark(v)})</span>` : "");
  return `<div class="box"><h2>Es klopft</h2><p style="margin-bottom:10px">${sicher(e.text)}</p>${e.ergebnis == null ? `<div class="row">${e.antworten.map((a, k) => `<button data-a="ev" data-v="${k + 1}">${sicher(a.knopf)}${betrag(a.geld)}</button>`).join("")}</div>` : `<p class="g">${sicher(e.ergebnis)}</p>`}</div>`;
}

function abstauber(h) {
  const { bericht, news } = zeitung(zustand.spiel, h);
  return `<div class="box zeitung" data-a="tab" data-v="tab"><p class="kopf"><span>Der Abstauber · Fachblatt für Halbwissen</span></p>${ergebniskasten(bericht)}<p style="font-size:30px;line-height:1;margin-top:8px">${sicher(news[0])}</p>${news
    .slice(1)
    .map((n) => `<p style="margin-top:8px">${sicher(n)}</p>`)
    .join("")}<button data-a="tab" data-v="tab">Mehr unter Stats ►</button></div>`;
}

/** Knopf in einem Kasten, der zu einem anderen Reiter führt. */
const wegweiser = (ziel, text) => `<button data-a="tab" data-v="${ziel}" class="breit">${text}</button>`;

const stimme = (titel, { wer, text }) =>
  `<p class="stimme"><span class="c">${sicher(wer)}${titel ? `, ${titel}` : ""}:</span> „${sicher(text)}“</p>`;

/** Das nächste Spiel, am Spieltag das heutige, mit dem kurzen Bericht des Scouts, in der Vorbereitung das Testspiel. */
function spielkasten(h) {
  const S = zustand.spiel;
  if (S.vorb) {
    const gegner = testgegner(S, h, h.test.wahl);
    return `<div class="box"><h2>Testspiel der Woche</h2><p>${gegner ? `Gegen <span class="c">${sicher(gegner)}</span>, ${TESTSPIELE.arten[h.test.wahl].name}` : "Keines, die Beine liegen hoch"}.</p>${wegweiser("team/training", "Gegner ändern")}</div>`;
  }
  const scout = scoutKurz(S, h);
  return `<div class="box"><h2>${h.trainiert ? "Heutiges Spiel" : "Nächstes Spiel"}</h2>${naechstesSpiel()}${scout ? stimme("Scout", scout) + wegweiser("team/taktik", "Mehr unter „Taktik“") : ""}</div>`;
}

/** „Aus der Kabine“: Physio und Co-Trainer. Vor dem Training steht das Training der Woche dabei. */
function kabine(h, c) {
  const S = zustand.spiel,
    physio = physioKurz(S, h),
    co = trainingKurz(S, h),
    /* Ohne beide redet nur der Zeugwart, dann in einem Atemzug */
    allein = h.trainiert && !mitarbeiterAuf(h, "physio") && !mitarbeiterAuf(h, "co"),
    stimmen = allein
      ? stimme("", { wer: co.wer, text: `${co.text} ${physio.text}` })
      : stimme(mitarbeiterAuf(h, "physio") ? "Physio" : "", physio) + (co ? stimme(mitarbeiterAuf(h, "co") ? "Co-Trainer" : "", co) : "");
  return `<div class="box"><h2>Aus der Kabine</h2>${stimmen}${
    h.trainiert
      ? wegweiser("team/training", "Mehr unter „Training“")
      : `<p>${faehrtInsLager(S, h) ? `Trainingslager: <span class="y">${LAGER.ziele[h.lager.ziel].name}, ${LAGER.punkte[h.lager.punkt].name}</span>` : `Training der Woche: <span class="y">${TRAINING[c.tr].name}</span>`}</p>${wegweiser("team/training", "Training ändern")}`
  }</div>`;
}

function hinweiskasten() {
  const liste = hinweise();
  return liste.length
    ? `<div class="box"><h2>Hinweise</h2>${liste
        .map(({ ziel, titel, text, knopf, aktion: [a, v] = ["tab", ziel] }) => `<div class="akte"><p class="y">${titel}</p><p>${text}</p><button data-a="${a}" data-v="${v}" class="breit">${knopf}</button></div>`)
        .join("")}</div>`
    : "";
}

/** Unterreiter „Diese Woche“, an jedem Tag derselbe Aufbau. */
export function ansicht() {
  const h = aktuellerManager(),
    c = aktuellerVerein();
  return `<div class="cols"><div>${abstauber(h)}${speicherhinweis()}${chefwarnung(h, c)}${ereignis(h)}${jugend()}</div><div>${spielkasten(h)}${kabine(h, c)}${stimmung(h, c)}${hinweiskasten()}</div></div>`;
}

/** Unterreiter „Personal“ */
export const ansichtPersonal = () => `<div class="tafel">${personal()}</div>`;

/** Unterreiter „Manager“: was dem Manager gehört, nicht dem Verein. */
export function ansichtManager() {
  const h = aktuellerManager();
  return `<div class="cols"><div>${schrank(h)}<div class="box">${spielstandwahl()}</div></div><div>${einstellungen(h)}</div></div>`;
}

export const aktionen = {
  geraeumt() {
    delete zustand.spiel.geraeumt;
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
};
