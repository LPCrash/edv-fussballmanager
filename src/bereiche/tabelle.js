/* Stats: Spiele, Ligen, Pokale und Ehre für jede Saison. Je Liga Tabelle, Spieltag und in Deutschland Torjäger */
import { beendeteSaison, ehrentafel, saisons, torjaeger } from "../kern/archiv.js";
import { AUFSTEIGER, DEUTSCHE_LIGEN, SPIELTAGE, berechneTabelle, ligaVon, ligadaten, platzwechsel } from "../kern/liga.js";
import { rueckblick, vorjahreserfolge } from "../kern/vorsaison.js";
import { LIGEN, POKALE } from "../datenbank/index.js";
import { ligadatum } from "../kern/kalender.js";
import { saisonspiele } from "../kern/saisonspiele.js";
import { besuchstext } from "../kern/zuschauer.js";
import { europafelder, offeneAuslosungen, pokaltermine, rundenname, vorErsterAuslosung } from "../kern/europa.js";
import { aktuellerManager, zustand } from "../oberflaeche/zustand.js";
import { managerfarbe, markierer } from "../oberflaeche/markierung.js";
import { alsNote, kartenzeile, listenname, notenliste, reiter, spieluebersicht, sicher, hilfeknopf } from "../oberflaeche/bausteine.js";
import { landesrunde } from "../kern/landespokale.js";
import { trophaee, trophaeenname } from "../oberflaeche/trophaeen.js";

/** Pokale ohne die Runden, die noch in der Lostrommel liegen. Die stehen in `verdeckt`, für Termine ohne Gegner. */
function gezogenePokale(S) {
  if (!S.eu) return S.eu;
  const offen = vorErsterAuslosung(S) ? Object.keys(S.eu) : offeneAuslosungen(S);
  return Object.fromEntries(
    Object.entries(S.eu).map(([k, e]) => [
      k,
      offen.includes(k) ? { ...e, runden: e.runden.slice(0, -1), verdeckt: e.runden.at(-1) } : e,
    ]),
  );
}

/** Die gezeigte Saison: `ligen` und `eu` wie im Spielstand, `hum` als [Verein, Name], `davor` für die
    Zeichen der Vorsaison. `tab` gibt es erst, wenn sie zu Ende ist. */
function gezeigteSaison() {
  const S = zustand.spiel,
    season = zustand.saison ?? S.season,
    hum = S.hum.map((h) => [h.club, h.n]);
  if (season === S.season)
    return {
      ...(S.phase === "end" && rueckblick(S)),
      season,
      laufend: true,
      ligen: S.ligen,
      eu: gezogenePokale(S),
      /* Auch im Ausland wird erst nach der ersten Woche der Vorbereitung gelost */
      landespokale: vorErsterAuslosung(S) ? null : S.landespokale,
      besuch: S.besuch,
      noten: S.noten,
      hum,
      davor: S.vor,
    };
  return { hum, ...beendeteSaison(S, season), davor: beendeteSaison(S, season - 1) };
}

/** Wird bei jedem Zeichnen neu gesetzt. */
let blatt = null;

/** Vereine der Manager in der gezeigten Saison */
const eigeneVereine = () => blatt.hum.map(([club]) => club);

/** Name eines Vereins im Fließtext, `feld` ist "n" für den langen oder "s" für den kurzen. */
const vereinsname = (i, feld, klasse) =>
  `<span ${markierer(eigeneVereine())(i, klasse)}>${feld === "s" ? listenname(zustand.spiel.clubs[i]) : sicher(zustand.spiel.clubs[i][feld])}</span>`;

const istDeutsch = (id) => DEUTSCHE_LIGEN.includes(id);

/* ---------- Kopf: Reiter, Blättern, Hilfe ---------- */

/** Seiten der Ehrentafel: je Zeile Name des Titels und wie man seinen Sieger in einem Eintrag findet. */
const EHRENTAFEL = Object.fromEntries([
  [
    "ehre-de",
    {
      name: "Deutschland",
      titel: [
        ...DEUTSCHE_LIGEN.map((id) => [ligadaten(id).name, (e) => e.meister[id], id]),
        [POKALE.P.kurz, (e) => e.sieger.P, "P"],
      ],
    },
  ],
  [
    "ehre-eu",
    { name: "Europa", titel: ["L", "C", "U"].map((k) => [POKALE[k].kurz, (e) => e.sieger[k], k]) },
  ],
  ...LIGEN.filter((l) => !istDeutsch(l.id)).map(({ id, land, pokal }) => [
    `ehre-${id}`,
    {
      name: land,
      titel: [
        ["Meister", (e) => e.meister[id], id],
        [pokal.name, (e) => e.pokal[id]?.[0], `pokal-${id}`],
      ],
    },
  ]),
]);

