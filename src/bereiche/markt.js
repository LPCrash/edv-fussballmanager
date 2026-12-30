/* Markt: Spieler kaufen, verkaufen, mit anderen Managern handeln, Meldungen */
import { TRANSFERS } from "../datenbank/index.js";
import { aktuellerManager, aktuellerVerein, neueMarktseite, zustand } from "../oberflaeche/zustand.js";
import { alsMark, knopfleiste, faehigkeitszeile, kuerzel, lieblingsmarke, sicher, spielerangaben, talentsterne, wirkungstext } from "../oberflaeche/bausteine.js";
import { VERLUST_STAMM, VERLUST_ZUGANG } from "../kern/eingespieltheit.js";
import { KADER_MAX, KADER_MIN, abgangVerboten, marktwert } from "../kern/kader.js";
import { mitarbeiterAuf } from "../kern/mitarbeiter.js";
import { SPIELTAGE } from "../kern/liga.js";
import { MANNSCHAFTSTEILE, POSITIONEN, gehaltVon, istUrgestein, spielerVon } from "../kern/spieler.js";
import {
  ZUGAENGE_MAX,
  abfindungFuer,
  aendereGebot,
  angebotFuer,
  angeboteAn,
  antworteMitBetrag,
  beendeGebot,
  beraterVon,
  biete,
  bieteManager,
  drueckbar,
  drueckeHandgeld,
  gebotshoehe,
  geboteFuer,
  handelshindernis,
  inDerLehre,
  istFrisch,
  kaufhindernis,
  lasseZiehen,
  lehneAb,
  marktOffen,
  marktwoche,
  schalteVerkauf,
  schlageEin,
  unterschreibe,
  verhandlung,
  verkaufe,
  verlangeMehr,
  zugaenge,
} from "../kern/transfers.js";

const staerke = (p) => p.s.toFixed(1).replace(".", ",");

const gehalt = (p) => alsMark(Math.max(1, gehaltVon(p)));

const nachPosition = (a, b) => "TAMS".indexOf(a.pos) - "TAMS".indexOf(b.pos) || b.s - a.s;

const absatz = (text, klasse = "") => (text ? `<p class="${klasse}">${text}</p>` : "");

/** Eine Zeile der Liste. Angetippt klappt darunter `detail` auf. Fremde schätzt der Scout ein. */
function zeile(p, schluessel, betrag, zusatz, detail, posten = "scout") {
  const offen = zustand.markt.offen === schluessel,
    angaben = [`${p.age} J.`, zusatz, spielerangaben(p)].filter(Boolean).join(" · ");
  return `<button class="pl handel ${offen ? "sel" : ""}" data-a="moffen" data-v="${schluessel}" aria-expanded="${offen}">${kuerzel(p.pos)}<span>${sicher(p.n)}</span>${talentsterne(p, posten)}<i class="y">${staerke(p)}</i><i>${alsMark(betrag)}</i><small class="breit">${angaben}</small>${faehigkeitszeile(p)}</button>${offen ? `<div class="akte">${detail()}</div>` : ""}`;
}

const kopf = (betrag) =>
  `<div class="pl handel hd"><span></span><span></span><i title="Talent, geschätzt">Tal</i><i title="Stärke">St</i><i>${betrag}</i></div>`;

/** Marktwert und Gehalt, für jede Akte gleich. Bei Fremden zählt, was der Spieler nach dem Wechsel wäre. */
const steckbrief = (p, fremd) => {
  const q = fremd && istUrgestein(p) ? { ...p, t: "" } : p;
  return `<p>Marktwert <span class="y">${alsMark(marktwert(q))}</span>, Gehalt ${gehalt(q)} pro Woche.</p>${wirkungstext(q)}${q === p ? "" : absatz("Vereinsurgestein ist er nur bei seinem Verein. Wechselt er, ist das vorbei, und die Fans dort sind enttäuscht.", "p")}`;
};

/** In Angeboten und Geboten unter dem Namen, falls es um den eigenen Publikumsliebling geht. */
const markiert = (p) => absatz(lieblingsmarke(aktuellerVerein(), p));

