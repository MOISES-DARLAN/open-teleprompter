/** Ajustes do texto: padrão de todos ou só de um roteiro (?id=). */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Cabecalho, Deslizador, Icone } from '../components/ui';
import { AJUSTES_INICIAIS, MARGEM_NOME, MARGEM_PX, useEstado, type Ajustes } from '../lib/store';
import { C, F } from '../lib/theme';
import { useVozOffline } from '../lib/voz';

export default function TelaAjustes() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const ins = useSafeAreaInsets();
  const { roteiros, padrao, salvarPadrao, atualizarRoteiro } = useEstado();
  const r = id ? roteiros.find((x) => x.id === id) : undefined;
  const [escopo, setEscopo] = useState<'roteiro' | 'padrao'>(r ? 'roteiro' : 'padrao');

  const valores: Ajustes = { ...AJUSTES_INICIAIS, ...(escopo === 'roteiro' && r ? r.ajustes ?? padrao : padrao) };
  const voz = useVozOffline();
  const proprio = escopo === 'roteiro' && !!r?.ajustes;

  const mudar = (m: Partial<Ajustes>) => {
    const novo = { ...valores, ...m };
    if (escopo === 'roteiro' && r) atualizarRoteiro(r.id, { ajustes: novo });
    else salvarPadrao(novo);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Cabecalho />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: ins.bottom + 32, gap: 18 }}>
        <Text style={s.h1} accessibilityRole="header">Ajustes do texto</Text>

        {r && (
          <View style={s.segmento} accessibilityRole="radiogroup" accessibilityLabel="Onde aplicar">
            {(['roteiro', 'padrao'] as const).map((e) => {
              const ativo = escopo === e;
              return (
                <Pressable key={e} accessibilityRole="radio" accessibilityState={{ checked: ativo }} onPress={() => setEscopo(e)} style={[s.segBotao, ativo && s.segAtivo]}>
                  <Text style={[s.segTexto, ativo && { color: C.destaqueClaro }]}>{e === 'roteiro' ? 'Só este roteiro' : 'Padrão de todos'}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={{ gap: 10 }}>
          <Text style={s.secao}>Como o texto anda ao gravar</Text>
          <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Modo padrão">
            {(['voz', 'auto'] as const).map((m) => {
              const ativo = valores.modo === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ativo }}
                  onPress={() => mudar({ modo: m })}
                  style={[s.modo, ativo && s.modoAtivo]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icone nome={m === 'voz' ? 'mic' : 'arrow-right'} tamanho={18} cor={ativo ? C.destaqueClaro : C.texto} />
                    <Text style={[s.modoTitulo, ativo && { color: C.destaqueClaro }]}>{m === 'voz' ? 'Voz' : 'Automático'}</Text>
                  </View>
                  <Text style={[s.mudo, ativo && { color: '#E6D9B0' }]}>{m === 'voz' ? 'Segue as palavras; para no silêncio' : 'Rola na velocidade escolhida'}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/voz')}
            style={({ pressed }) => [s.statusVoz, pressed && { opacity: 0.7 }]}
          >
            <View style={[s.bola, { backgroundColor: voz.estado === 'pronto' ? C.okFundo : C.destaqueFundo }]}>
              <Icone nome={voz.estado === 'pronto' ? 'check' : voz.estado === 'indisponivel' ? 'x' : 'download'} tamanho={14} cor={voz.estado === 'pronto' ? C.ok : C.destaque} />
            </View>
            <Text style={[s.rotulo, { flex: 1, fontSize: 14 }]}>
              {voz.estado === 'pronto'
                ? 'Voz offline pronta · Português (Brasil)'
                : voz.estado === 'sem-pacote'
                  ? 'Falta baixar o pacote de português'
                  : voz.estado === 'indisponivel'
                    ? 'Voz offline indisponível neste celular'
                    : 'Verificando a voz offline…'}
            </Text>
            <Icone nome="chevron-right" tamanho={18} cor={C.apagado} />
          </Pressable>
        </View>

        <Previa a={valores} />

        {escopo === 'roteiro' && r && (
          <Text style={s.mudo}>
            {proprio ? 'Este roteiro tem ajustes próprios.' : 'Este roteiro usa o padrão. Mexer aqui cria ajustes só para ele.'}
          </Text>
        )}

        <Linha rotulo="Tamanho da letra" valor={String(valores.fonte)}>
          <Deslizador rotulo="Tamanho da letra" valor={valores.fonte} min={18} max={44} onChange={(fonte) => mudar({ fonte })} />
        </Linha>
        <Linha rotulo="Margem dos lados" valor={MARGEM_NOME[valores.margem]}>
          <Deslizador rotulo="Margem dos lados" valor={valores.margem} min={0} max={2} onChange={(v) => mudar({ margem: v as 0 | 1 | 2 })} />
        </Linha>
        <Linha rotulo="Velocidade (modo Automático)" valor={`${valores.velocidade} de 10`}>
          <Deslizador rotulo="Velocidade ao começar" valor={valores.velocidade} min={1} max={10} onChange={(velocidade) => mudar({ velocidade })} />
        </Linha>
        <Linha rotulo="Fundo atrás do texto" valor={`${Math.round(valores.fundo * 100)}%`}>
          <Deslizador rotulo="Fundo atrás do texto" valor={valores.fundo} min={0.2} max={0.95} passo={0.05} onChange={(fundo) => mudar({ fundo })} />
        </Linha>

        <View style={{ borderTopWidth: 1, borderTopColor: C.linha }}>
          <Chave titulo="Linha-guia de leitura" sub="Destaca a linha que você está lendo" valor={valores.linhaGuia} onChange={(linhaGuia) => mudar({ linhaGuia })} />
          <Chave titulo="Espelhar texto" sub="Para usar com vidro de teleprompter" valor={valores.espelhar} onChange={(espelhar) => mudar({ espelhar })} />
        </View>

        {proprio ? (
          <Pressable accessibilityRole="button" onPress={() => r && atualizarRoteiro(r.id, { ajustes: null })} style={s.link}>
            <Text style={s.linkTexto}>Voltar a usar o padrão neste roteiro</Text>
          </Pressable>
        ) : escopo === 'padrao' ? (
          <Pressable accessibilityRole="button" onPress={() => salvarPadrao(AJUSTES_INICIAIS)} style={s.link}>
            <Text style={s.linkTexto}>Restaurar ajustes originais</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Previa({ a }: { a: Ajustes }) {
  return (
    <View style={s.previa} accessibilityLabel="Prévia do texto na gravação">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(8,9,11,${a.fundo})` }]} />
      <View style={{ paddingHorizontal: MARGEM_PX[a.margem], paddingTop: 16, transform: a.espelhar ? [{ scaleX: -1 }] : [] }}>
        <Text style={[s.previaTexto, { fontSize: a.fonte, lineHeight: a.fonte * 1.35, color: 'rgba(243,242,238,0.35)' }]} numberOfLines={1}>Aí eu resolvi testar</Text>
        <Text
          style={[
            s.previaTexto,
            { fontSize: a.fonte, lineHeight: a.fonte * 1.35 },
            a.linhaGuia && { backgroundColor: 'rgba(255,201,74,0.14)', borderBottomWidth: 3, borderBottomColor: C.destaque, borderRadius: 6, paddingHorizontal: 6 },
          ]}
          numberOfLines={1}
        >
          um jeito diferente
        </Text>
      </View>
      <Text style={s.previaRotulo}>prévia</Text>
    </View>
  );
}

function Linha({ rotulo, valor, children }: { rotulo: string; valor: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.rotulo}>{rotulo}</Text>
        <Text style={s.valor}>{valor}</Text>
      </View>
      {children}
    </View>
  );
}

function Chave({ titulo, sub, valor, onChange }: { titulo: string; sub: string; valor: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.chave}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.rotulo}>{titulo}</Text>
        <Text style={s.mudo}>{sub}</Text>
      </View>
      <Switch
        accessibilityLabel={titulo}
        value={valor}
        onValueChange={onChange}
        trackColor={{ false: C.bordaForte, true: C.destaque }}
        thumbColor="#FFFFFF"
        {...({ activeThumbColor: '#FFFFFF' } as object)}
      />
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.texto, fontFamily: F.titulo, fontSize: 24 },
  secao: { color: C.mudo, fontFamily: F.semi, fontSize: 15 },
  modo: { flex: 1, minHeight: 84, borderRadius: 16, borderWidth: 1.5, borderColor: C.bordaForte, padding: 12, gap: 6 },
  modoAtivo: { borderColor: C.destaque, backgroundColor: C.destaqueFundo },
  modoTitulo: { color: C.texto, fontFamily: F.negrito, fontSize: 15 },
  statusVoz: { minHeight: 52, borderRadius: 14, backgroundColor: C.card, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bola: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segmento: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: C.card },
  segBotao: { flex: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segAtivo: { backgroundColor: C.destaqueFundo },
  segTexto: { color: C.mudo, fontFamily: F.semi, fontSize: 14 },
  previa: { height: 150, borderRadius: 16, backgroundColor: C.camera, overflow: 'hidden' },
  previaTexto: { color: '#FFFFFF', fontFamily: F.semi, alignSelf: 'flex-start' },
  previaRotulo: { position: 'absolute', right: 10, bottom: 8, color: '#C9CBD1', fontSize: 11, fontFamily: F.regular },
  rotulo: { color: C.texto, fontFamily: F.medio, fontSize: 15 },
  valor: { color: C.mudo, fontFamily: F.regular, fontSize: 14 },
  mudo: { color: C.mudo, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  chave: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: C.linha },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkTexto: { color: C.destaque, fontFamily: F.semi, fontSize: 14 },
});
