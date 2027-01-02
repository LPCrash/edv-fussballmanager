/* Wiederverwendbare Teile der Oberfläche */
import { EIGENSCHAFTEN, EINGESPIELT, FORMATIONEN, SPIELWEISEN, SYSTEME, TRAINING, VEREINE } from "../datenbank/index.js";
import { bericht } from "../kern/beobachtung.js";
import { beschreibeFuer } from "../kern/beschreibung.js";
import { beschreibeTaktik } from "../kern/spielweise.js";
import { eingespieltstufe } from "../kern/eingespieltheit.js";
import { MUEDE } from "../kern/kabine.js";
import { hoertAuf } from "../kern/woche.js";
import { istLuecke, kennungAnPlatz, platzVon, tauschPasst } from "../kern/aufstellung.js";
import {
  MANNSCHAFTSTEILE,
  POSITIONEN,
  einsatzbereit,
  kannPosition,
  spielerVon,
  TOPFIT,
  uebungsstand,
} from "../kern/spieler.js";
import { geschaetztesTalent, kenntnis, mitarbeiterAuf } from "../kern/mitarbeiter.js";
import { WACKELT, uebbar } from "../kern/uebung.js";
import { aktuellerManager, aktuellerVerein, standname, zustand } from "./zustand.js";
import { bankansicht, gezeigt, merkeVor } from "../kern/bank.js";
import { gelbeVon, istVorbelastet, kontoname, sperreVon } from "../kern/karten.js";
import { torminute } from "../kern/spielzeit.js";
import { naechstesKonto, spielklasse } from "../kern/europa.js";
import { reinerText } from "../kern/spieltexte.js";
import { markierer } from "./markierung.js";
import { trikotfarben } from "./trikot.js";

export const $ = (q) => document.querySelector(q);

export const app = $("#app");

/** Macht Text sicher für die Ausgabe als HTML. */
export const sicher = (t) => String(t).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt() + ";");

const SILBEN = new Map(VEREINE.filter((v) => v.silben).map((v) => [v.kurz, v.silben]));

/** Vereinsname, der bei Platzmangel an der richtigen Stelle umbricht: „Schwarzwald-heim“. */
export const trennbar = (name) => (SILBEN.get(name) || name).split("|").map(sicher).join("&shy;");

/** Voller Vereinsname für Tabellen, Ergebnisse und Anzeigetafel („Drizzle City“). Er steht etwas kleiner und bricht
    bei Platzmangel um, lange Wörter an ihrer Trennstelle. Alte Spielberichte kennen nur den kurzen Namen. */
export const listenname = ({ n, s }) =>
  `<span class="voll">${n ? sicher(n).replace(sicher(s), () => trennbar(s)) : trennbar(s)}</span>`;

/** Stärke, überall mit einer Nachkommastelle. */
export const alsStaerke = (s) => s.toFixed(1).replace(".", ",");

/** Name auf einem kleinen Schild in den Farben des Trikots. */
export const namensschild = (name, trikot) =>
  `<span class="schild" style="${trikotfarben(trikot)}">${sicher(name)}</span>`;

const PFEILE = { rein: '<span class="g">▲</span> ', raus: '<span class="r">▼</span> ' };

/** Spieltagszeile als HTML, alle Namen als Schild ihrer Mannschaft. Ohne laufende Partie stehen die
    `farben` der Seiten dabei. */
export const zeilentext = (l, farben) =>
  l.teile
    ? l.teile
        .map((x) => (x.n == null ? sicher(x) : mitPfeil(x.pfeil, namensschild(x.n, (farben || zustand.partie.trikots[l.g])[x.s]))))
        .join("")
        /* Satzzeichen bleiben am Schild, sonst rutschen sie allein in die nächste Zeile */
        .replace(/<span class="schild"[^>]*>[^<]*<\/span>[!,.:]/g, '<span class="fest">$&</span>')
    : sicher(l.t);

/** Wechsel: Der Pfeil bleibt am Namen, auch wenn die Zeile umbricht. */
const mitPfeil = (pfeil, schild) => (pfeil ? `<span class="fest">${PFEILE[pfeil]}${schild}</span>` : schild);

/** Zeile zu einer Mannschaft außerhalb der Spielberechnung, etwa ein Wechsel. */
export function mannschaftszeile(x, k, stuecke) {
  const { d, min } = zustand.partie,
    g = d.findIndex((m) => m.s.includes(x)),
    s = d[g].s.indexOf(x),
    teile = stuecke.map((q) => (q.n == null ? q : { ...q, s }));
  return { min, k, g, ci: x.ci, hu: true, t: reinerText(teile), teile };
}

