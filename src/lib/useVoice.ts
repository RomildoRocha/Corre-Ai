import { useCallback, useEffect, useState } from 'react';

import { setSessionVoice } from './session';
import { loadVoice, saveVoice } from './storage';

export function useVoice(): [on: boolean, change: (on: boolean) => void] {
  const [on, setOn] = useState(true);
  useEffect(() => {
    let current = true;
    loadVoice().then((saved) => { if (current) setOn(saved); }, () => undefined);
    return () => { current = false; };
  }, []);
  const change = useCallback((next: boolean) => {
    setOn(next);
    setSessionVoice(next);
    saveVoice(next).catch(() => undefined);
  }, []);
  return [on, change];
}