/** Warnung, bevor ein eigenes Vereinsurgestein oder der Publikumsliebling geht. */
const trauer = (p) =>
  (aktuellerVerein().lieb === p.id ? absatz("Der Liebling der Kurve! Geht er, brennt der Baum.", "r") : "") +
  (istUrgestein(p) ? absatz("Ein Vereinsurgestein! Geht er, sind die Fans schwer enttäuscht.", "r") : "");

/** Wo der Neue im eigenen Kader stünde. */
function vergleich(p) {
  const eigene = aktuellerVerein().pl.filter((q) => q.pos === p.pos),
    besser = eigene.filter((q) => q.s < p.s).length;
  return absatz(
    besser === eigene.length
      ? `${MANNSCHAFTSTEILE[p.pos]}: besser als alle deine ${eigene.length}.`
      : besser
        ? `${MANNSCHAFTSTEILE[p.pos]}: besser als ${besser} deiner ${eigene.length} Spieler.`
        : `${MANNSCHAFTSTEILE[p.pos]}: schwächer als alle, die du schon hast.`,
    "c",
  );
}

const spruch = (wer, text) => `<p class="spruch"><span class="c">${sicher(wer)}:</span> „${sicher(text.replace(/[„“]/g, ""))}“</p>`;

const knopf = (a, v, text, { aus, klasse = "" } = {}) =>
  `<button data-a="${a}" data-v="${v}" class="${klasse}" ${aus ? "disabled" : ""}>${text}</button>`;

/* ---------- Kaufen ---------- */

function verhandlungstext(e, p) {
  const S = zustand.spiel,
    h = aktuellerManager(),
    { cash } = aktuellerVerein(),
    v = verhandlung(h, e),
    b = beraterVon(e),
    nein = kaufhindernis(S, h, p);
  let t = `${absatz(sicher(TRANSFERS.gruende[e.grund]))}${steckbrief(p, true)}${vergleich(p)}`;
  if (v.stufe === 1) t += spruch(S.clubs[e.club].s, v.spruch);
  else t += v.aus && v.spruch === b.aus ? absatz(sicher(v.spruch), "r") : spruch(b.name, v.spruch);
  if (v.aus) return t + absatz("Hier geht bis zur nächsten Woche nichts mehr.", "r");
  if (nein) return t + absatz(nein, "r");
  if (v.stufe === 1) {
    const gebot = (art, text) => {
      const betrag = gebotshoehe(v, art);
      return knopf("mgebot", `${e.nr}/${art}`, `${text}<small>${alsMark(betrag)}</small>`, {
        aus: betrag > cash,
        klasse: "kachel",
      });
    };
    return `${t}<p>Ablöse: <span class="y">${alsMark(v.forderung)}</span>. Geduld: ${"●".repeat(v.geduld)}${"○".repeat(3 - v.geduld)}</p><div class="kacheln drei">${gebot("voll", "Zusagen")}${gebot("fair", "Etwas weniger")}${gebot("frech", "Frech bieten")}</div>${cash < v.forderung ? absatz("Dafür reicht die Kasse nicht ganz.", "r") : ""}`;
  }
  const preis = v.abloese + v.hand;
  return `${t}<p>Ablöse ${alsMark(v.abloese)}, Handgeld <span class="y">${alsMark(v.hand)}</span>. Berater ${sicher(b.name)}: ${sicher(b.macke)}.</p><div class="row">${knopf("mkauf", e.nr, `Unterschreiben (${alsMark(preis)})`, { aus: preis > cash, klasse: "go" })}${knopf("mhand", e.nr, "Handgeld drücken", { aus: !drueckbar(v) })}</div>${preis > cash ? absatz("So viel ist nicht in der Kasse.", "r") : ""}<p class="dim" style="margin-top:6px">Ein Neuer kostet alle Spielsysteme ${VERLUST_ZUGANG} % Eingespieltheit. Er sitzt erst auf der Bank.</p>`;
}

