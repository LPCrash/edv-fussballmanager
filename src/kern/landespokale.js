/* Landespokale im Ausland: 32 Vereine, fünf Runden mit je einem Spiel, an denselben Abenden wie der DAU-Pokal ab
   dessen 2. Runde. Alles läuft im Hintergrund. `S.landespokale` hält je Liga { runden, sieger }. */
import { LIGEN, VEREINE } from "../datenbank/index.js";
import { mische } from "./helfer.js";
import { TERMINE, rundenname, siegerVon, spieleDurch } from "./europa.js";
import { schnellePartie } from "./spielberechnung.js";

const TEILNEHMER = 32;

/** Alle Ligen mit eigenem Landespokal. */
export const pokallaender = LIGEN.filter((l) => l.pokal);

/** Liga-Spieltag, nach dem Runde `nr` (ab 0) gespielt wird. */
const termin = (nr) => TERMINE.P[nr + 1][0];

export const landesrunde = (nr) => (nr ? rundenname("P", nr + 1) : "1. Runde");

const inLiga = (S, id, i) => S.ligen.find((l) => l.id === id).cl.includes(i);

/** Lost eine Runde aus. Amateure spielen gegen Erstligisten immer zu Hause. */
const paare = (S, id, feld) =>
  feld.flatMap((a, k) => {
    if (k % 2) return [];
    const b = feld[k + 1],
      tausch = inLiga(S, id, a) && !inLiga(S, id, b);
    return [{ a: tausch ? b : a, b: tausch ? a : b, hin: null, w: null, zus: "" }];
  });

/** Lost die 1. Runde aller Länder aus: die besten 16 der Vorsaison gegen die beiden übrigen Erstligisten und 14
    Amateure. `tab` sind die Tabellen der Vorsaison. */
export function neueLandespokale(S, tab) {
  S.landespokale = Object.fromEntries(
    pokallaender.map(({ id, land }) => {
      const profis = tab[id].map((z) => z.i),
        amateure = VEREINE.flatMap((v, i) => (v.liga === "landespokal" && v.land === land ? [i] : [])),
        feld = [...profis, ...mische(amateure).slice(0, TEILNEHMER - profis.length)],
        oben = mische(feld.slice(0, TEILNEHMER / 2)),
        unten = mische(feld.slice(TEILNEHMER / 2));
      return [id, { sieger: null, runden: [paare(S, id, oben.flatMap((a, k) => mische([a, unten[k]])))] }];
    }),
  );
}

/** Spielstände von vor 0.2.16.2 haben noch keine Landespokale. Schon vergangene Runden werden gleich nachgeholt. */
export function ergaenzeLandespokale(S) {
  if (S.landespokale || S.auslandspokal) return;
  const staerke = ({ id, cl }) => [id, cl.map((i) => ({ i })).sort((a, b) => S.clubs[b.i].base - S.clubs[a.i].base)];
  neueLandespokale(S, { ...Object.fromEntries(S.ligen.map(staerke)), ...S.vor?.tab });
  spieleLandespokale(S, S.phase === "end" ? Infinity : S.rd - 1);
}

/** Spielt alle Runden, die bis zum Liga-Spieltag `tag` dran waren. */
export function spieleLandespokale(S, tag = S.rd) {
  for (const [id, e] of Object.entries(S.landespokale || {}))
    while (e.sieger == null && termin(e.runden.length - 1) <= tag) {
      const runde = e.runden.at(-1),
        finale = runde.length === 1,
        partien = runde.map((p) => ({ ...schnellePartie(S, id, p.a, p.b, finale), pokal: { spiel: 1, einzeln: true } }));
      spieleDurch(S, partien).forEach((m, k) => {
        const p = runde[k];
        p.hin = [...m.g];
        p.w = m.s[siegerVon(m)].ci;
        p.zus = m.elf ? `${m.elf.join(":")} n.E.` : m.nv ? "n.V." : "";
      });
      const weiter = runde.map((p) => p.w);
      if (finale) e.sieger = weiter[0];
      else e.runden.push(paare(S, id, mische(weiter)));
    }
}

/** Sieger und Finalist je Land, sobald sie feststehen. `auslandspokal` steht nur in Spielständen, die vor
    0.2.16.2 das Saisonende erreicht haben. */
export const landessieger = (S) =>
  S.auslandspokal ||
  Object.fromEntries(
    Object.entries(S.landespokale || {}).flatMap(([id, { sieger, runden }]) => {
      if (sieger == null) return [];
      const { a, b } = runden.at(-1)[0];
      return [[id, [sieger, a === sieger ? b : a]]];
    }),
  );

/* ---------- Archiv ---------- */

const zeichen = (n) => Math.min(n, 35).toString(36),
  zahl = (z) => parseInt(z, 36);

/** Je Land die 32 Vereine der 1. Runde und alle Partien am Stück, sechs Zeichen je Partie: beide Plätze in dieser
    Liste, die Tore, dann das Elfmeterschießen, "vv" nach Verlängerung oder "--". */
export const packeLandespokale = (pokale) =>
  Object.fromEntries(
    Object.entries(pokale).map(([id, { runden }]) => {
      const cl = runden[0].flatMap((p) => [p.a, p.b]),
        ende = (zus) => (zus.includes(":") ? zus.match(/\d+/g).map(zeichen).join("") : zus ? "vv" : "--");
      return [
        id,
        [cl, runden.flat().map((p) => [cl.indexOf(p.a), cl.indexOf(p.b), ...p.hin].map(zeichen).join("") + ende(p.zus)).join("")],
      ];
    }),
  );

export const entpackeLandespokale = (pokale) =>
  Object.fromEntries(
    Object.entries(pokale).map(([id, [cl, text]]) => {
      const partien = text.match(/.{6}/g).map((z) => {
          const [a, b, x, y, e, f] = z,
            elfer = !"v-".includes(e),
            heim = elfer ? zahl(e) > zahl(f) : zahl(x) > zahl(y),
            p = { a: cl[zahl(a)], b: cl[zahl(b)], hin: [zahl(x), zahl(y)] };
          return { ...p, w: heim ? p.a : p.b, zus: elfer ? `${zahl(e)}:${zahl(f)} n.E.` : e === "v" ? "n.V." : "" };
        }),
        runden = [];
      for (let n = cl.length / 2; n >= 1; n /= 2) runden.push(partien.splice(0, n));
      return [id, { runden, sieger: runden.at(-1)[0].w }];
    }),
  );
