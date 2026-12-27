// Por enquanto as notificações existem só na versão web, que é a que está no celular.
import type { Device, PushStatus } from './push.web';

export type { Device, PushStatus } from './push.web';

export const pushStatus = async (): Promise<PushStatus> => 'hidden';
export const turnOn = async (_publicKey: string): Promise<Device | null> => null;
export const currentDevice = async (): Promise<Device | null> => null;
export const turnOff = async (): Promise<void> => undefined;
export const onMessage = (_handle: (message: { type: string; url?: string }) => void) => () => undefined;
