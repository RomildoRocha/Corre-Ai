/** Identidade "Pista": raias da pista de atletismo e o amarelo da linha de chegada. */
const dia = {
  background: '#EDF3FF',
  surface: '#FFFFFF',
  ink: '#0A1B4D',
  inkSoft: '#43547F',
  line: '#CFDCF5',
  track: '#1450F5',
  /** Raia ainda não percorrida, no fundo claro e no fundo azul. */
  trackEmpty: '#C9DAFF',
  trackEmptyOnTrack: '#3B6DFA',
  /** Planos da cena do Início, do fundo para a frente. */
  hillFar: '#6E97FF',
  trackDeep: '#0F3FCB',
  /** Fundo do trajeto nas últimas corridas, com as raias quase apagadas. */
  meadow: '#DCE8FF',
  meadowLine: '#CFDFFF',
  /** Barras que não são o destaque. */
  trackSoft: '#8FB0FF',
  finish: '#FFC400',
  finishSoft: '#FFEFB8',
  /** Marcas apagadas sobre o amarelo. */
  finishDeep: '#E2A900',
  danger: '#B3261E',
  /** As raias da pista sobre o azul-escuro. */
  nightLane: '#1D3A8C',
  /** Os raios da imagem de uma conquista, sobre a pista e sobre o fundo escuro. */
  ray: '#2C62F6',
  rayNight: '#0D2C8A',
  /** A sombra dos troféus que ainda faltam. */
  trophyEmpty: '#B4CBFF',
};

type Palette = typeof dia;
export type SceneName = 'dia' | 'amanhecer' | 'noite' | 'trilha';

/** Os visuais da Elite trocam a cor da pista. O amarelo da chegada e o vermelho de perigo não mudam. */
export const PALETTES: Record<SceneName, Palette> = {
  dia,
  amanhecer: {
    ...dia, background: '#FBF2FC', ink: '#32123F', inkSoft: '#6B4F76', line: '#E6D4EC', track: '#8A34A8', trackEmpty: '#E6CDF0', trackEmptyOnTrack: '#A95CC4',
    hillFar: '#BD84D3', trackDeep: '#6C2486', meadow: '#F3E3F8', meadowLine: '#E8D0F0', trackSoft: '#C597D8',
    nightLane: '#5E2D74', ray: '#9A47B8', rayNight: '#4B1F5E', trophyEmpty: '#D9B8E6',
  },
  noite: {
    ...dia, background: '#EEF0F8', ink: '#0B1230', inkSoft: '#474F74', line: '#CFD4E8', track: '#2A3A8C', trackEmpty: '#CBD2EC', trackEmptyOnTrack: '#5567BE',
    hillFar: '#7383CC', trackDeep: '#1C2868', meadow: '#DEE2F2', meadowLine: '#CDD3EA', trackSoft: '#98A4DA',
    nightLane: '#28346E', ray: '#3B4CA3', rayNight: '#17204D', trophyEmpty: '#B7C0E4',
  },
  trilha: {
    ...dia, background: '#EFF7F0', ink: '#0F3324', inkSoft: '#446152', line: '#CDE3D2', track: '#1B7A44', trackEmpty: '#C4E4CD', trackEmptyOnTrack: '#3F9C67',
    hillFar: '#6DB58A', trackDeep: '#125C32', meadow: '#DCEFE0', meadowLine: '#C8E4CF', trackSoft: '#86C79E',
    nightLane: '#1F5A41', ray: '#2A8B54', rayNight: '#17483A', trophyEmpty: '#AED8BB',
  },
};

/** O visual escolhido, lido por start-theme antes de qualquer tela. As cores valem até o app abrir de novo. */
const chosen = (globalThis as { correAiTheme?: string | null }).correAiTheme ?? '';
export const THEME: SceneName = Object.hasOwn(PALETTES, chosen) ? (chosen as SceneName) : 'dia';
export const colors = PALETTES[THEME];
// O fundo da página aparece antes das telas e nas bordas delas.
if (typeof document !== 'undefined') document.body.style.backgroundColor = colors.background;

export const fonts = {
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodyBold: 'Barlow_600SemiBold',
  number: 'BarlowCondensed_700Bold',
};
