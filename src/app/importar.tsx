/** Folha de importar: colar da área de transferência ou abrir um .txt. */
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDialogo } from '../components/Dialogo';
import { Icone, type NomeIcone } from '../components/ui';
import { useEstado } from '../lib/store';
import { plural, contarPalavras } from '../lib/texto';
import { C, F } from '../lib/theme';

async function lerArquivo(uri: string): Promise<string> {
  if (Platform.OS === 'web') return (await fetch(uri)).text();
  return new File(uri).text();
}

export default function Importar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ins = useSafeAreaInsets();
  const { roteiros, atualizarRoteiro } = useEstado();
  const { avisar } = useDialogo();
  const r = roteiros.find((x) => x.id === id);
  const jaTemTexto = !!r?.texto.trim();
  const [modo, setModo] = useState<'juntar' | 'substituir'>('juntar');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const aplicar = (bruto: string, nomeArquivo?: string) => {
    if (!r) return;
    const novo = bruto.replace(/\r\n/g, '\n').trim();
    if (!novo) {
      setErro('Não encontrei texto para importar.');
      return;
    }
    const texto = jaTemTexto && modo === 'juntar' ? `${r.texto.trimEnd()}\n\n${novo}` : novo;
    const titulo = r.titulo.trim() || (nomeArquivo ? nomeArquivo.replace(/\.txt$/i, '') : '');
    atualizarRoteiro(r.id, { texto, titulo });
    avisar(`${plural(contarPalavras(novo), 'palavra importada', 'palavras importadas')}`);
    router.back();
  };

  const colar = async () => {
    setErro(null);
    try {
      const t = await Clipboard.getStringAsync();
      if (!t.trim()) {
        setErro('A área de transferência está vazia. Copie o texto em outro app e tente de novo.');
        return;
      }
      aplicar(t);
    } catch {
      setErro('Não consegui ler o que foi copiado. Tente colar direto no campo de texto.');
    }
  };

  const abrirTxt = async () => {
    setErro(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['text/plain'], copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.[0]) return;
      setOcupado(true);
      const a = res.assets[0];
      aplicar(await lerArquivo(a.uri), a.name);
    } catch {
      setErro('Não consegui abrir esse arquivo. Confira se é um .txt.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <View style={s.fundo}>
      <Pressable style={{ flex: 1 }} onPress={() => router.back()} accessibilityLabel="Fechar" />
      <View style={[s.folha, { paddingBottom: ins.bottom + 24 }]}>
        <View style={s.alca} />
        <View style={{ gap: 4 }}>
          <Text style={s.h1} accessibilityRole="header">Importar texto</Text>
          <Text style={s.mudo}>
            {jaTemTexto ? 'O roteiro já tem texto. Escolha abaixo se o novo entra no fim ou substitui.' : 'O texto entra neste roteiro.'}
          </Text>
        </View>

        <Opcao icone="clipboard" cor={C.destaque} fundoIcone={C.destaqueFundo} titulo="Colar do celular" sub="Usa o texto que você copiou (WhatsApp, Notas, ChatGPT…)" onPress={colar} />
        <Opcao icone="file-text" cor="#6AA8FF" fundoIcone="#1B2A40" titulo="Abrir arquivo .txt" sub="Escolhe um arquivo de texto salvo no celular ou no Drive" onPress={abrirTxt} />

        {jaTemTexto && (
          <View style={s.modo}>
            <Text style={s.mudo}>O que fazer com o texto que já existe?</Text>
            <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
              {(['juntar', 'substituir'] as const).map((m) => {
                const ativo = modo === m;
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: ativo }}
                    onPress={() => setModo(m)}
                    style={[s.modoBotao, ativo && s.modoAtivo]}
                  >
                    <Text style={[s.modoTexto, ativo && { color: C.destaqueClaro }]}>{m === 'juntar' ? 'Juntar no fim' : 'Substituir'}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {ocupado && <ActivityIndicator color={C.destaque} />}
        {!!erro && <Text style={s.erro} accessibilityLiveRegion="polite">{erro}</Text>}

        <Pressable accessibilityRole="button" onPress={() => router.back()} style={s.cancelar}>
          <Text style={s.cancelarTexto}>Cancelar</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Opcao({ icone, cor, fundoIcone, titulo, sub, onPress }: { icone: NomeIcone; cor: string; fundoIcone: string; titulo: string; sub: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.opcao, pressed && { opacity: 0.75 }]}>
      <View style={[s.opcaoIcone, { backgroundColor: fundoIcone }]}>
        <Icone nome={icone} cor={cor} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.opcaoTitulo}>{titulo}</Text>
        <Text style={s.mudo}>{sub}</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  folha: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, gap: 14 },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.bordaForte },
  h1: { color: C.texto, fontFamily: F.titulo, fontSize: 22 },
  mudo: { color: C.mudo, fontFamily: F.regular, fontSize: 13, lineHeight: 19 },
  opcao: { minHeight: 72, borderRadius: 16, backgroundColor: C.card2, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 14 },
  opcaoIcone: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  opcaoTitulo: { color: C.texto, fontFamily: F.semi, fontSize: 16 },
  modo: { backgroundColor: C.card2, borderRadius: 14, padding: 12, gap: 10 },
  modoBotao: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: C.bordaForte, alignItems: 'center', justifyContent: 'center' },
  modoAtivo: { borderColor: C.destaque, backgroundColor: C.destaqueFundo },
  modoTexto: { color: C.texto, fontFamily: F.semi, fontSize: 14 },
  erro: { color: C.perigo, fontFamily: F.medio, fontSize: 14 },
  cancelar: { height: 48, alignItems: 'center', justifyContent: 'center' },
  cancelarTexto: { color: C.texto, fontFamily: F.semi, fontSize: 15 },
});
