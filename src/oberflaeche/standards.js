/* Kasten „Standards“ unter Team und auf der Trainerbank: wer Elfmeter, Freistöße und Ecken ausführt */
import { STANDARDS } from "../datenbank/index.js";
import { bankansicht } from "../kern/bank.js";
import {
  AUFGABEN,
  feldspieler,
  planeStandards,
  schuetzeFuer,
  schuetzen,
  ueberlasseStandards,
  waehleSchuetzen,
} from "../kern/standards.js";
import { ergaenzeElf } from "../kern/aufstellung.js";
import { mitarbeiterAuf } from "../kern/mitarbeiter.js";
import { effektiveStaerke, spielerVon } from "../kern/spieler.js";
import { alsStaerke, faehigkeitszeile, kuerzel, sicher } from "./bausteine.js";
import { aktuellerManager, aktuellerVerein, zustand } from "./zustand.js";

/** Einer der beiden Plätze einer Aufgabe. Wer nicht auf dem Platz steht, behält ihn und fehlt nur. */
function platzknopf(x, art, nr) {
  const id = schuetzen(x, art)[nr],
    p = id != null && spielerVon(x.c, id),
    offen = zustand.standard?.art === art && zustand.standard.nr === nr;
  return `<button data-a="std" data-v="${art}/${nr}" class="${offen ? "on" : ""}" aria-expanded="${offen}">${nr + 1}. ${p ? sicher(p.n) : "niemand"}${p && !feldspieler(x).includes(p) ? ' <small class="r">fehlt</small>' : ""}</button>`;
}

/** Alle Feldspieler der Elf zum Antippen, in der Reihenfolge der Aufstellung. */
function auswahl(x, { art, nr }) {
  const jetzt = schuetzen(x, art);
  return `<div class="stdwahl"><p class="y">Wer ist Schütze Nummer ${nr + 1}?</p><p class="dim">${STANDARDS[art].hilft}</p><div class="schuetzen">${feldspieler(x)
    .map((p) => {
      const k = jetzt.indexOf(p.id);
      return `<button class="pl ${k < 0 ? "" : "passt"}" data-a="stdwer" data-v="${p.id}" aria-pressed="${k === nr}"><b class="y">${k < 0 ? "–" : k + 1 + "."}</b><span>${kuerzel(p.pos)} ${sicher(p.n)}</span><i class="y" title="Stärke heute">${alsStaerke(effektiveStaerke(p, ""))}</i>${faehigkeitszeile(p)}</button>`;
    })
    .join("")}</div></div>`;
}

/** `x` ist eine Mannschaft im Spiel oder { c, xi } für den Verein im Büro, `h` ihr Manager. */
function kasten(x, h) {
  const alles = AUFGABEN.every((art) => !x.standards?.[art]),
    co = mitarbeiterAuf(h, "co") ? "Co-Trainer" : "Zeugwart";
  return `<div class="box standards"><h2>Standards</h2><p class="dim">Der Erste tritt an. Fehlt er, springt der Zweite ein.</p>${AUFGABEN.map(
    (art) => {
      const keiner = !schuetzen(x, art).some((id) => feldspieler(x).some((p) => p.id === id)),
        ersatz = keiner && schuetzeFuer(x, art);
      return `<p>${STANDARDS[art].name} <small class="dim">${x.standards?.[art] ? "selbst gewählt" : `<span class="fest">vom ${co}</span>`}</small></p><div class="paar">${platzknopf(x, art, 0)}${platzknopf(x, art, 1)}</div>${ersatz ? `<p class="r">Beide fehlen. Dann tritt ${sicher(ersatz.n)} an.</p>` : ""}${zustand.standard?.art === art ? auswahl(x, zustand.standard) : ""}`;
    },
  ).join("")}<button data-a="stdauto" class="breit ${alles ? "on" : ""}">Automatisch</button><p class="dim erklaerung">${
    co === "Co-Trainer"
      ? "Automatisch entscheidet der Co-Trainer, jede Woche neu. Je mehr Sterne er hat, desto öfter findet er den Besten. Unfehlbar ist keiner."
      : "Ohne Co-Trainer schlägt der Zeugwart jemanden vor, jede Woche neu. Er liegt oft daneben."
  }</p></div>`;
}

/** Als Schütze kommt nur infrage, wer im Wettbewerb `konto` spielen darf. Die Lücke in der Elf selbst bleibt offen, bis
    der Manager sie unter „Aufstellung“ sieht. */
export function standardsImTeam(konto) {
  const c = aktuellerVerein(),
    h = aktuellerManager(),
    probe = { ...c };
  ergaenzeElf(probe, konto);
  planeStandards(zustand.spiel, h);
  return kasten({ c, xi: probe.xi, standards: c.standards, vorschlag: c.vorschlag }, h);
}

export const standardsAufDerBank = (x, h) => kasten(x, h);

/** Im Spiel gilt die Wahl der Mannschaft auf dem Platz, sonst der des Vereins. */
const traeger = () => zustand.partie?.bench ?? aktuellerVerein();

export const aktionen = {
  std(v) {
    const [art, nr] = v.split("/"),
      s = zustand.standard;
    zustand.standard = s?.art === art && s.nr === +nr ? null : { art, nr: +nr };
  },
  /** Nach dem Ersten ist gleich der Zweite dran, danach klappt die Liste zu. */
  stdwer(v) {
    const { art, nr } = zustand.standard;
    waehleSchuetzen(traeger(), art, nr, +v);
    zustand.standard = nr ? null : { art, nr: 1 };
  },
  stdauto() {
    const t = traeger();
    if (zustand.partie?.bench) {
      /* Vorgemerkte Wechsel zählen schon mit */
      const v = bankansicht(t);
      ueberlasseStandards(v);
      Object.assign(t, { standards: v.standards, vorschlag: v.vorschlag });
    } else ueberlasseStandards(t);
    zustand.standard = null;
  },
};
