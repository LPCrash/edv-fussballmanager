/* Feiern der Manager in der Liga: vorzeitiger Titel, Meisterschaft mit Rede, Aufstieg, Rettung und Abstieg.
   `S.feiern` enthält fertige Texte, bis sie jemand gesehen hat, und übersteht so das Neuladen. Texte in
   `saison.json`, gezeigt werden sie in `src/bereiche/siegerehrung.js`. */
import { SAISON } from "../datenbank/index.js";
import { kapitaen, uebergabe } from "./finale.js";
import { waehle, zufall } from "./helfer.js";
import { AUFSTEIGER, PUNKTE_SIEG, SPIELTAGE, berechneTabelle, ligaVon, ligadaten } from "./liga.js";
import { spielerVon } from "./spieler.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";
import { aendereAlle, aendereStimmung } from "./verein.js";

/** So oft geht bei der Übergabe etwas schief. */
const PANNE = 0.4;

/** Ist der Erste dieser Tabelle nach `gespielt` Spieltagen sicher Meister? */
export const istUneinholbar = (tab, gespielt) => tab[0].p - tab[1].p > PUNKTE_SIEG * (SPIELTAGE - gespielt);

/** Musste dieser Verein vor dem letzten Spieltag noch um die Klasse bangen? `tab` ist die Tabelle davor. */
const warInGefahr = (tab, club) => {
  const platz = tab.findIndex((z) => z.i === club),
    strich = tab.length - AUFSTEIGER;
  return platz >= strich || tab[platz].p - tab[strich].p < PUNKTE_SIEG;
};

/** Was es für `club` nach diesem Spieltag zu feiern oder zu betrauern gibt, sonst null. */
export function feieranlass(S, club) {
  const l = ligaVon(S, club),
    n = l.res.length,
    tab = berechneTabelle(S, l),
    davor = berechneTabelle(S, l, n - 1),
    platz = tab.findIndex((z) => z.i === club);
  if (n < SPIELTAGE)
    return !platz && istUneinholbar(tab, n) && !(davor[0].i === club && istUneinholbar(davor, n - 1)) ? "vorzeitig" : null;
  if (!platz) return "meister";
  if (platz < AUFSTEIGER && l.id !== "d1") return "aufstieg";
  if (platz >= tab.length - AUFSTEIGER) return "abstieg";
  return warInGefahr(davor, club) ? "rettung" : null;
}

/** Die Schritte einer Feier. `x` ist die Mannschaft vom Spieltag, `h` ihr Manager. */
function schritte(S, art, x, h) {
  const l = ligaVon(S, x.ci),
    a = kapitaen(x),
    b = waehle(x.xi.map((id) => spielerVon(x.c, id)).filter((p) => p && p !== a)),
    namen = { v: x.c.s, a: a?.n || "Der Zeugwart", b: b?.n || "Der Busfahrer", m: h.n },
    zeile = (texte, bild, titel, ex) => ({ ...fuelle(waehleFrisch(texte), namen, 0), bild, titel, ...ex }),
    t = SAISON[art],
    { name } = ligadaten(l.id),
    aufstieg = [
      zeile(SAISON.aufstieg.jubel, "jubel", "Aufstieg!"),
      zeile(SAISON.aufstieg.markt, "markt", "Fest am Marktplatz"),
    ];
  if (art === "vorzeitig")
    return [zeile(t.dusche, "dusche", "Vorzeitig Meister!"), zeile(t.warten, "kiste", "Geduld …")];
  if (art === "aufstieg") return aufstieg;
  if (art === "rettung")
    return [zeile(t.sturm, "jubel", "Klassenerhalt!"), zeile(t.traenen, "jubel", "Freudentränen")];
  if (art === "abstieg") return [zeile(t, "bus", "Abgestiegen")];
  const panne = zufall() < PANNE,
    tab = berechneTabelle(S, l, SPIELTAGE - 1),
    /* Wer schon vorher Meister war, ist bereits nass */
    trocken = !(tab[0].i === x.ci && istUneinholbar(tab, SPIELTAGE - 1));
  return [
    zeile(t.podest, "kiste", `Meister der ${name.replace(" ", "\u00a0")}`),
    zeile(panne ? t.panne : uebergabe(t.hoch, l.id), panne ? "delle" : "pokal", panne ? "Hoppla!" : "Da ist das Ding!"),
    ...(trocken ? [zeile(t.dusche, "dusche", "Bierdusche!")] : []),
    ...(l.id === "d1" ? [zeile(t.korso, "korso", "Autokorso")] : aufstieg.slice(1)),
    zeile(t.balkon, "balkon", "Meisterfeier", { rede: true }),
  ];
}

/** Nach dem Spieltag, wenn alles gebucht ist. Wer gerade entlassen wurde, feiert nicht mit. */
export function bereiteFeiernVor(S, day) {
  S.feiern = [];
  for (const h of S.hum) {
    const x = day.flatMap((m) => m.s).find((q) => q.hu && q.ci === h.club),
      art = x && !h.gefeuert && feieranlass(S, h.club);
    if (!art) continue;
    S.feiern.push({ art, club: h.club, liga: ligaVon(S, h.club).id, nr: 0, schritte: schritte(S, art, x, h) });
    if (art === "vorzeitig")
      h.news.unshift(waehle(SAISON.schlagzeile).replace("{c}", x.c.s).replace("{m}", h.n));
  }
}

/** Der Manager hält Rede `nr`. Die Wirkung kommt mit der neuen Saison (`wirkeRede`). */
export function halteRede(S, f, nr) {
  const l = f.schritte[f.nr],
    h = S.hum.find((q) => q.club === f.club);
  if (!l.rede) return;
  const { faelle, knopf } = SAISON.reden[nr],
    fall = Math.floor(zufall() * faelle.length);
  h.rede = { nr, fall };
  f.schritte[f.nr] = { ...fuelle(faelle[fall].ergebnis, { m: h.n }, 0), bild: "balkon", titel: knopf };
}

const NAMEN = { fan: "Fans", board: "Vorstand", form: "Form der Mannschaft" };

/** Zu Beginn der neuen Saison: Fans, Vorstand und Mannschaft erinnern sich an die Rede. Liefert die Zeile
    für die Zeitung. */
export function wirkeRede(S, h) {
  if (!h.rede) return [];
  const { wirkung } = SAISON.reden[h.rede.nr].faelle[h.rede.fall],
    c = S.clubs[h.club];
  delete h.rede;
  for (const k of ["fan", "board"]) if (wirkung[k]) aendereStimmung(c, k, wirkung[k], "Deine Meisterrede");
  if (wirkung.form) aendereAlle(c, "form", wirkung.form);
  const folge = Object.entries(wirkung).map(([k, v]) => `${NAMEN[k]} ${v > 0 ? "besser" : "schlechter"}`);
  return [SAISON.nachklang.replace("{folge}", folge.join(", "))];
}

/** Fazit des Präsidenten: immer derselbe Spruch, solange die Seite offen ist. */
export function fazit(S, h, { platz, ziel, art }) {
  const sorte = SAISON.fazit[art] ? art : platz < ziel ? "uebertroffen" : platz === ziel ? "erreicht" : "verfehlt",
    texte = SAISON.fazit[sorte];
  return texte[(S.season * 7 + h.club) % texte.length];
}
