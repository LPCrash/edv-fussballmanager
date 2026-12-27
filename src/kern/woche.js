/* Was zwischen zwei Spieltagen passiert: Geld, Training, Stimmung, Ereignisse */
import { POKALE, SCHLAGZEILEN } from "../datenbank/index.js";
import { arbeite, macke, personalkosten, verlernfaktor } from "./mitarbeiter.js";
import { grad } from "./spieler.js";
import { pendleUebung, uebeFaehigkeiten, verarbeiteErlebnisse } from "./uebung.js";
import { PUBLIKUM } from "./eigenschaften.js";
import { aendereStimmung } from "./verein.js";
import {
  bucheAbrechnung,
  heimspielzeilen,
  neueBandenrunde,
  neueVertraege,
  neuesKassenbuch,
  pokalfernsehgeld,
  rueckrundeBeginnt,
  spieltagszeilen,
} from "./finanzen.js";
import { neueEreigniswoche } from "./ereignisse.js";
import { trainingDesComputers, uebeAnDerTafel, uebeImSpiel, vergissAndere } from "./eingespieltheit.js";
import { begrenze, waehle, zufall } from "./helfer.js";
import { neueMarktwoche, raeumeMarkt } from "./transfers.js";
import { rundenname, pruefeEuropawoche, siegerVon, spieleAuslandspokale, trageEuropaEin } from "./europa.js";
import { SPIELTAGE, berechneTabelle, ligadaten, ligaVon, saisonziel, spieleHintergrund } from "./liga.js";

/** Verletzungen heilen von Liga-Spieltag zu Liga-Spieltag, Sperren gelten für das nächste Spiel. */
function pflegePersonal(vereine, europa) {
  for (const c of vereine)
    for (const p of c.pl) {
      if (p.nu) delete p.nu;
      else if (p.inj && !europa) p.inj--;
      if (p.sus) p.sus--;
      if (p.red) {
        p.sus = 2;
        delete p.red;
      }
      if (p.yel >= 5) {
        p.yel = 0;
        p.sus = 1;
      }
    }
}

const zuschauer = (c, andrang) => Math.round((c.cap * begrenze(andrang, 0.06, 1)) / 100) * 100;

const schlagzeile = (d, c, o, h) =>
  waehle(
    SCHLAGZEILEN[d > 2 ? "hoherSieg" : d > 0 ? "sieg" : !d ? "remis" : d < -2 ? "debakel" : "niederlage"],
  )
    .replace("{c}", c.s)
    .replace("{o}", o.s)
    .replace("{m}", h.n);

/** Eine Trainingswoche. `gespielt` und `ausgang` (1, 0, -1) beschreiben das Pflichtspiel davor. */
export function trainiere(c, t, system = c.tac.f, gespielt = null, ausgang = 0) {
  c.pen = t === "elf" ? 1 : 0;
  c.schuss = t === "schuss" ? 1 : 0;
  c.std = t === "standard" ? 1 : 0;
  c.zwk = t === "zwei" ? 1 : 0;
  if (t === "taktik") uebeAnDerTafel(c, system);
  for (const p of c.pl) {
    let f = p.form * 0.75 + (zufall() - 0.5) * (p.t === "diva" ? 2.6 : 1.3);
    if (gespielt) f += gespielt.has(p.id) ? ausgang * 0.35 : -0.1;
    p.fit = begrenze(p.fit + 13, 30, 100);
    if (t === "ball") {
      f += 0.3;
      if (p.age < 24 && zufall() < 0.07) p.s = Math.min(9.9, +(p.s + 0.1).toFixed(1));
    }
    if (t === "lauf") {
      p.fit = begrenze(p.fit + 9, 30, 100);
      f -= 0.2;
    }
    if (["elf", "schuss", "taktik", "standard", "zwei"].includes(t)) f += 0.12;
    if (t === "erholung") {
      p.fit = begrenze(p.fit + 5, 30, 100);
      if (p.inj) p.inj--;
    }
    p.form = begrenze(f, -3, 3);
  }
}