const AUSLAND = LIGEN.map((l) => l.id).filter((id) => !istDeutsch(id));

/** Landespokale im Ausland heißen hier „pokal-en“ usw., wie ihre Trophäen. */
const LANDESPOKAL = Object.fromEntries(AUSLAND.map((id) => [`pokal-${id}`, id]));

/** Die Reiter. `teile` gliedert die Auswahlliste, die Reihenfolge gilt auch für die Pfeile. */
const GRUPPEN = {
  spiele: { name: "Spiele", teile: { Spiele: ["spiele"] } },
  ligen: { name: "Ligen", teile: { Deutschland: DEUTSCHE_LIGEN, Ausland: AUSLAND } },
  pokale: { name: "Pokale", teile: { Deutschland: ["P"], Europa: ["L", "C", "U"], Ausland: Object.keys(LANDESPOKAL) } },
  ehre: { name: "Ehre", teile: { Ehrentafel: Object.keys(EHRENTAFEL) } },
};

const idsVon = (g) => Object.values(GRUPPEN[g].teile).flat();

const gruppeVon = (k) => Object.keys(GRUPPEN).find((g) => idsVon(g).includes(k));

/** Nummer des Managers, dessen Spiele zu sehen sind. */
const gezeigterManager = () => zustand.spielplan ?? zustand.spiel.turn;

/** Die einzige große Überschrift jeder Seite: worum es geht, darunter immer eine kleine zweite Zeile. */
function titel(k) {
  if (k === "spiele") {
    const club = gezeigterVerein();
    return [club == null ? "Ohne Verein" : sicher(zustand.spiel.clubs[club].n), "Saisonspiele"];
  }
  if (EHRENTAFEL[k]) return [EHRENTAFEL[k].name, "Ehrentafel"];
  if (POKALE[k]) return [POKALE[k].name, k === "P" ? "Deutschland" : "Europa"];
  if (LANDESPOKAL[k]) {
    const { land, pokal } = ligadaten(LANDESPOKAL[k]);
    return [pokal.name, land];
  }
  const l = ligadaten(k);
  return istDeutsch(k) ? [l.name, l.land] : [l.land, l.name];
}

/** Unterreiter von „Stats“, auch auf den Seiten nach dem Spieltag. */
const gruppenreiter = (k) =>
  reiter(
    "gruppe",
    gruppeVon(k),
    Object.entries(GRUPPEN).map(([id, { name }]) => [id, name]),
    "unter",
  );

/** Alle Ligen oder Pokale zum Aussuchen. Die Liste liegt unsichtbar über dem Namen in der Mitte. */
function auswahl(k, g) {
  const teile = Object.entries(GRUPPEN[g].teile),
    eintrag = (id) => {
      const [name, zusatz] = titel(id);
      return `<option value="${id}" ${id === k ? "selected" : ""}>${AUSLAND.includes(id) || LANDESPOKAL[id] ? `${name}, ${zusatz}` : name}</option>`;
    };
  return `<select data-wahl="wb" aria-label="${GRUPPEN[g].name}">${
    teile.length > 1 ? teile.map(([name, ids]) => `<optgroup label="${name}">${ids.map(eintrag).join("")}</optgroup>`).join("") : teile[0][1].map(eintrag).join("")
  }</select>`;
}

function kopf(k) {
  const g = gruppeVon(k),
    ids = idsVon(g),
    i = ids.indexOf(k),
    [name, zusatz] = titel(k),
    pfeil = (d, zeichen) => {
      const ziel = ids.at((i + d) % ids.length);
      return `<button data-a="wb" data-v="${ziel}" aria-label="${titel(ziel)[0]}">${zeichen}</button>`;
    };
  return `<div class="blatt">${ids.length > 1 ? pfeil(-1, "&lt;") : ""}<h2 class="${ids.length > 1 ? "waehlbar" : ""}">${name}<small>${zusatz}</small>${ids.length > 1 ? auswahl(k, g) : ""}</h2>${ids.length > 1 ? pfeil(1, "&gt;") : ""}${g === "ehre" ? "" : hilfeknopf()}</div>`;
}

/** Pfeile und Auswahlliste für Saison oder Spieltag. `liste` sind Paare aus Wert und Text. */
function blaettern(aktion, name, wert, liste) {
  const i = liste.findIndex(([v]) => v === wert),
    pfeil = (ziel, zeichen, text) =>
      `<button data-a="${aktion}" data-v="${ziel?.[0]}" aria-label="${text}" ${ziel ? "" : "disabled"}>${zeichen}</button>`;
  return `<div class="schritt">${pfeil(liste[i - 1], "&lt;", `${name} zurück`)}<select data-wahl="${aktion}" aria-label="${name}">${liste
    .map(([v, text]) => `<option value="${v}" ${v === wert ? "selected" : ""}>${text}</option>`)
    .join("")}</select>${pfeil(liste[i + 1], "&gt;", `${name} vor`)}</div>`;
}

