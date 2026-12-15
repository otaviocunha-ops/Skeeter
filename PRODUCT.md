# Skeeter

Aplicativo macOS Tauri 2 para transformar vídeos em transcrições completas, localmente.

## Público e tarefa
Criador de conteúdo que importa vários links ou arquivos, acompanha a fila, consulta roteiros e exporta documentos. Interface em português brasileiro.

## Requisitos confirmados
- YouTube (inclusive Shorts e transmissões encerradas), Instagram, TikTok e arquivos locais.
- Fila persistente, identificação de fonte/título, progresso, cancelamento e nova tentativa.
- Biblioteca com grade/lista, busca, seleção em massa, exclusão e exportação.
- Detalhes com título, descrição, fonte, player e texto sincronizado por marcas de tempo.
- TXT, Markdown e PDF; formato selecionado antes de exportar.
- Cache com tamanho e limpeza; temas claro, escuro e sistema.
- Reconhecimento local Whisper Small; downloads via yt-dlp. Nenhuma chave de API.

## Restrições
Não promete acesso a vídeos privados, removidos, geobloqueados, com DRM, login obrigatório ou transmissões ainda ao vivo. O app mostra erros reais e permite tentar novamente. Sem limite artificial de duração; recursos físicos do Mac continuam sendo o limite.