/** Die Ränge nach einem Tor für Seite `s`: vor allem Heimfans und ein kleiner Gästeblock,
    auf neutralem Platz halb und halb. Nur die Fans des Torschützen reißen die Arme hoch, ohne `s` alle. */
export function raenge(g, s) {
  const P = zustand.partie;
  return `<div class="raenge" aria-hidden="true">${(P.d[g].neutral ? [3, 3] : [5, 2])
    .map((n, i) => {
      const fans = Array(n).fill(s == null || i === s ? "\\o/" : ":-(");
      return `<span style="${trikotfarben(P.trikots[g][i])}">${fans.join(" ")}</span>`;
    })
    .join("")}</div>`;
}

export const alsMark = (v) => (v < 0 ? "−" : "") + Math.abs(Math.round(v)).toLocaleString("de") + " T";

export const formpfeil = (f) => (f >= 1 ? '<i class="g">▲</i>' : f <= -1 ? '<i class="r">▼</i>' : "<i>–</i>");

const pfeile = (v) => (v > 0 ? "▲" : "▼").repeat(Math.abs(v) >= 6 ? 3 : Math.abs(v) >= 3 ? 2 : 1);
/** Grüne oder rote Pfeile, ein bis drei, je nach Größe von `v`. */
export const tendenz = (v) =>
  `<span class="fest ${v > 0 ? "g" : "r"}" role="img" aria-label="${v > 0 ? "besser" : "schlechter"}">${pfeile(v)}</span>`;

/** Laune als Stufe statt in Prozent: `nr` von unten gezählt, dahinter die Richtung seit dem letzten Spiel. */
export function launezeile(titel, stufen, nr, gruende = []) {
  const v = gruende.reduce((s, [, w]) => s + w, 0);
  return `${titel}: <span class="${["r", "r", "y"][nr] || "g"}">${stufen[nr].name}</span>${Math.abs(v) >= 0.5 ? ` ${tendenz(v)}` : ""}`;
}

/** Was die Laune seit dem letzten Spiel verändert hat, das Wichtigste zuerst. */
export function launegruende(gruende = []) {
  const liste = gruende
    .filter(([, v]) => Math.abs(v) >= 0.5)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 3)
    .map(([grund, v]) => `<li>${tendenz(v)} ${sicher(grund)}</li>`);
  return liste.length ? `<ul class="gruende">${liste.join("")}</ul>` : "";
}

/** Wie gut eine Fähigkeit sitzt, in Worten: [ab, gute Fähigkeit, Macke]. */
const AUSPRAEGUNG = [
  [0, "eingerostet", "fast geheilt"],
  [WACKELT, "wackelig", "selten"],
  [45, "solide", "spürbar"],
  [65, "geschliffen", "kräftig"],
  [85, "meisterhaft", "chronisch"],
];

/** „solide“: wie gut die Fähigkeit sitzt, rot, wenn sie bald verloren geht. Leer bei Charaktersache. */
export function uebungsangabe(p) {
  if (!uebbar(p)) return "";
  const v = uebungsstand(p),
    { macke } = EIGENSCHAFTEN[p.t],
    stufe = AUSPRAEGUNG.findLast(([ab]) => v >= ab);
  return `<span class="fest ${v < WACKELT && !macke ? "r" : ""}">${stufe[macke ? 2 : 1]}</span>`;
}

/** Was eine Fähigkeit bewirkt, wie gut sie sitzt und welches Training etwas daran ändert. */
export function faehigkeitstext(p) {
  const { wirkung, training, macke } = EIGENSCHAFTEN[p.t];
  return (
    wirkung +
    (training
      ? ` Derzeit ${uebungsangabe(p)}, das Training „${TRAINING[training].name}“ ${macke ? "gewöhnt es ihm ab" : "macht ihn besser"}.`
      : " Das ist Charaktersache, da hilft kein Training.")
  );
}

/** Name einer Fähigkeit und was sie bewirkt. */
export const wirkungstext = (p) =>
  p.t ? `<p><span class="c">${EIGENSCHAFTEN[p.t].name}:</span> ${faehigkeitstext(p)}</p>` : "";

/** Wer urteilt, wenn der Posten unbesetzt ist. */
const LAIE = { co: "Zeugwart", scout: "Taxifahrer", jugend: "Platzwart" };

