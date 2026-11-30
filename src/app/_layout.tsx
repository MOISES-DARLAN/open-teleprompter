import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { ProvedorDialogo } from '../components/Dialogo';
import { ProvedorEstado, useEstado } from '../lib/store';
import { C } from '../lib/theme';

export default function RootLayout() {
  const [fontesProntas] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, SpaceGrotesk_700Bold });
  if (!fontesProntas) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <ProvedorEstado>
      <ProvedorDialogo>
        <Navegacao />
      </ProvedorDialogo>
    </ProvedorEstado>
  );
}

function Navegacao() {
  const { pronto } = useEstado();
  // Só mostra as telas depois de ler os roteiros salvos.
  if (!pronto) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen
          name="importar"
          options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }}
        />
        <Stack.Screen name="gravar/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: '#000' } }} />
      </Stack>
    </>
  );
}