/** Zeile mit der Saison und, wenn es Spieltage 1 bis `tage` gibt, dem Spieltag. */
const zeitwahl = (tag, tage) =>
  `<div class="zeit">${blaettern(
    "saisonwahl",
    "Saison",
    blatt.season,
    saisons(zustand.spiel).map((n) => [n, `Saison ${n}`]),
  )}${
    tage
      ? blaettern(
          "tagwahl",
          "Spieltag",
          tag,
          Array.from({ length: tage }, (_, k) => [k + 1, `Tag ${k + 1}`]),
        )
      : ""
  }</div>`;

/* ---------- Zeichen und Farbstreifen ---------- */

const pokalzeichen = (k, farbe) => [POKALE[k].zeichen, farbe, `${POKALE[k].kurz}-Sieger`];

/** Zeichen für die Erfolge der Vorsaison: [Zeichen, Farbe, Erklärung] */
const ERFOLGE = {
  meister: ["M", "y", "Meister"],
  pokal: ["P", "c", "Pokalsieger"],
  P: pokalzeichen("P", "c"),
  L: pokalzeichen("L", ""),
  C: pokalzeichen("C", "o"),
  U: pokalzeichen("U", "p"),
  auf: ["A", "g", "Aufsteiger"],
  ab: ["Ab", "r", "Absteiger"],
};

/** Mehr Zeichen passen auf dem Handy nicht neben den Vereinsnamen. */
const HOECHSTENS = 2;

const erfolge = (i) => vorjahreserfolge(zustand.spiel, i, blatt.davor || null).slice(0, HOECHSTENS);

const zeichen = (k) => `<b class="erfolg ${ERFOLGE[k][1]}" title="${ERFOLGE[k][2]}">${ERFOLGE[k][0]}</b>`;

/** Farbstreifen am Tabellenplatz und was sie bedeuten */
const STREIFEN = {
  L: POKALE.L.kurz,
  C: POKALE.C.kurz,
  U: POKALE.U.kurz,
  auf: "Aufstieg",
  ab: "Abstieg",
};

/** Bis Version 0.2.6 stieg aus der 3. Liga niemand ab, in alten Saisons bleibt das so. */
const steigtAb = (tabelle) => !blatt.ab || tabelle.some((r) => blatt.ab.includes(r.i));

/** Streifen je Tabellenplatz. Nach dem letzten Spieltag steht fest, wer in Europa spielt; vorher zählt
    nur der Platz. */
function streifen(id, tabelle, abschluss) {
  const stufe = DEUTSCHE_LIGEN.indexOf(id),
    { europaplaetze } = ligadaten(id),
    felder = abschluss?.pokal && europafelder(abschluss);
  return tabelle.map((r, k) => {
    if (stufe > 0 && k < AUFSTEIGER) return "auf";
    if (stufe >= 0 && k >= tabelle.length - AUFSTEIGER && steigtAb(tabelle)) return "ab";
    if (felder) return Object.keys(felder).find((p) => felder[p].includes(r.i)) || "";
    return !europaplaetze || k > europaplaetze ? "" : k ? "U" : "L";
  });
}

/** Um welche Trophäe es geht, auch wenn sie noch niemand gewonnen hat. */
const preis = (k, wer) =>
  `<div class="preis">${trophaee(k)}<div><small>${wer}</small>${trophaeenname(k)}</div></div>`;

const streifenlegende = (farben) =>
  `<p class="legende">${Object.keys(STREIFEN)
    .filter((f) => farben.includes(f))
    .map((f) => `<span><i class="strich s-${f}"></i>${STREIFEN[f]}</span>`)
    .join(" ")}</p>`;

function hilfeLiga(id, tabelle, farben) {
  const da = new Set(tabelle.flatMap((r) => erfolge(r.i))),
    { europaplaetze } = ligadaten(id),
    pokal = istDeutsch(id) ? `${POKALE.P.kurz}-Sieger` : "Pokalsieger",
    eigener = eigeneVereine().findIndex((c) => tabelle.some((r) => r.i === c)),
    punkte =
      eigener < 0
        ? ""
        : `<p class="dim"><i class="gegner" style="--gf:${managerfarbe(eigener)}"></i> Gegner am gezeigten Spieltag, in der Farbe des Managers.</p>`,
    text = ["Drei Punkte pro Sieg."];
  if (europaplaetze)
    text.push(
      `Der Meister spielt im ${POKALE.L.kurz}, der ${pokal} im ${POKALE.C.kurz}. Ist er schon Meister, rückt der Finalist nach. Die nächsten ${europaplaetze} ohne Startplatz spielen im ${POKALE.U.kurz}. Titelverteidiger sind immer dabei.`,
    );
  return `<div class="hilfe">${preis(id, "Für den Meister")}${streifenlegende(farben)}${
    da.size
      ? `<p class="legende"><span class="dim">Saison ${blatt.davor.season}:</span> ${Object.keys(ERFOLGE)
          .filter((k) => da.has(k))
          .map((k) => `<span>${zeichen(k)} ${ERFOLGE[k][2]}</span>`)
          .join(" ")}</p>`
      : ""
  }<p class="dim"><span class="g">▲2</span> <span class="r">▼1</span> Plätze rauf oder runter seit dem Spieltag davor.</p>${punkte}<p class="dim">${text.join(" ")}</p></div>`;
}

