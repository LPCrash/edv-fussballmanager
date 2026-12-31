/* Der Ticker fasst jedes Ereignis in einer kurzen Zeile zusammen. Die ausführlichen Texte gehören der Szene. */
import { KURZTEXTE } from "../datenbank/index.js";
import { fuelle, reinerText } from "./spieltexte.js";

/** Wie eine Chance endete, abgelesen am gezeigten Text. Der erste Treffer gilt. */
const AUSGAENGE = [
  ["Abseits", /^Abseits|^Fahne oben/],
  ["geklärt", /Umfang drüber|{d} (blockt|kratzt|grätscht|ist noch dazwischen|drischt den Ball aus|räumt|holt|bügelt|ist mit dem Kopf)/],
  ["Mauer", /^In die Mauer/],
  ["Latte", /^An die Latte/],
  ["drüber", /drüber|über die Latte|Wolken|aufs Tornetz|Flutlicht|Parkplatz|war hoch/i],
  ["Pfosten", /^Pfosten/],
  ["vorbei", /vorbei|daneben|Außennetz|Bandenwerbung/i],
  [
    "gehalten",
    /gehalten|{k} (fischt|hält|lenkt|pariert|hat ihn!|wirft sich|faustet|begräbt|rettet und|fängt|boxt|pflückt|macht das Tor|gewinnt|hat die Ecke|krallt|packt|dreht sich|nimmt|gähnt|sagt danke|ist einen Schritt)|schießt {k} an|kullert zu {k}/i,
  ],
];

/** Bei diesen Wendungen steht der Ausgang fest, der letzte Text nennt das Aluminium nicht mehr. */
const ALUMINIUM = { pfosten: "Pfosten", latte: "Latte" };

const ausgang = (vorlage) => AUSGAENGE.find(([, muster]) => muster.test(vorlage))?.[0] || "vergeben";

/** Zusammenfassung einer vergebenen Chance, etwa „Kopfball Huber, gehalten“. `vorlage` ist der Text,
    der in der Szene steht, damit Ticker und Szene dasselbe erzählen. */
export function kurzeChance(szene, wendung, vorlage, namen, seite) {
  const sonderfall = KURZTEXTE.wendungen[wendung];
  return fuelle(sonderfall || `${KURZTEXTE.szenen[szene]} {a}, ${ALUMINIUM[wendung] || ausgang(vorlage)}`, namen, seite);
}

/** Zusammenfassung einer Chance, aus der ein Konter des Gegners entstand. */
export const kurzeAbwehr = (szene, namen, seite) =>
  fuelle(`${KURZTEXTE.szenen[szene]} {a}, geklärt`, namen, seite);

/** Zusammenfassung eines Tores. Beim Eigentor steht der Unglücksrabe da. */
export function kurzesTor(szene, eigentor, namen, seite) {
  const art = KURZTEXTE.szenen[szene];
  return fuelle(
    eigentor ? "EIGENTOR {d}" : "TOR {a}" + (KURZTEXTE.torarten.includes(art) ? ", " + art : ""),
    namen,
    seite,
  );
}

/** Zusammenfassung von Karten, Verletzungen, Umstellungen und Elfmeterschießen. */
export const kurzesEreignis = (sorte, namen, seite) =>
  KURZTEXTE.ereignisse[sorte] && fuelle(KURZTEXTE.ereignisse[sorte], namen, seite);

/** Ein Wechsel mit Pfeilen: ▲ für den neuen, ▼ für den ausgewechselten Spieler. */
export function kurzerWechsel(rein, raus, seite) {
  const teile = [{ n: rein, s: seite, pfeil: "rein" }, " ", { n: raus, s: seite, pfeil: "raus" }];
  return { t: reinerText(teile), teile };
}