/** Was der Mitarbeiter auf diesem Posten über den Spieler erzählt, in Worten, siehe beschreibung.js. */
const urteilstext = (h, p, posten) =>
  `<span class="c">${sicher(mitarbeiterAuf(h, posten)?.name || LAIE[posten])}:</span> „${sicher(beschreibeFuer(h, p, posten))}“`;
export const urteil = (p, posten) => `<p class="spruch">${urteilstext(aktuellerManager(), p, posten)}</p>`;

/** Wie sicher die Schätzung ist, je Stufe von `kenntnis`. */
const SICHERHEIT = ["nur geraten", "sehr unsicher", "unsicher", "ziemlich sicher", "fast sicher"];

/** Talent als ein bis drei Sterne mit halben Stufen, passend zu den fünf Stufen in `talent.js`. Gezeigt
    wird nur die Schätzung des Mitarbeiters auf diesem Posten, nie der wahre Wert. Je heller die Sterne, desto besser
    kennt man den Spieler. */
export function talentsterne(p, posten) {
  const h = aktuellerManager(),
    n = (geschaetztesTalent(h, p, posten) + 1) / 2,
    k = kenntnis(h, posten);
  return `<span class="sterne kennt${k}" role="img" aria-label="Talent etwa ${String(n).replace(".", ",")} von 3 Sternen, ${SICHERHEIT[k]}">★★★<b style="width:${Math.round((n / 3) * 100)}%">★★★</b></span>`;
}

/** Zeile unter Name und Alter: Ausfall, Karriereende, Gelbe Karten und Tore. Karten und Sperren gelten für
    den Wettbewerb `konto`, siehe karten.js. */
export function spielerangaben(p, konto = "L") {
  const gelbe = gelbeVon(p, konto),
    gesperrt = sperreVon(p, konto),
    wo = kontoname(konto) && ` ${kontoname(konto)}`;
  const ausfall = p.inj
    ? `<span class="r">verletzt${p.nu ? "" : ", " + p.inj + " Wo."}</span>`
    : gesperrt
      ? `<span class="r">gesperrt, ${gesperrt} Sp.${wo}</span>`
      : "";
  return [
    ausfall,
    hoertAuf(zustand.spiel, p) ? "hört im Sommer auf" : "",
    gelbe ? `<span class="${istVorbelastet(p, konto) ? "r" : ""}">${gelbe} Gelbe${wo}</span>` : "",
    p.g ? p.g + (p.g === 1 ? " Tor" : " Tore") : "",
  ]
    .filter(Boolean)
    .map((x, i, alle) => `<span class="fest">${x}${i < alle.length - 1 ? "," : ""}</span>`)
    .join(" ");
}

/** Die Fähigkeit steht in jeder Liste auf einer eigenen Zeile, die unter alle Spalten reicht. Dadurch
    bricht sie auch am Handy nicht um. */
export const faehigkeitszeile = (p) =>
  p.t ? `<small class="kann">${[EIGENSCHAFTEN[p.t].name, uebungsangabe(p)].filter(Boolean).join(", ")}</small>` : "";

/** Kürzel einer Position in ihrer Farbe, überall dieselbe. */
export const kuerzel = (pos) => `<span class="pos pos-${pos}">${POSITIONEN[pos]}</span>`;

/** Kleine Gelbe Karte für alle, die im laufenden Spiel schon verwarnt sind. */
const GELBE_KARTE = '<span class="karte" role="img" aria-label="hat Gelb" title="In diesem Spiel verwarnt"></span>';

/** Während des Spiels zählt dessen Wettbewerb, im Büro der des nächsten Spiels. */
const gezeigtesKonto = () =>
  zustand.partie?.bench?.konto ?? naechstesKonto(zustand.spiel, aktuellerManager().club);

/** Kennzeichen für den Publikumsliebling des Vereins `c`, leer bei allen anderen. */
export const lieblingsmarke = (c, p) => (c.lieb === p.id ? '<span class="liebling">Liebling der Kurve</span>' : "");

/** „2,5“ */
export const alsNote = (n) => String(n).replace(".", ",");

/** Schulnote in Farbe: gute grün, schlechte rot. */
export const notenfeld = (n) => `<i class="note ${n == null ? "" : n <= 2 ? "g" : n >= 5 ? "r" : ""}">${n == null ? "–" : alsNote(n)}</i>`;

const KARTEN = { gelb: "Gelb", gelbrot: "Gelb-Rot", rot: "Rot" };

