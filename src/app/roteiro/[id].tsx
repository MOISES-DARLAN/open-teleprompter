/** Editor do roteiro: título, pasta, texto, importar, ajustes e gravar. */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAcoesRoteiro } from '../../components/acoes';
import { Botao, BotaoIcone, Cabecalho, Icone } from '../../components/ui';
import { useEstado } from '../../lib/store';
import { contarPalavras, formatarDuracao, plural, segundosDeLeitura } from '../../lib/texto';
import { C, F } from '../../lib/theme';

export default function Editor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ins = useSafeAreaInsets();
  const { roteiros, pastas, atualizarRoteiro, apagarRoteiro, ajustesDe } = useEstado();
  const { abrirMenu, escolherPasta } = useAcoesRoteiro();
  const r = roteiros.find((x) => x.id === id);

  // Ao sair, um roteiro novo que ficou sem título e sem texto é descartado.
  const atual = useRef(r);
  atual.current = r;
  useEffect(
    () => () => {
      const ult = atual.current;
      if (ult && !ult.titulo.trim() && !ult.texto.trim()) apagarRoteiro(ult.id);
    },
    [apagarRoteiro],
  );

  if (!r) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Cabecalho />
        <Text style={[s.mudo, { padding: 20 }]}>Este roteiro não existe mais.</Text>
      </View>
    );
  }

  const pasta = pastas.find((p) => p.id === r.pastaId);
  const palavras = contarPalavras(r.texto);
  const tempo = formatarDuracao(segundosDeLeitura(r.texto, ajustesDe(r.id).velocidade));
  const temTexto = palavras > 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Cabecalho
        direita={
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/importar', params: { id: r.id } })}
              style={({ pressed }) => [s.pilula, pressed && { opacity: 0.7 }]}
            >
              <Icone nome="download" tamanho={18} />
              <Text style={s.pilulaTexto}>Importar</Text>
            </Pressable>
            <BotaoIcone icone="more-horizontal" rotulo="Mais opções do roteiro" onPress={() => abrirMenu(r.id, { noEditor: true })} />
          </>
        }
      />

      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <TextInput
          value={r.titulo}
          onChangeText={(titulo) => atualizarRoteiro(r.id, { titulo })}
          placeholder="Título do roteiro"
          placeholderTextColor={C.apagado}
          accessibilityLabel="Título do roteiro"
          style={s.titulo}
          selectionColor={C.destaque}
          autoFocus={!r.titulo && !r.texto}
        />
        <View style={s.chips}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Pasta: ${pasta?.nome ?? 'Sem pasta'}. Trocar pasta`}
            onPress={() => escolherPasta(r.id)}
            style={({ pressed }) => [s.chip, s.chipBorda, pressed && { opacity: 0.7 }]}
          >
            <Icone nome={pasta ? 'folder' : 'file-text'} tamanho={16} cor={pasta?.cor ?? C.mudo} />
            <Text style={s.chipTexto}>{pasta?.nome ?? 'Sem pasta'}</Text>
            <Icone nome="chevron-down" tamanho={14} cor={C.mudo} />
          </Pressable>
          <View style={s.chip}>
            <Text style={s.mudo}>{plural(palavras, 'palavra', 'palavras')} · ~{tempo}</Text>
          </View>
        </View>
      </View>

      <View style={s.caixaTexto}>
        <TextInput
          value={r.texto}
          onChangeText={(texto) => atualizarRoteiro(r.id, { texto })}
          placeholder={'Escreva ou cole o roteiro aqui.\n\nDeixe uma linha em branco entre os blocos para respirar na leitura.'}
          placeholderTextColor={C.apagado}
          accessibilityLabel="Texto do roteiro"
          multiline
          textAlignVertical="top"
          style={s.texto}
          selectionColor={C.destaque}
        />
      </View>

      <View style={[s.rodape, { paddingBottom: ins.bottom + 20 }]}>
        <BotaoIcone
          icone="type"
          rotulo="Ajustes de texto deste roteiro"
          onPress={() => router.push({ pathname: '/ajustes', params: { id: r.id } })}
          estilo={s.ajustes}
        />
        <Botao
          texto={temTexto ? 'Gravar com este roteiro' : 'Escreva o texto para gravar'}
          variante="gravar"
          bolinha={temTexto}
          desativado={!temTexto}
          onPress={() => router.push(`/gravar/${r.id}`)}
          estilo={{ flex: 1 }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pilula: { height: 44, paddingHorizontal: 12, borderRadius: 22, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pilulaTexto: { color: C.texto, fontFamily: F.semi, fontSize: 14 },
  titulo: { color: C.texto, fontFamily: F.titulo, fontSize: 24, letterSpacing: -0.4, paddingVertical: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipBorda: { borderWidth: 1, borderColor: C.borda, minHeight: 44 },
  chipTexto: { color: C.texto, fontFamily: F.medio, fontSize: 13 },
  mudo: { color: C.mudo, fontFamily: F.regular, fontSize: 13 },
  caixaTexto: { flex: 1, margin: 20, marginBottom: 104, backgroundColor: C.campo, borderRadius: 16 },
  texto: { flex: 1, color: C.textoSuave, fontFamily: F.regular, fontSize: 16, lineHeight: 26, padding: 16 },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg },
  ajustes: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.card },
});