/** Bucht nach dem Abpfiff Ergebnisse, Geld, Training und Stimmung. */
export function schliesseSpieltagAb(S, day) {
  for (const l of S.ligen) {
    const partien = day.filter((m) => m.wb === l.id);
    if (partien.length) l.res.push(partien.map((m) => [...m.g]));
    else spieleHintergrund(S, l);
  }
  pflegePersonal(S.clubs);
  const tabellen = Object.fromEntries(S.ligen.map((l) => [l.id, berechneTabelle(S, l)]));
  day.forEach((m) =>
    m.s.forEach((x, i) => {
      const c = x.c,
        d = m.g[i] - m.g[1 - i],
        o = m.s[1 - i].c,
        f = x.tac.f,
        t = x.hu ? c.tr : trainingDesComputers(c, f);
      uebeImSpiel(c, f);
      trainiere(c, t, f, x.played, Math.sign(d));
      const geuebt = verarbeiteErlebnisse(x, d, m.g[1 - i]);
      if (x.hu) geuebt.push(...uebeFaehigkeiten(c, t));
      else pendleUebung(c);
      const chef = x.hu && S.hum.find((q) => q.club === x.ci);
      vergissAndere(c, f, chef ? verlernfaktor(chef) : 1);
      if (chef) arbeite(chef, c);
      if (!x.hu) return;
      const tb = tabellen[m.wb],
        h = S.hum.find((q) => q.club === x.ci),
        rk = tb.findIndex((q) => q.i === x.ci) + 1,
        zielErreicht = rk <= saisonziel(S, x.ci),
        b = [];
      if (!i) {
        const liebling = Math.max(0, ...c.pl.filter((p) => p.t === "fliege" && x.played.has(p.id)).map(grad));
        aendereStimmung(c, "fan", PUBLIKUM.fan * liebling);
        const z = zuschauer(
          c,
          (0.35 + c.fan / 140 + (19 - rk) / 60 + PUBLIKUM.andrang * liebling) * ligadaten(m.wb).nachfrage - (c.price - 14) * 0.036,
        );
        b.push(...heimspielzeilen(S, h, z));
      }
      b.push(...spieltagszeilen(S, h, { platz: rk, tore: m.g[i], sieg: d > 0, zielErreicht }));
      const personal = personalkosten(S, h);
      if (personal) b.push(["Mitarbeiter", -personal, "personal"]);
      bucheAbrechnung(S, h, b);
      aendereStimmung(c, "fan", d > 0 ? 4 : d < 0 ? -4 : 0);
      if (c.price > 18) aendereStimmung(c, "fan", 18 - c.price);
      aendereStimmung(
        c,
        "board",
        (d > 0 ? 4 : d < 0 ? -4 : 0) + (zielErreicht ? 1 : -1) - (c.cash < 0 ? 6 : 0),
      );
      h.news = [schlagzeile(d, c, o, h), ...geuebt];
      const panne = macke(S, h);
      if (panne) h.news.push(panne);
      if (c.cash < 0)
        h.news.push(
          "Die Bank ruft an. Dauernd. Minus auf dem Konto kostet dich das Vertrauen des Vorstands.",
        );
      if (c.board <= 0 && S.rd < SPIELTAGE - 1) {
        const alt = [...tb].reverse().find((q) => !S.hum.some((z) => z.club === q.i));
        const nc = S.clubs[alt.i],
          vorher = h.club;
        h.club = alt.i;
        raeumeMarkt(S, h, vorher);
        h.folgen = [];
        Object.assign(nc, {
          board: 55,
          fan: 55,
          cash: 900,
        });
        neueVertraege(S, h);
        h.buch = neuesKassenbuch(S);
        h.buch.ab++;
        delete h.vorbuch;
        h.bill = null;
        h.news = [
          "ENTLASSEN! " +
            c.s +
            " hat dein Büro geräumt. Zum Glück sucht " +
            nc.n +
            " jemanden, der nicht viele Fragen stellt." +
            (Object.keys(h.mit || {}).length ? " Deine Mitarbeiter ziehen mit um." : ""),
        ];
      }
    }),
  );
  S.rd++;
  S.turn = 0;
  S.phase = S.rd >= SPIELTAGE ? "end" : "result";
  if (S.phase === "end") S.auslandspokal = spieleAuslandspokale(S);
  S.ergebnis = null;
  if (rueckrundeBeginnt(S))
    S.hum.forEach((h) => {
      neueBandenrunde(S, h);
      h.news.push("Hinrunde vorbei: Die Werbebanden sind wieder frei, der Platzwart sucht den Kleister.");
    });
  S.hum.forEach((h) => neueEreigniswoche(S, h));
  neueMarktwoche(S);
  meldePokalsieger(S, pruefeEuropawoche(S));
}

