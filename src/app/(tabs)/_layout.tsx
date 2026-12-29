import { Tabs } from 'expo-router/js-tabs';

import { CloudQuestion } from '../../components/CloudQuestion';
import { TabBar } from '../../components/TabBar';
import { colors } from '../../theme';

export default function TabsLayout() {
  return (
    <>
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}>
      <Tabs.Screen name="index" options={{ title: 'Início' }} />
      <Tabs.Screen name="amigos" options={{ title: 'Amigos' }} />
      <Tabs.Screen name="gravar" options={{ title: 'Correr' }} />
      <Tabs.Screen name="conquistas" options={{ title: 'Conquistas' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
    <CloudQuestion />
    </>
  );
}
