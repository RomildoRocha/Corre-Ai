import { beforeEach, expect, it, vi } from 'vitest';

import { formatTime, parseTime } from './format';
import { applyReminder } from './reminder';

const phone = vi.hoisted(() => ({ granted: true, scheduled: new Map<string, unknown>() }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 }, SchedulableTriggerInputTypes: { WEEKLY: 'weekly' },
  setNotificationChannelAsync: async () => null,
  requestPermissionsAsync: async () => ({ granted: phone.granted }),
  cancelScheduledNotificationAsync: async (id: string) => { phone.scheduled.delete(id); },
  scheduleNotificationAsync: async (r: { identifier: string; trigger: unknown }) => { phone.scheduled.set(r.identifier, r.trigger); },
}));
beforeEach(() => { phone.granted = true; phone.scheduled.clear(); });

it('agenda um aviso por dia escolhido, e trocar os dias não deixa sobras', async () => {
  expect(await applyReminder({ days: [0, 3], hour: 18, minute: 30 })).toBe(true);
  expect([...phone.scheduled.values()]).toMatchObject([{ weekday: 1, hour: 18, minute: 30 }, { weekday: 4, hour: 18, minute: 30 }]);
  await applyReminder({ days: [6], hour: 7, minute: 0 });
  expect([...phone.scheduled]).toMatchObject([['lembrete-6', { weekday: 7, hour: 7, minute: 0 }]]);
  await applyReminder(null);
  expect(phone.scheduled.size).toBe(0);
});

it('sem permissão, mantém o que já estava agendado e avisa', async () => {
  await applyReminder({ days: [1], hour: 6, minute: 0 });
  phone.granted = false;
  expect(await applyReminder({ days: [2], hour: 6, minute: 0 })).toBe(false);
  expect([...phone.scheduled.keys()]).toEqual(['lembrete-1']);
});

it('entende as formas comuns de escrever a hora', () => {
  for (const [text, time] of [['18:30', '18:30'], ['7', '07:00'], ['7h', '07:00'], ['6h45', '06:45'], ['0630', '06:30'], ['630', '06:30'], ['00:00', '00:00']]) {
    const t = parseTime(text);
    expect(t && formatTime(t.hour, t.minute), text).toBe(time);
  }
  for (const text of ['', '24:00', '12:60', '12:5', 'cedo', '-7', '12345']) expect(parseTime(text), text).toBeNull();
});