/* ---------- Ligen ---------- */

/** Grüner oder roter Pfeil mit der Zahl der Plätze, leer ohne Veränderung. */
export function platzpfeil(d) {
  if (!d) return "";
  const n = Math.abs(d),
    text = `${n} ${n > 1 ? "Plätze" : "Platz"} ${d > 0 ? "rauf" : "runter"}`;
  return `<span class="${d > 0 ? "g" : "r"}" role="img" title="${text}" aria-label="${text}">${d > 0 ? "▲" : "▼"}${n}</span>`;
}

/** Punkt in der Farbe des Managers, der an diesem Spieltag gegen den Verein gespielt hat, sonst leer. */
function gegnerpunkt(verein, paarungen) {
  const paarung = paarungen.find((p) => p.includes(verein)),
    i = paarung ? eigeneVereine().indexOf(paarung[0] === verein ? paarung[1] : paarung[0]) : -1;
  if (i < 0) return "";
  const text = `Gegner von ${sicher(blatt.hum[i][1])}`;
  return `<i class="gegner" style="--gf:${managerfarbe(i)}" role="img" title="${text}" aria-label="${text}"></i>`;
}

/** Laufendes Spiel aus Sicht des Vereins: grün in Führung, gelb unentschieden, rot im Rückstand. */
const zwischenstand = ({ erg: [x, y], neu }) =>
  `<span class="live ${x > y ? "g" : x < y ? "r" : "y"} ${neu ? "neu" : ""}">${x}:${y}</span>`;

/** `wechsel` sind die Platzwechsel seit dem Spieltag davor, null ohne Vergleich. `paarungen` sind die
    Spiele des gezeigten Spieltags. Während des Spieltags stehen die laufenden `spiele` statt der Zahl der
    Spiele da, siehe livetabelle.js. */
function vereinstabelle(tabelle, farben, wechsel, paarungen, spiele) {
  const S = zustand.spiel,
    marke = markierer(eigeneVereine());
  return `<table class="${wechsel ? "mit-pfeil" : ""}"><thead><tr><th></th>${wechsel ? "<th></th>" : ""}<th>Verein</th><th>${spiele ? "Live" : "Sp"}</th><th>Diff</th><th>Pkt</th></tr></thead><tbody>${tabelle
    .map(
      (r, i) =>
        `<tr ${marke(r.i)}><td class="${farben[i] ? `s-${farben[i]}` : ""}">${i + 1}</td>${wechsel ? `<td>${platzpfeil(wechsel.get(r.i))}</td>` : ""}<td>${listenname(S.clubs[r.i])}${gegnerpunkt(r.i, paarungen)} ${erfolge(r.i).map(zeichen).join("")}</td><td>${spiele ? zwischenstand(spiele.get(r.i)) : r.sp}</td><td>${r.gf - r.ga > 0 ? "+" : ""}${r.gf - r.ga}</td><td>${r.p}</td></tr>`,
    )
    .join("")}</tbody></table>`;
}

/** Die Tabelle auf der Spieltagsseite, unter ihr die Bedeutung der Farbstreifen. */
export function liveansicht(id, { liga, tabelle, wechsel, spiele }) {
  const S = zustand.spiel;
  blatt = { season: S.season, laufend: true, ligen: S.ligen, hum: S.hum.map((h) => [h.club, h.n]), davor: S.vor };
  const farben = streifen(id, tabelle);
  return `<div class="tafel">${vereinstabelle(tabelle, farben, wechsel, liga.fx[S.rd], spiele)}${streifenlegende(farben)}</div>`;
}

function torjaegerliste(id) {
  const liste = blatt.laufend
      ? torjaeger(
          zustand.spiel,
          blatt.ligen.find((l) => l.id === id),
        )
      : blatt.tore?.[id] || [],
    marke = markierer(eigeneVereine());
  return liste.length
    ? liste
        .map(
          ([name, verein, tore]) =>
            `<div class="schuetze"><div ${marke(verein)}><span>${sicher(name)} <span class="dim">${listenname(zustand.spiel.clubs[verein])}</span></span><span class="y">${tore}</span></div></div>`,
        )
        .join("")
    : `<p>${blatt.laufend ? "Noch hat niemand getroffen." : "Die Torschützen dieser Saison hat niemand aufgeschrieben."}</p>`;
}

