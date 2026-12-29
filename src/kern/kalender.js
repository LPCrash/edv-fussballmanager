/* Kalender: an welchem Tag gespielt wird. Nur Anzeige, der Ablauf hängt an den Spieltagen. */

const TAG = 864e5;
/** Der 1. Spieltag und der erste nach der Winterpause, beides Samstage. Das Jahr ist nirgends zu sehen.
    Jede Saison hat dieselben Termine, sonst bräuchte das Spiel Jahreszahlen. */
const HINRUNDE = Date.UTC(2002, 7, 24),
  RUECKRUNDE = Date.UTC(2003, 0, 25);
/** So viele Spieltage liegen vor der Winterpause. */
const VOR_DER_PAUSE = 17;

const WOCHENTAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
  MONATE = [
    "Januar",
    "Februar",
    "März",
    "April",
    "Mai",
    "Juni",
    "Juli",
    "August",
    "September",
    "Oktober",
    "November",
    "Dezember",
  ];

const samstag = (tag) =>
  tag > VOR_DER_PAUSE ? RUECKRUNDE + (tag - VOR_DER_PAUSE - 1) * 7 * TAG : HINRUNDE + (tag - 1) * 7 * TAG;

/** „Sa., 14. September“ oder mit `lang` „Samstag, 14. September“ */
function alsDatum(zeit, lang) {
  const d = new Date(zeit),
    wochentag = WOCHENTAGE[d.getUTCDay()];
  return `${lang ? wochentag : wochentag.slice(0, 2) + "."}, ${d.getUTCDate()}. ${MONATE[d.getUTCMonth()]}`;
}

/** Datum des Liga-Spieltags `tag`, ab 1. */
export const ligadatum = (tag) => alsDatum(samstag(tag));

/** Datum der Pokalspiele nach dem Liga-Spieltag `tag`: der Mittwoch darauf. */
export const pokaldatum = (tag) => alsDatum(samstag(tag) + 4 * TAG);

/** Datum der Spiele, die als Nächstes anstehen oder gerade laufen. */
export const naechstesDatum = (S) => (S.europawoche ? pokaldatum(S.rd) : ligadatum(S.rd + 1));

/** Der Tag, an dem der Manager im Büro sitzt: montags vor dem Spiel, nach einem Pokalabend am Donnerstag.
    `S.ergebnis` nennt den Pokal, wenn zuletzt einer gespielt wurde. In der Vorbereitung sind es die
    Montage der `wochen` Wochen vor dem 1. Spieltag. */
export function heute(S, wochen) {
  if (S.vorb) return alsDatum(samstag(1) - (5 + 7 * (wochen + 1 - S.vorb)) * TAG, true);
  if (S.europawoche) return alsDatum(samstag(S.rd) + 2 * TAG, true);
  return alsDatum(samstag(S.rd + 1) - (S.ergebnis ? 2 : 5) * TAG, true);
}
