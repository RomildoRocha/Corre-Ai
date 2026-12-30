import { Link, router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Trophy } from '../components/Awards';
import { EliteLane } from '../components/EliteCard';
import { InviteLink } from '../components/InviteLink';
import { Button, Screen, T } from '../components/ui';
import { eliteLevels, eliteTrophies, families } from '../lib/achievements';
import { ELITE_AT, isElite } from '../lib/elite';
import { formatFullDate } from '../lib/format';
import { formatMoney, SUPPORT_CENTS, SUPPORT_MONTHS } from '../lib/support';
import { useSocial } from '../lib/social';
import { useStore } from '../lib/store';
import { colors, fonts } from '../theme';

const TROPHIES = families(eliteTrophies([])).map((goals) => ({ family: goals[0].family, top: goals.length }));
const BENEFITS: { title: string; text: string; href: Href }[] = [
  { title: 'Criar ligas', text: 'Um campeonato com 6, 8 ou 10 amigos, com tabela, Série A e Série B. Está em teste. Quem você convida entra mesmo sem ser da Elite.', href: '/liga/nova' },
  { title: 'Plano de treino', text: 'Escolha uma distância ou um tempo. Toda semana, os treinos saem do que você correu de verdade.', href: '/plano' },
  { title: 'Análises avançadas', text: 'Seu ritmo mês a mês, as corridas no mesmo trajeto e a previsão para provas.', href: '/analises' },
  { title: 'Retrospectiva', text: 'O resumo do mês ou do ano em uma imagem para compartilhar.', href: '/retrospectiva' },
  { title: 'Visual exclusivo', text: 'Outras cores no app inteiro, outras comemorações, fundos para as imagens e a moldura dourada na sua foto.', href: '/visual' },
  { title: 'Troféus da Elite', text: 'Aurora, Crescente e Temporada, em azul e ouro. Eles não valem XP: a disputa por nível continua igual para todo mundo.', href: '/conquistas' },
];

export default function EliteScreen() {
  const { social, elite } = useSocial();
  const { runs } = useStore();
  const own = eliteLevels(runs);
  const ran = social?.invited.ran ?? 0;
  // Quem chegou ao Pelotão II não perde a Elite quando o prazo do apoio acaba.
  const until = isElite(ran) ? null : social?.eliteUntil;
  return (
    <Screen title="Elite">
      <View style={styles.top}>
        <View style={styles.trophies}>
          {TROPHIES.map(({ family, top }) => <Trophy key={family} id={family} level={elite ? own[family] : top} size={92} stage="ink" />)}
        </View>
        <T accessibilityRole="header" style={styles.title}>{elite ? 'Você é da Elite' : 'Elite'}</T>
        <T style={styles.text}>
          {elite
            ? until
              ? `Tudo o que está aqui embaixo é seu até ${formatFullDate(until)}. Com ${ELITE_AT} convidados que já somaram 1 km cada, passa a ser sem prazo.`
              : 'Tudo o que está aqui embaixo é seu.'
            : `Para quem traz gente para correr. Quando ${ELITE_AT} pessoas criarem o perfil pelo seu link e somarem pelo menos 1 km cada, com GPS, você ganha o troféu Pelotão II e entra de graça.`}
        </T>
        {(!elite || until) && social?.profile && (
          <View style={{ alignSelf: 'stretch', gap: 4 }}>
            <EliteLane ran={ran} />
            <T style={styles.text}>{ran === 0 ? 'Nenhum convidado somou 1 km ainda.' : ran === 1 ? `1 de ${ELITE_AT} convidados já somou 1 km.` : `${ran} de ${ELITE_AT} convidados já somaram 1 km.`}</T>
          </View>
        )}
      </View>

      <View>
        <T variant="heading" style={{ paddingBottom: 6 }}>{elite ? 'O que é seu' : 'O que você libera'}</T>
        {BENEFITS.map(({ title, text, href }) => {
          const content = (
            <>
              <T style={[styles.name, elite && { color: colors.track }]}>{title}</T>
              <T variant="soft">{text}</T>
            </>
          );
          return elite
            ? <Link key={title} href={href} asChild><Pressable style={styles.benefit}>{content}</Pressable></Link>
            : <View key={title} style={styles.benefit}>{content}</View>;
        })}
      </View>

      {social?.support && (
        <View style={{ gap: 12 }}>
          <View style={{ gap: 4 }}>
            <T variant="heading">Apoiar o Corre Aí</T>
            <T variant="soft">Um Pix a partir de {formatMoney(SUPPORT_CENTS)} ajuda a manter o app e dá {SUPPORT_MONTHS} meses de Elite.</T>
          </View>
          <Button kind="secondary" label="Ver como apoiar" onPress={() => router.push('/apoiar')} />
        </View>
      )}

      {social?.profile && social.inviteCode
        ? <InviteLink profile={social.profile} code={social.inviteCode} invited={social.invited} />
        : !elite && (
          <View style={{ gap: 12 }}>
            <T>Para convidar, você precisa de um perfil. É ele que dá o seu link.</T>
            <Button label="Ir para Amigos" onPress={() => router.navigate('/amigos')} />
          </View>
        )}
      <T variant="soft">
        Só contam pessoas de verdade: contas criadas para somar convites podem ser suspensas. Gravar corridas, competir, ganhar troféus e subir de nível continuam de graça para todo mundo.
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: 10, padding: 20, borderRadius: 24, backgroundColor: colors.ink },
  trophies: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  title: { fontFamily: fonts.number, fontSize: 46, lineHeight: 50, color: colors.finish, textAlign: 'center' },
  text: { color: colors.surface, textAlign: 'center' },
  benefit: { gap: 2, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  name: { fontFamily: fonts.bodyBold, fontSize: 17 },
});
