/* Was unter „Training“ zur Wahl des Trainings dazukommt: Intensität, Einzeltraining, Mentor und das Trainingslager */
import { BERICHTE, LAGER } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, zustand } from "../oberflaeche/zustand.js";
import { alsMark, alsStaerke, fitnessfeld, kachelleiste, knopfleiste, kuerzel, sicher, talentsterne, urteil } from "../oberflaeche/bausteine.js";
import { eindruckFuer } from "../kern/beschreibung.js";
import { EINTOENIG_AB, EINZEL_MAX, setzeEinzel, wocheInFolge } from "../kern/lernen.js";
import { mentorenpaar } from "../kern/mentor.js";
import { mitarbeiterAuf } from "../kern/mitarbeiter.js";
import { spielerVon } from "../kern/spieler.js";
import { darfInsLager, kannZahlen, lagerkosten, waehleLager } from "../kern/trainingslager.js";
import { wertnamen } from "../kern/werte.js";

/** So heißen die Übungen auf dem Nebenplatz. */
const UEBUNGEN = {
  ab: "Abschluss",
  te: "Technik",
  zw: "Zweikampf",
  ko: "Kopfball",
  at: "Athletik",
  re: "Reflexe",
  st: "Strafraum",
  he: "Herauslaufen",
  sp: "Spieleröffnung",
};

const INTENSITAET = [
  [-1, "Locker", "Keiner schwitzt freiwillig, aber danach sind alle noch wach."],
  [0, "Normal", "Wie im Lehrbuch, Seite zwölf."],
  [1, "Hart", "Es wird gekeucht. Der Physio legt schon mal Eis bereit, in Pokalwochen gleich zwei Beutel."],
];

/** Wie hart trainiert wird. Die Wahl bleibt, bis sie jemand ändert. */
export function intensitaetswahl(h, c) {
  if (c.tr === "erholung") return '<p class="dim">Erholung ist immer locker. Alles andere wäre Schummeln.</p>';
  const jetzt = c.int || 0,
    woche = wocheInFolge(c, c.tr);
  return `<p>Intensität</p>${h.trainiert ? `<p class="dim">${INTENSITAET.find(([v]) => v === jetzt)[1]}</p>` : `${knopfleiste("int", jetzt, INTENSITAET)}<p class="dim erklaerung">${INTENSITAET.find(([v]) => v === jetzt)[2]}</p>`}${
    !h.trainiert && woche >= EINTOENIG_AB && mitarbeiterAuf(h, "co")
      ? `<p class="y">${sicher(mitarbeiterAuf(h, "co").name)}: „${BERICHTE.co.eintoenig[(zustand.spiel.rd + woche) % BERICHTE.co.eintoenig.length]}“</p>`
      : ""
  }`;
}

/** Wer zuletzt seltener gespielt hat, lernt spürbar langsamer: So viel steht in `p.rh`. */
const SELTEN = 0.25;

const MARKEN = { stark: '<span class="g" role="img" aria-label="stark:">+</span>', schwach: '<span class="r" role="img" aria-label="schwach:">−</span>' };

/** Zeile in der Spielerliste: alles, wovon abhängt, ob sich die Extraschicht lohnt. Stärken und Schwächen stehen so da,
    wie der Co-Trainer sie sieht. */
function uebungszeile(p, gewaehlt) {
  const sieht = eindruckFuer(aktuellerManager(), p, "co"),
    hinweis = p.inj ? '<small><span class="r">verletzt</span></small>' : (p.rh ?? 1) < SELTEN ? "<small>spielt selten</small>" : "",
    marken = Object.keys(MARKEN)
      .filter((k) => sieht[k])
      .map((k) => `${MARKEN[k]} ${UEBUNGEN[sieht[k]]}`)
      .join(" ");
  return `<button class="pl ${gewaehlt ? "passt" : ""}" data-a="einzelwer" data-v="${p.id}">${kuerzel(p.pos)}<span>${sicher(p.n)} <span class="alter">${p.age} J.</span>${hinweis}</span>${talentsterne(p, "co")}<i class="y">${alsStaerke(p.s)}</i>${fitnessfeld(p)}${marken ? `<small class="kann">${marken}</small>` : ""}</button>`;
}

