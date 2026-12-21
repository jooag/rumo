/**
 * English overlay of the seed catalog (translated from the pt-BR files and
 * committed, so seeding needs no translation API). Keyed by course slug /
 * track slug; scripts/seed.ts checks the structure matches the pt source.
 */
import type { SeedCourseEn, SeedTrackEn } from "../types";
import agentes from "./agentes-de-ia-e-uso-de-ferramentas";
import avaliacao from "./avaliacao-de-llms-em-producao";
import busca from "./busca-semantica-e-rag";
import deploy from "./deploy-e-operacao-de-apps-com-ia";
import fundamentos from "./fundamentos-de-ia-generativa";
import produtividade from "./produtividade-com-ia-no-dia-a-dia";
import prompting from "./prompting-na-pratica";
import python from "./python-para-analise-de-dados";
import sql from "./sql-do-zero-ao-dashboard";
import trackFlow from "./track-flow";
import trackFocus from "./track-focus";
import trackMastery from "./track-mastery";

// tsx CJS interop may double-wrap default exports.
const unwrap = <T extends object>(m: T | { default: T }): T => ("default" in m ? (m.default as T) : m);

export const enCourses: SeedCourseEn[] = [fundamentos, prompting, produtividade, sql, python, busca, agentes, avaliacao, deploy].map(unwrap);
export const enTracks: SeedTrackEn[] = [trackFlow, trackFocus, trackMastery].map(unwrap);
