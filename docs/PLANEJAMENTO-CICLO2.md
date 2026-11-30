# Open Teleprompter — Planejamento (Ciclo 2: o texto acompanha a fala)

> Fase atual: **Planejamento** do Ciclo 2. Próximas: Design → Desenvolvimento → Teste.

## 1. Objetivo
Enquanto você grava, o app escuta a sua voz e leva o roteiro junto: **falou, o texto anda até onde você está; ficou em silêncio, ele para**. Sem precisar ajustar velocidade.

## 2. Decisões tomadas
| Tema | Decisão |
|---|---|
| Como acompanha | **Pelas palavras**: o app reconhece o que você fala e posiciona a linha-guia na palavra certa do roteiro |
| Modo antigo | Continua como opção. Na gravação há **Voz** (padrão) e **Automático** (velocidade, como no Ciclo 1) |
| Privacidade | **Só offline**: o reconhecimento roda no próprio celular, nenhum áudio sai do aparelho. Se o celular não suportar, o modo Voz fica indisponível nele e o app usa o Automático |

## 3. Como vai funcionar

### 3.1 Acompanhar a fala
- O app transforma o roteiro numa lista de palavras (sem acento, pontuação ou maiúsculas para comparar).
- Enquanto você fala, o reconhecimento devolve as palavras ouvidas quase em tempo real.
- O app compara as **últimas palavras ouvidas** com o trecho do roteiro **logo à frente** de onde você estava e acha onde você está.
- A linha onde está essa palavra desliza suavemente até a linha-guia.
- **Silêncio:** sem palavras novas, o texto fica parado.
- **Pulou um trecho:** se você falar algo mais à frente, o app procura um pouco adiante e salta até lá.
- **Repetiu uma frase:** o app aceita voltar algumas palavras.
- **Improviso / erro de leitura:** palavras que não estão no roteiro são ignoradas; o texto espera você voltar ao roteiro.
- Tolerância a pequenas diferenças ("pra"/"para", "tá"/"está", números falados "cinquenta" × "50", plural, erros do reconhecimento).

### 3.2 Na tela de gravação
- O que você **já falou fica apagado**; o que falta fica branco. Assim dá para ver na hora se o app está acompanhando.
- Indicador **"ouvindo"** com nível da voz ao lado do REC (mostra que o microfone está captando).
- Botão para trocar **Voz ↔ Automático** antes e durante a gravação.
- No modo Voz, o controle de velocidade some (não precisa).
- Arrastar o texto continua funcionando: o app passa a procurar a partir de onde você soltou.
- Tocar no texto pausa o acompanhamento (útil para improvisar sem o texto andar).

### 3.3 Preparação (primeira vez)
- O app verifica se o celular tem o **pacote de reconhecimento de voz em português** para uso offline.
- Se não tiver, mostra uma tela explicando e um botão para **baixar o pacote** (feito pelo próprio Android, uma vez só).
- Se o aparelho não suportar reconhecimento offline (Android antigo), avisa e deixa só o modo Automático.

### 3.4 Ajustes
- Novo ajuste: **modo padrão** ao gravar (Voz ou Automático).
- Os ajustes de texto do Ciclo 1 continuam iguais.

## 4. Fora do Ciclo 2
- Câmera traseira e escolha de qualidade.
- Lista de vídeos dentro do app.
- Marcações de pausa/ênfase no texto.
- Release do APK no GitHub (pode ser feito à parte a qualquer momento).

## 5. Parte técnica
- Biblioteca **expo-speech-recognition** (código aberto, MIT): reconhecimento do Android/iOS com `requiresOnDeviceRecognition: true`, idioma `pt-BR`, resultados parciais, modo contínuo e evento de volume.
- **Não funciona no Expo Go.** A partir deste ciclo o teste no celular é por um **APK de desenvolvimento** (development build pelo EAS), que instala uma vez e depois recebe as mudanças pela rede como o Expo Go.
- Lógica de "onde estou no roteiro" em `src/lib/acompanhar.ts`, separada da tela, com testes automáticos (frases de exemplo, pulos, repetições, números).
- Posição de cada palavra na tela medida pelas linhas do texto (`onTextLayout`) para rolar a linha certa até a guia.
- Modo contínuo do reconhecimento existe no Android 13+; em versões anteriores o app reinicia a escuta sozinho a cada pausa longa.

## 6. Riscos e plano
1. **Microfone dividido (maior risco).** A câmera grava o áudio do vídeo e o reconhecimento também precisa do microfone. Alguns Android não deixam os dois ao mesmo tempo.
   → O **primeiro passo do Desenvolvimento é uma prova de conceito** no seu celular: gravar vídeo com som e reconhecer voz juntos.
   → **Plano B:** gravar o vídeo sem som e usar o áudio que o próprio reconhecimento salva, juntando os dois no final (exige um pequeno módulo nativo do Android para juntar áudio e vídeo).
2. **Pacote offline de português** pode não existir em alguns aparelhos ou exigir download. Tratado na seção 3.3.
3. **Atraso do reconhecimento** (meio segundo ou mais): a linha-guia pode chegar um pouquinho depois da fala. Compensado mostrando 1–2 linhas à frente da guia.
4. **Barulho de fundo** reduz a precisão; o modo Automático fica a um toque de distância.

## 7. Ordem do Desenvolvimento
1. Prova de conceito (câmera + reconhecimento juntos) no APK de desenvolvimento.
2. Lógica de acompanhamento + testes automáticos.
3. Tela de gravação com modo Voz (apagado/aceso, "ouvindo", troca de modo).
4. Preparação do pacote offline e ajuste de modo padrão.

## 8. Entregável desta fase
Este documento. Ao aprovar, seguimos para o **Design** (novas telas no canvas: gravação no modo Voz, troca de modo, preparação do pacote offline).
