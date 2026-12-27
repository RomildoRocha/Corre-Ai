import { NeedsSocial } from '../components/NeedsSocial';
import { ProfileForm } from '../components/ProfileForm';
import { ConfirmButton, ErrorText, goBack, Screen, T } from '../components/ui';
import { useAction, useSocial } from '../lib/social';

export default function ProfileScreen() {
  const { social } = useSocial();
  const remove = useAction();
  if (!social?.profile) return <NeedsSocial />;
  return (
    <Screen title="Editar perfil">
      <T variant="title" accessibilityRole="header">Editar perfil</T>
      <ProfileForm initial={social.profile} onSaved={goBack} />
      <ErrorText>{remove.error}</ErrorText>
      <ConfirmButton
        label="Apagar perfil"
        question="Apagar seu perfil, seus amigos e suas competições? Suas corridas continuam salvas."
        confirm="Apagar"
        onConfirm={() => remove.run({ action: 'deleteProfile' })}
      />
    </Screen>
  );
}
