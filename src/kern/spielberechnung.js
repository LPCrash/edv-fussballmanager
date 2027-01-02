/* Spielberechnung: alle Partien laufen Minute für Minute parallel */
import { LIGEN, POKALE, SZENEN } from "../datenbank/index.js";
import { begrenze, mische, waehle, zufall, zufallszahl } from "./helfer.js";
import { besteElf, ergaenzeElf, positionenIn } from "./aufstellung.js";
import { gibGelb, kontoVon, merkeKarte, streicheGelb, waehleVergehen } from "./karten.js";
import { eingespieltheit, wirkung } from "./eingespieltheit.js";
import { ausdauer, besterKoepfer, duellfaktor, zittert, zweikampffaktor } from "./duell.js";
import { elfmeterwirkung, standardwirkung } from "./einstudiert.js";
import { kurzeAbwehr, kurzeChance, kurzerWechsel, kurzesEreignis, kurzesTor } from "./kurztexte.js";
import { dorfchancen, dorflagen, dorfmuede, dorftreffer, dorfzuschlag, holperer, zwischenfall } from "./dorfplatz.js";
import { SCHLUSSPHASE, heimwirkung, schlussphasentext } from "./fans.js";
import { denkeNach, merkeMinute } from "./gegnertrainer.js";
import { charakter, systemwirkung } from "./system.js";
import { planwirkung, zaehlePlan } from "./beobachtung.js";
import { RUFE_PRO_SPIEL, stimmwirkung, verhalle } from "./rufe.js";
import { chancenfaktor, einsatz, laufpensum, planDesComputers, raumfaktor, spielweise, spielweisenwirkung } from "./spielweise.js";
import {
  ABWURF_KONTER,
  ELFMETERKILLER,
  SCHWALBE,
  TURBO_KONTER,
  TURBO_SCHUETZE,
  TOD_LEGT_AUF,
  eigenschaftenChancen,
  eigenschaftenVon,
  elfmeterZuschlag,
  spielerMit,
  trefferfaktor,
  zuschlag,
} from "./eigenschaften.js";
import { fuelle, spieltext, waehleFrisch } from "./spieltexte.js";
import {
  abwurftext,
  ausTeil,
  istEigentor,
  kippt,
  lagenVon,
  szenentext,
  taktikanlaesse,
  umschalttext,
  waehleFall,
  waehleFehlalarm,
  waehleScheinangriff,
  waehleSzene,
  anlaesseVon,
  istInternational,
  waehleWendung,
} from "./szenen.js";
import { berechneTabelle } from "./liga.js";
import { sorgeFuerKader, vereinsstaerke } from "./verein.js";
import { besetze, ballgefuehl, elfmeterquote, istGetreten, nimmStandardsMit, schusskraft } from "./standards.js";
import { fehlentscheidung, schirilaune, schirilinie, teileEin } from "./schiri.js";
import { noteVon, tagesform, wuerfleTagesform } from "./noten.js";
import { torbedeutung, zaehleTor } from "./torzaehler.js";
import { schwung, trainingsmoment } from "./trainingsmomente.js";
import { merke } from "./uebung.js";
import { effektiveStaerke, einsatzbereit, grad, spielerVon } from "./spieler.js";
import { ligazuschauer } from "./zuschauer.js";

/** `geplant` und `ziel` stammen aus der Gegnerplanung: Was der Computer spielt und welche
    Schwachstelle der Gegner dieser Mannschaft hat. `konto` entscheidet, wer gesperrt ist. */
export function mannschaftAmSpieltag(S, ci, gegner, geplant, ziel, konto) {
  const c = S.clubs[ci],
    hu = S.hum.some((h) => h.club === ci);
  let plan = null;
  sorgeFuerKader(c);
  /* Was der Co-Trainer beim Training gesehen hat, gilt fürs erste Spiel der Woche */
  const geuebt = hu && S.hum.find((h) => h.club === ci).trainiert,
    tag = { ...wuerfleTagesform(c.pl), ...(geuebt && geuebt.tag) };
  if (geuebt) delete geuebt.tag;
  if (hu) ergaenzeElf(c, konto);
  else {
    plan = geplant || planDesComputers(S, ci, gegner);
    c.tac.f = plan.f;
    c.tac.aus = 0;
    c.xi = besteElf(c, konto);
  }
  const x = {
    ci,
    c,
    hu,
    konto,
    xi: [...c.xi],
    sl: positionenIn(c.tac.f),
    tac: {
      ...c.tac,
      ...(plan && { aus: plan.aus, sw: plan.sw, ein: plan.ein ?? 0 }),
    },
    /** Ausrichtung, zu der ein Computerverein bei Gleichstand zurückkehrt */
    plan: plan ? plan.aus : 0,
    einsatz: plan?.ein ?? 0,
    eing: eingespieltheit(c),
    ziel,
    /** Gespielte Minuten je System, für die Eingespieltheit */
    zeit: {},
    subs: 3,
    off: [],
    on: [],
    /** Übrige Rufe, wie oft schon welcher, der gerade wirkende Ruf und die Ansprache */
    rufe: RUFE_PRO_SPIEL,
    gerufen: {},
    ruf: null,
    rede: null,
    /** Was der Co-Trainer in diesem Spiel gemeldet hat: { min, f, sw, aus } */
    hinweise: [],
    shots: 0,
    yel: [],
    played: new Set(c.xi),
    /** Tagesform und Minuten je Spieler, siehe noten.js */
    tag,
    dauer: {},
  };
  if (hu)
    nimmStandardsMit(
      S,
      S.hum.find((h) => h.club === ci),
      x,
    );
  return x;
}

