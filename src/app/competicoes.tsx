import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { TestTag } from '../components/League';
import { Topics } from '../components/Topics';
import { Screen, T } from '../components/ui';
import { colors, fonts } from '../theme';

const KINDS: { title: string; when: string; facts: [string, string][]; test?: boolean }[] = [
  {
    title: 'Contra um amigo', when: 'Para resolver quem corre mais entre vocês dois.',
    facts: [['Pessoas', '2'], ['Duração', 'De 1 a 30 dias'], ['O que vale', 'Você escolhe: distância, tempo, ritmo ou geral'], ['Quem cria', 'Qualquer pessoa, abrindo o amigo na lista']],
  },
  {
    title: 'Em grupo', when: 'Para um desafio rápido, como o fim de semana ou uma viagem.',
    facts: [['Pessoas', 'De 2 a 20'], ['Duração', 'De 1 a 30 dias, e começa hoje'], ['O que vale', 'Uma regra só, que você escolhe'], ['Quem cria', 'Qualquer pessoa']],
  },
  {
    title: 'Liga', when: 'Para um campeonato que continua temporada após temporada, com quem corre sempre.', test: true,
    facts: [['Pessoas', '6, 8 ou 10, com vagas certas'], ['Duração', 'Temporadas de 4 semanas'], ['O que vale', 'Pontos por semana em quilômetros, corridas e ritmo, com Série A e Série B'], ['Quem cria', 'Quem é da Elite. Qualquer convidado entra']],
  },
];

export default function WhichCompetition() {
  return (
    <Screen title="Qual competição escolher">
      <T variant="title" accessibilityRole="header">Qual competição escolher</T>
      {KINDS.map(({ title, when, facts, test }) => (
        <View key={title} style={styles.kind}>
          <View style={styles.head}>
            <T accessibilityRole="header" style={styles.name}>{title}</T>
            {test && <TestTag />}
          </View>
          <T>{when}</T>
          <View>
            {facts.map(([label, value]) => (
              <View key={label} style={styles.fact}>
                <T variant="soft" style={{ width: 92 }}>{label}</T>
                <T style={{ flex: 1 }}>{value}</T>
              </View>
            ))}
          </View>
          {test && <Link href="/liga/como" style={styles.link}>Como funciona a liga</Link>}
        </View>
      ))}
      <Topics list={[{ title: 'Dá para participar de mais de uma', lines: ['A mesma corrida conta em todas as competições em que você está. Só as corridas com GPS valem medalha.'] }]} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  kind: { gap: 8, padding: 18, borderRadius: 18, backgroundColor: colors.surface },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontFamily: fonts.number, fontSize: 28, lineHeight: 32 },
  fact: { flexDirection: 'row', gap: 12, paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.line },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 6 },
});
