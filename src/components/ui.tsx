/** Peças de interface reaproveitadas pelas telas. */
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../lib/theme';

export type NomeIcone = ComponentProps<typeof Feather>['name'];

export function Icone({ nome, tamanho = 22, cor = C.texto }: { nome: NomeIcone; tamanho?: number; cor?: string }) {
  return <Feather name={nome} size={tamanho} color={cor} />;
}

/** Botão redondo só com ícone (44×44). */
export function BotaoIcone({
  icone, rotulo, onPress, fundo = false, cor = C.texto, estilo,
}: { icone: NomeIcone; rotulo: string; onPress: () => void; fundo?: boolean; cor?: string; estilo?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [s.icone, fundo && { backgroundColor: C.card }, pressed && { opacity: 0.6 }, estilo]}
    >
      <Icone nome={icone} cor={cor} />
    </Pressable>
  );
}

/** Topo com botão de voltar e espaço para ações à direita. */
export function Cabecalho({ direita, voltar = () => router.back() }: { direita?: ReactNode; voltar?: () => void }) {
  const ins = useSafeAreaInsets();
  return (
    <View style={[s.cabecalho, { paddingTop: ins.top + 8 }]}>
      <BotaoIcone icone="chevron-left" rotulo="Voltar" onPress={voltar} />
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>{direita}</View>
    </View>
  );
}

type Variante = 'destaque' | 'gravar' | 'neutro';

export function Botao({
  texto, onPress, variante = 'destaque', icone, desativado, estilo, bolinha,
}: {
  texto: string; onPress: () => void; variante?: Variante; icone?: NomeIcone; desativado?: boolean;
  estilo?: StyleProp<ViewStyle>; bolinha?: boolean;
}) {
  const fundo = variante === 'destaque' ? C.destaque : variante === 'gravar' ? C.gravar : C.card2;
  const cor = variante === 'destaque' ? C.sobreDestaque : variante === 'gravar' ? '#FFFFFF' : C.texto;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={desativado}
      onPress={onPress}
      style={({ pressed }) => [s.botao, { backgroundColor: fundo }, (pressed || desativado) && { opacity: desativado ? 0.4 : 0.85 }, estilo]}
    >
      {bolinha && <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF' }} />}
      {icone && <Icone nome={icone} tamanho={20} cor={cor} />}
      <Text style={[s.botaoTexto, { color: cor, fontFamily: variante === 'neutro' ? F.semi : F.negrito }]}>{texto}</Text>
    </Pressable>
  );
}

export function TituloSecao({ children }: { children: ReactNode }) {
  return <Text style={s.secao}>{children}</Text>;
}

/** Controle deslizante simples (o React Native não traz um pronto). */
export function Deslizador({
  valor, min, max, passo = 1, onChange, rotulo,
}: { valor: number; min: number; max: number; passo?: number; onChange: (v: number) => void; rotulo: string }) {
  const [largura, setLargura] = useState(1);
  const largRef = useRef(1);
  largRef.current = largura;
  const cfg = useRef({ min, max, passo, onChange });
  cfg.current = { min, max, passo, onChange };
  const inicio = useRef(0);

  const deX = (x: number) => {
    const { min: mi, max: ma, passo: pa } = cfg.current;
    const p = Math.min(1, Math.max(0, x / largRef.current));
    const bruto = mi + p * (ma - mi);
    const v = Math.round(bruto / pa) * pa;
    return Number(Math.min(ma, Math.max(mi, v)).toFixed(2));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        // Guarda onde o trilho começa na tela; locationX muda de referência ao arrastar.
        inicio.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
        cfg.current.onChange(deX(e.nativeEvent.locationX));
      },
      onPanResponderMove: (_e, g) => cfg.current.onChange(deX(g.moveX - inicio.current)),
    }),
  ).current;

  const pct = ((valor - min) / (max - min)) * 100;
  const passoTeclado = (d: number) => onChange(Math.min(max, Math.max(min, Number((valor + d * passo).toFixed(2)))));

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={rotulo}
      accessibilityValue={{ min, max, now: valor }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => passoTeclado(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
      style={s.deslizador}
      {...pan.panHandlers}
    >
      <View pointerEvents="none" style={s.trilho}>
        <View style={[s.trilhoCheio, { width: `${pct}%` }]} />
      </View>
      <View pointerEvents="none" style={[s.bolinha, { left: `${pct}%` }]} />
    </View>
  );
}

const s = StyleSheet.create({
  icone: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  botao: { height: 56, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16 },
  botaoTexto: { fontSize: 16 },
  secao: { color: C.mudo, fontFamily: F.semi, fontSize: 15 },
  deslizador: { height: 36, justifyContent: 'center' },
  trilho: { height: 4, borderRadius: 2, backgroundColor: C.bordaForte, overflow: 'hidden' },
  trilhoCheio: { height: 4, backgroundColor: C.destaque },
  bolinha: {
    position: 'absolute', width: 22, height: 22, borderRadius: 11, marginLeft: -11, backgroundColor: C.destaque,
    borderWidth: 3, borderColor: C.bg,
  },
});
