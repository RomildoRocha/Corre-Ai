import { useCallback, useEffect, useState } from 'react';

import { setSessionAutoPause, setSessionVoice } from './session';
import { loadAutoPause, loadCelebrationSound, loadVoice, saveAutoPause, saveCelebrationSound, saveVoice } from './storage';

type Setting = { initial: boolean; load: () => Promise<boolean>; save: (on: boolean) => Promise<void>; apply?: (on: boolean) => void };

const VOICE: Setting = { initial: true, load: loadVoice, save: saveVoice, apply: setSessionVoice };
const AUTO_PAUSE: Setting = { initial: false, load: loadAutoPause, save: saveAutoPause, apply: setSessionAutoPause };
const CELEBRATION_SOUND: Setting = { initial: true, load: loadCelebrationSound, save: saveCelebrationSound };

function useSetting(setting: Setting): [on: boolean, change: (on: boolean) => void] {
  const [on, setOn] = useState(setting.initial);
  useEffect(() => {
    let current = true;
    setting.load().then((saved) => { if (current) setOn(saved); }, () => undefined);
    return () => { current = false; };
  }, [setting]);
  const change = useCallback((next: boolean) => {
    setOn(next);
    setting.apply?.(next);
    setting.save(next).catch(() => undefined);
  }, [setting]);
  return [on, change];
}

export const useVoice = () => useSetting(VOICE);
export const useCelebrationSound = () => useSetting(CELEBRATION_SOUND);
export const useAutoPause = () => useSetting(AUTO_PAUSE);
