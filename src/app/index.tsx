/** Início: busca, pastas e roteiros recentes. */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAcoesPasta } from '../components/acoes';
import { LinhaRoteiro } from '../components/ItemRoteiro';
import { Botao, BotaoIcone, Icone, TituloSecao } from '../components/ui';
import { useEstado } from '../lib/store';
import { normalizar, plural } from '../lib/texto';
import { C, F } from '../lib/theme';

export default function Inicio() {
  const ins = useSafeAreaInsets();
  const { pastas, roteiros, criarRoteiro } = useEstado();
  const { novaPasta, abrirMenu } = useAcoesPasta();
  const [busca, setBusca] = useState('');

  const resultados = useMemo(() => {
    const q = normalizar(busca.trim());
    if (!q) return null;
    return roteiros.filter((r) => normalizar(`${r.titulo}\n${r.texto}`).includes(q));
  }, [busca, roteiros]);

  const recentes = useMemo(() => [...roteiros].sort((a, b) => b.atualizadoEm - a.atualizadoEm).slice(0, 5), [roteiros]);
  const semPasta = roteiros.filter((r) => !r.pastaId).length;

  const novo = () => router.push(`/roteiro/${criarRoteiro(null)}`);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 24, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <View style={s.topo}>
          <View style={{ gap: 4 }}>
            <Text style={s.marca}>OPEN TELEPROMPTER</Text>
            <Text style={s.h1} accessibilityRole="header">Seus roteiros</Text>
          </View>
          <BotaoIcone icone="sliders" rotulo="Ajustes do texto" fundo onPress={() => router.push('/ajustes')} />
        </View>

        <View style={s.busca}>
          <Icone nome="search" tamanho={20} cor={C.mudo} />
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar por título ou texto"
            placeholderTextColor={C.mudo}
            style={s.buscaCampo}
            accessibilityLabel="Buscar roteiro"
            selectionColor={C.destaque}
            returnKeyType="search"
          />
          {!!busca && <BotaoIcone icone="x" rotulo="Limpar busca" cor={C.mudo} onPress={() => setBusca('')} />}
        </View>

        {resultados ? (
          <View style={s.secao}>
            <TituloSecao>{resultados.length ? plural(resultados.length, 'resultado', 'resultados') : 'Nada encontrado'}</TituloSecao>
            <View>
              {resultados.map((r, i) => <LinhaRoteiro key={r.id} r={r} ultimo={i === resultados.length - 1} />)}
            </View>
          </View>
        ) : (
          <>
            <View style={s.secao}>
              <View style={s.secaoTopo}>
                <TituloSecao>Pastas</TituloSecao>
                <Pressable accessibilityRole="button" onPress={() => novaPasta()} style={s.link} hitSlop={6}>
                  <Icone nome="plus" tamanho={18} cor={C.destaque} />
                  <Text style={s.linkTexto}>Nova pasta</Text>
                </Pressable>
              </View>
              <View style={s.grade}>
                {pastas.map((p) => {
                  const qtd = roteiros.filter((r) => r.pastaId === p.id).length;
                  return (
                    <Pressable
                      key={p.id}
                      accessibilityRole="button"
                      accessibilityHint="Toque e segure para renomear ou apagar"
                      onPress={() => router.push(`/pasta/${p.id}`)}
                      onLongPress={() => abrirMenu(p.id)}
                      style={({ pressed }) => [s.pasta, pressed && { opacity: 0.75 }]}
                    >
                      <Icone nome="folder" tamanho={26} cor={p.cor} />
                      <View style={{ gap: 2 }}>
                        <Text style={s.pastaNome} numberOfLines={1}>{p.nome}</Text>
                        <Text style={s.mudo}>{plural(qtd, 'roteiro', 'roteiros')}</Text>
                      </View>
                    </Pressable>
                  );
                })}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/pasta/sem')}
                  style={({ pressed }) => [s.pasta, s.pastaSem, pressed && { opacity: 0.75 }]}
                >
                  <Icone nome="file-text" tamanho={26} cor={C.mudo} />
                  <View style={{ gap: 2 }}>
                    <Text style={s.pastaNome}>Sem pasta</Text>
                    <Text style={s.mudo}>{plural(semPasta, 'roteiro', 'roteiros')}</Text>
                  </View>
                </Pressable>
              </View>
            </View>

            <View style={s.secao}>
              <TituloSecao>Recentes</TituloSecao>
              {recentes.length ? (
                <View>{recentes.map((r, i) => <LinhaRoteiro key={r.id} r={r} ultimo={i === recentes.length - 1} />)}</View>
              ) : (
                <View style={s.vazio}>
                  <Text style={s.vazioTitulo}>Nenhum roteiro ainda</Text>
                  <Text style={s.mudo}>Crie o primeiro ou cole um texto que você já tem. Use pastas para separar por canal ou série.</Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <View style={[s.rodape, { paddingBottom: ins.bottom + 20 }]}>
        <Botao texto="Novo roteiro" icone="plus" onPress={novo} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  marca: { color: C.destaque, fontFamily: F.semi, fontSize: 13, letterSpacing: 1 },
  h1: { color: C.texto, fontFamily: F.titulo, fontSize: 30, letterSpacing: -0.5 },
  busca: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, marginHorizontal: 20, marginTop: 8,
    paddingLeft: 14, paddingRight: 2, borderRadius: 14, backgroundColor: C.card,
  },
  buscaCampo: { flex: 1, color: C.texto, fontFamily: F.regular, fontSize: 15, height: 48 },
  secao: { paddingHorizontal: 20, paddingTop: 22, gap: 10 },
  secaoTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  linkTexto: { color: C.destaque, fontFamily: F.semi, fontSize: 14 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pasta: { width: '48.5%', flexGrow: 1, flexBasis: '45%', backgroundColor: C.card, borderRadius: 16, padding: 14, gap: 18 },
  pastaSem: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.bordaForte },
  pastaNome: { color: C.texto, fontFamily: F.semi, fontSize: 16 },
  mudo: { color: C.mudo, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  vazio: { backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 6 },
  vazioTitulo: { color: C.texto, fontFamily: F.semi, fontSize: 15 },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: 'rgba(15,16,19,0.92)' },
});