/** Gegen so viele Vereine von oben in der Tabelle ist jedes Spiel ein großes. */
const SPITZE = 3;

/** Großes Spiel für den Gegner von `club`? Im Pokal immer, in der Liga gegen die Spitze. */
const istGross = (S, wb, club) => {
  if (POKALE[wb]) return true;
  const l = S.ligen?.find((q) => q.id === wb);
  return !!l && tabellenspitze(S, l).includes(club);
};

/** Die Spitze einer Liga, je Spieltag nur einmal berechnet. */
const spitzen = new WeakMap();
function tabellenspitze(S, l) {
  const alt = spitzen.get(l);
  if (alt?.n === l.res.length) return alt.spitze;
  const spitze = berechneTabelle(S, l)
    .slice(0, SPITZE)
    .map((z) => z.i);
  spitzen.set(l, { n: l.res.length, spitze });
  return spitze;
}

/** Eine Partie mit echten Spielern. `wb` ist die Liga oder der Pokal. */
export function neuePartie(S, wb, h, a) {
  const plan = (club, gegner) => {
      const g = S.hum.find((q) => q.club === club)?.geg;
      return g?.ci === gegner ? g : undefined;
    },
    ph = plan(h, a),
    pa = plan(a, h);
  const konto = kontoVon(wb),
    s = [mannschaftAmSpieltag(S, h, a, pa, ph?.s, konto), mannschaftAmSpieltag(S, a, h, ph, pa?.s, konto)];
  s[0].gross = istGross(S, wb, a);
  s[1].gross = istGross(S, wb, h);
  return {
    wb,
    s,
    schiri: s.some((x) => x.hu) ? teileEin(S, wb, s) : undefined,
    g: [0, 0],
    ball: 50,
    sc: [],
  };
}

/** Eine Partie im Hintergrund: Die Tore stehen mit Minute vorher fest. */
export const schnellePartie = (S, wb, h, a, neutral) => ({
  wb,
  neutral,
  schnell: true,
  s: [h, a].map((ci) => ({ ci, c: S.clubs[ci], hu: false })),
  g: [0, 0],
  ball: 50,
  sc: [],
  tore: schnelleTore(S.clubs[h], S.clubs[a], neutral, 1, 90),
});

/** Wie stark der Unterschied zwischen zwei Mannschaften durchschlägt, als Exponent auf das Verhältnis
    ihrer Werte: Mittelfeld bei den Chancen, Angriff gegen Abwehr und Tor bei den Treffern, Vereinsstärke bei
    Partien im Hintergrund. Alle drei gemeinsam ändern, sonst fallen die Tabellen im Ausland anders aus. */
const GEWICHT = { chancen: 0.62, treffer: 1.1, schnell: 1.93 };

/** Ab so vielen Toren Vorsprung schaltet eine Mannschaft einen Gang zurück: Faktor auf ihre Chancen. */
const KLARE_FUEHRUNG = 3,
  SCHONGANG = 0.67;
const schongang = (vorsprung) => (vorsprung >= KLARE_FUEHRUNG ? SCHONGANG : 1);

/** Tore als [Minute, Seite], ohne einzelne Spieler. */
export function schnelleTore(heim, gast, neutral, von, bis) {
  const q = (vereinsstaerke(heim) / vereinsstaerke(gast)) ** GEWICHT.schnell,
    stand = [0, 0],
    tore = [];
  for (let min = von; min <= bis; min++)
    [q * (neutral ? 1 : 1.18), 1 / q].forEach((k, i) => {
      if (zufall() >= Math.min(0.05, 0.014 * k) * schongang(stand[i] - stand[1 - i])) return;
      stand[i]++;
      tore.push([min, i]);
    });
  return tore;
}

/** Alle deutschen Partien des Spieltags. */
export const starteSpieltag = (S) =>
  S.ligen
    .filter((l) => LIGEN.find((d) => d.id === l.id).land === "Deutschland")
    .flatMap((l) =>
      l.fx[S.rd].map(([h, a]) => {
        const m = neuePartie(S, l.id, h, a);
        if (m.s.some((x) => x.hu)) m.zu = ligazuschauer(S, m);
        return m;
      }),
    );

/** Sicherheit hinten je leerem Platz in der Abwehr. Ohne diesen Abzug wäre ein fehlender Verteidiger
    harmloser als ein fehlender Stürmer, und Umstellen nach Rot lohnte sich nie. */
const LOCH = 0.65;
const loecher = (x) => LOCH ** x.sl.filter((s, i) => s === "A" && x.xi[i] == null).length;

/** Beitrag jedes Mannschaftsteils zum Angriff. */
const VORN = { T: 0, A: 0.1, M: 0.35, S: 1 };