function kaufen() {
  const S = zustand.spiel,
    h = aktuellerManager(),
    { pos } = zustand.markt;
  if (!marktOffen(S)) return geschlossen();
  const liste = angebotFuer(S, h)
    .filter(({ p }) => !pos || p.pos === pos)
    .sort((a, b) => nachPosition(a.p, b.p));
  return `<div class="box"><h2>Zu haben</h2>${knopfleiste("mpos", pos, [["", "Alle"], ...Object.entries(POSITIONEN)])}${kopf("Ablöse")}${liste
    .map(({ e, p }) => {
      const v = verhandlung(h, e);
      return zeile(p, "k" + e.nr, v.abloese || v.forderung, `${sicher(S.clubs[e.club].s)}${v.aus ? ' <span class="r">geplatzt</span>' : ""}`, () =>
        verhandlungstext(e, p),
      );
    })
    .join("")}<p class="dim" style="margin-top:8px">Gezeigt wird, wer zu dir passt und kommen würde. Nächste Woche wechselt ein Teil der Liste. Das Talent schätzt ${mitarbeiterAuf(h, "scout") ? "dein Scout" : "mangels Scout der Busfahrer"}. Je heller die Sterne, desto sicherer.</p></div>`;
}

const geschlossen = () => {
  const { rd } = zustand.spiel;
  return `<div class="box"><h2>Markt geschlossen</h2><p>${rd < SPIELTAGE / 2 || (rd === SPIELTAGE / 2 && zustand.spiel.europawoche) ? `In der Winterpause, vom 6. bis 19. Januar, wird wieder gehandelt.` : "Im Sommer, in der Vorbereitung auf die neue Saison, wird wieder gehandelt."}</p><p class="dim" style="margin-top:8px">Unter „Verkaufen“ kannst du schon vormerken, wer gehen darf.</p></div>`;
};

/* ---------- Verkaufen ---------- */

function angebote() {
  const S = zustand.spiel,
    c = aktuellerVerein(),
    liste = angeboteAn(S, aktuellerManager());
  if (!liste.length) return "";
  return `<div class="box"><h2>Angebote für deine Spieler</h2>${liste
    .map(({ a, p }) => {
      const nein = abgangVerboten(c, p),
        v = a.betrag / marktwert(p) - 1;
      return `<div class="akte"><p>${kuerzel(p.pos)} <span class="y">${sicher(p.n)}</span>, ${p.age} Jahre, Stärke ${staerke(p)}</p>${markiert(p)}${a.aus ? absatz(sicher(a.spruch), "r") : spruch(S.clubs[a.club].s, a.spruch)}${
        a.aus
          ? ""
          : `<p>Gebot: <span class="y">${alsMark(a.betrag)}</span> <span class="dim">(Marktwert ${alsMark(marktwert(p))}${Math.abs(v) < 0.005 ? "" : `, ${v > 0 ? "+" : "−"}${Math.round(Math.abs(v) * 100)} %`})</span></p>${trauer(p)}${absatz(nein, "r")}<div class="row">${knopf("mverkauf", a.nr, `Verkaufen (${alsMark(a.betrag)})`, { aus: !!nein, klasse: "go" })}${knopf("mmehr", a.nr, "Mehr verlangen", { aus: a.fest })}${knopf("mnein", a.nr, "Ablehnen")}</div>`
      }</div>`;
    })
    .join("")}</div>`;
}

function verkaufsakte(p) {
  const S = zustand.spiel,
    c = aktuellerVerein(),
    nein = abgangVerboten(c, p),
    sicherheit = zustand.markt.sicher === p.id;
  let t = steckbrief(p);
  if (inDerLehre(S, p)) return t + absatz("Kommt aus der eigenen Jugend. Verkaufen geht erst nach dieser Saison.", "dim");
  if (istFrisch(S, p)) return t + absatz("Gerade erst gekommen, die Koffer sind noch zu. Verkaufen geht erst im nächsten Transferfenster.", "dim");
  t += nein ? absatz(nein, "r") : c.xi.includes(p.id) ? absatz(`Steht in deiner Elf. Ein Verkauf kostet ${VERLUST_STAMM} % Eingespieltheit.`, "dim") : "";
  const wartet = p.vk && marktOffen(S) && !(aktuellerManager().kauf || []).some((a) => a.id === p.id && !a.aus);
  if (wartet) t += absatz("Diese Woche ruft niemand mehr an.", "dim");
  t += trauer(p);
  return `${t}<div class="row">${knopf("mliste", p.id, p.vk ? "Von der Verkaufsliste nehmen" : marktOffen(S) ? "Zum Verkauf anbieten" : "Für den Verkauf vormerken")}${marktOffen(S) ? knopf("mfrei", p.id, sicherheit ? `Wirklich? Abfindung ${alsMark(abfindungFuer(p))}` : `Ablösefrei gehen lassen (Abfindung ${alsMark(abfindungFuer(p))})`, { aus: !!nein, klasse: sicherheit ? "go" : "" }) : ""}</div>`;
}