function auswahl(c, nr) {
  const p = spielerVon(c, zustand.einzel.id),
    jetzt = c.einzel?.[nr];
  if (p)
    return `<div class="stdwahl"><p class="y">Woran arbeitet ${sicher(p.n)}?</p>${urteil(p, "co")}<div class="row">${wertnamen(p)
      .map((k) => `<button data-a="einzelwert" data-v="${k}" class="${jetzt?.[0] === p.id && jetzt[1] === k ? "on" : ""}">${UEBUNGEN[k]}</button>`)
      .join("")}</div></div>`;
  const folge = "TAMS";
  return `<div class="stdwahl"><p class="y">Wer bleibt länger?</p><p class="dim">Junge Talente, die oft spielen, lernen am schnellsten. + kann er gut, − eher nicht, soweit dein Trainerstab das sieht.</p><div class="schuetzen ueben"><div class="pl hd"><span></span><span></span><i title="Talent, geschätzt">Tal</i><i title="Stärke">St</i><i>Fit</i></div>${[...c.pl]
    .filter((q) => !c.einzel?.some(([id], i) => id === q.id && i !== nr))
    .sort((a, b) => folge.indexOf(a.pos) - folge.indexOf(b.pos) || a.age - b.age)
    .map((q) => uebungszeile(q, jetzt?.[0] === q.id))
    .join("")}</div>${jetzt ? '<button data-a="einzelwer" data-v="0" class="breit">Niemand</button>' : ""}</div>`;
}

export function einzeltraining(S, h, c) {
  const paar = mentorenpaar(S, h),
    platz = (nr) => {
      const [id, k] = c.einzel?.[nr] || [],
        p = id != null && spielerVon(c, id),
        offen = zustand.einzel?.nr === nr;
      return `<button data-a="einzel" data-v="${nr}" class="${offen ? "on" : ""}" aria-expanded="${offen}">${p ? `${sicher(p.n)}<br><small>${UEBUNGEN[k]}${p.inj ? ", verletzt" : ""}</small>` : `Platz ${nr + 1}<br><small>frei</small>`}</button>`;
    };
  return `<div class="box standards"><h2>Einzeltraining</h2><p class="dim">Für ${EINZEL_MAX === 2 ? "zwei" : EINZEL_MAX} ist auf dem Nebenplatz Licht. Wer dort übt, bleibt länger als die anderen und kommt müder heim. Das gilt, bis du es änderst.</p><div class="paar">${Array.from({ length: EINZEL_MAX }, (_, i) => platz(i)).join("")}</div>${zustand.einzel ? auswahl(c, zustand.einzel.nr) : ""}${paar ? `<p>${sicher(paar.alt.n)} hat ${sicher(paar.jung.n)} unter seine Fittiche genommen.</p>` : ""}</div>`;
}

/** Nur in der ersten Woche der Vorbereitung. */
export function lagerwahl(S, h) {
  if (!darfInsLager(S)) return "";
  const { ziel, punkt } = h.lager || {};
  return `<div class="box"><h2>Trainingslager</h2>${kachelleiste("lager", ziel || "", [
    ["", "Zu Hause", "kostet nichts"],
    ...Object.entries(LAGER.ziele).map(([k, z]) => [k, z.name, alsMark(lagerkosten(S, h, k)), !kannZahlen(S, h, k)]),
  ])}<p class="dim erklaerung">${ziel ? LAGER.ziele[ziel].text : LAGER.zuhause}</p>${
    ziel
      ? `<p>Schwerpunkt</p>${kachelleiste("lagerpunkt", punkt, Object.entries(LAGER.punkte).map(([k, q]) => [k, q.name]))}<p class="dim erklaerung">${LAGER.punkte[punkt].text} Los geht es mit dieser Woche, bezahlt wird bei der Abfahrt.</p>`
      : ""
  }</div>`;
}

export const aktionen = {
  int(v) {
    if (!aktuellerManager().trainiert) aktuellerVerein().int = +v;
  },
  einzel(v) {
    zustand.einzel = zustand.einzel?.nr === +v ? null : { nr: +v };
  },
  einzelwer(v) {
    if (+v) return void (zustand.einzel = { ...zustand.einzel, id: +v });
    setzeEinzel(aktuellerVerein(), zustand.einzel.nr);
    zustand.einzel = null;
  },
  einzelwert(k) {
    const c = aktuellerVerein(),
      { nr, id } = zustand.einzel;
    setzeEinzel(c, nr, spielerVon(c, id), k);
    zustand.einzel = null;
  },
  lager(v) {
    waehleLager(zustand.spiel, aktuellerManager(), v);
  },
  lagerpunkt(v) {
    const h = aktuellerManager();
    if (h.lager) waehleLager(zustand.spiel, h, h.lager.ziel, v);
  },
};
