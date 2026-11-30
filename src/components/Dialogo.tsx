/**
 * Diálogos, menus de opções e avisos rápidos feitos em React
 * (o Alert do React Native não tem campo de texto no Android e não funciona na web).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, F } from '../lib/theme';

export type BotaoDialogo = { texto: string; estilo?: 'normal' | 'principal' | 'perigo' | 'cancelar'; acao?: (valor: string) => void };

type PedidoDialogo = {
  tipo: 'dialogo';
  titulo: string;
  mensagem?: string;
  /** Mostra um campo de texto (ex.: nome da pasta). */
  campo?: { valor?: string; dica?: string };
  botoes: BotaoDialogo[];
};

type PedidoMenu = {
  tipo: 'menu';
  titulo?: string;
  opcoes: { texto: string; perigo?: boolean; acao: () => void }[];
};

type Api = {
  dialogo: (p: Omit<PedidoDialogo, 'tipo'>) => void;
  menu: (p: Omit<PedidoMenu, 'tipo'>) => void;
  avisar: (texto: string) => void;
};

const Ctx = createContext<Api | null>(null);

export function ProvedorDialogo({ children }: { children: ReactNode }) {
  const [pedido, setPedido] = useState<PedidoDialogo | PedidoMenu | null>(null);
  const [valor, setValor] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const opacidade = useRef(new Animated.Value(0)).current;

  const dialogo = useCallback((p: Omit<PedidoDialogo, 'tipo'>) => {
    setValor(p.campo?.valor ?? '');
    setPedido({ ...p, tipo: 'dialogo' });
  }, []);
  const menu = useCallback((p: Omit<PedidoMenu, 'tipo'>) => setPedido({ ...p, tipo: 'menu' }), []);
  const avisar = useCallback((texto: string) => setAviso(texto), []);

  useEffect(() => {
    if (!aviso) return;
    Animated.timing(opacidade, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(opacidade, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setAviso(null));
    }, 2200);
    return () => clearTimeout(t);
  }, [aviso, opacidade]);

  const fechar = () => setPedido(null);

  return (
    <Ctx.Provider value={{ dialogo, menu, avisar }}>
      {children}

      <Modal visible={!!pedido} transparent animationType="fade" onRequestClose={fechar} statusBarTranslucent>
        <Pressable style={s.fundo} onPress={fechar} accessibilityLabel="Fechar">
          {pedido?.tipo === 'dialogo' && (
            <Pressable style={s.caixa} onPress={() => {}}>
              <Text style={s.titulo}>{pedido.titulo}</Text>
              {!!pedido.mensagem && <Text style={s.mensagem}>{pedido.mensagem}</Text>}
              {pedido.campo && (
                <TextInput
                  value={valor}
                  onChangeText={setValor}
                  placeholder={pedido.campo.dica}
                  placeholderTextColor={C.apagado}
                  autoFocus
                  style={s.campo}
                  selectionColor={C.destaque}
                />
              )}
              <View style={s.botoes}>
                {pedido.botoes.map((b) => {
                  const desativado = b.estilo === 'principal' && !!pedido.campo && !valor.trim();
                  return (
                    <Pressable
                      key={b.texto}
                      accessibilityRole="button"
                      disabled={desativado}
                      onPress={() => {
                        fechar();
                        b.acao?.(valor);
                      }}
                      style={[s.botao, b.estilo === 'principal' && s.botaoPrincipal, desativado && { opacity: 0.4 }]}
                    >
                      <Text
                        style={[
                          s.botaoTexto,
                          b.estilo === 'principal' && { color: C.sobreDestaque, fontFamily: F.negrito },
                          b.estilo === 'perigo' && { color: C.perigo },
                          b.estilo === 'cancelar' && { color: C.mudo },
                        ]}
                      >
                        {b.texto}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Pressable>
          )}

          {pedido?.tipo === 'menu' && (
            <View style={s.menu}>
              {!!pedido.titulo && <Text style={s.menuTitulo}>{pedido.titulo}</Text>}
              {pedido.opcoes.map((o) => (
                <Pressable
                  key={o.texto}
                  accessibilityRole="button"
                  onPress={() => {
                    fechar();
                    o.acao();
                  }}
                  style={({ pressed }) => [s.menuItem, pressed && { backgroundColor: C.card }]}
                >
                  <Text style={[s.menuTexto, o.perigo && { color: C.perigo }]}>{o.texto}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" onPress={fechar} style={s.menuItem}>
                <Text style={[s.menuTexto, { color: C.mudo }]}>Cancelar</Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      </Modal>

      {aviso && (
        <Animated.View pointerEvents="none" style={[s.aviso, { opacity: opacidade }]}>
          <Text style={s.avisoTexto}>{aviso}</Text>
        </Animated.View>
      )}
    </Ctx.Provider>
  );
}

export function useDialogo(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDialogo fora do ProvedorDialogo');
  return v;
}

const s = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  caixa: { backgroundColor: C.card, borderRadius: 22, padding: 20, gap: 12 },
  titulo: { color: C.texto, fontFamily: F.titulo, fontSize: 20 },
  mensagem: { color: C.mudo, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  campo: {
    height: 50, borderRadius: 14, backgroundColor: C.campo, color: C.texto, paddingHorizontal: 14,
    fontFamily: F.medio, fontSize: 16, borderWidth: 1, borderColor: C.borda,
  },
  botoes: { gap: 8, marginTop: 4 },
  botao: { minHeight: 48, borderRadius: 14, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  botaoPrincipal: { backgroundColor: C.destaque },
  botaoTexto: { color: C.texto, fontFamily: F.semi, fontSize: 15 },
  menu: { position: 'absolute', left: 16, right: 16, bottom: 28, backgroundColor: C.card2, borderRadius: 20, padding: 6 },
  menuTitulo: { color: C.mudo, fontFamily: F.regular, fontSize: 13, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 },
  menuItem: { minHeight: 50, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14 },
  menuTexto: { color: C.texto, fontFamily: F.medio, fontSize: 16 },
  aviso: {
    position: 'absolute', left: 24, right: 24, bottom: 110, backgroundColor: C.card2, borderRadius: 16,
    paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', borderWidth: 1, borderColor: C.bordaForte,
  },
  avisoTexto: { color: C.texto, fontFamily: F.semi, fontSize: 14, textAlign: 'center' },
});