/** Tor, Abwehr, Mittelfeld und Angriff einer Mannschaft als Zahlen; `y` ist der Gegner. Gerechnet wird mit dem
    Durchschnitt je Mannschaftsteil, ein leerer Platz zählt als 0. Was das System daraus macht, steht in system.js. */
export function mannschaftswerte(x, y) {
  const v = {
    T: 0,
    A: 0,
    M: 0,
    S: 0,
  };
  let chef = 0,
    hintenGeblieben = 0;
  x.xi.forEach((id, i) => {
    const p = spielerVon(x.c, id);
    if (!p) return;
    const e = effektiveStaerke(p, x.sl[i]) + zuschlag(x, p) + tagesform(x, p) + (x.dorf ? dorfzuschlag(p) : 0);
    v[x.sl[i]] += e;
    /* Was ein Abräumer sonst zum Angriff beitrüge */
    if (p.t === "abr") hintenGeblieben += e * VORN[x.sl[i]];
    if (p.t === "chef") chef = Math.max(chef, grad(p));
  });
  const n = (s) => x.sl.filter((q) => q === s).length,
    { hinten, mitte, vorn } = charakter(x.tac.f);
  const k =
    (1 + chef * 0.02) *
    stimmwirkung(x) *
    spielweisenwirkung(x, y) *
    systemwirkung(x, y) *
    wirkung(x.eing) *
    planwirkung(x.tac, x.ziel);
  return {
    T: Math.max(0.6, v.T) * k,
    D: Math.max(0.6, ((v.A + 0.35 * v.M) / (n("A") + 0.35 * n("M"))) * loecher(x) * hinten) * k,
    M: Math.max(0.6, (v.M / n("M")) * mitte) * k,
    A: Math.max(0.4, ((VORN.S * v.S + VORN.M * v.M + VORN.A * v.A - hintenGeblieben) / (VORN.S * n("S") + VORN.M * n("M") + VORN.A * n("A"))) * vorn) * k,
  };
}

/** Alle, die zum Abschluss kommen können, Stürmer entsprechend öfter und Abräumer nie. */
const angreifer = (x) =>
  x.xi.flatMap((id, j) => {
    const p = spielerVon(x.c, id);
    return p && p.t !== "abr" ? Array({ T: 0, A: 1, M: 3, S: 7 }[x.sl[j]]).fill(p) : [];
  });

/** Was Schütze `a`, Mitspieler `b` und Torwart `k` aus einer Chance für ihre Fähigkeiten mitnehmen. */
function merkeChance(x, y, art, { a, b, k }, tor) {
  const fuerB = b !== a ? b : null,
    ausgang = tor ? "tor" : "daneben";
  if (tor && x.on.includes(a.id)) merke(x, a, "jokertor");
  if (art === "elfer") {
    if (fuerB?.t === "ohr") merke(x, b, "geholt");
    merke(x, a, "elfer" + ausgang);
    merke(y, k, tor ? "elferdrin" : "elfergehalten");
    return;
  }
  if (art === "frei") merke(x, a, "frei" + ausgang);
  else {
    merke(x, a, ausgang);
    if (tor) merke(x, fuerB, "vorlage");
  }
  if (art === "kopf") {
    merke(x, a, "kopf" + ausgang);
    merke(x, fuerB, "flanke" + ausgang);
  }
  if (art === "konter") {
    merke(x, a, "konter" + ausgang);
    if (tor) merke(x, spielerVon(x.c, x.xi[0]), "abwurftor");
  }
  merke(y, k, (art === "kopf" ? "kopf" : "") + (tor ? "drin" : "gehalten"));
  if (tor) y.xi.forEach((id, j) => y.sl[j] === "A" && merke(y, spielerVon(y.c, id), "gegentor"));
}

/** Wie oft sich statt eines Abwehrspielers einer aus dem Mittelfeld in den Weg stellt, sonst und je Szene oder Art. */
const MITTELFELD_HILFT = { sonst: 0.1, fern: 0.35, konter: 0.1, kopf: 0.05 };

/** Wer sich in den Weg stellt: meist einer aus der Abwehr, ab und zu einer aus dem Mittelfeld. Es zählt der Platz, auf
    dem er spielt. Zur Not hilft irgendein Feldspieler, aber keiner aus `ohne`. */
function verteidiger(x, szene, art, ohne = []) {
  const feld = x.xi.map((id, j) => j && { p: spielerVon(x.c, id), pos: x.sl[j] }).filter((q) => q?.p && !ohne.includes(q.p.n)),
    teil = ausTeil(szene, "d") === "M" || zufall() < (MITTELFELD_HILFT[szene] ?? MITTELFELD_HILFT[art] ?? MITTELFELD_HILFT.sonst) ? "MA" : "AM",
    da = [...teil].map((t) => feld.filter((q) => q.pos === t)).find((l) => l.length);
  return waehle(da || feld)?.p;
}
const inWorten = (d) => d?.n || "Der Zeugwart";

/** Wie oft bei Ecken und Freistoßflanken ein Kopfballstarker den Ball bekommt, und unter wie vielen er gesucht wird. */
const AUFGERUECKT = 0.35,
  KANDIDATEN = 3;

