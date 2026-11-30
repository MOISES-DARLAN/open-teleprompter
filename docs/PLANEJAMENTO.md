# Teleprompter — Planejamento (Ciclo 1)

> Fase atual: **Planejamento** do Ciclo 1. Próximas: Design → Desenvolvimento → Teste.
> Nome do app: provisório ("Teleprompter"). Sugestões para escolher no Design: **Deixa**, **Fala Aí**, **Roteirô**.

## 1. Objetivo
App de celular que grava a pessoa com a câmera frontal enquanto o roteiro passa na tela, guarda os roteiros e organiza em pastas. Os vídeos vão para a galeria, prontos para editar no CapCut.

## 2. Decisões já tomadas
| Tema | Decisão |
|---|---|
| Tecnologia | Expo (mesmo esquema do Repartir): Expo Router, teste pelo Expo Go, APK pelo EAS |
| Rolagem | Automática com velocidade ajustável; pausar/retomar tocando na tela |
| Vídeos | Salvos na galeria, num álbum próprio do app |
| Dados | Roteiros e pastas só no aparelho (AsyncStorage) |
| Formato | Vertical 9:16 (padrão dos seus vídeos), câmera frontal |

## 3. Funcionalidades do Ciclo 1

### 3.1 Pastas
- Criar, renomear e apagar pastas (apagar pergunta antes; roteiros da pasta vão para "Sem pasta" ou são apagados juntos — a pessoa escolhe).
- Pasta "Sem pasta" fixa para roteiros soltos.
- Cada pasta mostra quantos roteiros tem.

### 3.2 Roteiros
- Criar roteiro: título + texto.
- Editar, duplicar, mover para outra pasta, apagar.
- Buscar roteiro pelo título ou texto.
- Mostra tempo estimado de leitura (palavras ÷ velocidade escolhida).
- **Importar**: colar texto da área de transferência ou abrir arquivo `.txt` do celular.

### 3.3 Tela de gravação (teleprompter)
- Câmera frontal ocupando a tela, texto do roteiro por cima, perto do topo (para o olhar ficar próximo da lente).
- Botão gravar → **contagem 3-2-1** → começa a gravar e a rolar juntos.
- Toque no texto pausa/retoma a rolagem (a gravação continua).
- Arrastar o texto volta ou avança manualmente.
- Controle de velocidade visível durante a gravação.
- Parar → vídeo salvo na galeria (álbum do app) com aviso "Salvo".
- Tela fica acesa enquanto grava.
- O texto **não aparece no vídeo**, só na tela.

### 3.4 Ajustes de texto (por roteiro, com padrão geral)
- Tamanho da fonte.
- Margem lateral (texto mais estreito = olho mexe menos).
- Espelhar texto (para uso com espelho/vidro de teleprompter).
- Linha-guia de leitura (faixa que marca a linha atual).
- Velocidade padrão.
- Fundo do texto mais escuro ou mais transparente.

## 4. Fora do Ciclo 1 (para ciclos seguintes)
- Rolagem seguindo a voz.
- Escolher câmera traseira e qualidade/resolução.
- Lista de vídeos dentro do app ligada ao roteiro.
- Sincronizar entre celulares / backup na nuvem.
- Marcações no texto (pausa, ênfase) e cores.

## 5. Telas previstas
1. **Início** — lista de pastas + busca + botão "Novo roteiro".
2. **Pasta** — roteiros da pasta.
3. **Roteiro (editor)** — título, texto, pasta, tempo estimado, botões Importar e Gravar.
4. **Gravação** — câmera + texto rolando + controles.
5. **Ajustes** — padrões de texto e velocidade.

## 6. Parte técnica
- `expo-camera` (CameraView, `recordAsync`) para gravar.
- `expo-media-library` para salvar na galeria num álbum.
- `expo-document-picker` + `expo-file-system` para importar `.txt`; `expo-clipboard` para colar.
- `expo-keep-awake` para a tela não apagar.
- `@react-native-async-storage/async-storage` para roteiros, pastas e ajustes.
- Rolagem com `react-native-reanimated` (suave, 60 fps).
- Instalação com `npm install pacote@versão` usando as versões de `bundledNativeModules.json` (o `npx expo install` falha com npm 11).

## 7. Riscos
- **Expo Go no Android** pode limitar o salvamento na galeria (permissões novas do Android 13+). Se acontecer, o teste de gravação vai precisar do APK pelo EAS.
- Gravação longa gera arquivo grande; avisar se faltar espaço.
- Câmera frontal grava espelhada em alguns aparelhos — conferir no teste.

## 8. Entregável desta fase
Este documento. Ao aprovar, seguimos para o **Design** (telas num canvas, como no Repartir).