/** Kleine Karte mit Minute für eine Karte aus `kartenIm`. */
const kartenzeichen = ([, art, min]) =>
  `<span class="karte ${art}" role="img" aria-label="${KARTEN[art]}" title="${KARTEN[art]}"></span>${min == null ? "" : ` <small>${torminute(min)}</small>`}`;

/** „Karten beim Gegner: K. Higgins ▮ 74.“, leer ohne Karten */
export const kartenzeile = (titel, karten) =>
  karten?.length ? `<p>${titel}: ${karten.map((k) => `<span class="gesehen">${sicher(k[0])} ${kartenzeichen(k)}</span>`).join(", ")}</p>` : "";

/** Überschrift und je Spieler eine Zeile mit [Position, Name, Note, ausgewechselt]. `karten` siehe `kartenIm`. */
export const notenliste = (titel, zeilen, karten = []) =>
  `<h3>${sicher(titel)}</h3><ul>${zeilen
    .map(([pos, n, note, raus]) => {
      const seine = karten.filter(([name]) => name === n),
        /* Beim Platzverweis sagt die Karte schon, warum er fehlt */
        wechsel = raus && !seine.some(([, art]) => art !== "gelb");
      return `<li class="${raus ? "dim" : ""}">${kuerzel(pos)}<span>${sicher(n)}${seine.map((k) => ` ${kartenzeichen(k)}`).join("")}${wechsel ? " <small>raus</small>" : ""}</span>${notenfeld(note)}</li>`;
    })
    .join("")}</ul>`;

/** Fitness in fünf Stufen: [ab, Name, Farbe]. Genauer braucht es niemand: 5 Punkte sind kaum zu merken. */
const FITNESS = [
  [0, "platt", "r"],
  [50, "müde", "y"],
  [MUEDE, "angeschlagen", "y"],
  [TOPFIT, "fit", "g"],
  [90, "topfit", "g"],
];
const fitnessstufe = (p) => FITNESS.findLastIndex(([ab]) => p.fit >= ab);

/** Ein bis fünf gefüllte Kästchen, für die Liste. Das Wort steht beim Antippen da. */
export function fitnessfeld(p) {
  const nr = fitnessstufe(p);
  return `<i class="fitness ${FITNESS[nr][2]}" role="img" aria-label="${FITNESS[nr][1]}">${FITNESS.map((_, i) => `<b class="${i <= nr ? "voll" : ""}"></b>`).join("")}</i>`;
}

/** Zeile eines Spielers. `slot` ist die verlangte Position, leer auf der Bank. */
export function spielerzeile(p, slot, { dis, passt, note } = {}) {
  const hinweise = [
    slot && slot !== p.pos
      ? kannPosition(p, slot)
        ? `<span class="passend">kann auch ${POSITIONEN[slot]}</span>`
        : `<span class="falsch">${POSITIONEN[p.pos]} statt ${POSITIONEN[slot]}</span>`
      : "",
    lieblingsmarke(zustand.partie?.bench?.c ?? aktuellerVerein(), p),
    spielerangaben(p, gezeigtesKonto()),
  ]
    .filter(Boolean)
    .join(" ");
  /* Während eines Spiels zählt nicht das Talent, sondern die Note */
  const talent = zustand.partie ? notenfeld(note) : talentsterne(p, "co"),
    verwarnt = !!zustand.partie?.bench && gezeigt(zustand.partie.bench).yel.includes(p.id);
  return `<button class="pl mit ${zustand.partie ? "benotet" : ""} ${slot ? "platz-" + slot : ""} ${zustand.markiert === p.id ? "sel" : ""} ${passt ? "passt" : ""}" data-a="pl" data-v="${p.id}" ${dis ? "disabled" : ""}>${kuerzel(p.pos)}<span>${sicher(p.n)}${verwarnt ? GELBE_KARTE : ""} <span class="alter">${p.age} J.${passt ? ' <span class="passend">passt</span>' : ""}</span>${hinweise ? `<small>${hinweise}</small>` : ""}</span>${talent}<i class="y">${alsStaerke(p.s)}</i>${formpfeil(p.form)}${fitnessfeld(p)}${faehigkeitszeile(p)}</button>`;
}

export const listenkopf = (t) =>
  `<div class="pl hd mit ${zustand.partie ? "benotet" : ""}"><span></span><span>${t}</span>${zustand.partie ? '<i class="note" title="Schulnote für dieses Spiel">Note</i>' : '<i title="Talent, geschätzt">Tal</i>'}<i title="Stärke">St</i><i title="Form">Fo</i><i>Fit</i></div>`;

