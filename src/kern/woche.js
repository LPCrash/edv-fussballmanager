/* Was zwischen zwei Spieltagen passiert: Geld, Erholung, Stimmung, Ereignisse */
import { vergibNoten } from "./noten.js";
import { POKALE, SCHLAGZEILEN } from "../datenbank/index.js";
import { uebernimmVerein, umzug } from "./amt.js";
import { arbeite, behandle, macke, milderung, personalkosten, verlernfaktor } from "./mitarbeiter.js";
import { einsatzbereit, grad } from "./spieler.js";
import { kontoVon, verbucheKarten } from "./karten.js";
import { begruesseRueckkehrer, heileEineWoche } from "./verletzung.js";
import { pendleUebung, verarbeiteErlebnisse } from "./uebung.js";
import { sammleErfahrung } from "./werte.js";
import { zaehleTorflaute } from "./torzaehler.js";
import { PUBLIKUM } from "./eigenschaften.js";
import { bewerteErgebnis, erwartung, feiereLiebling, liebling, murreUeberPreise, pokalerwartung, waehleLiebling } from "./fans.js";
import { aendereStimmung } from "./verein.js";
import {
  bucheAbrechnung,
  heimspielzeilen,
  neueBandenrunde,
  pokalfernsehgeld,
  rueckrundeBeginnt,
  spieltagszeilen,
} from "./finanzen.js";
import { letzteSpiele, neueEreigniswoche, zieheEreignis } from "./ereignisse.js";
import { fehlerbericht } from "./schiri.js";
import { spielanteile, uebeImSpiel, vergissAndere } from "./eingespieltheit.js";
import { erhole, neueTrainingswoche } from "./training.js";
import { kabinenzettel } from "./kabine.js";
import { begrenze, waehle } from "./helfer.js";
import { neueMarktwoche } from "./transfers.js";
import { spielbericht } from "./spielbericht.js";
import { bewerteLigaspiel, bewertePokal, istBlamage, sprichMitManager } from "./vorstand.js";
import {
  endspieleOhneManager,
  istDran,
  naechsterDran,
  offeneEndspiele,
  pokaltermine,
  pruefeEuropawoche,
  rundenname,
  rundennummer,
  siegerVon,
  stehtImEndspiel,
  trageEuropaEin,
} from "./europa.js";
import { spieleLandespokale } from "./landespokale.js";
import { finalbericht } from "./finale.js";
import { stelleInSchrank } from "./schrank.js";
import { bereiteFeiernVor } from "./saisonfeier.js";
import { istSensation, sensationsbericht } from "./sensation.js";
import { ligazuschauer, merkeBesuch, pokalzuschauer, zuschauertext } from "./zuschauer.js";
import { meinungZumPlan, planeGegner } from "./beobachtung.js";
import { beginneWinter } from "./vorbereitung.js";
import {
  AUFSTEIGER,
  SPIELTAGE,
  loseAufsteiger,
  berechneTabelle,
  ligaVon,
  saisonziel,
  spieleHintergrund,
} from "./liga.js";

/** Spieler hören mit 36 auf, die mit 35 kündigen es zur Winterpause an. */
const LETZTE_SAISON = 35;

/** Hat dieser Spieler sein Karriereende schon angekündigt? */
export const hoertAuf = (S, p) => p.age >= LETZTE_SAISON && S.rd >= SPIELTAGE / 2;

/** Verletzungen heilen von Liga-Spieltag zu Liga-Spieltag, frische noch nicht. In Pokalwochen heilt
    nichts. Liefert, wer wieder gesund ist. */
function heile(c, europa) {
  return c.pl.filter((p) => {
    if (p.nu) delete p.nu;
    else if (p.inj && !europa) return heileEineWoche(p);
    return false;
  });
}

/** Der Publikumsliebling jedes Managers, der für dieses Spiel verletzt oder gesperrt war. */
const fehlendeLieblinge = (S) =>
  new Map(
    S.hum.map((h) => {
      const p = liebling(S.clubs[h.club]);
      return [h.club, p && !einsatzbereit(p, "L") ? p.id : null];
    }),
  );

/** Ligasiege in Folge. */
function siegesserie(S, club) {
  const d = letzteSpiele(S, club, SPIELTAGE).reverse(),
    ende = d.findIndex((x) => x <= 0);
  return ende < 0 ? d.length : ende;
}

