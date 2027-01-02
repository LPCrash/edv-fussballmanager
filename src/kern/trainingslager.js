/* Trainingslager: in der ersten der beiden Vorbereitungswochen, im Sommer wie im Winter. `h.lager` ist { ziel, punkt },
   solange es gebucht ist. In der zweiten Woche klopft ein Ereignis von dort (`lager` in ereignisse.json), `h.lagerVon` sagt
   woher und `h.lagerPunkt`, woran gearbeitet wurde. */
import { LAGER } from "../datenbank/index.js";
import { lerne } from "./eingespieltheit.js";
import { buche } from "./finanzen.js";
import { waehle } from "./helfer.js";
import { lehrgang } from "./lernen.js";
import { ligadaten, ligaVon } from "./liga.js";
import { aendereAlle } from "./verein.js";

/** Was ein Schwerpunkt bei einem durchschnittlichen Ziel bringt, zum passenden Training der Woche dazu: Fitness und
    Wochen Lauftraining, Anteil an der Eingespieltheit, Form. Außerdem lernen alle von allem etwas. */
const KONDITION = { fit: 11, lernen: 3 },
  SYSTEM = 0.27,
  GEIST = 1.8,
  VON_ALLEM = 3,
  /* Wochen Training von allem etwas, nur für die Jungen */
  NACHWUCHS = 24,
  JUNG_BIS = 21;

export const lagerkosten = (S, h, ziel) =>
  Math.round((LAGER.ziele[ziel].geld * ligadaten(ligaVon(S, h.club).id).geld) / 5) * 5;

export const darfInsLager = (S) => S.vorb === 1;
export const kannZahlen = (S, h, ziel) => S.clubs[h.club].cash >= lagerkosten(S, h, ziel);

/** Geht es diese Woche ins Lager? */
export const faehrtInsLager = (S, h) => !!h.lager && darfInsLager(S) && kannZahlen(S, h, h.lager.ziel);

/** Was diese Woche trainiert wird. Im Lager bestimmt das der Schwerpunkt, immer mit normaler Intensität. */
export const trainingDerWoche = (S, h) => (faehrtInsLager(S, h) ? LAGER.punkte[h.lager.punkt].training : S.clubs[h.club].tr);

/** Bucht oder ändert das Lager, ohne `ziel` bleibt die Mannschaft zu Hause. Bezahlt wird erst bei der Abfahrt. */
export function waehleLager(S, h, ziel, punkt = h.lager?.punkt || "kondition") {
  if (!ziel || !darfInsLager(S)) delete h.lager;
  else if (kannZahlen(S, h, ziel)) h.lager = { ziel, punkt };
}

/** Was das Lager zusätzlich zu `trainingDerWoche` bringt, nach der normalen Erholung, damit die Wirkung bis zum nächsten
    Spiel reicht. Liefert die Zeile für die Zeitung. */
export function fahreInsLager(S, h) {
  const plan = faehrtInsLager(S, h) && h.lager;
  delete h.lager;
  delete h.lagerVon;
  if (!plan) return [];
  const c = S.clubs[h.club],
    z = LAGER.ziele[plan.ziel];
  buche(S, h, "sonst", -lagerkosten(S, h, plan.ziel));
  lehrgang(c, VON_ALLEM * z.kraft * (z.lernen || 1));
  if (z.athletik) lehrgang(c, z.athletik, "at");
  if (plan.punkt === "kondition") {
    aendereAlle(c, "fit", KONDITION.fit * z.kraft);
    lehrgang(c, KONDITION.lernen * z.kraft, "at");
  }
  if (plan.punkt === "system") lerne(c, c.tac.f, SYSTEM * z.kraft);
  if (plan.punkt === "geist") aendereAlle(c, "form", GEIST * z.kraft);
  if (plan.punkt === "nachwuchs") lehrgang({ pl: c.pl.filter((p) => p.age <= JUNG_BIS) }, NACHWUCHS * z.kraft);
  if (z.form) aendereAlle(c, "form", z.form);
  if (z.fit) aendereAlle(c, "fit", z.fit);
  h.lagerVon = plan.ziel;
  h.lagerPunkt = plan.punkt;
  return [waehle(LAGER.zurueck[plan.ziel])];
}
