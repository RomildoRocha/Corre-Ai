import { View } from 'react-native';

import { T } from './ui';

export type Topic = { title: string; lines: string[] };

/** Explicações em blocos curtos. */
export function Topics({ list }: { list: Topic[] }) {
  return list.map(({ title, lines }) => (
    <View key={title} style={{ gap: 6 }}>
      <T variant="heading" accessibilityRole="header">{title}</T>
      {lines.map((line) => <T key={line}>{line}</T>)}
    </View>
  ));
}