/** Gelber Punkt an einem Reiter: Hier gibt es etwas zu entscheiden. */
export const PUNKT = '<i class="offen" role="img" aria-label="Hier wartet etwas"></i>';

/** Reiter unter den Hauptreitern; jeder Eintrag ist [Wert, Name, mit Punkt]. */
export const reiter = (aktion, aktiv, liste, klasse = "") =>
  `<div class="reiter ${klasse}" role="tablist">${liste
    .map(
      ([v, name, punkt]) =>
        `<button role="tab" data-a="${aktion}" data-v="${v}" aria-selected="${v === aktiv}" class="${v === aktiv ? "on" : ""}">${name}${punkt ? PUNKT : ""}</button>`,
    )
    .join("")}</div>`;

/** Knopf „?“, der eine Erklärung auf- und zuklappt. Gibt es auf einer Seite mehrere, hat jede ihr `thema`. */
export const hilfeknopf = (thema) => {
  const offen = zustand.hilfe === (thema || true);
  return `<button data-a="hilfe" ${thema ? `data-v="${thema}"` : ""} aria-label="Erklärung" aria-expanded="${offen}" class="${offen ? "on" : ""}">?</button>`;
};

const hilfeElf = () => `<div class="hilfe"><p>Die Elf ist nach Mannschaftsteilen sortiert. Überschrift und Farbstreifen zeigen, wer dort hingehört: ${kuerzel("T")} Torwart, ${kuerzel("A")} Abwehr, ${kuerzel("M")} Mittelfeld, ${kuerzel("S")} Sturm.</p><p>Das Kürzel vor dem Namen hat der Spieler gelernt, auf dem Platz wie auf der Bank.</p><p><span class="falsch">ST statt AB</span>: Ein Stürmer steht in der Abwehr. Wie gut das geht, hängt davon ab, was er kann. Ungewohnt ist es immer, und am schlimmsten wird es im Tor.</p><p><span class="passend">passt</span>: Dieser Tausch bringt jemanden auf seine gelernte Position. Das erscheint, sobald du einen Spieler antippst.</p><p><span class="r">unbesetzt</span>: Nach einer Roten Karte bleibt ein Platz leer. Tippe die Lücke und einen Mitspieler an, dann tauschen die beiden den Platz. Das kostet keinen Wechsel. Von der Bank darf niemand die Lücke füllen.</p>${zustand.partie ? `<p>${GELBE_KARTE} neben dem Namen: Der Spieler hat in diesem Spiel schon Gelb, bei der nächsten Karte droht Gelb-Rot. Die Zahl unter dem Namen zählt alle Gelben der Saison in diesem Wettbewerb.</p>` : ""}${zustand.partie ? `<p><span class="y">Note</span>: Schulnote für dieses Spiel von 1 bis 6, ab einer Viertelstunde auf dem Platz. Sie kann täuschen: Manchmal ist es nur Pech.</p>` : ""}<p>Neben dem Namen steht das Alter, darunter Verletzung oder Sperre, die Gelben Karten, die Tore und die besondere Fähigkeit. Tippst du einen Spieler an, steht oben, was der Co-Trainer von ihm hält und was seine Fähigkeit bewirkt. Je besser der Co-Trainer, desto eher stimmt es.</p><p>Gelbe Karten zählen je Wettbewerb: Ein Spiel Pause gibt es in der Liga nach der fünften, im DAU-Pokal nach der zweiten, im Europapokal nach der dritten. Droht die Sperre, wird die Zahl <span class="r">rot</span>. Gelb-Rot kostet ein Spiel, die Gelbe davor zählt dann nicht mit. Glatt Rot: Eine Notbremse kostet zwei Spiele, ein grobes Foul drei, eine Tätlichkeit vier. Gesperrt ist man nur in dem Wettbewerb, in dem es passiert ist. Im Sommer verfallen Gelbe Karten, Sperren nach Rot gelten weiter. Hier steht immer der Stand für das nächste Spiel.</p><p>Wer länger verletzt war, kommt außer Form zurück. Training und Einsätze helfen, ein guter Physio mildert den Einbruch.</p><p>Das Wort hinter der Fähigkeit sagt, wie gut sie sitzt, von „eingerostet“ bis „meisterhaft“. Je besser, desto stärker wirkt sie. Passendes Training und gute Aktionen im Spiel helfen. Wer nie übt oder oft patzt, verliert sie irgendwann ganz. Mit etwas Glück lernt jemand eine neue.</p><p><span class="y">St</span>: Stärke, höchstens 10.</p><p><span class="y">Tal</span>: Talent, ein bis drei Sterne, auch halbe. Es sagt, wie viel jemand noch dazulernt. Am meisten zählt es bis 23, danach jedes Jahr etwas weniger. Der Wert ist nur geschätzt. Je heller die Sterne leuchten, desto besser kennt ihr den Spieler und desto öfter stimmt es. Die eigene Mannschaft kennt ihr am besten, ein guter Co-Trainer hilft dabei. Bei fremden Spielern hilft der Scout, bei der Jugend der Jugendleiter.</p><p><span class="y">Fo</span>: Form, <span class="g">▲</span> gut, – normal, <span class="r">▼</span> schlecht.</p><p><span class="y">Fit</span>: Fitness in fünf Kästchen. <span class="g">Grün</span> ist fit, bei <span class="y">Gelb</span> werden die Beine schwer, bei <span class="r">Rot</span> braucht er eine Pause. Müde Spieler sind schwächer.</p></div>`;

