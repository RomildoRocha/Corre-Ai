export type Reminder = { /** 0 é domingo, como em Date. */ days: number[]; hour: number; minute: number };

/** O navegador não agenda avisos sozinho: só o aplicativo tem lembrete. */
export const HAS_REMINDER: boolean = false;
/** Devolve false se o celular não permite notificações. Null desliga. */
export const applyReminder = async (_reminder: Reminder | null): Promise<boolean> => false;
export const canNotify = async (): Promise<boolean> => false;
