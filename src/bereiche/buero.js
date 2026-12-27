/* Büro: Zeitung, Sponsor, Ereignisse, Testspiel oder nächstes Spiel, Training, Mitarbeiter */
import { EREIGNISSE } from "../datenbank/ereignisse.js";
import { MITARBEITER, SPONSOREN, TESTSPIELE, TRAINING } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import { alsMark, balken, scoutbericht, sicher } from "../oberflaeche/bausteine.js";
import { eingespieltheit } from "../kern/eingespieltheit.js";
import { elfStaerke } from "../kern/aufstellung.js";
import { DEUTSCHE_LIGEN, ligaVon, ligadaten, saisonziel, tabellenplatz } from "../kern/liga.js";
import { naechstePartie } from "../kern/europa.js";
import { spielerVon } from "../kern/spieler.js";
import {
  abfindung,
  bewerber,
  entlasse,
  mitarbeiterAuf,
  personalkosten,
  stelleEin,
  wochengehalt,
} from "../kern/mitarbeiter.js";
import { testgegner } from "../kern/vorbereitung.js";
import { sponsorenvertrag } from "../kern/woche.js";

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
  return `${g.titel ? `<p class="p">${sicher(g.titel)}</p>` : ""}<p>${g.neutral ? "Gegen" : hm ? "Heim gegen" : "Auswärts bei"} <span class="c">${sicher(c.n)}</span>${hu ? ` <span class="p">(${sicher(hu.n)}!)</span>` : ""}</p>${g.zusatz ? `<p>${sicher(g.zusatz)}</p>` : ""}<p class="dim">Gegner: ${sicher(wo)}, Elf-Stärke ${elfStaerke(c)}. Deine Elf: ${elfStaerke(aktuellerVerein())}.</p>`;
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

export function ansicht() {
  const h = aktuellerManager(),
    c = aktuellerVerein(),
    e = h.ev;
  let ev = "";
  if (e) {
    const d = EREIGNISSE[e.i],
      p = spielerVon(c, e.p) || c.pl[0],
      f = (t) => sicher(t.replaceAll("{p}", p.n));
    ev = `<div class="box"><h2>Es klopft</h2><p style="margin-bottom:10px">${f(d.text)}</p>${e.done == null ? `<div class="row">${[1, 2].map((k) => `<button data-a="ev" data-v="${k}">${f(d.antworten[k - 1].knopf)}</button>`).join("")}</div>` : `<p class="g">${f(d.antworten[e.done - 1].ergebnis)}</p>`}</div>`;
  }
  return `<div class="cols"><div><div class="box" style="background:#fff;color:#000"><p style="border-bottom:3px solid #000">Der Abstauber · Fachblatt für Halbwissen</p><p style="font-size:30px;line-height:1;margin-top:8px">${sicher(h.news[0])}</p>${h.news
    .slice(1)
    .map((n) => `<p style="margin-top:8px">${sicher(n)}</p>`)
    .join("")}</div>
 ${
   c.sp == null
     ? `<div class="box"><h2>Trikotsponsor wählen</h2><p class="dim" style="margin-bottom:8px">Gilt für die ganze Saison, Beträge in Tausend Mark.</p>${SPONSOREN.map(
         (_, i) => sponsorenvertrag(zustand.spiel, h.club, i),
       )
         .map(
           (s, i) =>
             `<button data-a="spon" data-v="${i}" style="width:100%;margin-bottom:8px;text-align:left"><span class="y">${s.name}</span><br>${s.text}</button>`,
         )
         .join("")}</div>`
     : ""
 }${ev}</div>
 <div><div class="box">${zustand.spiel.vorb ? testspielwahl() : `<h2>Nächstes Spiel</h2>${naechstesSpiel()}${scoutbericht(h)}`}</div><div class="box"><h2>Stimmung</h2>${balken("Vorstand", c.board)}${balken("Fans", c.fan)}<p class="dim">Ziel: Platz ${saisonziel(zustand.spiel, h.club)}${zustand.spiel.rd ? `, aktuell Platz ${tabellenplatz(zustand.spiel, h.club)}` : ""}. Bei 0 % im Vorstand bist du weg.</p></div>
 <div class="box"><h2>Training diese Woche</h2><div class="row">${Object.entries(TRAINING)
   .map(
     ([k, t]) =>
       `<button data-a="train" data-v="${k}" class="${c.tr === k ? "on" : ""}" style="flex:1 1 150px;padding-inline:4px">${t.name}</button>`,
   )
   .join(
     "",
   )}</div><p class="dim" style="margin-top:8px">${TRAINING[c.tr].wirkung}.${c.tr === "taktik" ? ` <span style="white-space:nowrap">${c.tac.f}</span> sitzt zu ${Math.round(eingespieltheit(c))} %.` : ""}</p></div>${personal()}</div></div>`;
}

export const aktionen = {
  spon(v) {
    const c = aktuellerVerein();
    c.sp = +v;
    c.cash += sponsorenvertrag(zustand.spiel, aktuellerManager().club, v).sofort;
  },
  ev(v) {
    const h = aktuellerManager(),
      c = aktuellerVerein();
    EREIGNISSE[h.ev.i].antworten[v - 1].folge(c, spielerVon(c, h.ev.p) || c.pl[0]);
    h.ev.done = +v;
  },
  test(v) {
    aktuellerManager().test.wahl = v;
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
  train(v) {
    aktuellerVerein().tr = v;
  },
};