function verkaufen() {
  const S = zustand.spiel,
    c = aktuellerVerein(),
    liste = [...c.pl].sort(nachPosition);
  return `${angebote()}<div class="box"><h2>Dein Kader</h2>${kopf("Wert")}${liste
    .map((p) =>
      zeile(
        p,
        "v" + p.id,
        marktwert(p),
        [lieblingsmarke(c, p), p.vk ? '<span class="p">zu verkaufen</span>' : "", inDerLehre(S, p) ? '<span class="c">Jugend</span>' : istFrisch(S, p) ? '<span class="c">neu</span>' : ""].filter(Boolean).join(" · "),
        () => verkaufsakte(p),
        "co",
      ),
    )
    .join("")}<p class="dim" style="margin-top:8px">Mindestens ${KADER_MIN}, höchstens ${KADER_MAX} Spieler.</p></div>`;
}

/* ---------- Andere Manager ---------- */

/** Betrag mit − und +, davor und danach die Knöpfe zum Abschicken. */
const betragswahl = (betrag) =>
  `<div class="wahl">${knopf("mstufe", -1, "−")}<span class="y">${alsMark(betrag)}</span>${knopf("mstufe", 1, "+")}</div>`;

function laufendeGebote() {
  const S = zustand.spiel,
    h = aktuellerManager(),
    m = zustand.markt,
    liste = geboteFuer(S, h);
  if (!liste.length) return "";
  return `<div class="box"><h2>Gebote unter Kollegen</h2>${liste
    .map(({ g, p, kaeufer, verkaeufer }) => {
      const kauft = kaeufer === h,
        anderer = kauft ? verkaeufer : kaeufer,
        nein = handelshindernis(S, kaeufer, verkaeufer, p),
        dran = g.dran === h.club,
        gegen = m.gegen === g.nr;
      return `<div class="akte"><p>${kuerzel(p.pos)} <span class="y">${sicher(p.n)}</span>, ${p.age} Jahre, Stärke ${staerke(p)}, Marktwert ${alsMark(marktwert(p))}</p>${markiert(p)}<p>${
        dran
          ? kauft
            ? `${sicher(anderer.n)} verlangt`
            : `${sicher(anderer.n)} bietet`
          : `Du ${kauft ? "bietest" : "verlangst"}`
      } <span class="y">${alsMark(g.betrag)}</span>.</p>${
        !dran
          ? `<p class="dim">${sicher(anderer.n)} ist am Zug.</p><div class="row">${knopf("mende", g.nr, "Zurückziehen")}</div>`
          : gegen
            ? `${betragswahl(m.betrag)}<div class="row">${knopf("mgegenab", g.nr, "Vorschlagen", { klasse: "go", aus: kauft && m.betrag > aktuellerVerein().cash })}${knopf("mgegen", g.nr, "Zurück")}</div>`
            : `${kauft ? "" : trauer(p)}${absatz(nein, "r")}<div class="row">${knopf("mja", g.nr, kauft ? "Kaufen" : "Verkaufen", { klasse: "go", aus: !!nein || (kauft && g.betrag > aktuellerVerein().cash) })}${knopf("mgegen", g.nr, "Anderer Betrag")}${knopf("mende", g.nr, "Ablehnen")}</div>`
      }</div>`;
    })
    .join("")}</div>`;
}

function kollegenakte(q, p) {
  const S = zustand.spiel,
    h = aktuellerManager(),
    m = zustand.markt,
    nein = marktOffen(S) ? handelshindernis(S, h, q, p) : "Das Transferfenster ist zu.";
  return `${steckbrief(p, true)}${vergleich(p)}${
    nein
      ? absatz(nein, "r")
      : S.markt.gebote.some((g) => g.id === p.id && g.club === q.club && g.von === h.club)
        ? absatz("Dein Gebot läuft schon, es steht oben.", "dim")
        : `${betragswahl(m.betrag)}<div class="row">${knopf("msend", p.id, `Gebot an ${sicher(q.n)} schicken`, { klasse: "go", aus: m.betrag > aktuellerVerein().cash })}</div>${m.betrag > aktuellerVerein().cash ? absatz("So viel ist nicht in der Kasse.", "r") : ""}`
  }`;
}

