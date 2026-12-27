/* Gegnerbeobachtung: Jeder Gegner eines Managers hat in jedem Spiel eine Schwachstelle.
   Wer sie mit seiner Taktik trifft, spielt stärker. Der Scout verrät sie vorher. */
import { SCHWACHSTELLEN } from "../datenbank/index.js";
import { istDran, naechstePartie } from "./europa.js";
import { waehle, zufall } from "./helfer.js";
import { mitarbeiterAuf, trefferquote } from "./mitarbeiter.js";
import { planDesComputers } from "./spielweise.js";

/** So viel stärker spielt eine Mannschaft, deren Taktik die Schwachstelle trifft.
    Ein Systemwechsel kostet Eingespieltheit und bringt deshalb mehr. */
const TREFFER = 1.06,
  TREFFER_SYSTEM = 1.12;

/** Legt Taktik und Schwachstelle der nächsten Gegner fest, falls noch nicht geschehen.
    `f` System, `aus` Ausrichtung, `sw` Spielweise, `s` Schwachstelle, `irrtum` was ein irrender Scout meldet, `r` sein Würfelwurf */
export function planeGegner(S) {
  if (S.vorb) return;
  for (const h of S.hum) {
    if (!istDran(S, h)) continue;
    const wann = [S.season, S.rd, S.europawoche ? 1 : 0, h.club].join("/");
    if (h.geg?.wann === wann) continue;
    const g = naechstePartie(S, h.club),
      ci = g.h === h.club ? g.a : g.h,
      s = waehle(Object.keys(SCHWACHSTELLEN));
    h.geg = {
      wann,
      ci,
      ...planDesComputers(S, ci, h.club),
      s,
      irrtum: waehle(Object.keys(SCHWACHSTELLEN).filter((k) => k !== s)),
      r: zufall(),
    };
  }
}

/** Der Bericht des Scouts oder null: { system, sicher, aus, sw, schwach, kennung }.
    Ausrichtung und Spielweise eines anderen Managers verrät er nicht. */
export function bericht(S, h) {
  const g = h.geg;
  if (S.vorb || !g || !mitarbeiterAuf(h, "scout")) return null;
  const kennung = g.r < trefferquote(h) ? g.s : g.irrtum,
    mensch = S.hum.find((q) => q.club === g.ci),
    c = S.clubs[g.ci],
    /* Mitspieler am Gerät stellen selbst auf: Da kennt der Scout nur das eingespielteste System. */
    system = mensch ? Object.keys(c.eing).reduce((a, b) => (c.eing[b] > c.eing[a] ? b : a)) : g.f;
  return {
    system,
    sicher: !mensch,
    ...(!mensch && { aus: g.aus, sw: g.sw }),
    kennung,
    schwach: SCHWACHSTELLEN[kennung],
  };
}

/** Trifft diese Taktik die Schwachstelle? */
export function trifft(tac, kennung) {
  const s = SCHWACHSTELLEN[kennung];
  if (!s) return false;
  return s.systeme ? s.systeme.includes(tac.f) : s.aus ? tac.aus === s.aus : tac.ein === s.ein;
}

/** Faktor auf alle Mannschaftsteile. */
export const planwirkung = (tac, kennung) =>
  !trifft(tac, kennung) ? 1 : SCHWACHSTELLEN[kennung].systeme ? TREFFER_SYSTEM : TREFFER;
