/* Minuten, die mehrere Bereiche brauchen */

/** Verlängerungsminuten laufen intern von 201 bis 230, damit sie nicht mit der Nachspielzeit kollidieren. */
export const VERLAENGERUNG = [200, 230];

/** Vor der Pause und nach der Verlängerung zählt die Nachspielzeit in Hundertsteln: 45.02 ist die 2. Minute
    nach der 45. So bleibt jeder Vergleich mit einer Minute richtig. Nach der 90. geht es mit 91 weiter. */
export const zusatzminute = (min, n) => Math.round(100 * min + n) / 100;
const zusatz = (n) => Math.round(100 * (n % 1));

/** Minute auf der Anzeigetafel und im Ticker: „17“, „45+2“, „90+3“, „105“, „120+1“. */
export const spielminute = (n) => {
  const voll = Math.floor(n),
    basis = voll > VERLAENGERUNG[0] ? voll - VERLAENGERUNG[0] + 90 : Math.min(voll, 90),
    dazu = zusatz(n) || (voll > 90 && voll < VERLAENGERUNG[0] ? voll - 90 : 0);
  return dazu ? `${basis}+${dazu}` : basis;
};

/** Minute eines Tores für die Zeitung: „17.“, „45.+2“, „90.+3“, „105.“. */
export const torminute = (n) => {
  const [basis, dazu] = String(spielminute(n)).split("+");
  return dazu ? `${basis}.+${dazu}` : `${basis}.`;
};
