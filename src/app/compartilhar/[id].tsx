import { Link, Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { RunCard } from '../../components/RunCard';
import { RunImage } from '../../components/RunImage';
import { Button, Check, Choices, ErrorText, Screen, T } from '../../components/ui';
import { achievementsFrom } from '../../lib/achievements';
import { backgroundOf, buildCard, ELITE_BACKGROUNDS, ELITE_LAYOUTS, FORMATS, highlights, LAYOUTS, WITH_ROUTE, type Background, type Format, type Layout } from '../../lib/card';
import { reliefOf } from '../../lib/climb';
import { formatDuration, formatKm, formatPace } from '../../lib/format';
import { CROWN } from '../../lib/mark';
import { inviteUrl, siteUrl } from '../../lib/share';
import { useSocial } from '../../lib/social';
import { loadTrack } from '../../lib/storage';
import { useStore } from '../../lib/store';
import type { Run, Track } from '../../lib/types';
import { useCover } from '../../lib/useCover';
import { colors, fonts } from '../../theme';

const FORMAT_OPTIONS: { value: Format; label: string }[] = [
  { value: 'feed', label: 'Feed' }, { value: 'story', label: 'Story e status' },
];
const BACKGROUNDS: { value: Background; label: string }[] = [
  { value: 'photo', label: 'Minha foto' }, { value: 'none', label: 'Sem fundo' }, { value: 'pista', label: 'Raias' }, { value: 'chegada', label: 'Chegada' },
  { value: 'amanhecer', label: 'Amanhecer' }, { value: 'praia', label: 'Praia' }, { value: 'parque', label: 'Parque' }, { value: 'noite', label: 'Noite' },
  { value: 'ouro', label: 'Raia de ouro' }, { value: 'montanha', label: 'Montanha' }, { value: 'estadio', label: 'Estádio' },
];
const NO_HIGHLIGHT = 'nenhum';

export default function ShareRun() {
  // Vem da comemoração, com o troféu que acabou de ser ganho.
  const { id, destaque } = useLocalSearchParams<{ id: string; destaque?: string }>();
  const { runs } = useStore();
  const run = runs.find((r) => r.id === id);
  return run ? <Editor run={run} runs={runs} won={destaque ?? null} /> : <Redirect href="/" />;
}

function Editor({ run, runs, won }: { run: Run; runs: Run[]; won: string | null }) {
  const { social, elite } = useSocial();
  const photo = useCover(run.id);
  // undefined até ler.
  const [track, setTrack] = useState<Track | null | undefined>(undefined);
  const [format, setFormat] = useState<Format>('feed');
  const [layout, setLayout] = useState<Layout>(won ? 'destaque' : 'grande');
  // Até a pessoa escolher, vale a foto da corrida, se houver.
  const [chosen, setBackground] = useState<Background | null>(null);
  const [dark, setDark] = useState(false);
  const [special, setSpecial] = useState<string | null>(won);
  const [qr, setQr] = useState(false);
  const [link, setLink] = useState(false);

  useEffect(() => {
    let current = true;
    loadTrack(run.id).then((t) => { if (current) setTrack(t); }, () => undefined);
    return () => { current = false; };
  }, [run.id]);

  const options = useMemo(() => highlights(run, runs, achievementsFrom(runs, run.id, elite === true)), [run, runs, elite]);
  const highlight = special === NO_HIGHLIGHT ? null : (options.find((h) => h.id === special) ?? options[0] ?? null);
  const segments = track && track.segments.length > 0 ? track.segments : null;
  const relief = useMemo(() => reliefOf(track), [track]);
  const layouts = LAYOUTS.filter(({ value }) => (value === 'destaque' ? highlight !== null : segments !== null || !WITH_ROUTE.includes(value)));
  // O modelo Conquista some junto com o destaque.
  const model = layouts.some((l) => l.value === layout) ? layout : 'grande';
  const background = (chosen ?? 'photo') === 'photo' && !photo.cover ? 'pista' : (chosen ?? 'photo');

  const profile = social?.profile;
  const invite = profile && social.inviteCode && profile.visibility !== 'private' && !social.suspended
    ? inviteUrl(profile.handle, social.inviteCode) : null;

  const shapes = useMemo(
    () => buildCard({ run, format, layout: model, background, dark, highlight, segments, relief, invite: qr ? invite : null }),
    [run, format, model, background, dark, highlight, segments, relief, qr, invite],
  );
  const thumbs = useMemo(
    () => LAYOUTS.map(({ value, label }) => ({ value, label, shapes: buildCard({ run, format, layout: value, background, dark, highlight, segments, relief, invite: null }) })),
    [run, format, background, dark, highlight, segments, relief],
  );
  const scenes = useMemo(() => BACKGROUNDS.map((b) => ({ ...b, shapes: backgroundOf(b.value, format) })), [format]);
  const numbers = `Corri ${formatKm(run.distanceM)} km em ${formatDuration(run.durationS)}, ritmo de ${formatPace(run.distanceM, run.durationS)}/km.`;
  const text = link && invite ? `${numbers} Corre comigo no Corre Aí: ${invite}` : `${numbers} Feito com o Corre Aí: ${siteUrl()}`;

  const pickPhoto = () => void photo.pick().then((picked) => { if (picked) setBackground('photo'); });
  function changeBackground(next: Background) {
    if (next === 'photo' && !photo.cover) pickPhoto();
    else if (!elite && ELITE_BACKGROUNDS.includes(next)) router.push('/elite');
    else setBackground(next);
  }

  return (
    <Screen title="Compartilhar corrida">
      <T variant="title" accessibilityRole="header">Compartilhar corrida</T>
      <RunImage shapes={shapes} format={format} photo={background === 'photo' ? photo.cover : null} text={text} />

      {/* Logo abaixo da imagem: no fim da tela, ninguém achava. */}
      <View style={styles.invite}>
        <T variant="heading">Chame alguém para correr com você</T>
        {invite ? (
          <>
            <Check label="Pôr o QR code do convite na imagem" checked={qr} onChange={setQr} />
            <Check label="Pôr o link do convite no texto" checked={link} onChange={setLink} />
            <T variant="soft">
              Quem entrar pelo seu convite vira seu amigo na hora.
              {qr && ' Se publicar para todo mundo, qualquer pessoa pode entrar.'}
              {link && ' O WhatsApp mostra o link na legenda. O Instagram usa só a imagem: lá, use o QR code.'}
            </T>
          </>
        ) : (
          <T variant="soft">
            {profile ? 'Seu perfil não pode ser encontrado por outras pessoas, então o convite não funciona. Mude isso em ' : 'Para convidar pela imagem, crie seu perfil em '}
            <Link href={profile ? '/editar-perfil' : '/amigos'} style={{ color: colors.track, fontFamily: fonts.bodyBold }}>{profile ? 'Editar perfil' : 'Amigos'}</Link>.
          </T>
        )}
      </View>

      <Choices label="Formato" options={FORMAT_OPTIONS} value={format} onChange={setFormat} />

      <View style={{ gap: 8 }}>
        <T variant="heading">Fundo</T>
        <ScrollView horizontal contentContainerStyle={styles.scenes} accessibilityRole="radiogroup" accessibilityLabel="Fundo">
          {scenes.map((b) => {
            const checked = b.value === background;
            const locked = !elite && ELITE_BACKGROUNDS.includes(b.value);
            return (
              <Pressable
                key={b.value} accessibilityRole="radio" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={locked ? `${b.label}, só da Elite` : b.label}
                onPress={() => changeBackground(b.value)} style={styles.scene}>
                <View style={[styles.square, checked && styles.chosen]}>
                  {b.value === 'none' || (b.value === 'photo' && !photo.cover)
                    ? <T style={styles.sign} aria-hidden>{b.value === 'none' ? 'Aa' : '+'}</T>
                    : <RunCard shapes={b.shapes} format={format} photo={b.value === 'photo' ? photo.cover : null} />}
                  {locked && <View style={styles.lock} aria-hidden><Svg width={14} height={14} viewBox="6 8 36 34"><Path d={CROWN} fill={colors.finish} /></Svg></View>}
                </View>
                <T style={[styles.name, checked && styles.chosenName]}>{b.label}</T>
              </Pressable>
            );
          })}
        </ScrollView>
        <ErrorText>{photo.error}</ErrorText>
        {/* Sempre à vista: só tocar na miniatura não deixava claro que dá para usar uma foto. */}
        <Button kind="secondary" label={photo.cover ? 'Trocar a foto de fundo' : 'Adicionar foto de fundo'} disabled={photo.busy} onPress={pickPhoto} />
        {background === 'photo' && <T variant="soft">A foto também vira a capa desta corrida e fica só neste aparelho.</T>}
        {background === 'none' && <T variant="soft">Baixe e coloque sobre a foto ou o vídeo que quiser. O azul-claro da prévia não aparece na imagem.</T>}
      </View>
      {background === 'none' && (
        <Choices
          label="Cor das letras" options={[{ value: 'clara', label: 'Branca' }, { value: 'escura', label: 'Azul-escura' }]}
          value={dark ? 'escura' : 'clara'} onChange={(v) => setDark(v === 'escura')}
        />
      )}

      <View style={{ gap: 8 }}>
        {(['Modelos sem o trajeto', 'Modelos com o trajeto'] as const).map((title, i) => {
          const shown = thumbs.filter((t) => WITH_ROUTE.includes(t.value) === (i === 1) && layouts.some((l) => l.value === t.value));
          return shown.length > 0 && (
            <View key={title} style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={title}>
              <T variant="heading">{title}</T>
              <ScrollView horizontal contentContainerStyle={styles.models}>
                {shown.map((t) => {
                  const checked = t.value === model;
                  return (
                    <Pressable
                      key={t.value} accessibilityRole="radio" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={!elite && ELITE_LAYOUTS.includes(t.value) ? `${t.label}, só da Elite` : t.label}
                      onPress={() => { if (!elite && ELITE_LAYOUTS.includes(t.value)) router.push('/elite'); else setLayout(t.value); }} style={styles.model}>
                      <View style={[styles.thumb, { aspectRatio: FORMATS[format].width / FORMATS[format].height }, checked && styles.chosen]}>
                        <RunCard shapes={t.shapes} format={format} photo={background === 'photo' ? photo.cover : null} />
                      </View>
                      <T style={[styles.name, checked && styles.chosenName]}>{!elite && ELITE_LAYOUTS.includes(t.value) ? `${t.label} (Elite)` : t.label}</T>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          );
        })}
        {track !== undefined && !segments && <T variant="soft">Os modelos com o trajeto aparecem nas corridas gravadas com o GPS. Esta não tem trajeto guardado neste aparelho.</T>}
        {WITH_ROUTE.includes(model) && (
          <T variant="soft">O desenho não tem mapa nem nome de rua, mas quem conhece a região pode reconhecer onde você corre.</T>
        )}
      </View>

      {options.length > 0 && (
        <Choices
          label="Destaque" options={[...options.map((h) => ({ value: h.id, label: h.title })), { value: NO_HIGHLIGHT, label: 'Sem destaque' }]}
          value={highlight?.id ?? NO_HIGHLIGHT} onChange={setSpecial}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  invite: { gap: 8, padding: 18, borderRadius: 18, backgroundColor: colors.finishSoft },
  models: { gap: 12, paddingBottom: 8 },
  model: { width: 120, gap: 4 },
  thumb: { width: '100%', borderRadius: 8, overflow: 'hidden', borderWidth: 3, borderColor: colors.line, backgroundColor: colors.trackSoft },
  chosen: { borderColor: colors.track },
  scenes: { gap: 10, paddingBottom: 8 },
  scene: { width: 80, gap: 4 },
  square: { width: 80, height: 80, borderRadius: 14, overflow: 'hidden', borderWidth: 3, borderColor: colors.line, backgroundColor: colors.trackSoft, justifyContent: 'center' },
  sign: { textAlign: 'center', fontFamily: fonts.number, fontSize: 30, lineHeight: 36, color: colors.track },
  lock: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  chosenName: { fontFamily: fonts.bodyBold, color: colors.track },
  name: { fontSize: 14, lineHeight: 18, textAlign: 'center' },
});