function meldePokalsieger(S, sieger) {
  for (const [k, i] of sieger)
    S.hum.forEach(
      (h) => h.club !== i && h.news.push(`${S.clubs[i].n} gewinnt den Wettbewerb „${POKALE[k].name}“.`),
    );
}

/** Bucht einen Pokalabend: Einnahmen, Prämien, Stimmung, müde Beine. */
export function schliesseEuropawocheAb(S, d) {
  const runden = Object.fromEntries(d.map((m) => [m.wb, S.eu[m.wb].runden.length - 1])),
    beteiligt = d.flatMap((m) => m.s.map((x) => x.c)),
    sieger = trageEuropaEin(S, d);
  pflegePersonal(beteiligt, true);
  for (const c of beteiligt) for (const p of c.pl) p.fit = begrenze(p.fit + 8, 30, 100);
  for (const x of d.flatMap((m) => m.s)) {
    x.c.pen = x.c.schuss = x.c.std = x.c.zwk = 0;
    if (x.tac) uebeImSpiel(x.c, x.tac.f);
  }
  for (const m of d) {
    const w = siegerVon(m),
      pokal = POKALE[m.wb],
      nr = runden[m.wb],
      finale = S.eu[m.wb].sieger != null,
      national = m.wb === "P";
    m.s.forEach((x, i) => {
      const geuebt = verarbeiteErlebnisse(x, m.g[i] - m.g[1 - i], m.g[1 - i]);
      if (!x.hu) return;
      const c = x.c,
        h = S.hum.find((q) => q.club === x.ci),
        o = m.s[1 - i].c,
        tore = m.g[i] - m.g[1 - i],
        b = [];
      if (m.pokal.neutral) b.push(["Anteil am Finale", 300, "pokal"]);
      else if (!i || national) {
        /* Im PUH-Pokal teilen sich beide Vereine die Einnahmen */
        const heim = m.s[0].c,
          z = zuschauer(heim, 0.5 + heim.fan / 160 + nr * 0.05 - (heim.price - 16) * 0.03);
        b.push([
          z.toLocaleString("de") + (national ? " Zuschauer, die Hälfte" : " Zuschauer"),
          Math.round((z * heim.price) / (national ? 2000 : 1000)),
          "eintritt",
        ]);
      }
      if (!nr && m.pokal.spiel === 1) b.push(["Startgeld", pokal.praemien[0], "pokal"]);
      const tv = pokalfernsehgeld(m.wb, nr);
      if (tv) b.push(["Fernsehen", tv, "tv"]);
      h.news = [schlagzeile(tore, c, o, h), ...geuebt];
      aendereStimmung(c, "fan", tore > 0 ? 3 : tore < 0 ? -2 : 0);
      if (w === i) {
        b.push([finale ? "Siegprämie" : "Prämie fürs Weiterkommen", pokal.praemien[nr + 1], "pokal"]);
        aendereStimmung(c, "board", finale ? 30 : 6);
        aendereStimmung(c, "fan", finale ? 30 : 4);
        h.news.push(
          finale
            ? `POKALSIEGER! Der „${pokal.name}“ steht in deiner Vitrine. Jemand muss noch eine Vitrine kaufen.`
            : `Weiter! Nächste Station: ${rundenname(m.wb, nr + 1)}. ${national ? "Ganz Fußballdeutschland sagt: Puh." : "Der Busfahrer übt schon Vokabeln."}`,
        );
      } else if (w != null) {
        aendereStimmung(c, "board", -2);
        h.news.push(
          finale
            ? "Finale verloren. Silber glänzt auch, wenn man lange genug hinschaut."
            : !national
              ? "Ausgeschieden. Europa war schön, das Buffet am Flughafen auch."
              : o.land === "Amateure"
                ? `Raus gegen Amateure! Bei ${o.n} bekommt der Platzwart ein Denkmal.`
                : "Raus aus dem PUH-Pokal. Jetzt könnt ihr euch voll auf die Liga konzentrieren, sagt man.",
        );
      }
      if (b.length) bucheAbrechnung(S, h, b);
    });
  }
  S.europawoche = false;
  S.turn = 0;
  S.phase = "result";
  S.ergebnis = d.find((m) => m.s.some((x) => x.hu)).wb;
  meldePokalsieger(S, sieger);
}
