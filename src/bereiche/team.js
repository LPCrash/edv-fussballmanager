/* Team: Ergebnis des Trainings, Taktik und Aufstellung */
import { TRAINING } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import {
  aufstellungsliste,
  scoutbericht,
  sicher,
  systemwahl,
  taktikwahl,
  tauschhinweis,
  tippeSpielerAn,
} from "../oberflaeche/bausteine.js";
import { standardsImTeam } from "../oberflaeche/standards.js";
import { eingespieltheit } from "../kern/eingespieltheit.js";
import { naechstesKonto } from "../kern/europa.js";
import { merkeSystemVor } from "../kern/bank.js";
import { besteElf, elfStaerke, ergaenzeElf, positionenIn } from "../kern/aufstellung.js";

/** Wer gesperrt ist, hängt vom Wettbewerb des nächsten Spiels ab. */
const konto = () => naechstesKonto(zustand.spiel, aktuellerManager().club);

/** Darunter ist die Fitness in der Liste rot. */
const MUEDE = 65;

/** Was das Training gebracht hat, vom Trainieren bis zum Anpfiff. Wer müde ist, richtet sich nach der Elf, die gerade
    aufgestellt ist. */
function trainingsbericht(h, c) {
  const e = h.trainiert;
  if (!e) return "";
  const wandel = (name, [vor, nach], einheit = "") =>
      vor === nach ? "" : `<p>${name}: <span class="fest">${vor} → <span class="y">${nach}${einheit}</span></span></p>`,
    muede = c.pl.filter((p) => c.xi.includes(p.id) && p.fit < MUEDE).map((p) => sicher(p.n));
  return `<div class="box"><h2>Nach dem Training</h2><p><span class="g">${TRAINING[e.t].name}:</span> ${TRAINING[e.t].wirkung}.</p>${wandel("Fitness im Schnitt", e.fit, " %")}${wandel("Stärke deiner Elf", e.elf)}${e.besser.length ? `<p>Stärker geworden: <span class="y">${e.besser.map(sicher).join(", ")}</span></p>` : ""}${(h.geuebt || []).map((t) => `<p>${sicher(t)}</p>`).join("")}${muede.length ? `<p>Müde Beine in der Elf: <span class="r">${muede.join(", ")}</span></p>` : '<p class="dim">Müde Beine hat in dieser Elf niemand.</p>'}</div>`;
}

export function ansicht() {
  const c = aktuellerVerein(),
    sl = positionenIn(c.tac.f),
    notiz = scoutbericht(aktuellerManager());
  ergaenzeElf(c, konto());
  const bank = c.pl.filter((p) => !c.xi.includes(p.id));
  return `${trainingsbericht(aktuellerManager(), c)}<div class="box"><h2>Taktik</h2><p>Spielsystem und wie gut es sitzt</p>${systemwahl(c.tac.f, (f) => eingespieltheit(c, f))}<p class="dim erklaerung">Was nicht geübt wird, rostet ein.</p>${taktikwahl(c.tac)}${notiz ? `<div style="margin-bottom:10px">${notiz}</div>` : ""}<button data-a="auto" style="width:100%">Beste Elf aufstellen (jetzt ${elfStaerke(c)})</button></div>
 <p style="margin-top:12px" class="y">${tauschhinweis(c.xi, sl, c, bank) || "Zwei Spieler antippen, um sie zu tauschen."}</p>${aufstellungsliste(
   c.xi,
   sl,
   c,
   bank,
 )}${standardsImTeam()}`;
}

export const aktionen = {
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
