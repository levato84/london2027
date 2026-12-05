# Guia interativo de walking tours — Londres

Pacote reorganizado para upload em lotes de até 10 arquivos. O pacote contém **exatamente 10 arquivos**: este README, o índice, quatro arquivos Markdown e quatro arquivos JSON. Os dez tours estão agrupados em pares de arquivos editoriais e estruturados.

## Conteúdo e agrupamento

- `index.json`: índice geral, ordem cronológica, datas, status e associação de cada tour ao seu grupo.
- `london-tours-01-03.md` / `.json`: East End; Arsenal/Islington; City of London.
- `london-tours-04-06.md` / `.json`: Baker Street/Marylebone; Greenwich; Barts/Charterhouse.
- `london-tours-07-08.md` / `.json`: British Museum; Temple/Fleet Street.
- `london-tours-09-10.md` / `.json`: Chelsea/Stamford Bridge; Battersea.

O Markdown contém introdução, instruções, contexto, observações, narrações e fontes. Cada JSON de grupo contém uma lista `tours`, preservando os objetos completos e seus campos originais.

## Modelo de dados

Cada tour inclui identificador, ordem, título, data, status, início/destino, duração, introdução e paradas. Cada parada contém coordenadas de referência, link de pin do Google Maps, custo e status de pagamento, direções, contexto histórico, narração para áudio e fontes. Não há áudio gerado: `audio_narration` é texto-base para futura gravação.

## Direção visual

Inspirar-se na referência enviada sem copiar identidade, marca ou elementos proprietários: mapa em destaque, linha do percurso, pins numerados e coloridos, cartão contextual da parada e progresso do passeio. Priorizar leitura em celular e uso ao ar livre; títulos com personalidade editorial, instruções com sans-serif legível, botões grandes e contraste forte.

## Cuidados de atualização

Coordenadas são pinos de referência, não levantamento topográfico nem garantia de entrada. Preços e horários podem mudar; confirme antes da viagem. “Pendente” significa proposta ainda não confirmada pelo usuário. Nenhum passeio está marcado como pago. Manchester e Liverpool permanecem suspensos e não fazem parte destes tours.
