import { Link } from 'expo-router';

import type { Person } from '../lib/compete';
import { colors, fonts } from '../theme';

export function SafetyLink({ person }: { person: Person }) {
  return (
    <Link
      href={{ pathname: '/seguranca/[handle]', params: { handle: person.handle, name: person.name } }}
      accessibilityLabel={`Bloquear ou denunciar ${person.name}`}
      style={{ color: colors.inkSoft, fontFamily: fonts.body, fontSize: 15, paddingVertical: 10, textDecorationLine: 'underline' }}>
      Bloquear ou denunciar
    </Link>
  );
}
