// Agendado no próprio celular: toca sem internet e com o app fechado.
import * as Notifications from 'expo-notifications';
import { AndroidImportance, SchedulableTriggerInputTypes } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Reminder } from './reminder.web';

export type { Reminder } from './reminder.web';
export const HAS_REMINDER: boolean = true;

const CHANNEL = 'lembretes';
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const idOf = (day: number) => `lembrete-${day}`;

export const canNotify = async (): Promise<boolean> => (await Notifications.getPermissionsAsync()).granted;

export async function applyReminder(reminder: Reminder | null): Promise<boolean> {
  if (reminder) {
    // No Android, o pedido de permissão só aparece depois que existe um canal.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Lembretes de treino', importance: AndroidImportance.HIGH });
    }
    if (!(await Notifications.requestPermissionsAsync()).granted) return false;
  }
  await Promise.all(ALL_DAYS.map((day) => Notifications.cancelScheduledNotificationAsync(idOf(day))));
  if (!reminder) return true;
  await Promise.all(reminder.days.map((day) => Notifications.scheduleNotificationAsync({
    identifier: idOf(day),
    content: { title: 'Hora de correr', body: 'Seu treino está marcado para agora. Toque para começar.', data: { url: '/gravar' } },
    // Aqui, 1 é domingo.
    trigger: { type: SchedulableTriggerInputTypes.WEEKLY, channelId: CHANNEL, weekday: day + 1, hour: reminder.hour, minute: reminder.minute },
  })));
  return true;
}
