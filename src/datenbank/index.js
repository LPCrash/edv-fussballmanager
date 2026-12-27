/* Die Datenbank: alle Stammdaten des Spiels an einer Stelle.
   Die Inhalte stehen in den JSON-Dateien daneben, Ereignisse in ereignisse.js. */
import EIGENSCHAFTEN from "./eigenschaften.json" with { type: "json" };
import FORMATIONEN from "./formationen.json" with { type: "json" };
import KADER from "./spieler.json" with { type: "json" };
import LIGEN from "./ligen.json" with { type: "json" };
import NACHNAMEN from "./nachnamen.json" with { type: "json" };
import NAMEN_EUROPA from "./namen-europa.json" with { type: "json" };
import POKALE from "./pokale.json" with { type: "json" };
import SCHLAGZEILEN from "./schlagzeilen.json" with { type: "json" };
import SPIELTEXTE from "./spieltexte.json" with { type: "json" };
import SPONSOREN from "./sponsoren.json" with { type: "json" };
import TRAINING from "./training.json" with { type: "json" };
import VEREINE from "./vereine.json" with { type: "json" };

export {
  EIGENSCHAFTEN,
  FORMATIONEN,
  KADER,
  LIGEN,
  NACHNAMEN,
  NAMEN_EUROPA,
  POKALE,
  SCHLAGZEILEN,
  SPIELTEXTE,
  SPONSOREN,
  TRAINING,
  VEREINE,
};
