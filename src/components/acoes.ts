/** Ações de roteiro e pasta usadas em mais de uma tela (menus e confirmações). */
import { router } from 'expo-router';
import { useCallback } from 'react';
import { useEstado } from '../lib/store';
import { plural } from '../lib/texto';
import { useDialogo } from './Dialogo';

export function useAcoesRoteiro() {
  const { roteiros, pastas, duplicarRoteiro, apagarRoteiro, atualizarRoteiro, criarPasta } = useEstado();
  const { dialogo, menu, avisar } = useDialogo();

  const escolherPasta = useCallback(
    (roteiroId: string) => {
      const r = roteiros.find((x) => x.id === roteiroId);
      menu({
        titulo: 'Mover para…',
        opcoes: [
          ...pastas
            .filter((p) => p.id !== r?.pastaId)
            .map((p) => ({ texto: p.nome, acao: () => { atualizarRoteiro(roteiroId, { pastaId: p.id }); avisar(`Movido para ${p.nome}`); } })),
          ...(r?.pastaId ? [{ texto: 'Sem pasta', acao: () => { atualizarRoteiro(roteiroId, { pastaId: null }); avisar('Movido para Sem pasta'); } }] : []),
          {
            texto: '+ Nova pasta',
            acao: () =>
              dialogo({
                titulo: 'Nova pasta',
                campo: { dica: 'Ex.: YouTube, Reels, Aulas' },
                botoes: [
                  { texto: 'Criar e mover', estilo: 'principal', acao: (nome) => { const id = criarPasta(nome); atualizarRoteiro(roteiroId, { pastaId: id }); avisar(`Movido para ${nome.trim()}`); } },
                  { texto: 'Cancelar', estilo: 'cancelar' },
                ],
              }),
          },
        ],
      });
    },
    [roteiros, pastas, menu, dialogo, avisar, atualizarRoteiro, criarPasta],
  );

  const confirmarApagar = useCallback(
    (roteiroId: string, depois?: () => void) => {
      const r = roteiros.find((x) => x.id === roteiroId);
      dialogo({
        titulo: 'Apagar roteiro?',
        mensagem: `"${r?.titulo || 'Sem título'}" será apagado deste celular. Não dá para desfazer.`,
        botoes: [
          { texto: 'Apagar', estilo: 'perigo', acao: () => { apagarRoteiro(roteiroId); depois?.(); avisar('Roteiro apagado'); } },
          { texto: 'Cancelar', estilo: 'cancelar' },
        ],
      });
    },
    [roteiros, dialogo, apagarRoteiro, avisar],
  );

  /** Menu de "tocar e segurar" (e do ⋯ no editor). */
  const abrirMenu = useCallback(
    (roteiroId: string, opcoes?: { noEditor?: boolean }) => {
      menu({
        titulo: opcoes?.noEditor ? undefined : 'Opções do roteiro',
        opcoes: [
          {
            texto: 'Duplicar',
            acao: () => {
              const novo = duplicarRoteiro(roteiroId);
              avisar('Cópia criada');
              if (novo && opcoes?.noEditor) router.replace(`/roteiro/${novo}`);
            },
          },
          { texto: 'Mover para outra pasta', acao: () => escolherPasta(roteiroId) },
          { texto: 'Apagar roteiro', perigo: true, acao: () => confirmarApagar(roteiroId, opcoes?.noEditor ? () => router.back() : undefined) },
        ],
      });
    },
    [menu, duplicarRoteiro, avisar, escolherPasta, confirmarApagar],
  );

  return { abrirMenu, escolherPasta, confirmarApagar };
}

export function useAcoesPasta() {
  const { roteiros, pastas, criarPasta, renomearPasta, apagarPasta } = useEstado();
  const { dialogo, menu, avisar } = useDialogo();

  const novaPasta = useCallback(
    (depois?: (id: string) => void) =>
      dialogo({
        titulo: 'Nova pasta',
        campo: { dica: 'Ex.: YouTube, Reels, Aulas' },
        botoes: [
          { texto: 'Criar pasta', estilo: 'principal', acao: (nome) => { const id = criarPasta(nome); depois?.(id); } },
          { texto: 'Cancelar', estilo: 'cancelar' },
        ],
      }),
    [dialogo, criarPasta],
  );

  const abrirMenu = useCallback(
    (pastaId: string, aoApagar?: () => void) => {
      const p = pastas.find((x) => x.id === pastaId);
      if (!p) return;
      const qtd = roteiros.filter((r) => r.pastaId === pastaId).length;
      menu({
        titulo: p.nome,
        opcoes: [
          {
            texto: 'Renomear pasta',
            acao: () =>
              dialogo({
                titulo: 'Renomear pasta',
                campo: { valor: p.nome },
                botoes: [
                  { texto: 'Salvar', estilo: 'principal', acao: (nome) => renomearPasta(pastaId, nome) },
                  { texto: 'Cancelar', estilo: 'cancelar' },
                ],
              }),
          },
          {
            texto: 'Apagar pasta',
            perigo: true,
            acao: () =>
              dialogo({
                titulo: `Apagar "${p.nome}"?`,
                mensagem: qtd ? `A pasta tem ${plural(qtd, 'roteiro', 'roteiros')}. O que fazer com ${qtd === 1 ? 'ele' : 'eles'}?` : 'A pasta está vazia.',
                botoes: qtd
                  ? [
                      { texto: 'Mover para Sem pasta', estilo: 'principal', acao: () => { apagarPasta(pastaId, false); aoApagar?.(); avisar('Pasta apagada; roteiros em Sem pasta'); } },
                      { texto: 'Apagar pasta e roteiros', estilo: 'perigo', acao: () => { apagarPasta(pastaId, true); aoApagar?.(); avisar('Pasta e roteiros apagados'); } },
                      { texto: 'Cancelar', estilo: 'cancelar' },
                    ]
                  : [
                      { texto: 'Apagar', estilo: 'perigo', acao: () => { apagarPasta(pastaId, false); aoApagar?.(); avisar('Pasta apagada'); } },
                      { texto: 'Cancelar', estilo: 'cancelar' },
                    ],
              }),
          },
        ],
      });
    },
    [pastas, roteiros, menu, dialogo, renomearPasta, apagarPasta, avisar],
  );

  return { novaPasta, abrirMenu };
}
