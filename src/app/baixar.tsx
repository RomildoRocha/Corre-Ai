import { View } from 'react-native';

import { Button, Screen, T } from '../components/ui';
import { APK_URL, siteDevice } from '../lib/android';
import { useStore } from '../lib/store';

const STEPS = [
  ['Baixe', 'Se o navegador avisar que o arquivo pode ser perigoso, toque em Baixar mesmo assim. Ele mostra isso para aplicativos de fora da Play Store.'],
  ['Abra o arquivo', 'Toque no aviso do download ou procure corre-ai.apk na pasta Downloads. Se o celular pedir, permita a instalação por esse navegador e volte.'],
  ['Instale', 'Toque em Instalar. Se o celular Samsung bloquear, desligue o Bloqueador automático em Segurança e privacidade, instale e ligue de novo.'],
];

export default function Download() {
  const { sync } = useStore();
  const device = siteDevice();
  return (
    <Screen title="Corre Aí para Android">
      <T variant="title" accessibilityRole="header">Corre Aí para Android</T>
      <T>O aplicativo continua gravando com a tela apagada ou enquanto você usa outros aplicativos. No site, a tela precisa ficar ligada.</T>
      {device === 'iphone' && <T>Ele não funciona no iPhone. Continue usando o site.</T>}
      {device === 'computer' && <T>Abra corre-ai-gdvc.netlify.app/baixar no navegador do celular Android.</T>}
      {device === 'android' && (
        <Button label="Baixar o arquivo" onPress={() => window.location.assign(APK_URL)} />
      )}
      {device !== 'iphone' && (
        <>
          {STEPS.map(([title, text], i) => (
            <View key={title}>
              <T variant="heading">{i + 1}. {title}</T>
              <T variant="soft">{text}</T>
            </View>
          ))}
          <View>
            <T variant="heading">4. Leve suas corridas</T>
            <T variant="soft">
              {sync.code
                ? 'Aqui no site, abra Ajustes e copie o código de sincronização. No aplicativo, abra Ajustes e conecte com esse código. Se você entrar com o Google nos dois, nem precisa do código.'
                : 'Aqui no site, abra Ajustes e veja o código de sincronização. No aplicativo, abra Ajustes e conecte com ele. Se você entrar com o Google nos dois, nem precisa do código.'}
            </T>
          </View>
        </>
      )}
    </Screen>
  );
}
