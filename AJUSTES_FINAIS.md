# Ajustes finais — E2 → E3

## Funcionalidade

| # | Ajuste | Motivo |
|---|---|---|
| 1 | Escala **px/cm informada pelo usuário** em cada análise (campo no frontend + `pixels_por_cm` no `POST /analisar`), no lugar do valor fixo 42 | a conversão para mm depende da distância da câmera; um valor fixo dava mm sem significado |
| 2 | **Calibração na própria imagem**: dois cliques sobre um objeto de tamanho conhecido + distância real → px/cm calculado nos pixels originais | o usuário não precisa saber o px/cm de antemão |
| 3 | Diâmetros devolvidos **em px e em mm**, com a escala registrada na resposta, no CSV e no histórico | o valor em px não depende da calibração e permite comparação relativa |
| 4 | Confiança do modelo por cacho na tabela e no CSV | ajuda o usuário a desconfiar de detecções fracas |
| 5 | Latência por etapa exibida em cada resultado | transparência de custo/tempo |
| 6 | Removido o **modo demonstração com dados aleatórios** do frontend | resultados simulados podiam ser confundidos com resultados reais |
| 7 | Aba "Galeria" substituída por **"Histórico" só com métricas**, com download do CSV e opção de apagar o lote | coerente com a decisão de não guardar imagens |

## Privacidade e armazenamento

| # | Ajuste | Motivo |
|---|---|---|
| 8 | **Imagens e CSVs não são mais gravados no servidor** (removidas as pastas `outputs/`, o `StaticFiles` e as rotas `/download/*` e `/csv/*`) | pedido da equipe; evita guardar dados desnecessários |
| 9 | CSV gerado no navegador a partir do JSON | o servidor não precisa guardar arquivos |
| 10 | Chave "Guardar métricas no histórico" por lote e `SALVAR_HISTORICO` global | o usuário decide se algo fica registrado |
| 11 | CORS restrito a origens configuradas (`CORS_ORIGINS`) em vez de `*` | segurança |
| 12 | Limites de entrada: 20 arquivos por lote, 15 MB por arquivo, tipo `image/*`, escala entre 0 e 10 000 | robustez contra entradas inválidas |

## Integração e desempenho

| # | Ajuste | Motivo |
|---|---|---|
| 13 | Lógica de visão separada em `pipeline.py`, usada pela API **e** pela avaliação | o que é avaliado é exatamente o que roda no protótipo |
| 14 | `retina_masks=True` na inferência | antes a máscara era redimensionada da saída do letterbox para a imagem, podendo ficar deslocada; agora sai na resolução original, igual à avaliação da E2 |
| 15 | `conf` padrão de 0,20 para **0,25** | mesmo limiar da avaliação da E2/E3 |
| 16 | Renderização com OpenCV em vez de Matplotlib (≈ 38 ms por imagem) e saída JPEG ≤ 1600 px | menor latência e resposta menor |
| 17 | *Lock* em volta do predictor e endpoints síncronos (thread pool do FastAPI) | o predictor do Ultralytics não é thread-safe |
| 18 | SQLite como banco padrão (MySQL opcional) | roda sem instalar servidor de banco nem configurar senha |
| 19 | Pacote com `__init__.py` e comando único `uvicorn smartvine_backend.main:app` | os imports `smartvine_backend.*` falhavam quando rodados de dentro da pasta |
| 20 | Frontend: componentes shadcn que faltavam no zip (`card`, `badge`, `alert`, `progress`...), SWR para status/histórico, URL da API por `NEXT_PUBLIC_API_URL`, checagem de tipos ativada no build | o projeto web não compilava sem `components/ui` |
| 21 | `testar_visao.py` substituído por `scripts/cliente_cli.py` (formato novo da resposta, escala, medição de latência, nada gravado por padrão) | o script antigo lia chaves que não existiam mais na resposta |

## App Android (APK)

| # | Ajuste | Motivo |
|---|---|---|
| 28 | App Android offline em `apk/` (Capacitor 8): `best.onnx` via ONNX Runtime Web e bagas via `opencv.js`, com os mesmos parâmetros do `pipeline.py` | uso no campo, sem internet e sem servidor |
| 29 | APK de debug gerado e versionado em `apk/dist-apk/SmartVine-debug.apk` (SHA-256 no README §9.6) | permite instalar direto no celular para a avaliação |
| 30 | Câmera/galeria, salvar em `Documentos/SmartVine` e compartilhar CSV e imagens; histórico local (IndexedDB) | substitui arrastar/soltar e downloads do navegador no celular |
| 31 | Créditos e licenças (WGISD CC BY-NC 4.0, Ultralytics AGPL-3.0) e versão do app na aba "Como funciona" | o web tinha esses créditos no rodapé e o app não |

## Acessibilidade

| # | Ajuste |
|---|---|
| 22 | Área de upload acessível por teclado (Enter/Espaço), rótulos nos campos, `aria-label` nos botões só com ícone, tabelas com `caption` e `scope` |
| 23 | Zoom da imagem em `Dialog` acessível (fecha com Esc e devolve o foco) |

## Avaliação

| # | Ajuste |
|---|---|
| 24 | Baselines B0/B1 e modelo adaptado reexecutados com o `best.onnx` do protótipo (`resultados/comparacao_baseline/`) |
| 25 | Nova métrica de **precisão de localização das bagas** com os pontos de centro do WGISD (`contrib/berries`) |
| 26 | Latência por etapa (média, p50, p95) no conjunto de teste e latência ponta a ponta via HTTP |
| 27 | Exemplos automáticos de sucesso e falha (2 maiores e 2 menores F1 de máscara) |