/** Was das Training der Woche in diesem Spiel bringt, als Faktoren auf Trefferquote und Chancen.
    `standard` steht für Freistöße, Ecken und Einwürfe. */
const TRAINIERT = { schuss: 1.15, torwart: 0.95, standard: 1.3, gegenStandard: 0.85, zweikampf: 0.85 };

/** Faktor nach Training mit `kraft` 1, in Pokalwochen weniger, ohne dieses Training 0. */
const trainiert = (art, kraft = 0) => 1 + (TRAINIERT[art] - 1) * kraft;

/** Wie oft eine Karte gleich Rot ist und wie oft ein Verwarnter die zweite Gelbe wirklich bekommt. */
const GLATT_ROT = 0.058,
  GELB_ROT = 0.4;

/** Angriffe im Sande je Minute. Auf dem Dorfplatz sind es mehr, weil der Ball verspringt. */
const FEHLALARM = 0.03,
  FEHLALARM_DORF = 0.05;

/** Wie oft Finale, Dorfplatz und Europa eigene Jubeltexte bekommen. */
const EIGENER_JUBEL = 0.6;

/** Wer nach einem Tor der Seite `i` jubelt, als Sorte aus `spieltexte.json`. */
function jubelart(m, i, eigentor) {
  const art = m.neutral ? "jubelneutral" : i ? "jubelgast" : "jubelheim",
    besonders = m.finale && m.neutral ? "jubelfinale" : m.dorf ? (i ? "jubeldorfgast" : "jubeldorf") : istInternational(m) && !m.neutral && (i ? "jubeleuropagast" : "jubeleuropaheim");
  if (eigentor) return art + "eigen";
  return besonders && zufall() < EIGENER_JUBEL ? besonders : art;
}

/** Berechnet eine Minute einer Partie und liefert die Textzeilen dazu. Alle erscheinen in der Szene,
    im Ticker nur Zeilen mit der Zusammenfassung `kurz`. `wen` ist die Nummer des Spielers, für den sich
    dadurch etwas ändert (Tor, Karte, Verletzung), siehe bank.js. Wechsel der
    Computervereine stehen in `wechsel` als { ci, rein, raus }: an der Zeile, nach der sie kommen, oder an
    der Liste selbst, wenn in dieser Minute vorher nichts war. */
