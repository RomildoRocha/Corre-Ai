import { eliteTrophies, families } from './achievements';

// A Elite são as pessoas que trouxeram gente para o app, quem chega ao troféu Pelotão II, e as que apoiam o projeto, por um tempo.

/** O mesmo número do Pelotão II: convidados que já gravaram uma corrida com GPS. */
export const ELITE_AT = 10;
/** `until` é o prazo da Elite dada por quem administra. */
export const isElite = (ran: number, until?: string | null, now = new Date()): boolean =>
  ran >= ELITE_AT || (!!until && Date.parse(until) > now.getTime());

const NAMES = new Set(families(eliteTrophies([])).map((goals) => goals[0].family));
export const isEliteTrophy = (family: string): boolean => NAMES.has(family);