const schlagzeile = (d, c, o, h) =>
  waehle(
    SCHLAGZEILEN[d > 2 ? "hoherSieg" : d > 0 ? "sieg" : !d ? "remis" : d < -2 ? "debakel" : "niederlage"],
  )
    .replace("{c}", c.s)
    .replace("{o}", o.s)
    .replace("{m}", h.n);

/** Der Physio behandelt nach einem Spiel, nach Pokalspielen nur frisch Verletzte. „Erholung“ verkürzt
    ältere Verletzungen in Ligawochen.
    Liefert die Meldungen des Physios. */
function versorge(S, i, europa) {
  const h = S.hum.find((q) => q.club === i),
    c = S.clubs[i];
  if (!europa && c.tr === "erholung") for (const p of c.pl) if (p.inj > 1 && !p.nu) p.inj--;
  return h ? behandle(h, c, europa) : [];
}

/** Wer sich bei jedem Manager gerade erst verletzt hat. Muss vor dem Heilen gefragt werden. */
const frischVerletzte = (S) => new Map(S.hum.map((h) => [h.club, S.clubs[h.club].pl.filter((p) => p.nu)]));

/** Zur Winterpause: Wer im Sommer aufhört. */
function abschiede(c) {
  const wer = c.pl.filter((p) => p.age >= LETZTE_SAISON).map((p) => p.n);
  if (!wer.length) return [];
  const liste = [wer.slice(0, -1).join(", "), wer.at(-1)].filter(Boolean).join(" und ");
  return [
    `Im Sommer ${wer.length > 1 ? "hören" : "hört"} ${liste} auf. ${wer.length > 1 ? "Die Knie haben" : "Das Knie hat"} abgestimmt. Von selbst rückt niemand nach.`,
  ];
}

/** Der Vorstand ist bei 0 %: Der Manager übernimmt den schlechtesten Computerverein der Liga. Nach dem
    letzten Spieltag (`letzter`) ist es der schlechteste, der drin bleibt. `tb` ist die Tabelle. */
function entlasse(S, h, tb, letzter) {
  const alt = S.clubs[h.club],
    frei = (letzter ? tb.slice(0, -AUFSTEIGER) : tb).filter((q) => !S.hum.some((z) => z.club === q.i) && !(letzter && stehtImEndspiel(S, q.i))),
    neu = S.clubs[frei.at(-1).i];
  uebernimmVerein(S, h, frei.at(-1).i);
  /* Am Saisonende steht es auf der Abschlussseite, denn eine Zeitung gibt es dort nicht */
  if (letzter) h.gefeuert = { season: S.season, von: alt.n };
  h.news = [
    `ENTLASSEN! ${alt.s} hat dein Büro geräumt. Zum Glück sucht ${neu.n} jemanden, der nicht viele Fragen stellt.${umzug(h)}`,
  ];
}

/** Der Vorstand hat genug. Steht der Verein noch in einem Endspiel, wartet er bis danach: Wer den Pokal holt,
    rettet vielleicht seinen Job. `tb` und `letzter` wie bei `entlasse`. */
function urteile(S, h, tb, letzter) {
  if (stehtImEndspiel(S, h.club))
    h.news.push("Dein Koffer steht schon im Flur. Bis zum Endspiel darfst du aber bleiben, sagt der Vorstand.");
  else entlasse(S, h, tb, letzter);
}