export function spieleMinute(S, m, min) {
  if (m.schnell)
    return m.tore
      .filter((t) => t[0] === min)
      .map(([, i]) => {
        m.g[i]++;
        return { min, sc: [...m.g] };
      });
  m.s.forEach(zaehlePlan);
  const out = [],
    r = m.s.map((x, i) => mannschaftswerte(x, m.s[1 - i])),
    eig = m.s.map(eigenschaftenVon),
    /* Je Seite: was die Partie besonders macht und was die Taktiken hergeben */
    anlaesse = m.s.map((x, i) => [...anlaesseVon(m), ...taktikanlaesse(x, m.s[1 - i])]),
    fremd = istInternational(m),
    sichtbar = m.s.some((x) => x.hu),
    /* Vorab, denn ein Ruf verhallt mitten in der Minute und soll für beide Seiten gleich lang gelten */
    gerufen = m.s.map((x) => x.ruf);
  for (const i of [0, 1]) {
    const x = m.s[i],
      y = m.s[1 - i],
      melde = (text, cls, sc, ex) => out.push({ min, ci: x.ci, k: cls || "", sc, ...ex, ...text }),
      merkeWechsel = (liste) => {
        if (liste.length) (out.at(-1) || out).wechsel = [...((out.at(-1) || out).wechsel || []), ...liste.map((w) => ({ ci: x.ci, rein: w.rein.n, raus: w.raus.n }))];
      },
      namen = (o) => ({ v: x.c.s, g: y.c.s, ...o }),
      say = (k, o, cls, sc, ex) =>
        melde(spieltext(k, namen(o), i, sichtbar), cls, sc, { kurz: kurzesEreignis(k, o, i), ...ex });
    /** Zwischenstand zum Zeigen: Vorher verriete er, wer gleich schießt. */
    const schuesse = () => m.s.map((q) => q.shots);
    /** Was für Szenentexte sonst noch zählt, aus Sicht der Seite `j` */
    const rahmen = (j) => ({ pokal: m.pokal, finale: m.finale, europa: fremd, reise: fremd && (j || m.neutral), dorf: dorflagen(m, j, min) });
    /** Erst greift `y` an, dann kippt die Szene, und `x` kontert mit den Spielern aus `o`. */
    const scheinangriff = (o) => {
      const pool = angreifer(y);
      let a = waehle(pool),
        b = waehle(pool.filter((p) => p !== a));
      if (!b) return false;
      const { szene, mitChance } = waehleScheinangriff(y.tac, anlaesse[1 - i]);
      [a, b] = besetze(y, szene, a, b, pool);
      const h = inWorten(verteidiger(x, szene, "", [o.a, o.b])),
        t = spielerVon(x.c, x.xi[0])?.n || "Der Aushilfstorwart",
        lagen = lagenVon({ x: y, y: x, stand: [m.g[1 - i], m.g[i]], min, ...rahmen(1 - i), a, b, k: spielerVon(x.c, x.xi[0]), szene }),
        zeige = (schritt, ex) =>
          melde(
            fuelle(
              szenentext(szene, schritt, lagen, sichtbar),
              { v: y.c.s, g: x.c.s, a: a.n, b: b.n, k: t, d: h },
              1 - i,
            ),
            "",
            0,
            { ci: y.ci, ...ex },
          );
      zeige("auf", { st: 1, w: 1700, ball: i ? 58 : 42 });
      if (mitChance) {
        y.shots++;
        zeige("chance", { st: 2, w: 1900, ball: i ? 74 : 26, schuesse: schuesse() });
      }
      melde(
        fuelle(umschalttext(x, y, mitChance, sichtbar), namen({ ...o, s: a.n, h, t }), i),
        "",
        0,
        {
          st: 1,
          w: 2100,
          ball: 50,
          konter: true,
          /* Die vergebene Chance davor gehört dem Gegner */
          kurz: mitChance && { ci: y.ci, ...kurzeAbwehr(szene, { a: a.n }, 1 - i) },
        },
      );
      return true;
    };
    const weise = spielweise(x.tac),
      ruf = gerufen[i];
    verhalle(x, min);
    if (!x.hu) {
      /* Ob der Gegner das merkt, liegt an seinem Co-Trainer, siehe `beobachte` */
      const umgestellt = denkeNach(x, y, m.g[i] - m.g[1 - i], min, ordnung);
      if (min === 70 || (umgestellt && min > 60)) merkeWechsel(wechsleAutomatisch(x, m.g[i] - m.g[1 - i]));
    }
    /* Zu Hause entscheidet die Laune der Fans über die Schlussphase mit */
    if (!i && !m.neutral && sichtbar && min === SCHLUSSPHASE && schlussphasentext(x.c)) say(schlussphasentext(x.c), {});
    const pc =
      0.0588 *
      (r[i].M / r[1 - i].M) ** GEWICHT.chancen *
      schongang(m.g[i] - m.g[1 - i]) *
      chancenfaktor(x, y, m.g[i] - m.g[1 - i]) *
      eigenschaftenChancen(eig[i], eig[1 - i]) *
      trainiert("zweikampf", y.c.zwk) *
      zweikampffaktor(y) *
      schwung(x, min) *
      (ruf?.chancen || 1) *
      dorfchancen(m, i, min) *
      (gerufen[1 - i]?.gegner ?? 1) *
      (i || m.neutral ? 1 : 1.18 * heimwirkung(x.c, min));
    if (zufall() < pc) {
      m.ball = i ? zufallszahl(4, 16) : zufallszahl(84, 96);
      const pool = angreifer(x);
      if (!pool.length) continue;
      let a = waehle(pool),
        b = waehle(pool.filter((p) => p !== a).concat(pool.length < 2 ? [a] : [])) || a,
        k = spielerVon(y.c, y.xi[0]),
        fouls = einsatz(y.tac),
        { holt } = einsatz(x.tac),
        /* Wie kleinlich der Schiri pfeift */
        linie = schirilinie(m),
        frei = linie * (0.09 + fouls.frei + holt.frei),
        elfer = linie * (0.05 + elfmeterZuschlag(eig[i]) + fouls.elfer + holt.elfer * (1 + (eig[i].ohr || 0))),
        z = zufall() - frei - elfer,
        konter = weise.konter + ABWURF_KONTER * (eig[i].wurf || 0) + TURBO_KONTER * (eig[i].turbo || 0),
        ty =
          z < -frei
            ? "elfer"
            : z < 0
              ? "frei"
              : z < weise.kopf
                ? "kopf"
                : z < weise.kopf + konter
                  ? "konter"
                  : "schuss";
      /* Bei Kontern ist oft der Turbo vorn */
      const turbo = ty === "konter" && zufall() < TURBO_SCHUETZE && spielerMit(x, "turbo");
      if (turbo) {
        if (turbo === b) b = a;
        a = turbo;
      }
      if (ty === "kopf" && x.tac.sw === "flug" && zufall() < 0.35)
        a = pool.find((p) => p !== b && p.t === "kopf") || a;
      const szene = waehleSzene(ty, x.tac.sw, anlaesse[i]),
        standard = ty !== "elfer" && !!SZENEN.szenen[szene].standard,
        /* Freistoßflanke oder Ecke: `b` ist der Schütze, den Manager oder Co-Trainer bestimmt haben */
        getreten = istGetreten(szene);
      [a, b] = besetze(x, szene, a, b, pool);
      if (getreten && zufall() < AUFGERUECKT) a = besterKoepfer([a, ...mische([...new Set(pool)].filter((p) => p !== a && p !== b)).slice(0, KANDIDATEN - 1)]);
      /* Wer gern auflegt, flankt oder fällt, ist sonst der Mitspieler in der Szene */
      if (!getreten && ty !== "frei" && !ausTeil(szene, "b")) {
        const helfer = { kopf: spielerMit(x, "flanke", a), elfer: spielerMit(x, "ohr", a) }[ty];
        if (helfer) b = helfer;
        else if (ty !== "elfer" && zufall() < TOD_LEGT_AUF) b = spielerMit(x, "tod", a) || b;
      }
      const d = verteidiger(y, szene, ty),
        eng = zittert(x, min, m.g[i] - m.g[1 - i]);
      let pg =
        0.223 *
        weise.treffer *
        raumfaktor(y) *
        (ruf?.treffer || 1) *
        (r[i].A / (0.5 * r[1 - i].D + 0.5 * r[1 - i].T)) ** GEWICHT.treffer *
        schusskraft(x, a);
      if (ty === "elfer") pg = elfmeterquote(x, a) + 0.1 * (x.c.pen || 0) + elfmeterwirkung(x.c) - (k?.t === "kil" ? ELFMETERKILLER * grad(k) : 0);
      pg *= trefferfaktor(ty, a, b, k);
      if (ty === "konter") pg *= 1.25;
      if (getreten) pg *= ballgefuehl(x, b);
      if (ty !== "elfer") pg *= duellfaktor(ty, { a, b, d, k }, y, eng) * trainiert("schuss", x.c.schuss) * trainiert("torwart", y.c.schuss);
      if (standard) pg *= standardwirkung(x.c, y.c) * trainiert("standard", x.c.std) * trainiert("gegenStandard", y.c.std);
      pg *= dorftreffer(m, ty, standard);
      const o = {
        a: a.n,
        b: b.n,
        k: k ? k.n : "der Aushilfstorwart",
        d: inWorten(d),
        t: spielerVon(x.c, x.xi[0])?.n,
      };
      const z1 = (st, w, e) => ({
          st,
          w,
          ball: i ? [42, 26, 14, 7][st - 1] : [58, 74, 86, 93][st - 1],
          ...e,
        }),
        el = ty === "elfer",
        lagen = lagenVon({ x, y, stand: [m.g[i], m.g[1 - i]], min, ...rahmen(i), a, b, k, szene }),
        zeige = (vorlage, cls, sc, ex) => melde(fuelle(vorlage, namen(o), i), cls, sc, ex),
        text = (schritt) => szenentext(szene, schritt, lagen, sichtbar);
      const gekippt = ty === "konter" && kippt(x, y) && scheinangriff(o);
      if (!gekippt)
        zeige(
          ty === "konter" && eig[i].wurf && zufall() < 0.5 ? abwurftext(sichtbar) : text("auf"),
          "",
          0,
          z1(1, 1700),
        );
      x.shots++;
      zeige(text("chance"), "", 0, z1(2, el ? 2300 : 1900, { konter: gekippt, schuesse: schuesse(), elfer: el }));
      zeige(
        text("mom"),
        "",
        0,
        z1(3, el ? 2600 : 1700, {
          konter: gekippt,
        }),
      );
      const holpert = el ? null : holperer(m, i, min, szene, a),
        wendung = !el && !holpert && zufall() < 0.24 ? waehleWendung(szene) : null,
        trifft = zufall() < begrenze(pg * (holpert?.faktor || 1), 0.04, 0.92),
        fall = holpert || (wendung && waehleFall(wendung, szene, trifft, sichtbar)),
        ausgang = (schritt) => (fall ? waehleFrisch(fall[schritt], sichtbar) : text(schritt));
      if (fall)
        zeige(
          fall.text,
          "",
          0,
          z1(4, 1900, {
            konter: gekippt,
          }),
        );
      if (trifft) {
        m.g[i]++;
        const eigentor = istEigentor(wendung),
          wer = eigentor ? o.d : a.n;
        if (eigentor) merke(y, y.xi.map((id) => spielerVon(y.c, id)).find((p) => p?.n === wer), "eigentor");
        else merkeChance(x, y, ty, { a, b, k }, true);
        m.sc.push([min, i, wer + (eigentor ? " (Eigentor)" : "")]);
        const zaehler = eigentor ? "" : zaehleTor(S, m, x, a, m.sc.filter((t) => t[1] === i && t[2] === wer).length, sichtbar);
        zeige(
          ausgang("tor"),
          "tor",
          [...m.g],
          z1(4, 3600 + 20 * zaehler.length, {
            who: wer,
            wen: eigentor ? undefined : a.id,
            zaehler,
            eigentor,
            kurz: kurzesTor(szene, eigentor, o, i),
            lab: torbedeutung(min, m.g[i] - m.g[1 - i]),
          }),
        );
        say(
          jubelart(m, i, eigentor),
          o,
          "",
          0,
          z1(4, 2100, {
            calm: 1,
          }),
        );
      } else {
        merkeChance(x, y, ty, { a, b, k }, false);
        const vorlage = ausgang("nix");
        zeige(
          vorlage,
          "",
          0,
          z1(4, 2100, {
            end: 1,
            kurz: kurzeChance(szene, wendung, vorlage, o, i),
            konter: gekippt,
          }),
        );
      }
    } else if (x.hu || y.hu) {
      if (zufall() < ((m.dorf ? FEHLALARM_DORF : FEHLALARM) * r[i].M) / r[1 - i].M) {
        const f = x.xi
            .slice(1)
            .map((d) => spielerVon(x.c, d))
            .filter(Boolean),
          k = spielerVon(y.c, y.xi[0]);
        if (f.length > 1) {
          let b = waehle(f),
            a = waehle(f.filter((p) => p !== b));
          const szene = waehleFehlalarm(x.tac, anlaesse[i]);
          [a, b] = besetze(x, szene, a, b, f);
          const o = {
            a: a.n,
            b: b.n,
            d: inWorten(verteidiger(y, szene)),
            k: k ? k.n : "Der Aushilfstorwart",
          };
          const lagen = lagenVon({ x, y, stand: [m.g[i], m.g[1 - i]], min, ...rahmen(i), szene }),
            zeige = (schritt, ex) =>
              melde(fuelle(szenentext(szene, schritt, lagen, sichtbar), namen(o), i), "", 0, ex);
          zeige("auf", {
            st: 1,
            w: 1700,
            ball: i ? 40 : 60,
          });
          zeige("aus", {
            st: 1,
            w: 1500,
            ball: i ? 28 : 72,
            end: 1,
          });
        }
      }
    }
    const ohr = eig[i].ohr && zufall() < SCHWALBE && spielerMit(x, "ohr");
    if (ohr && !x.yel.includes(ohr.id)) {
      x.yel.push(ohr.id);
      gibGelb(ohr, x.konto);
      merkeKarte(x, ohr, 0, min);
      say("schwalbe", { a: ohr.n }, "y", 0, { wen: ohr.id });
    }
    if (zufall() < 0.016 * einsatz(x.tac).karten * (ruf?.karten || 1) * schirilaune(m, i)) {
      const pool = x.xi.map((d) => spielerVon(x.c, d)).filter(Boolean),
        h = pool.find((p) => p.t === "heiss"),
        a = h && zufall() < 0.35 * grad(h) ? h : waehle(pool);
      if (a) {
        const glatt = zufall() < GLATT_ROT;
        if (glatt || (x.yel.includes(a.id) && zufall() < GELB_ROT)) {
          const frei = x.xi.indexOf(a.id);
          x.xi[frei] = null;
          x.off.push(a.id);
          a.red = glatt ? waehleVergehen(a) : "gelbrot";
          if (!glatt) streicheGelb(a, x.konto);
          merke(x, a, "rot");
          merkeKarte(x, a, 1, min);
          say(
            "rot" + a.red,
            {
              a: a.n,
            },
            "r",
            0,
            { wen: a.id, rot: a.red },
          );
          const um = !x.hu && ordneNachRot(x, y, frei);
          if (um && y.hu) 
            say(um.rein ? "rotwechsel" : "rotruecken", { a: um.a.n, b: um.rein?.n }, "", 0, um.rein && { kurz: kurzerWechsel(um.rein.n, um.a.n, i) });
        } else if (!x.yel.includes(a.id)) {
          x.yel.push(a.id);
          gibGelb(a, x.konto);
          merke(x, a, "gelb");
          merkeKarte(x, a, 0, min);
          say(
            "gelb",
            {
              a: a.n,
            },
            "y",
            0,
            { wen: a.id },
          );
        }
      }
    }
    if (zufall() < 0.00215 * einsatz(y.tac).verletzt) {
      const pool = x.xi.map((d) => spielerVon(x.c, d)).filter((p) => p && !p.inj);
      let a = waehle(pool);
      const g = pool.find((p) => p.t === "glas");
      if (g && zufall() < 0.3 * grad(g)) a = g;
      if (a) {
        a.inj = zufallszahl(1, 5);
        a.nu = 1;
        m.verletzte = (m.verletzte || 0) + 1;
        merke(x, a, "verletzt");
        say(
          "verl",
          {
            a: a.n,
          },
          "r",
          0,
          { wen: a.id },
        );
        if (x.hu) out[out.length - 1].stop = x;
        else merkeWechsel(wechsleAutomatisch(x, m.g[i] - m.g[1 - i]));
      }
    }
    merkeMinute(x);
    for (const id of x.xi) {
      const p = spielerVon(x.c, id);
      if (!p) continue;
      if (x.dauer) x.dauer[id] = (x.dauer[id] || 0) + 1;
      p.fit = Math.max(
        30,
        p.fit -
          0.17 *
            laufpensum(x.tac) *
            dorfmuede(m) *
            ausdauer(p) *
            (p.t === "lunge" ? 1 - 0.45 * grad(p) : 1) *
            (p.pos === "T" ? 0.3 : 1),
      );
    }
  }
  if (!out.length && sichtbar) out.push(...fehlentscheidung(S, m, min));
  const vorfall = !out.length && (zwischenfall(m, min) || trainingsmoment(m, min));
  if (vorfall) out.push(vorfall);
  if (!out.length)
    m.ball = begrenze(m.ball + zufallszahl(-18, 18) + (r[0].M - r[1].M) * 2 + (50 - m.ball) * 0.15, 8, 92);
  return out;
}

