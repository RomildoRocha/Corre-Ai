import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LeagueName, TEST_NOTICE } from '../../components/League';
import { Topics, type Topic } from '../../components/Topics';
import { Screen, T } from '../../components/ui';
import { colors, fonts } from '../../theme';

const POINTS = [['1º lugar', '5'], ['2º lugar', '3'], ['3º lugar', '2'], ['Correu, mas ficou atrás', '1'], ['Não correu', '0']];
/** Os dias são diferentes dos pontos de propósito, para ninguém achar que cada dia vale um ponto. */
const EXAMPLE = [['1º Beto', '6 dias', '5'], ['2º Caio', '4 dias', '3'], ['3º Ana', '3 dias', '2'], ['4º Duda', '2 dias', '1']];

const BEFORE: Topic[] = [
  {
    title: 'O campeonato',
    lines: [
      'Cada temporada tem 4 semanas certas, de segunda a domingo. Todos correm quando e onde quiserem. Não há sorteio nem adversário marcado.',
      'Os pontos das 4 semanas se somam. Quando a temporada acaba, todos voltam para zero.',
      'A tela da liga mostra o dia e a hora em que a temporada acaba, sempre no horário de Brasília.',
    ],
  },
  {
    title: 'Três disputas por semana',
    lines: [
      'Quilômetros: ganha quem somar mais.',
      'Corridas: ganha quem correr em mais dias. Duas corridas no mesmo dia contam como uma, mas os quilômetros das duas valem.',
      'Ritmo: ganha a média mais rápida da semana. Para disputar, é preciso somar pelo menos 3 km na semana.',
    ],
  },
];
const AFTER: Topic[] = [
  {
    title: 'O que conta',
    lines: ['Corridas e caminhadas gravadas com GPS, de 1 km ou mais. As rápidas demais para uma pessoa a pé não entram.', 'Correu sem internet? Vale do mesmo jeito, assim que o app sincronizar. A temporada só fecha às 9h da segunda-feira, para dar tempo.'],
  },
  { title: 'Empate', lines: ['Em uma disputa da semana, os empatados ganham os mesmos pontos. Na tabela, fica na frente quem somou mais quilômetros e, depois, quem fez mais corridas.'] },
  {
    title: 'Série A e Série B',
    lines: [
      'Na primeira temporada, todos jogam na mesma tabela. No fim dela, a metade de cima forma a Série A e a de baixo, a Série B.',
      'Da segunda em diante, cada série tem as próprias disputas. Com 6 a 9 pessoas, o último da A cai e o primeiro da B sobe. Com 10, caem dois e sobem dois.',
      'O campeão é o primeiro da Série A. Ele ganha a medalha Campeão de liga. Se quem está em primeiro sair no meio da temporada, o título vai para o melhor que ficou.',
    ],
  },
  {
    title: 'As cores da tabela',
    lines: ['A faixa amarela marca quem seria campeão se a temporada acabasse hoje, a vermelha quem está caindo e a azul quem está subindo.', 'O cartão escuro com a coroa é de quem é da Elite. Ele não dá pontos a mais.'],
  },
  {
    title: 'Entrar',
    lines: [
      'Quem é da Elite cria a liga, com 6, 8 ou 10 pessoas. Qualquer convidado pode entrar.',
      'A liga começa na segunda-feira depois que a última vaga for preenchida. Quem entra com a temporada em andamento joga a partir da próxima, na Série B se já houver séries.',
    ],
  },
  {
    title: 'Sair',
    lines: [
      'Antes de começar, você sai quando quiser. Durante a temporada, a saída vale para o fim dela, para a disputa não ficar injusta.',
      'Se você precisar parar de aparecer na hora, dá: seu nome some, e a linha fica na tabela com os pontos parados. O mesmo acontece com quem exclui a conta.',
      'Se sobrarem menos de 6 pessoas, a liga espera completar para começar a próxima temporada.',
    ],
  },
  { title: 'Avisos', lines: ['Na segunda-feira, chega sua posição. Na quinta e no domingo, só um lembrete para quem ainda não correu na semana. No fim da temporada, chega o resultado. Você pode desligar tudo na tela da liga.'] },
];

export default function HowLeaguesWork() {
  return (
    <Screen title="Como funciona a liga">
      <View style={{ gap: 8 }}>
        <LeagueName name="Como funciona a liga" />
        <T variant="soft">{TEST_NOTICE}</T>
      </View>
      <Topics list={BEFORE} />
      <View style={{ gap: 6 }}>
        <T variant="heading" accessibilityRole="header">Quanto vale cada colocação</T>
        <T>Em cada uma das três disputas:</T>
        <View style={styles.table}>
          {POINTS.map(([place, points]) => (
            <View key={place} style={styles.row} accessible accessibilityLabel={`${place}: ${points} pontos`}>
              <T style={{ flex: 1 }}>{place}</T>
              <T variant="number" style={{ fontSize: 22, lineHeight: 26 }}>{points}</T>
            </View>
          ))}
        </View>
        <T>Quem vence as três leva 15 pontos na semana.</T>
      </View>
      <View style={{ gap: 6 }}>
        <T variant="heading" accessibilityRole="header">Um exemplo</T>
        <T>Os pontos dependem da sua colocação, não de quantos quilômetros ou dias você fez. Veja a disputa de corridas de uma semana:</T>
        <View style={styles.table}>
          {EXAMPLE.map(([who, days, points]) => (
            <View key={who} style={styles.row} accessible accessibilityLabel={`${who}, ${days}: ${points} ${points === '1' ? 'ponto' : 'pontos'}`}>
              <T style={{ flex: 1 }}>{who}</T>
              <T variant="soft">{days}</T>
              <T variant="number" style={{ width: 44, textAlign: 'right', fontSize: 22, lineHeight: 26 }}>{points}</T>
            </View>
          ))}
        </View>
        <T>Se Beto corresse 7 dias, ganharia os mesmos 5 pontos, porque continuaria em 1º.</T>
      </View>
      <Topics list={AFTER} />
      <Link href="/competicoes" style={styles.link}>Comparar com as outras competições</Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  table: { paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.background },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 },
});
