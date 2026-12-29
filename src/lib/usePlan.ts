import type { PlanGoal } from './plan';
import { saved } from './saved';
import { loadPlan, savePlan } from './storage';

const store = saved<PlanGoal | null>(loadPlan, savePlan);
/** A meta do plano de treino: null sem plano, undefined enquanto lê. */
export const usePlan = store.use;
export const changePlan = store.set;