/** Bucht nach dem Abpfiff Ergebnisse, Geld, Erholung und Stimmung. */
export function schliesseSpieltagAb(S, day) {
  for (const m of day) vergibNoten(S, m);
  for (const l of S.ligen) {
    const partien = day.filter((m) => m.wb === l.id);
    if (partien.length) l.res.push(partien.map((m) => [...m.g]));
    else spieleHintergrund(S, l);
  }
  /* Fehlt in Spielen, die vor 0.2.14 begonnen haben */
  for (const m of day) if (m.s.some((x) => x.hu)) m.zu ??= ligazuschauer(S, m);
  for (const m of day) merkeBesuch(S, m);
  const fehlten = fehlendeLieblinge(S);
  for (const h of S.hum) delete S.clubs[h.club].gruende;
  const frisch = frischVerletzte(S);
  const versorgt = new Map(S.hum.map((h) => [h.club, versorge(S, h.club)]));
  const gesund = new Map(S.clubs.map((c) => [c, heile(c)]));
  for (const c of S.clubs) for (const p of c.pl) verbucheKarten(p, "L");
  const tabellen = Object.fromEntries(S.ligen.map((l) => [l.id, berechneTabelle(S, l)]));
  day.forEach((m) =>
    m.s.forEach((x, i) => {
      const c = x.c,
        d = m.g[i] - m.g[1 - i],
        o = m.s[1 - i].c,
        anteile = spielanteile(x),
        chef = x.hu && S.hum.find((q) => q.club === x.ci);
      for (const f in anteile) uebeImSpiel(c, f, anteile[f]);
      erhole(c, x.played, Math.sign(d));
      /* Nach der Erholung, damit der Einbruch bis zum nächsten Spiel anhält */
      const zurueck = begruesseRueckkehrer(gesund.get(c), chef && milderung(chef), versorgt.get(x.ci));
      zaehleTorflaute(x);
      sammleErfahrung(x);
      const geuebt = verarbeiteErlebnisse(x, d, m.g[1 - i]);
      if (!chef) pendleUebung(c);
      vergissAndere(c, anteile, chef ? verlernfaktor(chef) : 1);
      if (!chef) return;
      arbeite(chef, c);
      const tb = tabellen[m.wb],
        h = chef,
        rk = tb.findIndex((q) => q.i === x.ci) + 1,
        zielErreicht = rk <= saisonziel(S, x.ci),
        e = erwartung(S, x.ci, m.s[1 - i].ci, i ? -1 : 1),
        b = [];
      if (!i) {
        const show = Math.max(0, ...c.pl.filter((p) => p.t === "fliege" && x.played.has(p.id)).map(grad));
        aendereStimmung(c, "fan", PUBLIKUM.fan * show, "Show im Tor");
        b.push(...heimspielzeilen(S, h, m.zu));
      }
      b.push(...spieltagszeilen(S, h, { platz: rk, tore: m.g[i], sieg: d > 0, zielErreicht }));
      const personal = personalkosten(S, h);
      if (personal) b.push(["Mitarbeiter", -personal, "personal"]);
      bucheAbrechnung(S, h, b);
      bewerteErgebnis(c, d, e, { serie: siegesserie(S, x.ci) });
      if (!i) feiereLiebling(c, x.played, fehlten.get(x.ci));
      if (!i) murreUeberPreise(c);
      if (rk === 1 && S.rd === SPIELTAGE - 1) stelleInSchrank(S, h, m.wb);
      bewerteLigaspiel(S, x.ci, d, zielErreicht, e);
      h.bericht = spielbericht(m, `${S.rd + 1}. Spieltag · ${i ? "Auswärtsspiel" : "Heimspiel"}`, i);
      h.news = [schlagzeile(d, c, o, h), ...fehlerbericht(m, i), ...geuebt, ...waehleLiebling(c, S.rd + 1)];
      h.kabine = kabinenzettel(frisch.get(x.ci), gesund.get(c), [...versorgt.get(x.ci), ...zurueck], meinungZumPlan(h, x));
      h.fehler = m.fehler?.length ? (m.fehler.at(-1)[2] === i ? "opfer" : "nutzen") : null;
      const panne = macke(S, h);
      if (panne) h.news.push(panne);
      if (c.cash < 0)
        h.news.push(
          "Die Bank ruft an. Dauernd. Minus auf dem Konto kostet dich das Vertrauen des Vorstands.",
        );
      if (sprichMitManager(S, h, S.rd + 1, d > 0 ? 3 : d ? 0 : 1)) urteile(S, h, tb, S.rd === SPIELTAGE - 1);
    }),
  );
  S.rd++;
  S.turn = 0;
  neueTrainingswoche(S);
  /* Vor dem Saisonabschluss kommen noch die Endspiele */
  S.phase = S.rd >= SPIELTAGE && !offeneEndspiele(S).length ? "end" : "result";
  if (S.rd >= SPIELTAGE) loseAufsteiger(S);
  if (S.phase === "end") spieleLandespokale(S, Infinity);
  S.ergebnis = null;
  bereiteFeiernVor(S, day);
  if (rueckrundeBeginnt(S))
    S.hum.forEach((h) => {
      neueBandenrunde(S, h);
      h.news.push(
        "Hinrunde vorbei: Die Werbebanden sind wieder frei, der Platzwart sucht den Kleister.",
        ...abschiede(S.clubs[h.club]),
      );
    });
  S.hum.forEach((h) => neueEreigniswoche(S, h));
  neueMarktwoche(S);
  if (S.rd < SPIELTAGE) meldePokalsieger(S, pruefeEuropawoche(S));
}

