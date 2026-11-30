/**
 * Gravação: câmera frontal + roteiro por cima.
 * Etapas: permissão → contagem 3-2-1 → gravando → salvando → salvo.
 * Dois modos de o texto andar:
 *  - Voz: o reconhecimento offline ouve a fala e o Acompanhador leva a linha-guia até a palavra dita.
 *  - Automático: rola numa velocidade ajustável (Ciclo 1).
 * O texto fica só na tela; o vídeo gravado sai limpo.
 */
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View,
  type TextLayoutEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Botao, BotaoIcone, Icone } from '../../components/ui';
import { Acompanhador } from '../../lib/acompanhar';
import { ALBUM, pedirPermissaoGaleria, salvarNaGaleria } from '../../lib/galeria';
import { MARGEM_PX, useEstado, type ModoTexto } from '../../lib/store';
import { contarPalavras, formatarDuracao, formatarRelogio, palavrasPorMinuto } from '../../lib/texto';
import { C, F } from '../../lib/theme';
import { comecarEscuta, pararEscuta, pedirPermissaoVoz, useVozOffline } from '../../lib/voz';

type Etapa = 'permissao' | 'contagem' | 'gravando' | 'salvando' | 'salvo' | 'erro';
type Linha = { y: number; inicio: number; fim: number };

const WEB = Platform.OS === 'web';
const NATIVO = !WEB;
const COR_LIDO = 'rgba(243,242,238,0.32)';