## Revisão técnica

Resposta completa em [`REVISAO_TECNICA.md`](REVISAO_TECNICA.md); medições no notebook [`notebooks/SmartVine_E3_revisao.ipynb`](notebooks/SmartVine_E3_revisao.ipynb).

| # | Ajuste | Motivo |
|---|---|---|
| 32 | Escala por **marcador ArUco** (`pipeline.escala_por_aruco`, campo `lado_aruco_mm` na API) e marcador para imprimir | sem referência, o px muda com a distância e não serve para acompanhar o calibre |
| 33 | **Faixa de raios do Hough por domínio** convertida pela escala (`parametros_por_escala`, campo `dominio`) | bagas de uva de mesa são bem maiores que as de vinho |
| 34 | **Suporte de borda** por baga e filtro opcional (`min_suporte_borda`), `Suporte_Borda_Medio` por cacho | tratar as bagas parcialmente ocultas, que enviesam o diâmetro para baixo |
| 35 | **Calibre × alvo** da variedade (`calibre_alvo_min_mm`/`calibre_alvo_max_mm` → `Situacao_Calibre`) | ligar a saída à decisão do produtor |
| 36 | Avaliação com **IoU de 0,3 a 0,8** e **por câmera** (DSLR × smartphone) | comparação direta com Santos et al. (2020) e com o uso previsto |
| 37 | Verificação de **vazamento** entre as partições de cachos e de bagas (nenhum encontrado) | garantir que nenhum parâmetro foi ajustado com imagens do teste |
| 38 | Medição do efeito de rodar o Hough em **640 px** × resolução original | confirmar que o protótipo mede na resolução certa |
| 39 | Validação com paquímetro e entrevista com o produtor **declaradas fora do escopo** (README §11, itens 1 e 9) | o diâmetro é a saída principal e o WGISD não tem diâmetro anotado; a limitação precisa ficar explícita |
| 40 | Novos baselines, 5 sementes e IC95% **declarados fora do escopo** (README §11, item 14) | exigem GPU e não foram rodados; nenhum número foi publicado sem execução |
| 41 | Roteiro do teste com usuário com quantidade de pessoas, metas e privacidade; **o teste em si ficou fora do escopo** por tempo (README §8) | detalhar o teste pedido na revisão sem apresentar resultado inexistente |
| 42 | Painel **"Opções de medição"** na web e no app: ArUco, faixa de bagas por domínio, filtro de bagas ocultas e calibre-alvo; escala e origem por foto; coluna de calibre e contagem no alvo | os ajustes 32–35 existiam só na API |
| 43 | Porte das opções para o **APK** (OpenCV.js, inclusive `aruco`), **18 de 18 casos idênticos** à API; APK 1.1 (código 2) recompilado | manter a paridade entre API e app offline |
| 44 | CSV com `Origem_Escala`, `Suporte_Borda_Medio` e `Situacao_Calibre` (API, web e app) | rastrear de onde veio a escala de cada linha |
| 45 | **95%** conferido nos microdados do Comex Stat: PE + BA = 98,0% (2024) e 97,6% (2025) das **exportações** de uva fresca | a revisão pediu a fonte exata; o número é de exportação, não de produção |
| 46 | **Referências completas** em ABNT: autores e DOI de Li et al. (2026), relatório CSU 1501 (Schmidtke, 2018) com link, Ariza-Sentís confirmado e descrição do WineOz corrigida | a revisão pediu referências completas |
| 47 | **Limpeza da versão de entrega:** removidos o notebook e o script de treino não executados, os arquivos de trabalho futuro (`validacao_campo/`), o formulário de feedback vazio, um script de envio do APK a armazenamento externo, a biblioteca de analytics, componentes e imagens sem uso e 41 dependências não importadas da web | a entrega fica só com o que foi executado e medido; web e APK continuam compilando sem erros |
| 48 | **README cumulativo:** o material da E2 (notebook de treino, `data/`, `src/`, `weights/`, `requirements.txt`, resultados do treino e dos baselines) foi copiado para `entrega_e3/`, e o README passou a trazer as seções da E2 (Parte 1) antes das da E3, com a situação de cada limitação da E2. Os scripts de avaliação usam o `src/` local | a E3 fica completa sozinha, sem depender da pasta da E2 |

Os valores padrão continuam os da E3: sem as opções novas, API, web e app devolvem exatamente o mesmo resultado da E3. A proposta (E1) não foi reeditada; as correções valem a partir da E3.

## E4 — entrega final

| # | Ajuste | Motivo |
|---|---|---|
| 49 | **Relatório técnico** único (`RELATORIO_TECNICO.md`), com contexto, fundamentação, experimentos, falhas, demonstração, limitações, custo, cuidados e referências | a E4 pede um relatório técnico, não só o README |
| 50 | **Slides** (`slides/SmartVine_E4_apresentacao.pdf`, 16 slides) com os números de `resultados/` | os números dos slides ficam iguais aos dos arquivos de resultado |
| 51 | **Caso de demonstração** salvo em `resultados/demonstracao/` e roteiro em `apresentacao/` | conferir ao vivo e ter plano B se a rede falhar |
| 52 | **Guia de defesa e contribuições** (`apresentacao/`) | a E4 avalia a defesa técnica e a contribuição de cada integrante |
| 53 | README cumulativo com a Parte 4 e caminhos de `entrega_e3/` atualizados para `entrega_e4/` | a pasta da E4 fica completa sozinha |

Na E4 não houve mudança de código, modelo ou parâmetros: o pipeline foi executado de novo nesta pasta e `CDY_2054` continua com 14 cachos, 12 medidos e 51 bagas.