/** Nach der Ergebnisseite oder der Seite mit den Endspielen zurück ins Büro. Sind alle Spiele vor der Winterpause gespielt, beginnt sie hier. */
export function beginneWoche(S) {
  if (S.phase === "finals") return nachDenEndspielen(S);
  if (S.rd >= SPIELTAGE) return beginneFinalwoche(S);
  S.phase = "office";
  if (rueckrundeBeginnt(S) && !S.europawoche) beginneWinter(S);
  S.turn = naechsterDran(S, 0);
  planeGegner(S);
}

/** Nach dem letzten Spieltag: Endspiele ohne Manager laufen im Hintergrund, ihre Ergebnisse kommen gemeinsam
    auf eine Seite (`S.endspiele`). Danach geht es zum nächsten Endspiel eines Managers oder zum Abschluss. */
function beginneFinalwoche(S) {
  const davor = S.rd,
    /* Tag 34 und 35 sind Mittwoch und Samstag derselben Woche, ebenso 36 und 37 */
    woche = (tag) => Math.floor(tag / 2);
  const setzeTermin = (k) => (S.rd = pokaltermine(k, rundennummer(S, k), S.eu[k]).tage[0]);
  S.endspiele = endspieleOhneManager(S);
  for (const k of S.endspiele) {
    setzeTermin(k);
    meldePokalsieger(S, pruefeEuropawoche(S));
  }
  const [naechstes] = offeneEndspiele(S);
  if (naechstes) {
    setzeTermin(naechstes);
    if (woche(S.rd) !== woche(davor)) neueTrainingswoche(S);
    pruefeEuropawoche(S);
    /* Neues klopft nur am Montag */
    for (const h of S.hum) if (istDran(S, h) && !h.trainiert) zieheEreignis(S, h);
  }
  if (S.endspiele.length) S.phase = "finals";
  else nachDenEndspielen(S);
}

/** Weiter von der Seite mit den Endspielen: ins Büro oder zum Saisonabschluss. */
function nachDenEndspielen(S) {
  delete S.endspiele;
  if (S.europawoche) {
    S.phase = "office";
    S.turn = naechsterDran(S, 0);
    planeGegner(S);
  } else {
    S.phase = "end";
    neueTrainingswoche(S);
    spieleLandespokale(S, Infinity);
    S.rd = SPIELTAGE;
    S.turn = 0;
  }
}

function meldePokalsieger(S, sieger) {
  for (const [k, i] of sieger)
    S.hum.forEach(
      (h) => h.club !== i && h.news.push(`${S.clubs[i].n} gewinnt den Wettbewerb „${POKALE[k].name}“.`),
    );
}