const kollege = () => {
  const andere = zustand.spiel.hum.filter((q) => q !== aktuellerManager());
  return andere.find((q) => q.club === zustand.markt.kollege) || andere[0];
};

function kollegen() {
  const S = zustand.spiel,
    q = kollege(),
    andere = S.hum.filter((x) => x !== aktuellerManager());
  return `${laufendeGebote()}<div class="box"><h2>Kader von ${sicher(q.n)}</h2>${andere.length > 1 ? knopfleiste("mkollege", q.club, andere.map((x) => [x.club, sicher(x.n)])) : ""}${kopf("Wert")}${[
    ...S.clubs[q.club].pl,
  ]
    .sort(nachPosition)
    .map((p) => zeile(p, "h" + p.id, marktwert(p), "", () => kollegenakte(q, p)))
    .join("")}<p class="dim" style="margin-top:8px">${sicher(q.n)} antwortet im nächsten eigenen Zug. Bezahlt wird erst beim Handschlag.</p></div>`;
}

/* ---------- Meldungen und Rahmen ---------- */

const meldungen = () =>
  `<div class="box"><h2>Wechselbörse</h2>${zustand.spiel.markt.meldungen.map((t) => `<p class="meldung">${sicher(t)}</p>`).join("") || '<p class="dim">Noch nichts passiert. Alle telefonieren.</p>'}</div>`;

const TEILE = { kaufen, verkaufen, kollegen, meldungen };

/** Zahl der Dinge, die auf eine Antwort warten. */
export function offeneAntworten() {
  const S = zustand.spiel,
    h = aktuellerManager();
  return {
    verkaufen: angeboteAn(S, h).filter(({ a }) => !a.aus).length,
    kollegen: geboteFuer(S, h).filter(({ g }) => g.dran === h.club).length,
  };
}

export function ansicht() {
  const S = zustand.spiel,
    h = aktuellerManager(),
    c = aktuellerVerein(),
    offen = marktOffen(S),
    zahl = offeneAntworten(),
    teile = [
      ["kaufen", "Kaufen"],
      ["verkaufen", "Verkaufen"],
      ...(S.hum.length > 1 ? [["kollegen", "Kollegen"]] : []),
      ["meldungen", "Wechsel"],
    ],
    { teil, text } = zustand.markt;
  return `<div class="tafel"><div class="box"><h2>Transfermarkt</h2><p>${offen ? `<span class="g">Offen</span>, Woche ${marktwoche(S)} von 2.` : '<span class="r">Geschlossen</span>.'} Kader: ${c.pl.length} Spieler.${offen ? ` Neue: ${zugaenge(S, h)} von ${ZUGAENGE_MAX}.` : ""}</p><div class="reiter markt">${teile.map(([k, n]) => `<button data-a="mteil" data-v="${k}" class="${teil === k ? "on" : ""}">${n}${zahl[k] ? ` <span class="zahl">${zahl[k]}</span>` : ""}</button>`).join("")}</div></div>${text ? `<div class="box" role="status"><p class="${text.gut ? "g" : "r"}">${sicher(text.t)}</p></div>` : ""}${TEILE[teil]()}</div>`;
}

/** Hinweis im Büro, solange der Markt offen ist oder jemand auf Antwort wartet. */
export function hinweis() {
  const S = zustand.spiel,
    { verkaufen: a, kollegen: g } = offeneAntworten();
  if (!marktOffen(S) && !g) return "";
  const text = g
    ? `${g === 1 ? "Ein Gebot" : `${g} Gebote`} von Kollegen ${g === 1 ? "wartet" : "warten"} auf deine Antwort.`
    : a
      ? `${a === 1 ? "Ein Verein möchte" : `${a} Angebote:`} ${a === 1 ? "einen deiner Spieler kaufen." : "Man interessiert sich für deine Spieler."}`
      : marktwoche(S) === 1
        ? "Zwei Wochen lang wird gefeilscht."
        : "Letzte Woche, danach ist erst einmal Schluss.";
  return `<div class="box"><h2>Transfermarkt${marktOffen(S) ? " offen" : ""}</h2><p style="margin-bottom:8px">${text}</p><button data-a="mhin" data-v="${g ? "kollegen" : a ? "verkaufen" : "kaufen"}" style="width:100%">Zum Markt</button></div>`;
}

