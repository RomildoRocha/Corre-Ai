import { formatKmShort } from '../lib/format';
import { Lap } from './Lap';
import { T } from './ui';

export function WeekTrack({ distanceM, goalM }: { distanceM: number; goalM: number }) {
  const value = formatKmShort(distanceM);
  const goal = formatKmShort(goalM);
  const left = goalM - distanceM;
  const size = value.length > 4 ? 52 : 68;
  return (
    <Lap progress={distanceM / goalM} label={`${value} de ${goal} quilômetros nesta semana`}>
      <T variant="number" style={{ fontSize: size, lineHeight: size }}>{value}</T>
      <T variant="soft">de {goal} km</T>
      <T variant="soft">{left > 0 ? `faltam ${formatKmShort(left)}` : 'meta cumprida'}</T>
    </Lap>
  );
}