/** Wer zum angetippten Spieler oder zur angetippten Lücke passt, als Prüfung für jede Kennung. */
function passendZu(xi, sl, c) {
  const m = zustand.markiert,
    platz = (k) => sl[platzVon(xi, k)],
    wer = (k) => (istLuecke(k) ? { pos: null } : spielerVon(c, k));
  return (k) => {
    if (m == null || k === m || !wer(m) || !wer(k)) return false;
    /* Eine Lücke lässt sich nur auf dem Feld verschieben, nicht von der Bank füllen */
    if ((istLuecke(m) && !platz(k)) || (istLuecke(k) && !platz(m))) return false;
    return tauschPasst(wer(m), platz(m), wer(k), platz(k));
  };
}

/** Was als Nächstes anzutippen ist und welche Position gesucht wird. */
export function tauschhinweis(xi, sl, c, bn, dis) {
  const k = zustand.markiert;
  if (k == null || (!istLuecke(k) && !spielerVon(c, k))) return "";
  const slot = sl[platzVon(xi, k)];
  if (istLuecke(k))
    return `Lücke: ${kuerzel(slot)}. Tippe an, wer aus der Elf dorthin rücken soll. Die Lücke wandert auf seinen Platz.`;
  const { t } = spielerVon(c, k),
    stufe = FITNESS[fitnessstufe(spielerVon(c, k))],
    wirkung =
      /* Auf der Trainerbank zählt der Manager dieser Mannschaft, nicht wer im Büro dran war */
      `<span class="urteil">${urteilstext(zustand.spiel.hum.find((h) => zustand.spiel.clubs[h.club] === c) || aktuellerManager(), spielerVon(c, k), "co")}</span><br>Fitness: <span class="${stufe[2]}">${stufe[1]}</span><br>` + (t ? `<span class="c">${EIGENSCHAFTEN[t].name}: ${faehigkeitstext(spielerVon(c, k))}</span><br>` : ""),
    passt = passendZu(xi, sl, c),
    da = [
      ...xi.map((_, i) => kennungAnPlatz(xi, i)),
      ...(dis ? [] : bn.filter((p) => einsatzbereit(p, gezeigtesKonto())).map((p) => p.id)),
    ].some(passt);
  return `${wirkung}${slot ? `Gesucht: ${kuerzel(slot)}` : `${sicher(spielerVon(c, k).n)} spielt ${kuerzel(spielerVon(c, k).pos)}`}. ${da ? `Passende ${slot ? "Spieler" : "Plätze"} sind markiert.` : "Gerade passt keiner genau."}`;
}

/** Leerer Platz in der Elf, antippbar wie ein Spieler. */
const lueckenzeile = (kennung, slot, passt) =>
  `<button class="pl platz-${slot} ${zustand.markiert === kennung ? "sel" : ""} ${passt ? "passt" : ""}" data-a="pl" data-v="${kennung}">${kuerzel(slot)}<span><span class="r">unbesetzt, ${POSITIONEN[slot]} fehlt</span>${passt ? ' <span class="passend">passt</span>' : ""}<small>Lücke verschieben</small></span></button>`;

