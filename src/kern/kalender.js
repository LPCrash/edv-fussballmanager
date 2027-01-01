/* Kalender: an welchem Tag gespielt wird. Nur Anzeige, der Ablauf hängt an den Spieltagen. */

const TAG = 864e5;
/** Der 1. Spieltag und der erste nach der Winterpause, beides Samstage. Das Jahr ist nirgends zu sehen.
    Jede Saison hat dieselben Termine, sonst bräuchte das Spiel Jahreszahlen. */
const HINRUNDE = Date.UTC(2002, 7, 24),
  RUECKRUNDE = Date.UTC(2003, 0, 25);
/** So viele Spieltage liegen vor der Winterpause. */
const VOR_DER_PAUSE = 17;

const WOCHENTAGE = ["So.", "Mo.", "Di.", "Mi.", "Do.", "Fr.", "Sa."],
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

/** „Sa., 14. September“ */
function alsDatum(zeit) {
  const d = new Date(zeit);
  return `${WOCHENTAGE[d.getUTCDay()]}, ${d.getUTCDate()}. ${MONATE[d.getUTCMonth()]}`;
}

/** Datum des Liga-Spieltags `tag`, ab 1. */
export const ligadatum = (tag) => alsDatum(samstag(tag));

/** Nach dem letzten Spieltag folgen die Endspiele: Tag 34 am Mittwoch, 35 am Samstag, 36 am Mittwoch, 37 am
    Samstag. */
const LETZTER = 34;
const pokaltag = (tag) => {
  const n = Math.max(0, tag - LETZTER);
  return samstag(tag - n) + (4 + 7 * Math.floor(n / 2) + 3 * (n % 2)) * TAG;
};

/** Datum der Pokalspiele nach dem Liga-Spieltag `tag`: der Mittwoch darauf. Tag 0 ist der Mittwoch vor dem
    1. Spieltag, ab Tag 34 sind es die Endspiele. */
export const pokaldatum = (tag) => alsDatum(pokaltag(tag));

/** Datum der Spiele, die als Nächstes anstehen oder gerade laufen. `pokal`: am Mittwoch, sonst in der Liga. */
export const naechstesDatum = (S, pokal = S.europawoche) => (pokal ? pokaldatum(S.rd) : ligadatum(S.rd + 1));

/** Der heutige Tag für die Kopfzeile: Montag, bis der Manager die Woche startet (`trainiert`), danach der Tag des
    nächsten Spiels. In der Vorbereitung im Sommer und im
    Winter sind es die Montage der `wochen` Wochen vor der Woche des nächsten Spieltags. */
export function heute(S, wochen, trainiert, pokal = S.europawoche) {
  if (S.vorb) return alsDatum(samstag(S.rd + 1) - (5 + 7 * (wochen + 1 - S.vorb)) * TAG);
  if (trainiert) return naechstesDatum(S, pokal);
  const montag = (zeit) => zeit - ((new Date(zeit).getUTCDay() + 6) % 7) * TAG;
  return alsDatum(montag(pokal ? pokaltag(S.rd) : samstag(S.rd + 1)));
}