/** Ergebnisse eines Spieltags, vor dem Anpfiff nur die Paarungen. Die Spiele der Manager stehen oben. */
function spieltag(liga, tag) {
  const vereine = eigeneVereine(),
    spiele = liga.fx[tag - 1].map(([h, a], i) => ({ h, a, erg: liga.res[tag - 1]?.[i] || ["–", "–"] })),
    istEigenes = ({ h, a }) => vereine.includes(h) || vereine.includes(a);
  return `<p class="dim">${ligadatum(tag)}</p>${spieluebersicht(
    spiele.filter(istEigenes),
    spiele.filter((q) => !istEigenes(q)),
    vereine,
  )}`;
}

/** Sieger und Finalist eines Pokals, wenn seine Runden nicht zu sehen sind. */
const pokalsieger = ([sieger, finalist]) => {
  return `<p>Pokalsieger: ${vereinsname(sieger, "n", "y")}${finalist == null ? "" : ` <span class="dim">(Finale gegen ${vereinsname(finalist, "s")})</span>`}</p>`;
};

function ansichtLiga(id) {
  const S = zustand.spiel,
    liga = blatt.ligen?.find((l) => l.id === id),
    teile = { tabelle: "Tabelle" };
  if (liga) teile.spieltag = "Spieltag";
  /* Im Ausland laufen die Spiele ohne einzelne Schützen */
  if (liga && istDeutsch(id)) teile.tore = "Torjäger";
  const teil = teile[zustand.tabellenteil] ? zustand.tabellenteil : "tabelle";
  const gespielt = liga?.res.length ?? 0,
    /* Eine Tabelle gibt es nur für gespielte Tage, Paarungen für alle */
    tage = !liga || teil === "tore" ? 0 : teil === "spieltag" ? SPIELTAGE : gespielt,
    tag = Math.min(zustand.spieltag ?? (gespielt || 1), tage),
    zuletzt = teil !== "tabelle" || tag === gespielt,
    t = liga ? berechneTabelle(S, liga, teil === "tabelle" ? tag : gespielt) : blatt.tab[id],
    farben = streifen(id, t, zuletzt && blatt.tab && blatt);
  let inhalt;
  if (teil === "spieltag") inhalt = spieltag(liga, tag);
  else if (teil === "tore") inhalt = torjaegerliste(id);
  else
    inhalt = `${zuletzt ? "" : `<p class="dim">So stand es nach dem ${tag}. Spieltag.</p>`}${vereinstabelle(t, farben, liga && platzwechsel(S, liga, tag), liga?.fx[tag - 1] || [])}${
      zuletzt && !istDeutsch(id) && blatt.pokal?.[id] ? `<div class="unten">${pokalsieger(blatt.pokal[id])}</div>` : ""
    }${liga ? "" : '<p class="dim unten">Von dieser Saison ist nur die Abschlusstabelle erhalten.</p>'}`;
  return `${zeitwahl(tag, tage)}${reiter("teil", teil, Object.entries(teile))}${zustand.hilfe ? hilfeLiga(id, t, farben) : ""}${inhalt}`;
}

/* ---------- Pokale ---------- */

/** Die Runden eines Pokals zum Aufklappen, die neueste oben. */
const rundenliste = (runden, aktuell, name, paarungen, weg = () => false) =>
  runden
    .map((r, i) => {
      const offen = zustand.runden[i] ?? i === aktuell,
        /* Eigene Spiele der aktuellen Runde stehen schon oben */
        liste = i === aktuell ? r.filter((q) => !weg(q)) : r;
      return liste.length
        ? `<button class="runde" data-a="runde" data-v="${i}" aria-expanded="${offen}"><span>${name(i)}</span><span>${offen ? "−" : "+"}</span></button>${offen ? paarungen(i, liste) : ""}`
        : "";
    })
    .reverse()
    .join("");