/** Bucht einen Pokalabend: Einnahmen, Prämien, Stimmung, müde Beine. */
export function schliesseEuropawocheAb(S, d) {
  for (const m of d) vergibNoten(S, m);
  const runden = Object.fromEntries(d.map((m) => [m.wb, S.eu[m.wb].runden.length - 1])),
    beteiligt = d.flatMap((m) => m.s.map((x) => x.c)),
    sieger = trageEuropaEin(S, d);
  spieleLandespokale(S);
  for (const x of d.flatMap((m) => m.s)) if (x.hu) delete x.c.gruende;
  const frisch = frischVerletzte(S);
  const versorgt = new Map(S.hum.map((h) => [h.club, versorge(S, h.club, true)]));
  for (const m of d)
    for (const { c } of m.s) {
      heile(c, true);
      for (const p of c.pl) verbucheKarten(p, kontoVon(m.wb));
    }
  for (const c of beteiligt) for (const p of c.pl) p.fit = begrenze(p.fit + 8, 30, 100);
  for (const x of d.flatMap((m) => m.s)) {
    if (x.tac) for (const [f, anteil] of Object.entries(spielanteile(x))) uebeImSpiel(x.c, f, anteil);
  }
  for (const m of d) {
    const w = siegerVon(m),
      pokal = POKALE[m.wb],
      nr = runden[m.wb],
      finale = S.eu[m.wb].sieger != null,
      national = m.wb === "P";
    if (m.s.some((x) => x.hu)) m.zu ??= pokalzuschauer(m, nr);
    merkeBesuch(S, m);
    m.s.forEach((x, i) => {
      zaehleTorflaute(x);
      sammleErfahrung(x, finale);
      const geuebt = verarbeiteErlebnisse(x, m.g[i] - m.g[1 - i], m.g[1 - i]);
      if (!x.hu) return;
      const c = x.c,
        h = S.hum.find((q) => q.club === x.ci),
        o = m.s[1 - i].c,
        tore = m.g[i] - m.g[1 - i],
        /* Über das Weiterkommen urteilt der Vorstand ohne Heimvorteil */
        chancen = erwartung(S, x.ci, m.s[1 - i].ci, 0),
        b = [],
        /* Der Sieger muss der Kleinere sein. Im Finale zählt nur der Pokal. */
        sensation = w != null && !finale && istSensation(S, m.wb, m.s[w].ci, m.s[1 - w].ci) && sensationsbericht(S, m, w, h, w === i);
      h.kabine = kabinenzettel(frisch.get(x.ci), [], versorgt.get(x.ci), meinungZumPlan(h, x));
      /* Die Zeitung vom Montag ist durch, am Samstag steht dort der Pokal */
      if (h.trainiert) h.trainiert.news = 0;
      if (m.pokal.neutral) b.push(["Anteil am Finale", 300, "pokal"]);
      else if (!i || national) {
        /* Im deutschen Pokal teilen sich beide Vereine die Einnahmen */
        b.push([
          zuschauertext(m) + (national ? ", die Hälfte" : ""),
          Math.round((m.zu * m.s[0].c.price) / (national ? 2000 : 1000)),
          "eintritt",
        ]);
      }
      if (!i && !m.pokal.neutral) murreUeberPreise(c);
      if (!nr && m.pokal.spiel === 1) b.push(["Startgeld", pokal.praemien[0], "pokal"]);
      const tv = pokalfernsehgeld(m.wb, nr);
      if (tv) b.push(["Fernsehen", tv, "tv"]);
      h.bericht = spielbericht(
        m,
        [
          `${pokal.name}, ${rundenname(m.wb, nr)}`,
          m.pokal.einzeln
            ? !m.pokal.neutral && (i ? "Auswärtsspiel" : "Heimspiel")
            : m.pokal.spiel === 1
              ? "Hinspiel"
              : "Rückspiel",
        ]
          .filter(Boolean)
          .join(" · "),
        i,
      );
      h.news = [
        ...(sensation || (finale ? finalbericht(m, { gewonnen: w === i, c, o, h, pokal: pokal.name }) : [schlagzeile(tore, c, o, h)])),
        ...fehlerbericht(m, i),
        ...geuebt,
      ];
      bewerteErgebnis(c, tore, pokalerwartung(S, m.pokal, x.ci).e, { pokal: true, weiter: w == null ? null : w === i, finale });
      if (w === i) {
        b.push([finale ? "Siegprämie" : "Prämie fürs Weiterkommen", pokal.praemien[nr + 1], "pokal"]);
        if (finale) stelleInSchrank(S, h, m.wb);
        bewertePokal(S, x.ci, finale ? "sieger" : "weiter", chancen);
        aendereStimmung(c, "fan", finale ? 30 : 4, finale ? "Pokalsieg" : "Weiter im Pokal");
        if (!finale)
          h.news.push(
            `Weiter! Nächste Station: ${rundenname(m.wb, nr + 1)}. ${national ? "Der Platzwart kreidet schon mal nach." : "Der Busfahrer übt schon Vokabeln."}`,
          );
      } else if (w != null) {
        const blamage = istBlamage(S, m.wb, x.ci, m.s[1 - i].ci);
        bewertePokal(S, x.ci, "raus", chancen, blamage);
        if (!finale && !sensation)
          h.news.push(
            !national
              ? "Ausgeschieden. Europa war schön, das Buffet am Flughafen auch."
              : blamage
                ? `Raus gegen einen Kleineren! ${o.n} feiert, der Vorstand hat Redebedarf.`
                : `Raus aus dem ${pokal.name}. Jetzt könnt ihr euch voll auf die Liga konzentrieren, sagt man.`,
          );
      }
      if (b.length) bucheAbrechnung(S, h, b);
      if (sprichMitManager(S, h, S.rd)) {
        urteile(S, h, berechneTabelle(S, ligaVon(S, x.ci)), S.rd >= SPIELTAGE);
        if (sensation && h.club !== x.ci) h.news.push(sensation.join(". "));
      }
    });
  }
  S.europawoche = false;
  S.turn = 0;
  S.phase = "result";
  S.ergebnis = d.find((m) => m.s.some((x) => x.hu)).wb;
  meldePokalsieger(S, sieger);
}
