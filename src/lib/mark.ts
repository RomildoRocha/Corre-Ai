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

/** A taça de quem vence a liga e a seta de quem sobe para a Série A, em uma grade de 48. */
export const CUP = 'M14 11H34V20C34 27 30 31 24 31C18 31 14 27 14 20zM22 30H26V35H31V38H17V35H22zM14 13H8V18C8 22 11 25 15 25V22C12.5 22 11 20.5 11 18V16H14zM34 13H40V18C40 22 37 25 33 25V22C35.5 22 37 20.5 37 18V16H34z';
export const CLIMB = 'M24 10L37 24H29V38H19V24H11z';
/** A coroa da Elite, na mesma grade. */
export const CROWN = 'M11 32L8.500 16.500L17 22.500L24 12L31 22.500L39.500 16.500L37 32zM11 34.500H37V38H11z';
