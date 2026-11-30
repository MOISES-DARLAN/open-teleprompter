/** Preparar a voz offline: confere o suporte e baixa o pacote de português do Android. */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Botao, Cabecalho, Icone, type NomeIcone } from '../components/ui';
import { useEstado } from '../lib/store';
import { C, F } from '../lib/theme';
import { useVozOffline } from '../lib/voz';

export default function PrepararVoz() {
  const ins = useSafeAreaInsets();
  const { estado, baixar, verificar } = useVozOffline();
  const { padrao, salvarPadrao } = useEstado();
  const [msg, setMsg] = useState('');
  const [baixando, setBaixando] = useState(false);

  const aoBaixar = async () => {
    setMsg('');
    setBaixando(true);
    try {
      const st = await baixar();
      setMsg(
        st === 'download_success'
          ? 'Pacote instalado. Pode gravar no modo Voz.'
          : st === 'download_scheduled'
            ? 'Download agendado pelo Android (pode esperar o Wi-Fi). Volte aqui quando terminar.'
            : 'O Android abriu a tela de download. Quando terminar, volte para o app.',
      );
    } catch {
      setMsg('Não consegui abrir o download. Abra Configurações › Sistema › Idiomas › Reconhecimento de voz no dispositivo e baixe "Português (Brasil)".');
    } finally {
      setBaixando(false);
      verificar();
    }
  };

  const usarAuto = () => {
    salvarPadrao({ ...padrao, modo: 'auto' });
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Cabecalho />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 180, gap: 14 }}>
        <View style={s.icone}>
          <Icone nome="mic" tamanho={30} cor={C.destaque} />
        </View>
        <Text style={s.h1} accessibilityRole="header">
          {estado === 'pronto' ? 'Tudo pronto para o texto seguir a sua voz' : estado === 'indisponivel' ? 'Este celular não reconhece voz offline' : 'Falta um passo para o texto seguir a sua voz'}
        </Text>
        <Text style={s.texto}>
          O reconhecimento roda <Text style={{ color: C.texto, fontFamily: F.semi }}>dentro do seu celular</Text>: nada do que você fala vai para a internet.
          {estado !== 'indisponivel' ? ' Para isso o Android precisa do pacote de voz em português, baixado uma vez só.' : ' Neste aparelho isso não está disponível, então o texto usa o modo Automático.'}
        </Text>

        <View style={s.lista}>
          <Item
            ok={estado === 'pronto' || estado === 'sem-pacote'}
            carregando={estado === 'verificando'}
            titulo="Reconhecimento offline"
            sub={estado === 'indisponivel' ? 'Não suportado neste celular' : estado === 'verificando' ? 'Verificando…' : 'Seu celular suporta'}
          />
          <Item
            ok={estado === 'pronto'}
            carregando={estado === 'verificando'}
            icone={estado === 'indisponivel' ? 'x' : 'download'}
            titulo="Pacote português (Brasil)"
            sub={estado === 'pronto' ? 'Instalado' : estado === 'indisponivel' ? '—' : estado === 'verificando' ? 'Verificando…' : 'Ainda não instalado'}
            ultimo
          />
        </View>

        {estado === 'sem-pacote' && (
          <Text style={s.mudo}>Depois de tocar em baixar, o Android mostra a própria tela de download. Use Wi-Fi se puder e volte aqui quando terminar.</Text>
        )}
        {!!msg && <Text style={[s.mudo, { color: C.textoSuave }]} accessibilityLiveRegion="polite">{msg}</Text>}
      </ScrollView>

      <View style={[s.rodape, { paddingBottom: ins.bottom + 24 }]}>
        {estado === 'sem-pacote' && <Botao texto={baixando ? 'Abrindo…' : 'Baixar pacote de português'} icone="download" onPress={aoBaixar} desativado={baixando} />}
        {estado === 'pronto' && <Botao texto="Voltar e gravar" onPress={() => router.back()} />}
        {estado !== 'pronto' && <Botao texto="Gravar no modo Automático por enquanto" variante="neutro" onPress={usarAuto} />}
      </View>
    </View>
  );
}

function Item({ ok, carregando, titulo, sub, icone = 'download', ultimo }: { ok: boolean; carregando: boolean; titulo: string; sub: string; icone?: NomeIcone; ultimo?: boolean }) {
  return (
    <View style={[s.item, !ultimo && { borderBottomWidth: 1, borderBottomColor: C.linha }]}>
      <View style={[s.bola, { backgroundColor: ok ? C.okFundo : C.destaqueFundo }]}>
        {carregando ? <ActivityIndicator size="small" color={C.destaque} /> : <Icone nome={ok ? 'check' : icone} tamanho={16} cor={ok ? C.ok : C.destaque} />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.itemTitulo}>{titulo}</Text>
        <Text style={s.mudo}>{sub}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  icone: { width: 64, height: 64, borderRadius: 20, backgroundColor: C.destaqueFundo, alignItems: 'center', justifyContent: 'center' },
  h1: { color: C.texto, fontFamily: F.titulo, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  texto: { color: C.mudo, fontFamily: F.regular, fontSize: 15, lineHeight: 22 },
  mudo: { color: C.mudo, fontFamily: F.regular, fontSize: 13, lineHeight: 19 },
  lista: { backgroundColor: C.card, borderRadius: 16, marginTop: 8 },
  item: { minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  bola: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  itemTitulo: { color: C.texto, fontFamily: F.medio, fontSize: 15 },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, gap: 10, backgroundColor: C.bg },
});