export function bankspieler(x) {
  return x.c.pl.filter((p) => einsatzbereit(p, x.konto) && !x.xi.includes(p.id) && !x.off.includes(p.id));
}

export function wechsle(x, i, id) {
  x.off.push(x.xi[i]);
  x.xi[i] = id;
  x.on.push(id);
  x.played.add(id);
  x.subs--;
}

/** So viel muss ein Wechsel nach Roter Karte bringen, sonst sparen Computervereine ihn auf. */
const WECHSEL_LOHNT = 0.03;

/** Wie gut die Elf gegen `y` steht: eigene Torgefahr und Sicherheit hinten, gewichtet wie in
    `spieleMinute`. Nur zum Vergleich zweier Aufstellungen. `drang` über 0 zieht
    Angriff vor, unter 0 Sicherheit. */
function ordnung(x, y, drang = 0) {
  const w = mannschaftswerte(x, y),
    schieflage = drang && drang * (Math.log(w.A) - Math.log((w.D + w.T) / 2));
  return schieflage + 2 * GEWICHT.chancen * Math.log(w.M) + GEWICHT.treffer * (Math.log(w.A) + Math.log((w.D + w.T) / 2));
}

/** Computervereine schieben die neue Lücke auf Platz `i` dorthin, wo sie am wenigsten wehtut.
    Es gelten die Regeln der Trainerbank: Ein Feldspieler rückt in die Lücke, wahlweise wird er dort
    gleich ausgewechselt. Liefert { a, rein } oder nichts, wenn alles bleibt. */