/* ---------- Aktionen ---------- */

const gelungen = (t) => Object.assign(zustand.markt, { offen: null, text: { gut: true, t } });

export const aktionen = {
  mhin(v) {
    zustand.reiter = "markt";
    neueMarktseite(v);
  },
  mteil(v) {
    neueMarktseite(v);
  },
  mpos(v) {
    Object.assign(zustand.markt, { pos: v, offen: null });
  },
  mkollege(v) {
    Object.assign(zustand.markt, { kollege: +v, offen: null });
  },
  moffen(v) {
    const m = zustand.markt,
      zu = m.offen === v;
    Object.assign(m, { offen: zu ? null : v, sicher: null, gegen: null, text: null });
    if (!zu && v[0] === "h") m.betrag = marktwert(spielerVon(zustand.spiel.clubs[kollege().club], +v.slice(1)));
  },
  mgebot(v) {
    const [nr, art] = v.split("/");
    biete(zustand.spiel, aktuellerManager(), +nr, art);
  },
  mhand(v) {
    drueckeHandgeld(zustand.spiel, aktuellerManager(), +v);
  },
  mkauf(v) {
    if (unterschreibe(zustand.spiel, aktuellerManager(), +v))
      gelungen(`Unterschrieben! ${zustand.spiel.markt.meldungen[0]} Du findest den Neuen unter „Team“ auf der Bank.`);
  },
  mliste(v) {
    schalteVerkauf(zustand.spiel, aktuellerManager(), +v);
    const n = (aktuellerManager().kauf || []).filter((a) => a.id === +v).length;
    if (n && spielerVon(aktuellerVerein(), +v).vk)
      gelungen(n === 1 ? "Das Telefon klingelt schon. Oben liegt ein Angebot." : `Das Telefon klingelt schon. Oben liegen ${n} Angebote.`);
  },
  mfrei(v) {
    const m = zustand.markt;
    if (m.sicher !== +v) m.sicher = +v;
    else if (lasseZiehen(zustand.spiel, aktuellerManager(), +v)) gelungen(zustand.spiel.markt.meldungen[0]);
  },
  mverkauf(v) {
    if (verkaufe(zustand.spiel, aktuellerManager(), +v)) gelungen(`Verkauft! ${zustand.spiel.markt.meldungen[0]}`);
  },
  mmehr(v) {
    verlangeMehr(zustand.spiel, aktuellerManager(), +v);
  },
  mnein(v) {
    lehneAb(aktuellerManager(), +v);
  },
  mstufe(v) {
    const S = zustand.spiel,
      m = zustand.markt,
      g = S.markt.gebote.find((x) => x.nr === m.gegen),
      p = g ? spielerVon(S.clubs[g.club], g.id) : spielerVon(S.clubs[kollege().club], +(m.offen || "").slice(1));
    if (p) m.betrag = aendereGebot(p, m.betrag, +v);
  },
  msend(v) {
    const q = kollege();
    bieteManager(zustand.spiel, aktuellerManager(), q.club, +v, zustand.markt.betrag);
    gelungen(`Das Gebot liegt bei ${q.n} auf dem Schreibtisch.`);
  },
  mgegen(v) {
    const m = zustand.markt,
      g = zustand.spiel.markt.gebote.find((x) => x.nr === +v);
    Object.assign(m, { gegen: m.gegen === +v ? null : +v, betrag: g.betrag, offen: null });
  },
  mgegenab(v) {
    antworteMitBetrag(zustand.spiel, aktuellerManager(), +v, zustand.markt.betrag);
    zustand.markt.gegen = null;
  },
  mende(v) {
    beendeGebot(zustand.spiel, aktuellerManager(), +v);
  },
  mja(v) {
    const nein = schlageEin(zustand.spiel, aktuellerManager(), +v);
    if (nein) zustand.markt.text = { gut: false, t: nein };
    else gelungen(`Handschlag! ${zustand.spiel.markt.meldungen[0]}`);
  },
};
