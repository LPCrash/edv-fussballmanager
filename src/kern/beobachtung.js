/* Gegnerbeobachtung: Jeder Gegner eines Managers hat in jedem Spiel eine Schwachstelle. Wer sie mit
   seiner Taktik trifft, spielt stärker. Der Scout meldet vorher, was der Gegner üblicherweise spielt,
   der Co-Trainer sieht im Spiel, was er wirklich spielt. Irren können sich beide. */
import { FORMATIONEN, SCHWACHSTELLEN, SPIELTEXTE } from "../datenbank/index.js";
import { eingespieltestes } from "./eingespieltheit.js";
import { istImPokal, naechstePartie } from "./europa.js";
import { waehle, zufall } from "./helfer.js";
import { SPIELTAGE } from "./liga.js";
import { blickDesCoTrainers, irrtumDesCoTrainers, mitarbeiterAuf, trefferquote } from "./mitarbeiter.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";
import { ALLE_VOR, AUSRICHTUNGEN, PRESSING, beschreibeTaktik, planDesComputers, stammspielweise, ueberrasche } from "./spielweise.js";

/** So viel stärker spielt eine Mannschaft, deren Taktik die Schwachstelle trifft.
    Ein Systemwechsel kostet Eingespieltheit und bringt deshalb mehr. */
const TREFFER = 1.06,
  TREFFER_SYSTEM = 1.12;

/** Schwachstellen, die es nur bei passender Taktik des Gegners gibt. */
const NUR_WENN = {
  konter: ({ aus }) => aus === ALLE_VOR || aus === PRESSING,
  spitzen: ({ f }) => FORMATIONEN[f][2] === 2,
};

/** Alle Schwachstellen, die zu dieser Taktik passen. Ohne `plan`, also bei Managern, nur die, die
    immer gehen. */
export const moeglicheSchwachstellen = (plan) =>
  Object.keys(SCHWACHSTELLEN).filter((k) => !NUR_WENN[k] || (!!plan && NUR_WENN[k](plan)));

/** Legt Taktik und Schwachstelle der nächsten Gegner fest, falls noch nicht geschehen.
    `f` System, `aus` Ausrichtung, `sw` Spielweise und `s` Schwachstelle sind die Wahrheit im Spiel.
    `meld` ist, was ein guter Scout meldet, `irrtum`, was ein irrender meldet, `r` sein Würfelwurf. */
export function planeGegner(S) {
  if (S.vorb) return;
  for (const h of S.hum) {
    const pokal = istImPokal(S, h.club);
    /* In den Finalwochen haben die anderen kein Spiel mehr */
    if (!pokal && S.rd >= SPIELTAGE) continue;
    const wann = [S.season, S.rd, pokal ? 1 : 0, h.club].join("/");
    /* Bis Version 0.2.6 gab es `meld` nicht, dann wird neu geplant */
    if (h.geg?.wann === wann && h.geg.meld) continue;
    const g = naechstePartie(S, h.club),
      ci = g.h === h.club ? g.a : g.h,
      mensch = S.hum.some((q) => q.club === ci),
      mitSchwaeche = (plan, ausser) => ({
        ...plan,
        s: waehle(moeglicheSchwachstellen(!mensch && plan).filter((k) => k !== ausser)),
      }),
      ueblich = { ...planDesComputers(S, ci, h.club), f: eingespieltestes(S.clubs[ci]) },
      meld = mitSchwaeche(ueblich),
      plan = ueberrasche(ueblich),
      passt = moeglicheSchwachstellen(!mensch && plan).includes(meld.s);
    h.geg = {
      wann,
      ci,
      ...(passt ? { ...plan, s: meld.s } : mitSchwaeche(plan)),
      meld,
      irrtum: mitSchwaeche({ f: ueblich.f, aus: waehle(AUSRICHTUNGEN), sw: stammspielweise() }, meld.s),
      r: zufall(),
    };
  }
}

/** Der Bericht des Scouts oder null: { system, aus, sw, schwach, kennung }.
    Ausrichtung und Spielweise eines anderen Managers verrät er nicht. */
export function bericht(S, h) {
  const g = h.geg;
  if (S.vorb || !g?.meld || !mitarbeiterAuf(h, "scout")) return null;
  const { f, aus, sw, s } = g.r < trefferquote(h) ? g.meld : g.irrtum,
    mensch = S.hum.some((q) => q.club === g.ci);
  return { system: f, ...(!mensch && { aus, sw }), kennung: s, schwach: SCHWACHSTELLEN[s] };
}