export function ordneNachRot(x, y, i) {
  const neuer =
      x.subs > 0 &&
      bankspieler(x).sort((p, q) => effektiveStaerke(q, x.sl[i]) - effektiveStaerke(p, x.sl[i]))[0],
    elfMit = (j, id) => x.xi.map((alt, k) => (k === i ? id : k === j ? null : alt)),
    wert = (xi) => ordnung({ ...x, xi }, y);
  /* Ins Tor muss immer jemand */
  let best = { wert: x.sl[i] === "T" ? -Infinity : wert(x.xi) };
  x.xi.forEach((id, j) => {
    if (id == null || x.sl[j] === "T") return;
    for (const rein of [null, neuer || null]) {
      const w = wert(elfMit(j, rein ? rein.id : id)) - (rein ? WECHSEL_LOHNT : 0);
      if (w > best.wert + 1e-9) best = { wert: w, j, rein };
    }
  });
  if (best.j == null) return;
  const a = spielerVon(x.c, x.xi[best.j]);
  x.xi = elfMit(best.j, a.id);
  if (best.rein) wechsle(x, i, best.rein.id);
  return { a, rein: best.rein };
}

/** Bester Ersatz von der Bank für Platz `i`, Torhüter nur fürs Tor. */
const ersatzFuer = (x, i) =>
  bankspieler(x)
    .filter((b) => (b.pos === "T") === (x.sl[i] === "T"))
    .sort((a, b) => effektiveStaerke(b, x.sl[i]) - effektiveStaerke(a, x.sl[i]))[0];

