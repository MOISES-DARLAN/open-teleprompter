import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

export const IDIOMA = 'pt-BR';
const WEB = Platform.OS === 'web';

export type EstadoVoz = 'verificando' | 'pronto' | 'sem-pacote' | 'indisponivel';

const ehPortugues = (l: string) => l.replace('_', '-').toLowerCase().startsWith('pt-br');

export async function verificarVoz(): Promise<EstadoVoz> {
  try {
    if (WEB) return ExpoSpeechRecognitionModule.isRecognitionAvailable() ? 'pronto' : 'indisponivel';
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) return 'indisponivel';
    if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) return 'indisponivel';
    if (Platform.OS !== 'android') return 'pronto';
    const { installedLocales, locales } = await ExpoSpeechRecognitionModule.getSupportedLocales({});
    if (installedLocales.some(ehPortugues)) return 'pronto';
    if (!locales.length && !installedLocales.length) return 'pronto';
    return 'sem-pacote';
  } catch {
    return 'indisponivel';
  }
}

export function useVozOffline() {
  const [estado, setEstado] = useState<EstadoVoz>('verificando');
  const verificar = useCallback(async () => {
    setEstado(await verificarVoz());
  }, []);
  useEffect(() => {
    verificar();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && verificar());
    return () => sub.remove();
  }, [verificar]);
  useFocusEffect(
    useCallback(() => {
      verificar();
    }, [verificar]),
  );

  const baixar = useCallback(async (): Promise<string> => {
    const r = await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale: IDIOMA });
    if (r.status === 'download_success') setEstado('pronto');
    return r.status;
  }, []);

  return { estado, verificar, baixar };
}

export async function pedirPermissaoVoz(): Promise<boolean> {
  const r = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
  return r.granted;
}

export function comecarEscuta(): void {
  ExpoSpeechRecognitionModule.start({
    lang: IDIOMA,
    interimResults: true,
    continuous: true,
    maxAlternatives: 1,
    addsPunctuation: false,
    requiresOnDeviceRecognition: !WEB,
    volumeChangeEventOptions: { enabled: true, intervalMillis: 150 },
    androidIntentOptions: {
      EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 8000,
      EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 8000,
    },
  });
}

export function pararEscuta(): void {
  try {
    ExpoSpeechRecognitionModule.abort();
  } catch {
  }
}
