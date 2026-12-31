/* Alle Pflichtspiele eines Vereins in einer Saison, Liga und Pokale gemischt */
import { POKALE } from "../datenbank/index.js";
import { pokaltermine, rundenname } from "./europa.js";
import { ligadatum, pokaldatum } from "./kalender.js";
import { ligaVon, ligadaten } from "./liga.js";
import { besuchsname } from "./zuschauer.js";

/** S, U oder N für den Verein, der `eigene` Tore schoss. `weiter` entscheidet nach Elfmeterschießen. */
const ausgang = (eigene, fremde, weiter) =>
  eigene > fremde ? "S" : eigene < fremde ? "N" : weiter == null ? "U" : weiter ? "S" : "N";

function ligaspiele(liga, club) {
  const { name } = ligadaten(liga.id);
  return liga.fx.map((partien, k) => {
    const nr = partien.findIndex((p) => p.includes(club)),
      [h, a] = partien[nr],
      erg = liga.res[k]?.[nr] || null,
      heim = h === club;
    return {
      folge: k + 1,
      datum: ligadatum(k + 1),
      wb: liga.id,
      titel: `${name}, ${k + 1}. Spieltag`,
      ort: heim ? "H" : "A",
      gegner: heim ? a : h,
      erg,
      name: besuchsname(liga.id, h, a),
      zusatz: "",
      ausgang: erg && ausgang(erg[heim ? 0 : 1], erg[heim ? 1 : 0]),
    };
  });
}

/** `zus` nennt das Elfmeterschießen aus Sicht des Heimvereins im Hinspiel. */
const gedreht = (zus) => zus.replace(/^(\d+):(\d+)/, "$2:$1");

function pokalspiele(k, e, club) {
  const runden = e.verdeckt ? [...e.runden, e.verdeckt] : e.runden;
  return runden.flatMap((runde, nr) => {
    const p = runde.find((q) => q.a === club || q.b === club);
    if (!p) return [];
    const offen = runde === e.verdeckt,
      { tage, einzeln, neutral } = pokaltermine(k, nr, e);
    return tage.map((tag, i) => {
      const erg = (i ? p.rueck : p.hin) || null,
        /* Im Rückspiel hat der andere Heimrecht */
        heim = (i ? p.b : p.a) === club,
        entschieden = einzeln && p.w != null;
      return {
        /* Der Pokal kommt nach dem Liga-Spieltag, zu dem er gehört */
        folge: tag + 0.5,
        datum: pokaldatum(tag),
        wb: k,
        titel: `${POKALE[k].kurz}, ${rundenname(k, nr)}${einzeln ? "" : i ? ", Rückspiel" : ", Hinspiel"}`,
        ort: neutral ? "F" : offen ? "?" : heim ? "H" : "A",
        gegner: offen ? null : p.a === club ? p.b : p.a,
        erg,
        name: i ? besuchsname(k, p.b, p.a) : besuchsname(k, p.a, p.b),
        zusatz: erg && (einzeln || i) ? (i ? gedreht(p.zus) : p.zus) : "",
        ausgang: erg && ausgang(erg[heim ? 0 : 1], erg[heim ? 1 : 0], entschieden ? p.w === club : null),
      };
    });
  });
}

/** Alle Spiele, deren Termin feststeht, nach Datum. Liegt eine Pokalrunde noch in der Lostrommel (`verdeckt`),
    ist `gegner` null und `ort` ein Fragezeichen. `erg` steht wie überall als Heim:Gast und ist null,
    solange nicht gespielt wurde. `ort` ist H, A oder F für ein Finale auf neutralem Platz. `saison` braucht `ligen` und
    `eu` wie im Spielstand. `besuch` ist [Zuschauer, Plätze] und fehlt, wenn die Partie ohne Manager lief oder vor 0.2.14.9
    gespielt wurde. `noten` gibt es seit 0.2.16, siehe `vergibNoten`. */
export function saisonspiele(saison, club) {
  const liga = ligaVon(saison, club),
    { besuch = {}, noten = {} } = saison;
  return [
    ...(liga ? ligaspiele(liga, club) : []),
    ...Object.entries(saison.eu || {}).flatMap(([k, e]) => pokalspiele(k, e, club)),
  ]
    .sort((a, b) => a.folge - b.folge)
    .map((s) => ({ ...s, besuch: besuch[s.name], noten: s.erg ? noten[s.name] : undefined }));
}