/** Wechselt nur Verletzte aus, solange es Wechsel und Ersatz gibt. Liefert [{ raus, rein }]. */
export function ersetzeVerletzte(x) {
  const wechsel = [];
  x.xi.forEach((id, i) => {
    const raus = spielerVon(x.c, id),
      rein = raus?.inj && x.subs > 0 && ersatzFuer(x, i);
    if (!rein) return;
    wechsle(x, i, rein.id);
    wechsel.push({ raus, rein });
  });
  return wechsel;
}

/** So viel stärker muss der Neue sein. Eine Note schlechter als `NOTE_NORMAL` zählt dabei wie `NOTE_WERT`
    Punkte Stärke weniger, eine bessere wie mehr. */
const WECHSEL_AB = 0.3,
  NOTE_NORMAL = 3.5,
  NOTE_WERT = 0.5;

/** Was der Trainer an der Note sieht, bei Vorsprung `d`. Ohne Note nichts, den Torwart lässt er in Ruhe. */
const notenabzug = (x, p, d) => (p.pos === "T" ? 0 : ((noteVon(x, p, d) ?? NOTE_NORMAL) - NOTE_NORMAL) * NOTE_WERT);

/** Computervereine bringen Ersatz für Verletzte, dann für alle, bei denen er sich lohnt, das Nötigste
    zuerst. `d` ist ihr Vorsprung. Liefert [{ raus, rein }]. */
export function wechsleAutomatisch(x, d) {
  const wechsel = ersetzeVerletzte(x),
    gewinn = (id, i) => {
      const raus = spielerVon(x.c, id),
        rein = raus && !raus.inj && ersatzFuer(x, i);
      return rein && { i, raus, rein, plus: effektiveStaerke(rein, x.sl[i]) - effektiveStaerke(raus, x.sl[i]) + notenabzug(x, raus, d) };
    };
  while (x.subs > 0) {
    const best = x.xi.map(gewinn).filter((w) => w && w.plus > WECHSEL_AB).sort((v, w) => w.plus - v.plus)[0];
    if (!best) break;
    wechsle(x, best.i, best.rein.id);
    wechsel.push({ raus: best.raus, rein: best.rein });
  }
  return wechsel;
}
