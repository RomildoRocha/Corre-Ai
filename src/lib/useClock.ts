import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** A hora atual, a cada segundo enquanto estiver ligado. */
export function useClock(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    const clock = setInterval(tick, 1000);
    // Com o app fora da tela o relógio para; ao voltar, acerta na hora.
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') tick(); });
    return () => {
      clearInterval(clock);
      appState.remove();
    };
  }, [on]);
  return now;
}
