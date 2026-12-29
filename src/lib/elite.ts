import { eliteTrophies, families } from './achievements';

// A Elite são as pessoas que trouxeram gente para o app: quem chega ao troféu Pelotão II.

/** O mesmo número do Pelotão II: convidados que já gravaram uma corrida com GPS. */
export const ELITE_AT = 10;
export const isElite = (ran: number): boolean => ran >= ELITE_AT;

const NAMES = new Set(families(eliteTrophies([])).map((goals) => goals[0].family));
export const isEliteTrophy = (family: string): boolean => NAMES.has(family);
