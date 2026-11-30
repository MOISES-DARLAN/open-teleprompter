/**
 * Estado do Open Teleprompter: pastas, roteiros e ajustes de texto.
 * Fica só no aparelho (AsyncStorage, chave CHAVE).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CORES_PASTA } from './theme';

const CHAVE = 'openteleprompter:v1';
/** Chave usada quando o app ainda se chamava "Deixa"; lida uma vez para não perder roteiros. */
const CHAVE_ANTIGA = 'deixa:v1';

export type ModoTexto = 'voz' | 'auto';

export type Ajustes = {
  /** Tamanho da letra na gravação, em px. */
  fonte: number;
  /** 0 = estreita, 1 = média, 2 = larga. */
  margem: 0 | 1 | 2;
  /** 1 a 10. */
  velocidade: number;
  /** Opacidade do fundo atrás do texto (0.2 a 0.95). */
  fundo: number;
  linhaGuia: boolean;
  espelhar: boolean;
  /** Como o texto anda ao gravar: segue a voz ou rola sozinho. */
  modo: ModoTexto;
};

export type Pasta = { id: string; nome: string; cor: string; criadaEm: number };

export type Roteiro = {
  id: string;
  titulo: string;
  texto: string;
  /** null = "Sem pasta". */
  pastaId: string | null;
  criadoEm: number;
  atualizadoEm: number;
  /** Ajustes só deste roteiro; null = usa o padrão. */
  ajustes: Ajustes | null;
};

type Dados = { pastas: Pasta[]; roteiros: Roteiro[]; padrao: Ajustes };

export const AJUSTES_INICIAIS: Ajustes = {
  fonte: 26, margem: 1, velocidade: 4, fundo: 0.6, linhaGuia: true, espelhar: false, modo: 'voz',
};

export const MARGEM_PX = [12, 28, 56] as const;
export const MARGEM_NOME = ['Estreita', 'Média', 'Larga'] as const;

const VAZIO: Dados = { pastas: [], roteiros: [], padrao: AJUSTES_INICIAIS };

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

type Acoes = {
  pronto: boolean;
  pastas: Pasta[];
  roteiros: Roteiro[];
  padrao: Ajustes;
  criarPasta: (nome: string) => string;
  renomearPasta: (id: string, nome: string) => void;
  /** apagarRoteiros = false move os roteiros para "Sem pasta". */
  apagarPasta: (id: string, apagarRoteiros: boolean) => void;
  criarRoteiro: (pastaId: string | null, parcial?: Partial<Roteiro>) => string;
  atualizarRoteiro: (id: string, mudanca: Partial<Omit<Roteiro, 'id'>>) => void;
  duplicarRoteiro: (id: string) => string | null;
  apagarRoteiro: (id: string) => void;
  salvarPadrao: (a: Ajustes) => void;
  ajustesDe: (roteiroId?: string | null) => Ajustes;
};

const Ctx = createContext<Acoes | null>(null);

export function ProvedorEstado({ children }: { children: ReactNode }) {
  const [dados, setDados] = useState<Dados>(VAZIO);
  const [pronto, setPronto] = useState(false);
  const carregou = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(CHAVE)
      .then(async (bruto) => bruto ?? (await AsyncStorage.getItem(CHAVE_ANTIGA)))
      .then((bruto) => {
        if (!bruto) return;
        const d = JSON.parse(bruto) as Partial<Dados>;
        setDados({
          pastas: d.pastas ?? [],
          roteiros: d.roteiros ?? [],
          padrao: { ...AJUSTES_INICIAIS, ...(d.padrao ?? {}) },
        });
      })
      .catch(() => {})
      .finally(() => {
        carregou.current = true;
        setPronto(true);
      });
  }, []);

  // Salva um pouco depois da última mudança (digitação não grava a cada letra).
  useEffect(() => {
    if (!carregou.current) return;
    const t = setTimeout(() => {
      AsyncStorage.setItem(CHAVE, JSON.stringify(dados)).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [dados]);

  const criarPasta = useCallback((nome: string) => {
    const id = novoId();
    setDados((d) => ({
      ...d,
      pastas: [...d.pastas, { id, nome: nome.trim(), cor: CORES_PASTA[d.pastas.length % CORES_PASTA.length], criadaEm: Date.now() }],
    }));
    return id;
  }, []);

  const renomearPasta = useCallback((id: string, nome: string) => {
    setDados((d) => ({ ...d, pastas: d.pastas.map((p) => (p.id === id ? { ...p, nome: nome.trim() } : p)) }));
  }, []);

  const apagarPasta = useCallback((id: string, apagarRoteiros: boolean) => {
    setDados((d) => ({
      ...d,
      pastas: d.pastas.filter((p) => p.id !== id),
      roteiros: apagarRoteiros
        ? d.roteiros.filter((r) => r.pastaId !== id)
        : d.roteiros.map((r) => (r.pastaId === id ? { ...r, pastaId: null } : r)),
    }));
  }, []);

  const criarRoteiro = useCallback((pastaId: string | null, parcial?: Partial<Roteiro>) => {
    const id = novoId();
    const agora = Date.now();
    const r: Roteiro = { titulo: '', texto: '', ajustes: null, ...parcial, id, pastaId, criadoEm: agora, atualizadoEm: agora };
    setDados((d) => ({ ...d, roteiros: [r, ...d.roteiros] }));
    return id;
  }, []);

  const atualizarRoteiro = useCallback((id: string, mudanca: Partial<Omit<Roteiro, 'id'>>) => {
    setDados((d) => ({
      ...d,
      roteiros: d.roteiros.map((r) => (r.id === id ? { ...r, ...mudanca, atualizadoEm: Date.now() } : r)),
    }));
  }, []);

  const roteirosRef = useRef(dados.roteiros);
  roteirosRef.current = dados.roteiros;

  const duplicarRoteiro = useCallback((id: string) => {
    const orig = roteirosRef.current.find((r) => r.id === id);
    if (!orig) return null;
    const novo = novoId();
    const agora = Date.now();
    const copia: Roteiro = { ...orig, id: novo, titulo: `${orig.titulo || 'Sem título'} (cópia)`, criadoEm: agora, atualizadoEm: agora };
    setDados((d) => ({ ...d, roteiros: [copia, ...d.roteiros] }));
    return novo;
  }, []);

  const apagarRoteiro = useCallback((id: string) => {
    setDados((d) => ({ ...d, roteiros: d.roteiros.filter((r) => r.id !== id) }));
  }, []);

  const salvarPadrao = useCallback((a: Ajustes) => setDados((d) => ({ ...d, padrao: a })), []);

  const ajustesDe = useCallback(
    (roteiroId?: string | null) => {
      const r = roteiroId ? dados.roteiros.find((x) => x.id === roteiroId) : undefined;
      return { ...AJUSTES_INICIAIS, ...(r?.ajustes ?? dados.padrao) };
    },
    [dados.roteiros, dados.padrao],
  );

  const valor = useMemo<Acoes>(
    () => ({
      pronto, pastas: dados.pastas, roteiros: dados.roteiros, padrao: dados.padrao,
      criarPasta, renomearPasta, apagarPasta, criarRoteiro, atualizarRoteiro, duplicarRoteiro, apagarRoteiro, salvarPadrao, ajustesDe,
    }),
    [pronto, dados, criarPasta, renomearPasta, apagarPasta, criarRoteiro, atualizarRoteiro, duplicarRoteiro, apagarRoteiro, salvarPadrao, ajustesDe],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useEstado(): Acoes {
  const v = useContext(Ctx);
  if (!v) throw new Error('useEstado fora do ProvedorEstado');
  return v;
}
