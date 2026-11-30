# Open Teleprompter — Teste no celular (Ciclo 2: o texto acompanha a fala)

> Fase: **Teste** do Ciclo 2. Marque ✅ / ❌ e anote o que estranhou.

## Como abrir
O modo Voz **não roda no Expo Go**. Use o APK de desenvolvimento:
1. Instale o APK de desenvolvimento (link do EAS) — aparece como **Open Teleprompter**.
2. No computador: `npx expo start --dev-client --port 8083`.
3. Abra o app no celular → ele mostra o servidor da rede (ou escaneie o QR do terminal com a câmera).

## A. Prova de conceito (o mais importante)
- [ ] A1. Gravar no modo **Voz**: o texto anda enquanto você fala?
- [ ] A2. O vídeo salvo tem **som**? (câmera e reconhecimento usando o microfone juntos)
- [ ] A3. Apareceu o aviso "O microfone está ocupado…"? Se sim, anotar o modelo do celular.

## B. Acompanhar a fala
- [ ] B1. Ler normal: a linha-guia acompanha; o lido fica apagado; a palavra atual fica destacada.
- [ ] B2. Ficar em silêncio ~2 s: selo vira "em silêncio · texto parado" e o texto não anda.
- [ ] B3. Pular um parágrafo: o texto salta até lá.
- [ ] B4. Repetir uma frase: o texto volta um pouco.
- [ ] B5. Improvisar ~5 s: aparece "Não achei esse trecho no roteiro".
- [ ] B6. Números ("cinquenta por cento") casam com "50%" do texto.
- [ ] B7. Arrastar o texto: depois o app segue de onde você soltou.
- [ ] B8. Tocar no texto pausa (selo "pausado"); tocar de novo volta.
- [ ] B9. Atraso entre falar e o texto andar é aceitável?

## C. Modos e preparação
- [ ] C1. Trocar Voz ↔ Automático durante a gravação.
- [ ] C2. Na contagem, escolher Automático funciona como no Ciclo 1.
- [ ] C3. Ajustes → modo padrão Voz/Automático é respeitado.
- [ ] C4. Ajustes → linha "Voz offline" mostra o estado certo; tela de preparar a voz abre.
- [ ] C5. Modo avião ligado: o modo Voz continua funcionando (prova de que é offline).

## Resultados
- 2026-11-30 — Android, APK preview 1.1.0 (versionCode 2): **tudo certo** segundo o teste da pessoa. Modo Voz acompanhando a fala e vídeo salvo normalmente; nenhum aviso de microfone ocupado, então o plano B (juntar áudio e vídeo) não foi necessário.
- Fase de Teste do Ciclo 2 concluída.
