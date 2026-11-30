import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useEstado, type Roteiro } from '../lib/store';
import { formatarDuracao, segundosDeLeitura } from '../lib/texto';
import { C, F } from '../lib/theme';
import { useAcoesRoteiro } from './acoes';
import { Icone } from './ui';

/** Linha simples (Início: recentes e busca). */
export function LinhaRoteiro({ r, ultimo }: { r: Roteiro; ultimo?: boolean }) {
  const { pastas, ajustesDe } = useEstado();
  const { abrirMenu } = useAcoesRoteiro();
  const pasta = pastas.find((p) => p.id === r.pastaId)?.nome ?? 'Sem pasta';
  const tempo = formatarDuracao(segundosDeLeitura(r.texto, ajustesDe(r.id).velocidade));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Toque e segure para mais opções"
      onPress={() => router.push(`/roteiro/${r.id}`)}
      onLongPress={() => abrirMenu(r.id)}
      style={({ pressed }) => [s.linha, !ultimo && s.linhaBorda, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.linhaTitulo} numberOfLines={1}>{r.titulo || 'Sem título'}</Text>
        <Text style={s.mudo}>{pasta} · {tempo}</Text>
      </View>
      <Icone nome="chevron-right" tamanho={18} cor={C.apagado} />
    </Pressable>
  );
}

/** Cartão com prévia do texto (tela da Pasta). */
export function CartaoRoteiro({ r }: { r: Roteiro }) {
  const { ajustesDe } = useEstado();
  const { abrirMenu } = useAcoesRoteiro();
  const tempo = formatarDuracao(segundosDeLeitura(r.texto, ajustesDe(r.id).velocidade));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Toque e segure para duplicar, mover ou apagar"
      onPress={() => router.push(`/roteiro/${r.id}`)}
      onLongPress={() => abrirMenu(r.id)}
      style={({ pressed }) => [s.cartao, pressed && { opacity: 0.75 }]}
    >
      <View style={s.cartaoTopo}>
        <Text style={s.cartaoTitulo} numberOfLines={1}>{r.titulo || 'Sem título'}</Text>
        <Text style={s.mudo}>{tempo}</Text>
      </View>
      <Text style={s.previa} numberOfLines={2}>{r.texto.trim() || 'Sem texto ainda'}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  linhaBorda: { borderBottomWidth: 1, borderBottomColor: C.linha },
  linhaTitulo: { color: C.texto, fontFamily: F.medio, fontSize: 15 },
  mudo: { color: C.mudo, fontFamily: F.regular, fontSize: 13 },
  cartao: { backgroundColor: C.card, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, gap: 6 },
  cartaoTopo: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' },
  cartaoTitulo: { flex: 1, color: C.texto, fontFamily: F.semi, fontSize: 16 },
  previa: { color: C.mudo, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
});