export default function Gravar() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ins = useSafeAreaInsets();
  const { height: altTela } = useWindowDimensions();
  const { roteiros, ajustesDe } = useEstado();
  const r = roteiros.find((x) => x.id === id);
  const aj = ajustesDe(id);
  const texto = (r?.texto ?? '').trim();

  const [permCam, pedirCam] = useCameraPermissions();
  const [permMic, pedirMic] = useMicrophonePermissions();
  // No navegador (só para testar) a câmera é opcional.
  const permissoesOk = WEB || (!!permCam?.granted && !!permMic?.granted);
  const voz = useVozOffline();

  const camera = useRef<CameraView>(null);
  const [cameraPronta, setCameraPronta] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>('permissao');
  const [modo, setModo] = useState<ModoTexto>(aj.modo);
  const [contagem, setContagem] = useState(3);
  const [velocidade, setVelocidade] = useState(aj.velocidade);
  const [pausado, setPausado] = useState(false);
  const [fim, setFim] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [duracaoFinal, setDuracaoFinal] = useState(0);
  const [erro, setErro] = useState('');
  const [avisoVoz, setAvisoVoz] = useState('');
  const uriPendente = useRef<string | null>(null);
  const montado = useRef(true);
  useEffect(() => () => { montado.current = false; }, []);

  // Voz indisponível neste aparelho: fica no Automático.
  useEffect(() => {
    if (voz.estado === 'indisponivel' && modo === 'voz') {
      setModo('auto');
      setAvisoVoz('O reconhecimento offline não funciona neste celular. Usando o modo Automático.');
    }
  }, [voz.estado, modo]);

  // ---- medidas do texto ----
  const linha = aj.fonte * 1.4;
  const topoBarra = ins.top + 12;
  const guiaY = topoBarra + 52 + linha; // uma linha já lida fica visível acima da guia
  const altPainel = Math.max(guiaY + linha * 4, altTela * 0.47);
  const [altTexto, setAltTexto] = useState(0);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const palavrasTotal = Math.max(1, contarPalavras(texto));
  const pxPorSeg = altTexto ? ((palavrasPorMinuto(velocidade) / 60) * altTexto) / palavrasTotal : 0;
  const fimY = -Math.max(0, altTexto - linha);

  const aoMedirLinhas = (e: TextLayoutEvent) => {
    let c = 0;
    setLinhas(
      e.nativeEvent.lines.map((l) => {
        const item = { y: l.y, inicio: c, fim: c + l.text.length };
        c += l.text.length;
        return item;
      }),
    );
  };

  // ---- acompanhamento pela voz ----
  const acomp = useMemo(() => new Acompanhador(texto), [texto]);
  const [posVoz, setPosVoz] = useState(0);

  /** translateY que põe a linha do caractere `c` na guia. */
  const yDoCaractere = useCallback(
    (c: number) => {
      if (linhas.length) {
        const l = linhas.find((x) => c < x.fim) ?? linhas[linhas.length - 1];
        return -l.y;
      }
      // navegador não mede linhas: estimativa proporcional
      return texto.length ? -Math.floor((c / texto.length) * altTexto / linha) * linha : 0;
    },
    [linhas, texto.length, altTexto, linha],
  );

  /** Palavra que está na linha-guia quando o texto está em `y`. */
  const palavraNoY = useCallback(
    (y: number) => {
      let c = 0;
      if (linhas.length) {
        const l = [...linhas].reverse().find((x) => -x.y >= y - 2) ?? linhas[0];
        c = l.inicio;
      } else if (altTexto) {
        c = Math.floor((-y / altTexto) * texto.length);
      }
      const i = acomp.palavras.findIndex((p) => p.inicio >= c);
      return i < 0 ? acomp.total : i;
    },
    [linhas, altTexto, texto.length, acomp],
  );

  // ---- rolagem ----
  const y = useRef(new Animated.Value(0)).current;
  const pos = useRef(0); // posição na última parada
  const marco = useRef({ pos: 0, t: 0, px: 0, rodando: false }); // estima a posição sem ler o valor nativo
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

  /** Modo Voz: desliza até a linha da próxima palavra a ser dita. */
  const irParaPalavra = useCallback(
    (i: number) => {
      const c = acomp.palavras[i]?.inicio ?? texto.length;
      const alvo = Math.max(fimY, yDoCaractere(c));
      if (Math.abs(alvo - pos.current) < 1) return;
      pos.current = alvo;
      marco.current.rodando = false;
      Animated.timing(y, { toValue: alvo, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO }).start();
    },
    [acomp, texto.length, fimY, yDoCaractere, y],
  );

  const modoRef = useRef(modo);
  modoRef.current = modo;
  const pausadoRef = useRef(pausado);
  pausadoRef.current = pausado;
  const etapaRef = useRef(etapa);
  etapaRef.current = etapa;

  // Mudou a velocidade com o texto andando (Automático): segue do ponto atual no novo ritmo.
  useEffect(() => {
    if (etapa !== 'gravando' || pausado || modo !== 'auto') return;
    parar();
    rolar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [velocidade]);

  // ---- escuta ----
  const escutando = useRef(false);
  const reinicios = useRef<number[]>([]);
  const [nivel, setNivel] = useState(0);
  const ultimoSom = useRef(0);
  const semCasarDesde = useRef<number | null>(null);
  const ultimaFala = useRef('');
  const [silencio, setSilencio] = useState(false);
  const [foraDoRoteiro, setForaDoRoteiro] = useState(false);

  const iniciarVoz = useCallback(async () => {
    if (escutando.current) return;
    if (NATIVO && !(await pedirPermissaoVoz())) {
      setModo('auto');
      setAvisoVoz('Sem permissão de reconhecimento de voz. Usando o modo Automático.');
      rolar();
      return;
    }
    escutando.current = true;
    ultimoSom.current = Date.now();
    try {
      comecarEscuta();
    } catch {
      escutando.current = false;
    }
  }, [rolar]);

  const pararVoz = useCallback(() => {
    escutando.current = false;
    pararEscuta();
  }, []);

  const vozFalhou = useCallback(
    (msg: string) => {
      pararVoz();
      setModo('auto');
      setAvisoVoz(msg);
      if (etapaRef.current === 'gravando' && !pausadoRef.current) rolar();
    },
    [pararVoz, rolar],
  );

  useSpeechRecognitionEvent('result', (e) => {
    if (modoRef.current !== 'voz' || pausadoRef.current || etapaRef.current !== 'gravando') return;
    const fala = e.results[0]?.transcript ?? '';
    if (!fala || fala === ultimaFala.current) return;
    ultimaFala.current = fala;
    if (e.isFinal) ultimaFala.current = '';
    const res = acomp.ouvir(fala);
    if (res.casou) {
      semCasarDesde.current = null;
      setForaDoRoteiro(false);
      setPosVoz(res.posicao);
      irParaPalavra(res.posicao);
      setFim(res.posicao >= acomp.total);
    } else if (semCasarDesde.current === null) {
      semCasarDesde.current = Date.now();
    }
  });

  useSpeechRecognitionEvent('volumechange', (e) => {
    setNivel(e.value);
    if (e.value > 0) ultimoSom.current = Date.now();
  });

  useSpeechRecognitionEvent('end', () => {
    if (!escutando.current) return;
    escutando.current = false;
    if (modoRef.current !== 'voz' || etapaRef.current !== 'gravando') return;
    // A escuta termina sozinha em pausas longas (e sempre no Android 12-): recomeça.
    const agora = Date.now();
    reinicios.current = [...reinicios.current.filter((t) => agora - t < 10000), agora];
    if (reinicios.current.length > 6) {
      vozFalhou('O reconhecimento de voz parou de responder. Usando o modo Automático.');
      return;
    }
    setTimeout(() => {
      if (montado.current && modoRef.current === 'voz' && etapaRef.current === 'gravando') iniciarVoz();
    }, 150);
  });

  useSpeechRecognitionEvent('error', (e) => {
    if (e.error === 'no-speech' || e.error === 'speech-timeout' || e.error === 'aborted') return; // o 'end' reinicia
    if (e.error === 'audio-capture' || e.error === 'busy') {
      vozFalhou('O microfone está ocupado pela gravação do vídeo neste celular. Usando o modo Automático.');
    } else if (e.error === 'language-not-supported') {
      vozFalhou('O pacote de português offline não está instalado. Usando o modo Automático.');
    } else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      vozFalhou('Sem permissão de reconhecimento de voz. Usando o modo Automático.');
    }
  });

  const trocarModo = () => {
    const novo: ModoTexto = modo === 'voz' ? 'auto' : 'voz';
    if (novo === 'voz' && voz.estado !== 'pronto') {
      router.push('/voz');
      return;
    }
    setAvisoVoz('');
    setModo(novo);
    if (etapa !== 'gravando') return;
    if (novo === 'voz') {
      parar();
      acomp.irPara(palavraNoY(pos.current));
      setPosVoz(acomp.posicao);
      irParaPalavra(acomp.posicao);
      iniciarVoz();
    } else {
      pararVoz();
      if (!pausado) rolar();
    }
    if (NATIVO) Haptics.selectionAsync().catch(() => {});
  };

  const alternarPausa = useCallback(() => {
    if (etapaRef.current !== 'gravando') return;
    if (pausadoRef.current) {
      setPausado(false);
      if (modoRef.current === 'auto') rolar();
    } else {
      if (modoRef.current === 'auto') parar();
      setPausado(true);
    }
    if (NATIVO) Haptics.selectionAsync().catch(() => {});
  }, [parar, rolar]);

  // Toque pausa/retoma; arrastar volta ou avança o texto.
  const estadoGesto = useRef({ inicio: 0, moveu: false, rodava: false });
  const acoes = useRef({ alternarPausa, parar, rolar, fimY, palavraNoY, ativo: false });
  acoes.current = { alternarPausa, parar, rolar, fimY, palavraNoY, ativo: etapa === 'gravando' };
  const gesto = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => acoes.current.ativo,
      onMoveShouldSetPanResponder: () => acoes.current.ativo,
      onPanResponderGrant: () => {
        const rodava = marco.current.rodando;
        if (rodava) acoes.current.parar();
        else y.stopAnimation();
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
          if (g.rodava) {
            setPausado(true);
            if (NATIVO) Haptics.selectionAsync().catch(() => {});
          } else acoes.current.alternarPausa();
          return;
        }
        if (modoRef.current === 'voz') {
          acomp.irPara(acoes.current.palavraNoY(pos.current));
          setPosVoz(acomp.posicao);
        } else if (g.rodava) acoes.current.rolar();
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
  const vozBloqueia = modo === 'voz' && voz.estado !== 'pronto';
  useEffect(() => {
    if (etapa !== 'contagem' || !altTexto || (NATIVO && !cameraPronta) || vozBloqueia) return;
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
  }, [etapa, altTexto, cameraPronta, vozBloqueia]);

  // ---- gravação ----
  const inicioGravacao = useRef(0);
  const comecar = () => {
    if (NATIVO) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setPausado(false);
    setSegundos(0);
    inicioGravacao.current = Date.now();
    setEtapa('gravando');
    etapaRef.current = 'gravando';
    if (NATIVO && camera.current) {
      camera.current
        .recordAsync()
        .then((res) => {
          if (res?.uri) salvar(res.uri);
          else if (montado.current) falhar('A gravação terminou sem gerar vídeo.');
        })
        .catch(() => montado.current && falhar('Não consegui gravar. Feche outros apps que usam a câmera e tente de novo.'));
    }
    if (modoRef.current === 'voz') {
      // A câmera pega o microfone primeiro; a escuta entra logo depois.
      setTimeout(() => montado.current && iniciarVoz(), NATIVO ? 500 : 0);
    } else {
      rolar();
    }
  };

  // relógio, silêncio e "fora do roteiro"
  useEffect(() => {
    if (etapa !== 'gravando') return;
    const t = setInterval(() => {
      const agora = Date.now();
      setSegundos((agora - inicioGravacao.current) / 1000);
      setSilencio(agora - ultimoSom.current > 1200);
      setForaDoRoteiro(semCasarDesde.current !== null && agora - semCasarDesde.current > 5000);
    }, 250);
    return () => clearInterval(t);
  }, [etapa]);

  const encerrar = () => {
    pararVoz();
    parar();
    setDuracaoFinal((Date.now() - inicioGravacao.current) / 1000);
    if (NATIVO) {
      setEtapa('salvando');
      camera.current?.stopRecording();
    } else {
      setEtapa('salvo'); // na web não grava: só testa o texto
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
    pararVoz();
    parar();
    setErro(msg);
    setEtapa('erro');
  };

  const deNovo = () => {
    parar();
    y.setValue(0);
    pos.current = 0;
    acomp.irPara(0);
    setPosVoz(0);
    semCasarDesde.current = null;
    ultimaFala.current = '';
    setForaDoRoteiro(false);
    setFim(false);
    setPausado(false);
    setVelocidade(aj.velocidade);
    setEtapa('contagem');
  };

  // Saiu da tela no meio: para a escuta e a câmera (o vídeo ainda é salvo).
  useEffect(
    () => () => {
      pararEscuta();
      camera.current?.stopRecording();
    },
    [],
  );

  if (!r) {
    return (
      <View style={[s.tela, { justifyContent: 'center', padding: 24 }]}>
        <Text style={s.branco}>Roteiro não encontrado.</Text>
      </View>
    );
  }

  const restante = pxPorSeg ? (posAgora() - fimY) / pxPorSeg : 0;
  const mostrarTexto = etapa === 'contagem' || etapa === 'gravando' || etapa === 'salvando';
  const pintarVoz = modo === 'voz' && etapa === 'gravando';
  const ultima = acomp.palavras[posVoz - 1];
  const corte1 = pintarVoz && ultima ? ultima.inicio : 0;
  const corte2 = pintarVoz && ultima ? ultima.fim : 0;
  const progresso = modo === 'voz'
    ? Math.round((posVoz / Math.max(1, acomp.total)) * 100)
    : Math.round((Math.min(1, -posAgora() / Math.max(1, -fimY)) || 0) * 100);
  const barras = [0.4, 1, 0.7, 0.35].map((f) => Math.max(3, Math.min(14, (nivel / 10) * 14 * f + 3)));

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
              onTextLayout={aoMedirLinhas}
              style={[s.roteiro, { fontSize: aj.fonte, lineHeight: linha, opacity: etapa === 'contagem' ? 0.5 : 1 }]}
            >
              {pintarVoz && ultima ? (
                <>
                  <Text style={{ color: COR_LIDO }}>{texto.slice(0, corte1)}</Text>
                  <Text style={s.palavraAtual}>{texto.slice(corte1, corte2)}</Text>
                  <Text>{texto.slice(corte2)}</Text>
                </>
              ) : (
                texto
              )}
            </Text>
          </Animated.View>
          {/* o que já passou da guia fica apagado */}
          <View pointerEvents="none" style={[s.lido, { height: guiaY - 4 }]} />

          {etapa !== 'contagem' && (
            <View pointerEvents="none" style={[s.barra, { top: topoBarra }]}>
              <View style={s.selo}>
                <View style={s.pontoRec} />
                <Text style={s.seloTexto}>REC {formatarRelogio(segundos)}</Text>
              </View>
              {modo === 'voz' ? (
                <View style={s.selo}>
                  <View style={s.barras}>
                    {barras.map((h, i) => (
                      <View key={i} style={[s.barrinha, { height: silencio || pausado ? 3 : h, backgroundColor: silencio || pausado ? C.apagado : C.ok }]} />
                    ))}
                  </View>
                  <Text style={[s.seloTexto, { fontFamily: F.regular, color: silencio || pausado ? '#C9CBD1' : C.textoSuave }]}>
                    {fim ? 'fim do roteiro' : pausado ? 'pausado' : silencio ? 'em silêncio · texto parado' : 'ouvindo'}
                  </Text>
                </View>
              ) : (
                <View style={s.selo}>
                  <Text style={[s.seloTexto, { fontFamily: F.regular, color: C.textoSuave }]}>
                    {fim ? 'fim do roteiro' : `faltam ~${formatarDuracao(restante)}`}
                  </Text>
                </View>
              )}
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
      {etapa === 'gravando' && !foraDoRoteiro && !avisoVoz && (
        <Text style={[s.dica, { top: altPainel + 10 }]}>
          {modo === 'voz' ? 'fale no seu ritmo · o texto segue a sua voz' : 'toque no texto para pausar · arraste para voltar'}
        </Text>
      )}
      {etapa === 'gravando' && (foraDoRoteiro || !!avisoVoz) && (
        <View style={[s.aviso, { top: altPainel + 14 }]} accessibilityLiveRegion="polite">
          <Icone nome="alert-circle" tamanho={20} cor={C.destaque} />
          <Text style={s.avisoTexto}>
            {avisoVoz || (
              <>
                <Text style={{ fontFamily: F.semi, color: C.texto }}>Não achei esse trecho no roteiro. </Text>
                Pode improvisar: o texto espera. Se você já está em outra parte, arraste o texto até lá.
              </>
            )}
          </Text>
        </View>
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
          <View pointerEvents="box-none" style={s.centro}>
            {(NATIVO && !cameraPronta) || (modo === 'voz' && voz.estado === 'verificando') ? (
              <ActivityIndicator color="#FFFFFF" size="large" />
            ) : vozBloqueia ? (
              <View style={[s.caixa, { marginHorizontal: 20 }]}>
                <Icone nome="mic" tamanho={28} cor={C.destaque} />
                <Text style={[s.caixaTitulo, { fontSize: 20 }]}>Falta o pacote de voz</Text>
                <Text style={s.caixaTexto}>Para o texto seguir a sua voz sem internet, o Android precisa do pacote de português.</Text>
                <Botao texto="Preparar a voz" onPress={() => router.push('/voz')} estilo={{ alignSelf: 'stretch' }} />
              </View>
            ) : (
              <>
                <Text style={s.numero} accessibilityLiveRegion="assertive">{contagem}</Text>
                <Text style={s.branco}>{modo === 'voz' ? 'O texto anda quando você começar a falar' : 'Prepara… a gravação começa no zero'}</Text>
              </>
            )}
          </View>
          <View style={[s.rodape, { paddingBottom: ins.bottom + 32, gap: 14 }]}>
            {!!avisoVoz && <Text style={[s.branco, { fontSize: 13 }]}>{avisoVoz}</Text>}
            <View style={s.segmento} accessibilityRole="radiogroup" accessibilityLabel="Como o texto anda">
              {(['voz', 'auto'] as const).map((m) => {
                const ativo = modo === m;
                const bloqueado = m === 'voz' && voz.estado === 'indisponivel';
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: ativo, disabled: bloqueado }}
                    disabled={bloqueado}
                    onPress={() => { setAvisoVoz(''); setModo(m); }}
                    style={[s.segBotao, ativo && s.segAtivo, bloqueado && { opacity: 0.4 }]}
                  >
                    <Icone nome={m === 'voz' ? 'mic' : 'arrow-right'} tamanho={18} cor={ativo ? C.destaqueClaro : '#C9CBD1'} />
                    <Text style={[s.segTexto, ativo && { color: C.destaqueClaro }]}>{m === 'voz' ? 'Voz' : 'Automático'}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable accessibilityRole="button" onPress={() => router.back()} style={s.cancelar}>
              <Text style={s.seloTexto}>Cancelar</Text>
            </Pressable>
          </View>
        </>
      )}

      {/* ---- controles ---- */}
      {etapa === 'gravando' && (
        <View style={[s.rodape, { paddingBottom: ins.bottom + 28, gap: 14 }]}>
          <View style={s.linhaControles}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={modo === 'voz' ? 'Modo: Voz. Trocar para Automático' : 'Modo: Automático. Trocar para Voz'}
              onPress={trocarModo}
              style={[s.chipModo, modo === 'voz' && { borderColor: C.destaqueFundo }]}
            >
              <Icone nome={modo === 'voz' ? 'mic' : 'arrow-right'} tamanho={16} cor={modo === 'voz' ? C.destaqueClaro : C.texto} />
              <Text style={[s.seloTexto, modo === 'voz' && { color: C.destaqueClaro }]}>{modo === 'voz' ? 'Voz' : 'Automático'}</Text>
              <Icone nome="repeat" tamanho={14} cor={C.mudo} />
            </Pressable>
            <View style={s.chipProgresso}>
              <View style={s.trilhoMini}>
                <View style={[s.trilhoCheio, { width: `${progresso}%` }]} />
              </View>
              <Text style={[s.seloTexto, { fontFamily: F.regular, fontSize: 13 }]}>{progresso}% do roteiro</Text>
            </View>
          </View>
          {modo === 'auto' && (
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
          )}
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
  palavraAtual: { color: '#FFFFFF', backgroundColor: 'rgba(255,201,74,0.35)' },
  lido: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(8,9,11,0.6)' },
  barra: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  selo: { height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: 'rgba(15,16,19,0.85)', flexDirection: 'row', alignItems: 'center', gap: 8 },
  pontoRec: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.rec },
  seloTexto: { color: C.texto, fontFamily: F.semi, fontSize: 14 },
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 14 },
  barrinha: { width: 3, borderRadius: 2 },
  pausa: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 14,
    borderRadius: 18, backgroundColor: 'rgba(15,16,19,0.9)', borderWidth: 1, borderColor: C.destaqueFundo,
  },
  dica: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: '#E1E2E6', fontFamily: F.regular, fontSize: 12, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 },
  aviso: {
    position: 'absolute', left: 20, right: 20, flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 12, paddingHorizontal: 14,
    borderRadius: 16, backgroundColor: 'rgba(15,16,19,0.92)', borderWidth: 1, borderColor: C.bordaForte,
  },
  avisoTexto: { flex: 1, color: C.textoSuave, fontFamily: F.regular, fontSize: 13, lineHeight: 19 },
  centro: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 8 },
  numero: { color: '#FFFFFF', fontFamily: F.titulo, fontSize: 160, lineHeight: 170 },
  rodape: { position: 'absolute', left: 16, right: 16, bottom: 0, alignItems: 'center' },
  segmento: { alignSelf: 'stretch', flexDirection: 'row', gap: 4, padding: 4, borderRadius: 18, backgroundColor: 'rgba(15,16,19,0.85)' },
  segBotao: { flex: 1, height: 52, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  segAtivo: { backgroundColor: C.destaqueFundo },
  segTexto: { color: '#C9CBD1', fontFamily: F.semi, fontSize: 15 },
  cancelar: { height: 48, paddingHorizontal: 24, borderRadius: 24, backgroundColor: 'rgba(15,16,19,0.75)', justifyContent: 'center' },
  linhaControles: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  chipModo: {
    height: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: 'transparent', backgroundColor: 'rgba(15,16,19,0.85)',
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  chipProgresso: { height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: 'rgba(15,16,19,0.85)', flexDirection: 'row', alignItems: 'center', gap: 10 },
  trilhoMini: { width: 60, height: 4, borderRadius: 2, backgroundColor: C.bordaForte, overflow: 'hidden' },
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
