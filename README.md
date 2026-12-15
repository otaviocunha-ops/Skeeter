# Skeeter

Transcrição em lote para macOS, com Tauri 2, React/TypeScript e Rust.

## Usar
Abra Skeeter.app ou arraste o app do DMG para Aplicativos. Cole links de redes sociais, páginas com vídeo ou mídia direta (incluindo HLS `.m3u8`), separados por espaço ou linha, ou use Importar arquivos / arraste vídeos para a janela. Os vídeos entram na fila automaticamente. Em Biblioteca, selecione TXT, PDF ou Markdown e baixe um ou vários roteiros. Nos detalhes, clique nas marcas de tempo para navegar no vídeo.

A transcrição roda no Mac, com Whisper Small multilíngue. Não exige chave, assinatura ou serviço de IA externo. Internet é necessária para baixar links. Páginas são inspecionadas para mídia direta, iframes e players públicos VTurb/ConverteAI; outros sites usam os extratores do yt-dlp. Em páginas com vários vídeos, é usado o primeiro detectado. Scripts da página não são executados; páginas que exigem interação/JavaScript adicional podem não funcionar. Downloads podem falhar se a plataforma exigir login, limitar acesso ou remover o vídeo. Transmissões ainda ao vivo devem ser adicionadas depois de encerradas.

## Dados
- Biblioteca: `~/Library/Application Support/studio.skeeter.desktop/library.json`
- Cache: `~/Library/Caches/studio.skeeter.desktop/`
- Exclusões guardam os registros em `trash/` no diretório da biblioteca, para recuperação manual.
- Limpar cache preserva as transcrições, remove cópias de mídia e desativa seu player local. Arquivos originais não são apagados.
- Ao sair, subprocessos são encerrados. Ao reabrir, trabalhos interrompidos voltam à fila e são reprocessados; o download já existente pode ser reutilizado.

## Desenvolvimento
Pré-requisitos: macOS 27+ Apple Silicon (esta compilação), Xcode Command Line Tools, Rust e Node.js.

```sh
npm ci
# Se resources/ não estiver presente no pacote de código:
python3 scripts/bootstrap.py
npm run tauri -- dev
npm test
cd src-tauri && cargo test --bin transcript-desktop
```

```sh
npm run tauri -- build --bundles app
```

## Arquitetura
- `src/views`: telas e comportamento visual.
- `src/api.ts`: fronteira Tauri; nenhuma chamada de processo na interface.
- `src/types.ts`: modelos e funções puras de domínio.
- `src/export.ts`: TXT/MD e PDF paginado com fonte incorporada.
- `src-tauri/src/model.rs`: validação das fontes e modelos persistidos.
- `store.rs`: biblioteca persistida por gravação atômica e estado da fila.
- `process.rs`: processos sem shell, drenagem simultânea de stdout/stderr, cancelamento e encerramento.
- `resolver.rs` e `resources/resolve-media.mjs`: descoberta de mídia em páginas sem executar scripts externos.
- `pipeline.rs`: metadados, download, extração em janelas de dez minutos e reconhecimento.
- `main.rs`: comandos de aplicação e inicialização.
- `src-tauri/examples/verify.rs`: verificação real da pipeline, isolada da biblioteca do app.

Não concatenar entradas do usuário em comandos shell. A execução usa argumentos separados. Não dar acesso geral ao sistema de arquivos no frontend. As exportações usam a seleção nativa do usuário; o player acessa apenas dados/cache do app.

## Verificação realizada
Os quatro casos fornecidos pelo usuário passaram pela pipeline inteira: arquivo local de 102s, Instagram de 94s, TikTok de 102s e YouTube de 7161s. O teste longo gerou 1513 segmentos com Whisper Base; após a troca para Small, os casos local e Instagram foram repetidos com sucesso, e o YouTube de 7161s foi concluído no app instalado com 1573 segmentos. Há testes para validação de host, colagem de links, duração acima de uma hora, texto com acentos e PDF real multipágina.

## Assets
`public/brand/wordmark.png` é a origem do lettering, convertido em curvas em `wordmark.svg` (não contém fonte/texto). O ícone macOS possui masters PNG e SVG. `public/icons` contém os 23 pares PNG/SVG. Consulte DESIGN.md para decisões visuais e referências.

## Componentes de terceiros
Whisper.cpp e modelo: https://github.com/ggml-org/whisper.cpp (MIT). yt-dlp: https://github.com/yt-dlp/yt-dlp (Unlicense; binário inclui componentes de terceiros). FFmpeg e dependências: https://ffmpeg.org/legal.html (build Homebrew, inclui componentes GPL). Node.js: https://github.com/nodejs/node/blob/main/LICENSE. Noto Sans: SIL Open Font License, https://github.com/notofonts/noto-fonts. Os binários incluídos destinam-se ao Mac de desenvolvimento; para distribuir a outros Macs, construa e valide contra o sistema mínimo desejado e use assinatura/notarização próprias.

## Atualização 1.1
Aceita links HTTP/HTTPS de páginas e mídia direta, preservando parâmetros de URLs assinadas. Overscroll desativado nas áreas roláveis. O exemplo Canal Sem Aparecer passou pelo download e transcrição completos tanto pela página quanto pelo stream HLS direto: 738 segundos e 284 segmentos em cada teste. Cinco testes do resolvedor cobrem URLs relativas, parâmetros, iframes, fallback e recusa de DRM; os seis testes de domínio/exportação e o teste Rust passaram.