/** Der Landespokal einer Auslandsliga. */
function ansichtLandespokal(id) {
  const e = blatt.landespokale?.[id],
    fertig = blatt.pokal?.[id],
    vorher = blatt.davor?.pokal?.[id]?.[0],
    hilfe = `${
      zustand.hilfe
        ? `<div class="hilfe">${preis(`pokal-${id}`, "Für den Sieger")}<p class="c">${ligadaten(id).pokal.untertitel}</p><p>Der Pokal in ${LAND_MIT_ARTIKEL[id] || ligadaten(id).land}.</p><p class="dim">18 Erstligisten und 14 Amateurvereine, ein Spiel pro Runde an denselben Abenden wie im ${POKALE.P.kurz}. Amateure spielen gegen Erstligisten immer zu Hause. Bei Gleichstand Verlängerung und Elfmeterschießen.${HILFE_POKAL.finale} Der Sieger spielt im ${POKALE.C.kurz}.</p></div>`
        : ""
    }`;
  if (!e)
    return `${hilfe}${
      fertig
        ? `${pokalsieger(fertig)}<p class="dim">Die einzelnen Runden dieser Saison sind nicht erhalten.</p>`
        : "<p>Die Kugeln sind noch in der Trommel. Ausgelost wird nach der ersten Woche der Vorbereitung.</p>"
    }`;
  return `${hilfe}${
    e.sieger != null
      ? `<p>Sieger: ${vereinsname(e.sieger, "n", "y")}</p>`
      : vorher != null
        ? `<p>Titelverteidiger: ${vereinsname(vorher, "n", "c")}</p>`
        : ""
  }${rundenliste(e.runden, letzteRunde(e), landesrunde, (_, liste) => liste.map((q) => pokalpaarung(q, id, true)).join(""))}`;
}

/** Im Ausland ist immer die neueste Runde aufgeklappt. */
const letzteRunde = ({ runden }) => runden.length - 1;

const LAND_MIT_ARTIKEL = { nl: "den Niederlanden", tr: "der Türkei" };

function pokalpaarung(p, k, einzeln) {
  const S = zustand.spiel,
    marke = markierer(eigeneVereine()),
    /* Im deutschen Pokal die Liga in jener Saison, in Europa das Land. Ohne Liga ist es ein Gast oder ein
       Amateurverein, der seither aufgestiegen sein kann. */
    herkunft = (i) => {
      const l = ligaVon(blatt, i);
      if (!POKALE[k]) return l ? "" : "Amateure";
      return l ? ligadaten(l.id)[k === "P" ? "name" : "land"] : S.clubs[i].land || "Amateure";
    },
    zeile = (i, hin, rueck, zus) =>
      `<div ${marke(i, p.w === i ? "w" : p.w != null ? "dim" : "")}><span>${listenname(S.clubs[i])} <small>${sicher(herkunft(i))}</small></span><i>${hin ?? "–"}</i>${einzeln ? "" : `<i>${rueck ?? "–"}</i>`}<i>${zus}</i></div>`;
  return `<div class="ko ${einzeln ? "einzel" : ""}">${zeile(p.a, p.hin?.[0], p.rueck?.[1], p.zus)}${zeile(p.b, p.hin?.[1], p.rueck?.[0], "")}</div>`;
}

/** Die Runde, die zuerst zu sehen ist: direkt nach dem Spiel die gespielte, sonst die laufende. */
function aktuelleRunde(k) {
  const S = zustand.spiel,
    { runden } = blatt.eu[k],
    letzte = runden.length - 1,
    neu = letzte > 0 && runden[letzte].every((p) => !p.hin);
  return neu && blatt.laufend && S.phase === "result" && S.ergebnis === k ? letzte - 1 : letzte;
}

const HILFE_POKAL = {
  P: "Ein Spiel pro Runde, bei Gleichstand Verlängerung und Elfmeterschießen. In der 1. Runde treffen die besten 32 der Vorsaison auf die übrigen 22 und zehn Amateurvereine. Der Verein aus der tieferen Liga spielt immer zu Hause, bei gleicher Liga entscheidet das Los.",
  europa:
    "Hin- und Rückspiel, Auswärtstore zählen bei Gleichstand doppelt. Danach Verlängerung und Elfmeterschießen.",
  finale: " Das Finale ist ein einziges Spiel auf neutralem Platz.",
};