/** Trifft diese Taktik die Schwachstelle? */
export function trifft(tac, kennung) {
  const s = SCHWACHSTELLEN[kennung];
  if (!s) return false;
  return s.systeme ? s.systeme.includes(tac.f) : s.aus ? s.aus.includes(tac.aus) : s.ein.includes(tac.ein);
}

/** Faktor auf alle Mannschaftsteile. */
export const planwirkung = (tac, kennung) =>
  !trifft(tac, kennung) ? 1 : SCHWACHSTELLEN[kennung].systeme ? TREFFER_SYSTEM : TREFFER;

/** Zählt je Spielminute mit, wie lange die Taktik eines Managers die Schwachstelle trifft: [getroffen, Minuten]. */
export function zaehlePlan(x) {
  if (!x.hu || !x.ziel) return;
  const [n, von] = x.gepasst || [0, 0];
  x.gepasst = [n + (trifft(x.tac, x.ziel) ? 1 : 0), von + 1];
}

/** Hat der Plan gesessen? „ja“, „teils“ oder „nein“, null ohne Schwachstelle. */
export function planurteil({ gepasst }) {
  if (!gepasst) return null;
  const anteil = gepasst[0] / gepasst[1];
  return anteil >= 2 / 3 ? "ja" : anteil >= 1 / 4 ? "teils" : "nein";
}

/** Was der Co-Trainer dieses Managers vom Plan hält. Verschätzt er sich, dann um eine Stufe: Aus „ja“ wird nie „nein“. */
export function meinungZumPlan(h, x) {
  const urteil = planurteil(x);
  if (!urteil || zufall() >= irrtumDesCoTrainers(h)) return urteil;
  return urteil === "teils" ? waehle(["ja", "nein"]) : "teils";
}

/* ---------- Co-Trainer im Spiel ---------- */

const gleicheTaktik = (a, b) => !!a && a.sw === b.sw && a.aus === b.aus && (a.f ?? b.f) === b.f && (a.ein ?? b.ein) === b.ein;

/** Füllt einen Spruch des Co-Trainers: {n} sein Name, {g} der Gegner, {x} dessen Taktik in Worten. */
function spruch(sorte, name, x, y, seite, sichtbar) {
  const vorlage = waehleFrisch(SPIELTEXTE[sorte], sichtbar)
    .replace("{n}", name)
    .replace("{x}", `${y.tac.f} ${beschreibeTaktik(y.tac)}`);
  return fuelle(vorlage, { v: x.c.s, g: y.c.s }, seite);
}

/** Jede Minute schaut der Co-Trainer jedes Managers hin. Erkennt er etwas Neues, merkt er es sich in
    `x.erkannt` und sagt Bescheid. Spielen zwei Manager gegeneinander, schauen beide auf denselben Schirm:
    Dann verrät die Zeile nichts, die Taktik steht nur auf der Trainerbank. Nach jeder Umstellung des Gegners fängt er von vorn an.
    Liefert Tickerzeilen. */
export function beobachte(S, m, min) {
  return m.s.flatMap((x, i) => {
    const h = x.hu && S.hum.find((q) => q.club === x.ci),
      y = m.s[1 - i];
    if (!h || gleicheTaktik(x.erkannt, y.tac) || zufall() >= blickDesCoTrainers(h)) return [];
    const duell = y.hu,
      neu = !!x.erkannt;
    x.erkannt = { f: y.tac.f, sw: y.tac.sw, aus: y.tac.aus, ein: y.tac.ein };
    (x.hinweise ??= []).push({ min, ...x.erkannt });
    return [
      {
        min,
        ci: x.ci,
        k: "c",
        w: 2600,
        dauer: 2,
        hinweis: true,
        ...spruch(duell ? "coduell" : neu ? "coumgestellt" : "coerkannt", mitarbeiterAuf(h, "co").name, x, y, i, true),
        kurz: { t: duell ? "Co-Trainer: Zettel liegt auf der Bank" : `Co-Trainer: ${y.tac.f} ${beschreibeTaktik(y.tac)}`, teile: null },
      },
    ];
  });
}

/** Was der Co-Trainer sagt, wenn man ihn fragt und er noch nichts erkannt hat. */
export const ratlos = (h) =>
  waehleFrisch(SPIELTEXTE.coratlos).replace("{n}", mitarbeiterAuf(h, "co").name);
