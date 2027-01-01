/* Mentor: Ein alter Hase nimmt einen Jungen unter seine Fittiche. Das ergibt sich nur aus einem Ereignis, siehe
   `mentor` in ereignisse.json. `h.mentor` ist { alt, jung, k, guete }: die Nummern der beiden, was der Junge sich abschaut
   und wie gut die zwei zusammenpassen. Wie gut, sagt niemand. */
import { zufall } from "./helfer.js";
import { lerneVomMentor } from "./lernen.js";
import { spielerVon } from "./spieler.js";
import { vorzug, wertnamen } from "./werte.js";

/** Wer Mentor sein kann und wer einen braucht. */
export const ALTER_HASE = 30,
  JUNGSPUND = 20;
/** So gut passt ein Paar: gleiche Position hilft, der Rest ist Chemie. */
const GUETE = 0.4,
  GLEICHE_POSITION = 0.4,
  CHEMIE = 0.8;

/** Können die zwei überhaupt miteinander arbeiten? Torhüter verstehen nur Torhüter. */
export const passen = (alt, jung) => alt.age >= ALTER_HASE && jung.age <= JUNGSPUND && (alt.pos === "T") === (jung.pos === "T");

export function beginneMentor(h, alt, jung) {
  if (!alt || !jung || !passen(alt, jung)) return;
  h.mentor = {
    alt: alt.id,
    jung: jung.id,
    k: wertnamen(alt).reduce((a, b) => (vorzug(alt, b) > vorzug(alt, a) ? b : a)),
    guete: +(GUETE + (alt.pos === jung.pos ? GLEICHE_POSITION : 0) + zufall() * CHEMIE).toFixed(2),
  };
}

/** Das Paar, solange beide da sind: { alt, jung }, sonst null. */
export function mentorenpaar(S, h) {
  const c = S.clubs[h.club],
    [alt, jung] = [h.mentor?.alt, h.mentor?.jung].map((id) => spielerVon(c, id));
  return alt && jung ? { alt, jung } : null;
}

/** Eine Woche unter Anleitung. Geht einer von beiden, ist es vorbei. */
export function mentorenwoche(S, h) {
  const paar = mentorenpaar(S, h);
  if (!paar) return delete h.mentor;
  if (!paar.jung.inj && !paar.alt.inj) lerneVomMentor(paar.jung, h.mentor.k, h.mentor.guete);
}