function ansichtPokal(k) {
  const S = zustand.spiel,
    p = POKALE[k],
    e = blatt.eu?.[k],
    hu = new Set(eigeneVereine()),
    hilfe = zustand.hilfe
      ? `<div class="hilfe">${preis(k, "Für den Sieger")}<p class="c">${p.untertitel}</p><p>${p.art}</p><p class="dim">${HILFE_POKAL[k] || HILFE_POKAL.europa}${k !== "U" || e?.spaet ? HILFE_POKAL.finale : ""}</p></div>`
      : "";
  if (!e)
    return `${zeitwahl()}${hilfe}${
      blatt.laufend
        ? "<p>Die Auslosung ist schon vorbei. Los geht es mit der nächsten Saison.</p>"
        : blatt.sieger[k] == null
          ? "<p>In dieser Saison wurde der Pokal nicht ausgespielt.</p>"
          : `${pokalsieger([blatt.sieger[k], k === "P" ? blatt.pokal?.d1?.[1] : null])}<p class="dim">Die einzelnen Runden dieser Saison sind nicht erhalten.</p>`
    }`;
  const verteidiger =
    blatt.davor?.sieger[k] != null
      ? `<p>Titelverteidiger: ${vereinsname(blatt.davor.sieger[k], "n", "c")}</p>`
      : "";
  if (!e.runden.length)
    return `${zeitwahl()}${hilfe}${verteidiger}<p>Die Kugeln sind noch in der Trommel. Ausgelost wird nach der ersten Woche der Vorbereitung.</p>`;
  const aktuell = aktuelleRunde(k),
    einzeln = (i) => pokaltermine(k, i, e).einzeln,
    eigene = (q) => hu.has(q.a) || hu.has(q.b),
    paarungen = (i, liste) => liste.map((q) => pokalpaarung(q, k, einzeln(i))).join(""),
    meine = e.runden[aktuell].filter(eigene),
    raus = e.runden.slice(0, aktuell).flatMap((r, i) =>
      r
        .filter((q) => q.w != null)
        .map((q) => (q.w === q.a ? q.b : q.a))
        .filter((c) => hu.has(c))
        .map(
          (c) => `<p class="dim">${vereinsname(c, "s")} ist raus, letzte Station: ${rundenname(k, i)}.</p>`,
        ),
    );
  return `${zeitwahl()}${hilfe}${
    e.sieger != null
      ? `<p>Sieger: ${vereinsname(e.sieger, "n", "y")}</p>`
      : verteidiger
  }${raus.join("")}${meine.length ? `<h2>${meine.length > 1 ? "Eure Spiele" : hu.size > 1 ? "Euer Spiel" : "Dein Spiel"}, ${rundenname(k, aktuell)}</h2>${paarungen(aktuell, meine)}` : ""}${rundenliste(e.runden, aktuell, (i) => rundenname(k, i), paarungen, eigene)}`;
}

/* ---------- Spiele eines Vereins ---------- */

const AUSGANG = { S: ["g", "Sieg"], U: ["y", "Remis"], N: ["r", "Niederlage"] },
  ORT = { H: "Heimspiel", A: "Auswärtsspiel", F: "Finale auf neutralem Platz" };

/** Aufgeklapptes Spiel: Torschützen, Spieler des Spiels, Karten des Gegners und die Noten der eigenen Elf mit ihren
    Karten. */
function spieldetails({ name, noten: { t, h, e, k } }, club) {
  const vereine = name.split(".").slice(1).map(Number),
    kurz = (i) => zustand.spiel.clubs[vereine[i]].n,
    tore = t.filter(Boolean).map(sicher).join(" – "),
    seite = vereine.indexOf(club);
  return `<div class="spieldetails"><div class="noten">${tore ? `<p>Tore: ${tore}</p>` : ""}<p>Spieler des Spiels: <span class="y">${sicher(h[0])}</span> (${sicher(kurz(h[1]))}), Note ${alsNote(h[2])}</p>${kartenzeile("Karten beim Gegner", k?.[1 - seite])}${e[seite] ? notenliste(`Noten, ${kurz(seite)}`, e[seite], k?.[seite]) : ""}</div></div>`;
}

/** Ein Spiel in zwei Zeilen: Datum und Wettbewerb, darunter Ort, Gegner und Ergebnis. Gibt es Noten, klappt ein
    Tipp sie auf. */
function spielzeile(s) {
  const [farbe, wort] = AUSGANG[s.ausgang] || ["", ""],
    offen = zustand.spieldetails === s.name,
    [auf, zu] = s.noten ? [`<button data-a="spieldetails" data-v="${s.name}" aria-expanded="${offen}" class="spiel">`, "</button>"] : [`<div class="spiel ${s.erg ? "" : "offen"}">`, "</div>"];
  return `${auf}<small><span>${s.datum}</span> <span class="${POKALE[s.wb] ? "c" : ""}">${s.titel}</span></small><i title="${ORT[s.ort] || "Heimrecht wird ausgelost"}">${s.ort}</i>${s.gegner == null ? '<span class="dim">Gegner wird ausgelost</span>' : vereinsname(s.gegner, "s")}<b class="${farbe}">${s.erg ? s.erg.join(":") : "–:–"}${s.zusatz ? ` <small>${s.zusatz}</small>` : ""}</b><b class="aus ${farbe}" title="${wort}">${s.ausgang || ""}</b>${s.besuch || s.noten ? `<small class="besuch"><span>${s.besuch ? `Zuschauer: ${besuchstext(...s.besuch)}` : ""}</span>${s.noten ? `<span class="klapp">Noten ${offen ? "▲" : "▼"}</span>` : ""}</small>` : ""}${zu}${s.noten && offen ? spieldetails(s, gezeigterVerein()) : ""}`;
}

const gezeigterVerein = () => blatt.hum?.[gezeigterManager()]?.[0];

