import { useEffect, useState } from 'react';

const BADGE = 'nl-badge-frame';

/** A altura do selo fixo que a hospedagem coloca no canto da página, para o menu ficar acima dele. Sem selo, zero. */
export function useBadgeSpace(): number {
  const [space, setSpace] = useState(0);
  useEffect(() => {
    const measure = () => setSpace(document.getElementById(BADGE)?.offsetHeight ?? 0);
    measure();
    const watcher = new MutationObserver(measure);
    watcher.observe(document.body, { childList: true });
    return () => watcher.disconnect();
  }, []);
  return space;
}
