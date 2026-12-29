/** O servidor roda em UTC. O mês e a semana de uma corrida são os do horário de Brasília. */
export const inBrazil = (at: string | Date): Date => {
  const time = new Date(at);
  return new Date(time.getTime() + (time.getTimezoneOffset() - 180) * 60_000);
};
