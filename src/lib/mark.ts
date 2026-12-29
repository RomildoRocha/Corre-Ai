// O símbolo: três raias formam o C de Corre, e a linha de chegada fecha a volta.
// As medidas valem para uma caixa de MARK_SIZE por MARK_SIZE.

export const MARK_SIZE = 392;
export const LANE_WIDTH = 30;
export const FINISH_WIDTH = 34;

const MID = MARK_SIZE / 2;
const OPENING = (42 * Math.PI) / 180;
const point = (r: number, side: 1 | -1) =>
  `${(MID + r * Math.cos(OPENING)).toFixed(1)} ${(MID + side * r * Math.sin(OPENING)).toFixed(1)}`;

export const LANES = [84, 130, 176].map((r) => `M${point(r, -1)}A${r} ${r} 0 1 0 ${point(r, 1)}`);
export const FINISH = `M${point(66, 1)}L${point(194, 1)}`;

/** Os três certos das missões da semana, em um quadro de 48. */
export const CHECKS = [{ x: 8.5, y: 28 }, { x: 24, y: 21 }, { x: 39.5, y: 28 }];
export const checkPath = (x: number, y: number): string => `M${x - 3.2} ${y + 0.3}l2.2 2.2 4.2-4.6`;

/** A coroa da Elite, em uma grade de 48. */
export const CROWN = 'M11 32L8.500 16.500L17 22.500L24 12L31 22.500L39.500 16.500L37 32zM11 34.500H37V38H11z';
