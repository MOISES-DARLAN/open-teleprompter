/** Pasta: roteiros de uma pasta (ou de "Sem pasta", id = "sem"). */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAcoesPasta } from '../../components/acoes';
import { CartaoRoteiro } from '../../components/ItemRoteiro';
import { Botao, BotaoIcone, Cabecalho, Icone } from '../../components/ui';
import { useEstado } from '../../lib/store';
import { formatarDuracao, plural, segundosDeLeitura } from '../../lib/texto';
import { C, F } from '../../lib/theme';

export default function TelaPasta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ins = useSafeAreaInsets();
  const { pastas, roteiros, criarRoteiro, ajustesDe } = useEstado();
  const { abrirMenu } = useAcoesPasta();

  const sem = id === 'sem';
  const pasta = pastas.find((p) => p.id === id);
  const lista = useMemo(
    () => roteiros.filter((r) => (sem ? !r.pastaId : r.pastaId === id)).sort((a, b) => b.atualizadoEm - a.atualizadoEm),
    [roteiros, id, sem],
  );
  const total = lista.reduce((t, r) => t + segundosDeLeitura(r.texto, ajustesDe(r.id).velocidade), 0);

  if (!sem && !pasta) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Cabecalho />
        <Text style={[s.mudo, { padding: 20 }]}>Esta pasta não existe mais.</Text>
      </View>
    );
  }

  const novo = () => router.push(`/roteiro/${criarRoteiro(sem ? null : id)}`);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Cabecalho
        direita={!sem && <BotaoIcone icone="more-horizontal" rotulo="Opções da pasta: renomear ou apagar" onPress={() => abrirMenu(id, () => router.back())} />}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={s.topo}>
          <Icone nome={sem ? 'file-text' : 'folder'} tamanho={32} cor={pasta?.cor ?? C.mudo} />
          <View style={{ gap: 2, flex: 1 }}>
            <Text style={s.h1} numberOfLines={1} accessibilityRole="header">{sem ? 'Sem pasta' : pasta!.nome}</Text>
            <Text style={s.mudo}>
              {plural(lista.length, 'roteiro', 'roteiros')}{lista.length ? ` · ${formatarDuracao(total)} no total` : ''}
            </Text>
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {lista.map((r) => <CartaoRoteiro key={r.id} r={r} />)}
          {!lista.length && (
            <View style={s.vazio}>
              <Text style={s.vazioTitulo}>Pasta vazia</Text>
              <Text style={s.mudo}>Crie um roteiro aqui ou mova um que já existe (toque e segure nele).</Text>
            </View>
          )}
          {!!lista.length && <Text style={[s.mudo, { textAlign: 'center', marginTop: 6 }]}>Toque e segure num roteiro para duplicar, mover ou apagar.</Text>}
        </View>
      </ScrollView>

      <View style={[s.rodape, { paddingBottom: ins.bottom + 20 }]}>
        <Botao texto={sem ? 'Novo roteiro' : 'Novo roteiro nesta pasta'} icone="plus" onPress={novo} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 16 },
  h1: { color: C.texto, fontFamily: F.titulo, fontSize: 28, letterSpacing: -0.5 },
  mudo: { color: C.mudo, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  vazio: { backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 6 },
  vazioTitulo: { color: C.texto, fontFamily: F.semi, fontSize: 15 },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: 'rgba(15,16,19,0.92)' },
});