/** `note(p)` liefert während eines Spiels die Schulnote. */
export function aufstellungsliste(xi, sl, c, bn, dis, note = () => null) {
  const passt = passendZu(xi, sl, c),
    elf = xi
      .map((id, i) => {
        const p = spielerVon(c, id),
          slot = sl[i];
        return (
          (slot !== sl[i - 1]
            ? `<h3 class="teil platz-${slot}">${MANNSCHAFTSTEILE[slot]} <small>${sl.filter((x) => x === slot).length} × ${POSITIONEN[slot]}</small></h3>`
            : "") +
          (p
            ? spielerzeile(p, slot, { passt: passt(id), note: note(p) })
            : lueckenzeile(kennungAnPlatz(xi, i), slot, passt(kennungAnPlatz(xi, i))))
        );
      })
      .join(""),
    folge = Object.keys(POSITIONEN),
    bank = [...bn]
      .sort((a, b) => folge.indexOf(a.pos) - folge.indexOf(b.pos))
      .map((p) => {
        const aus = dis || !einsatzbereit(p, gezeigtesKonto());
        return spielerzeile(p, "", { dis: aus, passt: !aus && passt(p.id) });
      })
      .join("");
  return `<div class="cols"><div class="box"><div class="blatt links"><h2>Die Elf</h2>${hilfeknopf()}</div>${zustand.hilfe ? hilfeElf() : ""}${listenkopf("")}${elf}</div><div class="box"><h2>Bank</h2>${listenkopf("")}${bank}</div></div>`;
}

export const knopfleiste = (a, cur, o) =>
  `<div class="row" style="margin-bottom:10px">${o.map(([v, n]) => `<button data-a="${a}" data-v="${v}" class="${cur == v ? "on" : ""}">${n}</button>`).join("")}</div>`;

/** Kacheln mit Name und kurzer Erklärung; jeder Eintrag ist [Wert, Name, Erklärung], die Erklärung darf fehlen. */
export const kachelleiste = (a, cur, o, klasse = "") =>
  `<div class="kacheln ${klasse}">${o.map(([v, n, text, aus]) => `<button data-a="${a}" data-v="${v}" class="kachel ${cur === v ? "on" : ""}" ${aus ? "disabled" : ""}>${n}${text ? `<small>${text}</small>` : ""}</button>`).join("")}</div>`;

/* Nur Stimmung und Preis. Was wogegen hilft, sollen die Spieler selbst herausfinden. */
const AUSRICHTUNG = {
  "-1": "Wenig los, vorn wie hinten.",
  0: "Von allem etwas, von nichts zu viel.",
  2: "Früh stören, kostet viel Kraft.",
  1: "Volles Risiko.",
};
const EINSATZ = {
  "-1": "Saubere Hosen, frische Beine.",
  0: "Hart, aber herzlich.",
  2: "Fallen, rollen, Zeit gewinnen. Der Schiri schaut zu.",
  1: "Es wird gegrätscht. Der Schiri zählt mit.",
};
const erklaerung = (t) => `<p class="dim erklaerung">${t}</p>`;

/** Eingespieltheit als fünf Kästchen, auf den kleinen Knöpfen ist kein Platz für Worte. */
function kaestchen(wert) {
  const nr = eingespieltstufe(wert);
  return `<span class="kaestchen" role="img" aria-label="${EINGESPIELT[nr].name}">${EINGESPIELT.map((_, i) => `<i class="${i <= nr ? "voll" : ""}"></i>`).join("")}</span>`;
}

/** Eingespieltheit in Worten. `vorher` zeigt dazu, ob es besser oder schlechter geworden ist. */
export const eingespieltzeile = (f, wert, vorher = wert) =>
  `<p>${launezeile(`Eingespielt im ${f}`, EINGESPIELT, eingespieltstufe(wert), [["", wert - vorher]])}</p>`;

/** Die Spielsysteme mit der Eingespieltheit `wert(f)`, darunter der Charakter des gewählten. */
export const systemwahl = (f, wert) =>
  `<div class="systeme">${knopfleiste(
    "form",
    f,
    Object.keys(FORMATIONEN).map((k) => [k, `${k}<br>${kaestchen(wert(k))}`]),
  )}</div>${eingespieltzeile(f, wert(f))}${erklaerung(SYSTEME[f].wirkung)}`;

