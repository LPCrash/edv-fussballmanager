/* Trainerbank während einer Szene. Eine Minute ist fertig berechnet, bevor ihre Zeilen erscheinen. Damit
   niemand noch trifft, der laut Ticker schon draußen ist, merkt sich die Bank jeden Tausch vor (`x.vor`)
   und führt ihn erst aus, wenn alle Zeilen der Minute gezeigt sind. Das gilt immer, auch ohne Szene,
   sonst verriete die Wartezeit, dass noch etwas kommt.
   `x.davor` ist der Stand vor der Minute: Die Bank zeigt nur, was auch schon zu sehen war. */
import { istLuecke, platzVon } from "./aufstellung.js";
import { bankspieler, wechsle } from "./spielberechnung.js";
import { spielerVon } from "./spieler.js";

/** Vor dem Berechnen einer Minute aufrufen. */
export function merkeStand(x) {
  x.davor = {
    pl: x.c.pl.map((p) => ({ ...p })),
    xi: [...x.xi],
    yel: [...x.yel],
    hinweise: [...(x.hinweise || [])],
    erkannt: x.erkannt,
  };
}

/** Die Zeile `l` ist gerade erschienen: Was sie erzählt, darf jetzt auch die Bank zeigen. */
export function enthuelle(x, l) {
  const D = x.davor;
  if (!D) return;
  if (l.hinweis) Object.assign(D, { hinweise: x.hinweise, erkannt: x.erkannt });
  if (l.wen == null) return;
  D.pl = D.pl.map((p) => (p.id === l.wen ? { ...spielerVon(x.c, p.id) } : p));
  if (!x.xi.includes(l.wen)) D.xi = D.xi.map((id) => (id === l.wen ? null : id));
  if (x.yel.includes(l.wen) && !D.yel.includes(l.wen)) D.yel = [...D.yel, l.wen];
}

/** Alle Zeilen der Minute sind gezeigt. */
export const enthuelleAlles = (x) => delete x.davor;

/** Die Mannschaft, wie man sie gerade sehen darf, noch ohne vorgemerkte Tausche. Nur zum Anzeigen. */
export function gezeigt(x) {
  if (!x.davor) return x;
  const { pl, ...rest } = x.davor;
  return { ...x, ...rest, c: { ...x.c, pl } };
}

/** Ein Tausch der Kennungen `a` und `b`. Liefert { raus, rein } bei einem Wechsel, sonst `true`, oder
    `false`, wenn er nicht geht, etwa weil einer inzwischen Rot gesehen hat. */
function tausche(x, [a, b]) {
  const i = platzVon(x.xi, a),
    j = platzVon(x.xi, b);
  /* Wo eine Lücke war, steht jetzt jemand */
  if ([a, b].some((k) => istLuecke(k) && x.xi[platzVon(x.xi, k)] != null)) return false;
  if (i >= 0 && j >= 0) {
    [x.xi[i], x.xi[j]] = [x.xi[j], x.xi[i]];
    return true;
  }
  const k = Math.max(i, j),
    neu = i >= 0 ? b : a,
    rein = !istLuecke(neu) && bankspieler(x).find((p) => p.id === neu);
  if (k < 0 || !rein || !x.subs || x.xi[k] == null) return false;
  const raus = spielerVon(x.c, x.xi[k]);
  wechsle(x, k, neu);
  return { raus, rein };
}

/** Die Mannschaft, wie sie nach den vorgemerkten Tauschen steht. Nur zum Anzeigen: Änderungen daran gehen
    verloren. `geplant` sind die vorgemerkten Wechsel als { raus, rein }. */
export function bankansicht(x) {
  const q = gezeigt(x),
    v = { ...q, xi: [...q.xi], off: [...q.off], on: [...q.on], played: new Set(q.played) };
  v.geplant = (x.vor || []).map((t) => tausche(v, t)).filter((w) => w.rein);
  return v;
}

/** Merkt einen Tausch vor. */
export const merkeVor = (x, a, b) => (x.vor ??= []).push([a, b]);

/** Führt alles Vorgemerkte aus. Liefert die Wechsel als { raus, rein }; `geplatzt` steht dabei, wenn der
    Spieler schon vom Platz geflogen ist. */
export function fuehreAus(x) {
  const vor = x.vor || [];
  delete x.vor;
  return vor.flatMap((t) => {
    const w = tausche(x, t);
    if (w) return w.rein ? [w] : [];
    /* Ein Wechsel für jemanden, der Rot gesehen hat */
    const rot = t.find((id) => x.off.includes(id) && spielerVon(x.c, id)?.red),
      rein = bankspieler(x).find((p) => t.includes(p.id));
    return rot != null && rein ? [{ raus: spielerVon(x.c, rot), rein, geplatzt: true }] : [];
  });
}