function ansichtSpiele() {
  const S = zustand.spiel,
    nr = gezeigterManager(),
    wahl =
      S.hum.length > 1
        ? `<div class="row wer" role="group" aria-label="Manager">${S.hum
            .map(
              (h, i) =>
                `<button data-a="spielplan" data-v="${i}" aria-pressed="${i === nr}" ${i === nr ? `class="me" style="--mf:${managerfarbe(i)}"` : ""}>${sicher(h.n)}</button>`,
            )
            .join("")}</div>`
        : "",
    club = gezeigterVerein(),
    hilfe = zustand.hilfe
      ? `<div class="hilfe"><p class="dim">H: zu Hause, A: auswärts, F: Finale auf neutralem Platz. Ergebnisse immer Heim:Gast. S, U und N dahinter heißen Sieg, Unentschieden, Niederlage.</p><p class="dim">Hinter den Zuschauern steht, wie voll das Stadion war. Ein Tipp auf ein Spiel mit Noten zeigt Tore, Karten und Noten.</p><p class="dim">Wer im Pokal weiterkommt, findet hier gleich die nächste Runde, den Gegner nach der Auslosung.</p></div>`
      : "",
    kopf = `${wahl}${zeitwahl()}${hilfe}`;
  if (club == null) return `${kopf}<p>Da warst du noch gar nicht im Amt. Der Kaffee war trotzdem schon kalt.</p>`;
  if (!blatt.ligen) return `${kopf}<p>Die einzelnen Spiele dieser Saison sind nicht erhalten.</p>`;
  const spiele = saisonspiele(blatt, club),
    gespielt = spiele.filter((s) => s.erg),
    offen = spiele.filter((s) => !s.erg);
  return `${kopf}${blatt.ohneNoten ? '<p class="dim">Noten, Karten und Torschützen dieser Saison mussten weichen, weil der Speicher des Browsers voll war.</p>' : ""}${gespielt.map(spielzeile).join("") || '<p class="dim unten">Noch kein Pflichtspiel. Alle sind ungeschlagen.</p>'}${offen.length ? `<h2>Kommende Spiele</h2>${offen.map(spielzeile).join("")}` : ""}`;
}

/* ---------- Ehrentafel ---------- */

function ansichtEhrentafel(k) {
  const { clubs } = zustand.spiel,
    zeile = (e, [name, sieger, bild]) => {
      const i = sieger(e),
        marke = markierer(e.hum.map(([c]) => c));
      return `<div>${bild ? trophaee(bild) : ""}<small>${name}</small><span ${marke(i)}>${i == null ? "–" : listenname(clubs[i])}</span></div>`;
    };
  return ehrentafel(zustand.spiel)
    .map(
      (e) =>
        `<div class="ehre"><h2>Saison ${e.season}</h2>${EHRENTAFEL[k].titel.map((t) => zeile(e, t)).join("")}</div>`,
    )
    .join("") || "<p>Noch ist kein Titel vergeben. Der Schrank ist aber schon abgestaubt.</p>";
}

/* ---------- Seite ---------- */

const eigeneLiga = () => ligaVon(zustand.spiel, aktuellerManager().club).id;

let gezeigt = null;

/** `wb` gibt den Wettbewerb vor, sonst gilt die Auswahl oder die Liga des Managers. */
export function ansicht(wb) {
  blatt = gezeigteSaison();
  const k = (gezeigt = zustand.wettbewerb || wb || eigeneLiga());
  return `${gruppenreiter(k)}<div class="box tafel stats">${kopf(k)}${k === "spiele" ? ansichtSpiele() : EHRENTAFEL[k] ? ansichtEhrentafel(k) : POKALE[k] ? ansichtPokal(k) : LANDESPOKAL[k] ? `${zeitwahl()}${ansichtLandespokal(LANDESPOKAL[k])}` : ansichtLiga(k)}</div>`;
}

function waehle(k) {
  zustand.wettbewerb = k;
  zustand.runden = {};
}

export const aktionen = {
  wb: waehle,
  gruppe(v) {
    waehle(v === "ligen" ? eigeneLiga() : idsVon(v)[0]);
  },
  saisonwahl(v) {
    zustand.saison = +v === zustand.spiel.season ? null : +v;
    zustand.spieldetails = null;
    zustand.runden = {};
  },
  tagwahl(v) {
    zustand.spieltag = +v;
  },
  spielplan(v) {
    zustand.spielplan = +v;
    zustand.spieldetails = null;
  },
  spieldetails(v) {
    zustand.spieldetails = zustand.spieldetails === v ? null : v;
  },
  teil(v) {
    zustand.tabellenteil = v;
  },
  hilfe(thema) {
    zustand.hilfe = zustand.hilfe !== (thema || true) && (thema || true);
  },
  runde(v) {
    zustand.runden[v] = !(zustand.runden[v] ?? +v === (POKALE[gezeigt] ? aktuelleRunde(gezeigt) : letzteRunde(blatt.landespokale[LANDESPOKAL[gezeigt]])));
  },
};