/** Spielweise, Ausrichtung und Einsatz. */
export const taktikwahl = (t) =>
  `<div class="vierer"><p>Spielweise</p>${knopfleiste(
    "sw",
    t.sw,
    Object.entries(SPIELWEISEN).map(([k, w]) => [k, w.name]),
  )}${erklaerung(SPIELWEISEN[t.sw].wirkung)}<p>Ausrichtung</p>${knopfleiste("aus", t.aus, [
    [-1, "Mauern"],
    [0, "Normal"],
    [2, "Pressing"],
    [1, "Alle vor"],
  ])}${erklaerung(AUSRICHTUNG[t.aus])}<p>Einsatz</p>${knopfleiste("ein", t.ein, [
    [-1, "Brav"],
    [0, "Normal"],
    [2, "Abgezockt"],
    [1, "Eisenhart"],
  ])}${erklaerung(EINSATZ[t.ein])}</div>`;

/** Was der Scout über den nächsten Gegner glaubt; leer ohne Scout. */
export function scoutbericht(h) {
  const b = bericht(zustand.spiel, h);
  return b
    ? `<p class="c">Scout: Gegner spielt meistens <span style="white-space:nowrap">${b.system}</span>${b.sw ? ` ${beschreibeTaktik(b)}` : ""}.</p><p>${b.schwach.text}</p>`
    : "";
}

/** Ergebnisse als Liste; jede Zeile ist { h, a, erg, neu }. `eigene` sind die Vereine der Manager. */
export function ergebnisliste(zeilen, eigene) {
  const marke = markierer(eigene),
    /* Im deutschen Pokal steht die Liga dabei: (1) bis (3), (A) für Amateure */
    liga = (i) => {
      const k = spielklasse(zustand.spiel, i);
      return `<small>(${k > 3 ? "A" : k})</small>`;
    },
    verein = (i, wb) =>
      `<span ${marke(i)}>${wb === "P" ? `<i>${listenname(zustand.spiel.clubs[i])}</i>${liga(i)}` : listenname(zustand.spiel.clubs[i])}</span>`;
  return zeilen
    .map(
      ({ h, a, erg, neu, wb, aus }) =>
        `<div class="gm ${neu ? "new" : aus ? "aus" : ""} ${wb === "P" ? "klasse" : ""}">${verein(h, wb)}<b>${erg.join(":")}</b>${verein(a, wb)}</div>`,
    )
    .join("");
}

/** Eine Ergebnisliste, in der die Spiele der Manager oben stehen, durch eine Linie vom Rest getrennt. */
export const spieluebersicht = (managerspiele, andere, eigene) =>
  `${managerspiele.length ? `<div class="managerspiele">${ergebnisliste(managerspiele, eigene)}</div>` : ""}${ergebnisliste(andere, eigene)}`;

/** Name des Spielstands und der Weg zurück zur Startseite. */
export const spielstandwahl = () =>
  `<p class="dim">Spielstand: ${sicher(standname(zustand.spiel))}. ${zustand.ungesichert ? '<span class="r">Der Browser speichert gerade nicht. Vielleicht ist sein Speicher voll oder das Fenster privat.</span>' : "Gespeichert wird von selbst."}</p><button data-a="menue" class="breit">Spielstand wechseln</button>`;

export function fussleiste(b) {
  return `<div class="foot"><div>${b}</div></div>`;
}

/** Erster Tipp markiert, zweiter tauscht oder wechselt ein. Eine Lücke und ein Bankspieler
    kommen nicht zusammen, dann gilt der zweite Tipp als neuer erster. Auf der Trainerbank wird der Tausch
    nur vorgemerkt, siehe bank.js. */
export function tippeSpielerAn(id) {
  if (zustand.markiert == null) {
    zustand.markiert = id;
    return;
  }
  if (zustand.markiert === id) {
    zustand.markiert = null;
    return;
  }
  const x = zustand.partie && zustand.partie.bench,
    v = x && bankansicht(x),
    xi = x ? v.xi : aktuellerVerein().xi,
    i = platzVon(xi, zustand.markiert),
    j = platzVon(xi, id);
  if (x && i >= 0 && j >= 0) merkeVor(x, zustand.markiert, id);
  else if (i >= 0 && j >= 0) [xi[i], xi[j]] = [xi[j], xi[i]];
  else if ((i < 0 && j < 0) || istLuecke(zustand.markiert) || istLuecke(id)) {
    zustand.markiert = id;
    return;
  } else if (x) {
    if (v.subs) merkeVor(x, zustand.markiert, id);
  } else if (i >= 0) xi[i] = id;
  else xi[j] = zustand.markiert;
  zustand.markiert = null;
}
