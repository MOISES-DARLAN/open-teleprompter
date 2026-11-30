/**
 * Gravação: câmera frontal + roteiro rolando por cima.
 * Etapas: permissão → contagem 3-2-1 → gravando (pausa/arrasta/velocidade) → salvando → salvo.
 * O texto fica só na tela; o vídeo gravado sai limpo.
 */
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Botao, BotaoIcone, Icone } from '../../components/ui';
import { ALBUM, pedirPermissaoGaleria, salvarNaGaleria } from '../../lib/galeria';
import { MARGEM_PX, useEstado } from '../../lib/store';
import { contarPalavras, formatarDuracao, formatarRelogio, palavrasPorMinuto } from '../../lib/texto';
import { C, F } from '../../lib/theme';

type Etapa = 'permissao' | 'contagem' | 'gravando' | 'salvando' | 'salvo' | 'erro';

const WEB = Platform.OS === 'web';
const NATIVO = !WEB;

export default function Gravar() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ins = useSafeAreaInsets();
  const { height: altTela } = useWindowDimensions();
  const { roteiros, ajustesDe } = useEstado();
  const r = roteiros.find((x) => x.id === id);
  const aj = ajustesDe(id);

  const [permCam, pedirCam] = useCameraPermissions();
  const [permMic, pedirMic] = useMicrophonePermissions();
  // No navegador (só para testar a rolagem) a câmera é opcional.
  const permissoesOk = WEB || (!!permCam?.granted && !!permMic?.granted);

  const camera = useRef<CameraView>(null);
  const [cameraPronta, setCameraPronta] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>('permissao');
  const [contagem, setContagem] = useState(3);
  const [velocidade, setVelocidade] = useState(aj.velocidade);
  const [pausado, setPausado] = useState(false);
  const [fim, setFim] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [duracaoFinal, setDuracaoFinal] = useState(0);
  const [erro, setErro] = useState('');
  const uriPendente = useRef<string | null>(null);
  const montado = useRef(true);
  useEffect(() => () => { montado.current = false; }, []);

  // ---- medidas do texto ----
  const linha = aj.fonte * 1.4;
  const topoBarra = ins.top + 12;
  const guiaY = topoBarra + 52 + linha; // uma linha já lida fica visível acima da guia
  const altPainel = Math.max(guiaY + linha * 4, altTela * 0.47);
  const [altTexto, setAltTexto] = useState(0);
  const palavras = Math.max(1, contarPalavras(r?.texto ?? ''));
  const pxPorSeg = altTexto ? ((palavrasPorMinuto(velocidade) / 60) * altTexto) / palavras : 0;
  const fimY = -Math.max(0, altTexto - linha);

  // ---- rolagem ----
  const y = useRef(new Animated.Value(0)).current;
  const pos = useRef(0); // posição na última parada
  const marco = useRef({ pos: 0, t: 0, px: 0, rodando: false }); // para estimar a posição sem ler o valor nativo
  const posAgora = () => {
    const m = marco.current;
    if (!m.rodando) return pos.current;
    return Math.max(fimY, m.pos - ((Date.now() - m.t) / 1000) * m.px);
  };

  const parar = useCallback(() => {
    const est = posAgora();
    y.stopAnimation();
    y.setValue(est);
    pos.current = est;
    marco.current.rodando = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, fimY]);

  const rolar = useCallback(() => {
    if (!pxPorSeg) return;
    const de = pos.current;
    const dist = de - fimY;
    if (dist <= 0) {
      setFim(true);
      return;
    }
    setFim(false);
    marco.current = { pos: de, t: Date.now(), px: pxPorSeg, rodando: true };
    Animated.timing(y, { toValue: fimY, duration: (dist / pxPorSeg) * 1000, easing: Easing.linear, useNativeDriver: NATIVO }).start(({ finished }) => {
      if (finished) {
        pos.current = fimY;
        marco.current.rodando = false;
        if (montado.current) setFim(true);
      }
    });
  }, [pxPorSeg, fimY, y]);

  // Mudou a velocidade com o texto andando: segue do ponto atual no novo ritmo.
  const rolandoRef = useRef(false);
  rolandoRef.current = etapa === 'gravando' && !pausado;
  useEffect(() => {
    if (!rolandoRef.current) return;
    parar();
    rolar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [velocidade]);

  const alternarPausa = useCallback(() => {
    if (etapa !== 'gravando') return;
    if (pausado) {
      setPausado(false);
      rolar();
    } else {
      parar();
      setPausado(true);
    }
    if (NATIVO) Haptics.selectionAsync().catch(() => {});
  }, [etapa, pausado, parar, rolar]);

  // Toque pausa/retoma; arrastar volta ou avança o texto.
  const estadoGesto = useRef({ inicio: 0, moveu: false, rodava: false });
  const acoes = useRef({ alternarPausa, parar, rolar, fimY, ativo: false });
  acoes.current = { alternarPausa, parar, rolar, fimY, ativo: etapa === 'gravando' };
  const gesto = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => acoes.current.ativo,
      onMoveShouldSetPanResponder: () => acoes.current.ativo,
      onPanResponderGrant: () => {
        const rodava = marco.current.rodando;
        if (rodava) acoes.current.parar();
        estadoGesto.current = { inicio: pos.current, moveu: false, rodava };
      },
      onPanResponderMove: (_e, g) => {
        if (Math.abs(g.dy) > 6) estadoGesto.current.moveu = true;
        if (!estadoGesto.current.moveu) return;
        const novo = Math.min(0, Math.max(acoes.current.fimY, estadoGesto.current.inicio + g.dy));
        y.setValue(novo);
        pos.current = novo;
      },
      onPanResponderRelease: () => {
        const g = estadoGesto.current;
        if (!g.moveu) {
          // Toque: se estava rodando já paramos no Grant; só falta marcar como pausado (ou retomar).
          if (g.rodava) {
            setPausado(true);
            if (NATIVO) Haptics.selectionAsync().catch(() => {});
          } else acoes.current.alternarPausa();
          return;
        }
        if (g.rodava) acoes.current.rolar();
      },
      onPanResponderTerminate: () => {
        if (estadoGesto.current.rodava) acoes.current.rolar();
      },
    }),
  ).current;

  // ---- permissões ----
  useEffect(() => {
    if (permissoesOk && etapa === 'permissao') setEtapa('contagem');
  }, [permissoesOk, etapa]);

  const pedirPermissoes = async () => {
    const c = await pedirCam();
    if (WEB) return;
    if (c.granted) await pedirMic();
    await pedirPermissaoGaleria().catch(() => false);
  };

  // ---- contagem 3-2-1 ----
  useEffect(() => {
    if (etapa !== 'contagem' || !altTexto || (NATIVO && !cameraPronta)) return;
    setContagem(3);
    let n = 3;
    if (NATIVO) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const t = setInterval(() => {
      n -= 1;
      if (n > 0) {
        setContagem(n);
        if (NATIVO) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      } else {
        clearInterval(t);
        comecar();
      }
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, altTexto, cameraPronta]);

  // ---- gravação ----
  const inicioGravacao = useRef(0);
  const comecar = () => {
    if (NATIVO) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setPausado(false);
    setSegundos(0);
    inicioGravacao.current = Date.now();
    setEtapa('gravando');
    rolar();
    if (NATIVO && camera.current) {
      camera.current
        .recordAsync()
        .then((res) => {
          if (res?.uri) salvar(res.uri);
          else if (montado.current) falhar('A gravação terminou sem gerar vídeo.');
        })
        .catch(() => montado.current && falhar('Não consegui gravar. Feche outros apps que usam a câmera e tente de novo.'));
    }
  };

  useEffect(() => {
    if (etapa !== 'gravando') return;
    const t = setInterval(() => setSegundos((Date.now() - inicioGravacao.current) / 1000), 250);
    return () => clearInterval(t);
  }, [etapa]);

  const encerrar = () => {
    parar();
    setDuracaoFinal((Date.now() - inicioGravacao.current) / 1000);
    if (NATIVO) {
      setEtapa('salvando');
      camera.current?.stopRecording();
    } else {
      setEtapa('salvo'); // na web não grava: só testa a rolagem
    }
  };

  const salvar = async (uri: string) => {
    uriPendente.current = uri;
    try {
      await salvarNaGaleria(uri);
      uriPendente.current = null;
      if (montado.current) setEtapa('salvo');
    } catch (e) {
      if (!montado.current) return;
      falhar(
        e instanceof Error && e.message === 'sem-permissao'
          ? 'O app precisa de permissão para salvar na galeria. Toque em "Tentar salvar de novo" e permita.'
          : 'O vídeo foi gravado, mas não consegui salvar na galeria.',
      );
    }
  };

  const falhar = (msg: string) => {
    parar();
    setErro(msg);
    setEtapa('erro');
  };

  const deNovo = () => {
    parar();
    y.setValue(0);
    pos.current = 0;
    setFim(false);
    setPausado(false);
    setVelocidade(aj.velocidade);
    setEtapa('contagem');
  };

  // Saiu da tela no meio: para a câmera (o vídeo ainda é salvo).
  useEffect(() => () => { camera.current?.stopRecording(); }, []);

  if (!r) {
    return (
      <View style={[s.tela, { justifyContent: 'center', padding: 24 }]}>
        <Text style={s.branco}>Roteiro não encontrado.</Text>
      </View>
    );
  }

  const restante = pxPorSeg ? (posAgora() - fimY) / pxPorSeg : 0;
  const mostrarTexto = etapa === 'contagem' || etapa === 'gravando' || etapa === 'salvando';

  return (
    <View style={s.tela}>
      <StatusBar hidden />
      {permCam?.granted && (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="front"
          mode="video"
          videoQuality="1080p"
          onCameraReady={() => setCameraPronta(true)}
          onMountError={() => falhar('Não consegui abrir a câmera.')}
        />
      )}

      {/* ---- painel do roteiro ---- */}
      {mostrarTexto && (
        <View style={[s.painel, { height: altPainel, backgroundColor: `rgba(8,9,11,${aj.fundo})` }]} {...gesto.panHandlers}>
          {aj.linhaGuia && (
            <View pointerEvents="none" style={[s.guia, { top: guiaY - 4, height: linha + 8, left: MARGEM_PX[aj.margem] - 8, right: MARGEM_PX[aj.margem] - 8 }]} />
          )}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: guiaY,
              left: MARGEM_PX[aj.margem],
              right: MARGEM_PX[aj.margem],
              transform: [{ translateY: y }, ...(aj.espelhar ? [{ scaleX: -1 }] : [])],
            }}
          >
            <Text
              onLayout={(e) => setAltTexto(e.nativeEvent.layout.height)}
              style={[s.roteiro, { fontSize: aj.fonte, lineHeight: linha, opacity: etapa === 'contagem' ? 0.5 : 1 }]}
            >
              {r.texto.trim()}
            </Text>
          </Animated.View>
          {/* o que já foi lido fica apagado */}
          <View pointerEvents="none" style={[s.lido, { height: guiaY - 4 }]} />

          {etapa !== 'contagem' && (
            <View pointerEvents="none" style={[s.barra, { top: topoBarra }]}>
              <View style={s.selo}>
                <View style={s.pontoRec} />
                <Text style={s.seloTexto}>REC {formatarRelogio(segundos)}</Text>
              </View>
              <View style={s.selo}>
                <Text style={[s.seloTexto, { fontFamily: F.regular, color: C.textoSuave }]}>
                  {fim ? 'fim do roteiro' : `faltam ~${formatarDuracao(restante)}`}
                </Text>
              </View>
            </View>
          )}
          {pausado && etapa === 'gravando' && (
            <View pointerEvents="none" style={[s.pausa, { top: guiaY + linha + 16 }]}>
              <Icone nome="pause" tamanho={16} cor={C.destaque} />
              <Text style={s.seloTexto}>Texto pausado · a câmera continua gravando</Text>
            </View>
          )}
        </View>
      )}
      {etapa === 'gravando' && (
        <Text style={[s.dica, { top: altPainel + 10 }]}>toque no texto para pausar · arraste para voltar</Text>
      )}

      {/* ---- permissão ---- */}
      {etapa === 'permissao' && (
        <View style={[s.centro, { paddingHorizontal: 24 }]}>
          <View style={s.caixa}>
            <Icone nome="video" tamanho={32} cor={C.destaque} />
            <Text style={s.caixaTitulo}>Câmera e microfone</Text>
            <Text style={s.caixaTexto}>
              Para gravar, o Open Teleprompter precisa usar a câmera e o microfone, e salvar o vídeo na galeria (álbum {ALBUM}).
            </Text>
            {(permCam && !permCam.canAskAgain && !permCam.granted) || (permMic && !permMic.canAskAgain && !permMic.granted) ? (
              <Text style={[s.caixaTexto, { color: C.perigo }]}>
                A permissão foi negada antes. Libere nas configurações do celular: Apps › Open Teleprompter › Permissões.
              </Text>
            ) : null}
            <Botao texto="Permitir" onPress={pedirPermissoes} estilo={{ alignSelf: 'stretch' }} />
            <Botao texto="Voltar" variante="neutro" onPress={() => router.back()} estilo={{ alignSelf: 'stretch' }} />
          </View>
        </View>
      )}

      {/* ---- contagem ---- */}
      {etapa === 'contagem' && (
        <>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,9,11,0.45)' }]} />
          <View pointerEvents="none" style={s.centro}>
            {NATIVO && !cameraPronta ? (
              <ActivityIndicator color="#FFFFFF" size="large" />
            ) : (
              <>
                <Text style={s.numero} accessibilityLiveRegion="assertive">{contagem}</Text>
                <Text style={s.branco}>Prepara… a gravação começa no zero</Text>
              </>
            )}
          </View>
          <View style={[s.rodape, { paddingBottom: ins.bottom + 32 }]}>
            <Pressable accessibilityRole="button" onPress={() => router.back()} style={s.cancelar}>
              <Text style={s.seloTexto}>Cancelar</Text>
            </Pressable>
          </View>
        </>
      )}

      {/* ---- controles ---- */}
      {etapa === 'gravando' && (
        <View style={[s.rodape, { paddingBottom: ins.bottom + 28, gap: 16 }]}>
          <View style={s.velocidade}>
            <BotaoIcone icone="minus" rotulo="Diminuir velocidade" fundo estilo={{ backgroundColor: C.card2 }} onPress={() => setVelocidade((v) => Math.max(1, v - 1))} />
            <View style={{ flex: 1, alignItems: 'center', gap: 6, paddingHorizontal: 12 }}>
              <Text style={[s.seloTexto, { fontFamily: F.regular }]}>
                Velocidade <Text style={{ color: C.destaque, fontFamily: F.negrito }}>{velocidade}</Text>
              </Text>
              <View style={s.trilho}>
                <View style={[s.trilhoCheio, { width: `${velocidade * 10}%` }]} />
              </View>
            </View>
            <BotaoIcone icone="plus" rotulo="Aumentar velocidade" fundo estilo={{ backgroundColor: C.card2 }} onPress={() => setVelocidade((v) => Math.min(10, v + 1))} />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Parar gravação" onPress={encerrar} style={s.parar}>
            <View style={s.pararQuadrado} />
          </Pressable>
        </View>
      )}

      {etapa === 'salvando' && (
        <View style={s.centro}>
          <View style={s.caixa}>
            <ActivityIndicator color={C.destaque} size="large" />
            <Text style={s.caixaTitulo}>Salvando na galeria…</Text>
          </View>
        </View>
      )}

      {/* ---- salvo / erro ---- */}
      {(etapa === 'salvo' || etapa === 'erro') && (
        <>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,9,11,0.6)' }]} />
          <View style={[s.topoFechar, { top: ins.top + 12 }]}>
            <BotaoIcone icone="x" rotulo="Fechar e voltar ao roteiro" fundo estilo={{ backgroundColor: 'rgba(15,16,19,0.8)' }} onPress={() => router.back()} />
          </View>
          <View style={[s.centro, { paddingHorizontal: 20 }]}>
            <View style={[s.caixa, { alignSelf: 'stretch' }]}>
              {etapa === 'salvo' ? (
                <>
                  <View style={s.check}>
                    <Icone nome="check" tamanho={30} cor={C.ok} />
                  </View>
                  <Text style={s.caixaTitulo}>{WEB ? 'Teste concluído' : 'Vídeo salvo'}</Text>
                  <Text style={s.caixaTexto}>
                    {WEB
                      ? `${formatarDuracao(duracaoFinal)}. No navegador o vídeo não é gravado; no celular ele vai para a galeria.`
                      : `${formatarDuracao(duracaoFinal)}, na galeria, no álbum ${ALBUM}. Já dá para abrir no CapCut.`}
                  </Text>
                </>
              ) : (
                <>
                  <View style={[s.check, { backgroundColor: '#3A1D1A' }]}>
                    <Icone nome="alert-triangle" tamanho={28} cor={C.perigo} />
                  </View>
                  <Text style={s.caixaTitulo}>Algo deu errado</Text>
                  <Text style={s.caixaTexto}>{erro}</Text>
                  {uriPendente.current && (
                    <Botao texto="Tentar salvar de novo" onPress={() => uriPendente.current && salvar(uriPendente.current)} estilo={{ alignSelf: 'stretch' }} />
                  )}
                </>
              )}
              <Botao texto="Gravar de novo" variante="gravar" bolinha onPress={deNovo} estilo={{ alignSelf: 'stretch', marginTop: 8 }} />
              <Botao texto="Voltar ao roteiro" variante="neutro" onPress={() => router.back()} estilo={{ alignSelf: 'stretch' }} />
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.camera },
  branco: { color: C.textoSuave, fontFamily: F.regular, fontSize: 16, textAlign: 'center' },
  painel: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  guia: { position: 'absolute', backgroundColor: 'rgba(255,201,74,0.14)', borderBottomWidth: 3, borderBottomColor: C.destaque, borderRadius: 6 },
  roteiro: { color: '#FFFFFF', fontFamily: F.semi },
  lido: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(8,9,11,0.6)' },
  barra: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  selo: { height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: 'rgba(15,16,19,0.8)', flexDirection: 'row', alignItems: 'center', gap: 8 },
  pontoRec: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.rec },
  seloTexto: { color: C.texto, fontFamily: F.semi, fontSize: 14 },
  pausa: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 14,
    borderRadius: 18, backgroundColor: 'rgba(15,16,19,0.9)', borderWidth: 1, borderColor: C.destaqueFundo,
  },
  dica: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: '#E1E2E6', fontFamily: F.regular, fontSize: 12, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 },
  centro: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 8 },
  numero: { color: '#FFFFFF', fontFamily: F.titulo, fontSize: 160, lineHeight: 170 },
  rodape: { position: 'absolute', left: 16, right: 16, bottom: 0, alignItems: 'center' },
  cancelar: { height: 48, paddingHorizontal: 24, borderRadius: 24, backgroundColor: 'rgba(15,16,19,0.75)', justifyContent: 'center' },
  velocidade: { alignSelf: 'stretch', height: 56, borderRadius: 28, backgroundColor: 'rgba(15,16,19,0.8)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  trilho: { alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: C.bordaForte, overflow: 'hidden' },
  trilhoCheio: { height: 4, backgroundColor: C.destaque },
  parar: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  pararQuadrado: { width: 30, height: 30, borderRadius: 6, backgroundColor: C.rec },
  caixa: { backgroundColor: C.card, borderRadius: 24, padding: 22, alignItems: 'center', gap: 12, maxWidth: 420 },
  caixaTitulo: { color: C.texto, fontFamily: F.titulo, fontSize: 24, textAlign: 'center' },
  caixaTexto: { color: C.mudo, fontFamily: F.regular, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  check: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.okFundo, alignItems: 'center', justifyContent: 'center' },
  topoFechar: { position: 'absolute', left: 16 },
});
