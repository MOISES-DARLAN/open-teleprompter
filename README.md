# Open Teleprompter

Teleprompter de código aberto para celular: grava você com a câmera frontal enquanto o roteiro passa na tela, guarda os roteiros e organiza em pastas. O vídeo sai limpo (o texto não aparece na gravação) e vai direto para a galeria, pronto para editar.

*Open-source mobile teleprompter: records you with the front camera while your script scrolls on screen, keeps your scripts organized in folders, and saves clean vertical videos to the gallery. The app is in Brazilian Portuguese.*

<p align="center"><img src="assets/icon.png" width="120" alt="Ícone do Open Teleprompter"></p>

## O que faz

- **Pastas e roteiros** — crie, renomeie, duplique, mova e busque roteiros por título ou texto.
- **Importar** — cole o texto copiado de outro app ou abra um arquivo `.txt`.
- **Gravação com teleprompter**
  - contagem 3-2-1 antes de começar;
  - texto perto da lente, com linha-guia de leitura;
  - toque para pausar o texto (a câmera continua gravando) e arraste para voltar;
  - velocidade ajustável durante a gravação;
  - mostra o tempo gravado e quanto falta do roteiro;
  - a tela não apaga enquanto grava.
- **Ajustes de texto** — tamanho da letra, margem, fundo, velocidade inicial, linha-guia e texto espelhado (para vidro de teleprompter). Valem para todos os roteiros ou só para um.
- **Vídeo vertical** salvo no álbum "Open Teleprompter" da galeria.
- **Privado** — os roteiros ficam só no seu celular. Sem conta, sem servidor, sem anúncios.

## Instalar (Android)

Baixe o APK na página de [Releases](../../releases) e abra no celular. O Android vai pedir para permitir a instalação de apps desta fonte.

## Rodar o código

Precisa de [Node.js](https://nodejs.org) 20 ou mais novo e do app **Expo Go** no celular.

```bash
git clone https://github.com/MOISES-DARLAN/open-teleprompter.git
cd open-teleprompter
npm install
npx expo start
```

Escaneie o QR code com o Expo Go (celular e computador na mesma rede Wi-Fi).
No navegador (`npx expo start --web`) dá para testar tudo menos a gravação: a câmera só grava no celular.

### Gerar o seu próprio APK

O projeto usa o [EAS Build](https://docs.expo.dev/build/introduction/). Num fork, apague `owner` e `extra.eas.projectId` do `app.json`, troque `android.package` e rode:

```bash
npx eas-cli@latest init
npx eas-cli@latest build -p android --profile preview
```

## Tecnologia

[Expo](https://expo.dev) SDK 58 · Expo Router · React Native · `expo-camera` · `expo-media-library` · AsyncStorage.

```
src/
  app/          telas (Expo Router): início, pasta, roteiro, importar, ajustes, gravar
  components/   diálogos, menus e peças de interface
  lib/          estado e armazenamento, galeria, contas de texto/tempo, tema
docs/           planejamento e roteiro de teste de cada ciclo
```

## Contribuir

Sugestões e correções são bem-vindas: abra uma *issue* ou um *pull request*. O app é desenvolvido em ciclos (planejamento → design → desenvolvimento → teste); veja `docs/`.

Próximas ideias: rolagem que acompanha a voz, câmera traseira e escolha de qualidade, lista de vídeos dentro do app, marcações de pausa e ênfase no texto.

## Licença

[MIT](LICENSE) © Moisés Darlan
