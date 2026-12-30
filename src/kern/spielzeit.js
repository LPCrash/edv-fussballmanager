/* Minuten, die mehrere Bereiche brauchen */

/** Verlängerungsminuten laufen intern von 201 bis 230, damit sie nicht mit der Nachspielzeit kollidieren. */
export const VERLAENGERUNG = [200, 230];

/** Minute eines Tores für die Zeitung: „17.“, in der Nachspielzeit „90.+3“, in der Verlängerung „105.“. */
export const torminute = (n) =>
  n > VERLAENGERUNG[0] ? `${n - VERLAENGERUNG[0] + 90}.` : n > 90 ? `90.+${n - 90}` : `${n}.`;
