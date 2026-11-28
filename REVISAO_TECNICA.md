# Resposta à revisão técnica — E3

Este documento responde, item por item, à revisão técnica do projeto. Para cada ponto há a **situação** e **onde** a mudança está:

- **feito**: implementado e medido nesta entrega;
- **corrigido na E3**: a afirmação foi corrigida neste documento e no README. **A proposta (E1) não será reeditada**; para fins de avaliação, vale o texto da E3;
- **fora do escopo**: não será feito nesta entrega; a limitação está declarada no README.

**Paridade API × app × web:** API, interface web e APK usam o mesmo pipeline e dão os mesmos números com as mesmas opções. O teste comparou o módulo de bagas do APK (OpenCV.js) com o da API (OpenCV/Python) em 6 cachos de `CDY_2054` × 3 configurações (padrão, suporte ≥ 0,6 e faixa de vinho): **18 de 18 casos idênticos**, inclusive o suporte de borda de cada baga. O ArUco também deu o mesmo resultado nas duas versões (41,667 px/cm).

Todas as medições desta revisão saem do notebook [`notebooks/SmartVine_E3_revisao.ipynb`](notebooks/SmartVine_E3_revisao.ipynb), que usa o mesmo `pipeline.py` da API e do APK. Os arquivos gerados ficam em [`resultados/revisao/`](resultados/revisao/). Ambiente da execução: CPU com 4 vCPU, Python 3.13, Ultralytics 8.4.220, ONNX Runtime 1.32, OpenCV 4.13, WGISD no commit `6910edc`.

**Compatibilidade com a E3:** com os valores padrão, o pipeline alterado dá os mesmos números da E3. Em `CDY_2054`, são 14 cachos, 12 medidos e 51 bagas. O F1 de máscara é 0,788 e o de caixa, 0,764, ambos com IoU 0,5.

---

## 1. Problema e evidências

| # | Item | Situação |
|---|---|---|
| 1.1 | "30% de margem de erro" não é do anel | **corrigido na E3** (abaixo) |
| 1.2 | Fonte dos "95% da uva de mesa do Brasil" | **corrigido na E3**: conferido nos dados oficiais (abaixo) |
| 1.3 | Entrevista com o produtor | **fora do escopo** desta entrega (README §11, item 9) |
| 1.4 | Afirmação sobre a Agrivale | **corrigido na E3** (abaixo) |

**1.1, texto que vale na E3** (substitui o §1, a tabela do §1.3 e a citação do §1.4 da E1):

> Segundo a *Folha de Pernambuco*, a estimativa de colheita feita a partir da medição da baga tem cerca de **70% de assertividade**. Esse percentual se refere à previsão do volume de colheita, não ao erro do anel de medição.

**1.2, conferência dos 95%.** O número é das **exportações**, não da produção. Conferimos nos microdados oficiais da balança comercial (Comex Stat/MDIC, NCM 0806.10.00, "uvas frescas", por UF de produção):

| Ano | Exportado (t) | PE + BA (peso) | PE + BA (US$ FOB) |
|---|---|---|---|
| 2024 | 58.858 | **98,0%** (PE 68,6%, BA 29,4%) | 97,7% |
| 2025 | 62.167 | **97,6%** (PE 68,5%, BA 29,1%) | 97,4% |

Os dados completos estão em [`resultados/revisao/exportacoes_uva_fresca_por_uf.csv`](resultados/revisao/exportacoes_uva_fresca_por_uf.csv). A balança comercial informa o estado, não o polo; considerar que PE + BA corresponde ao Vale do São Francisco é uma aproximação, porque praticamente toda a uva exportada por esses estados sai do polo Petrolina–Juazeiro. A Embrapa Semiárido usa "cerca de 95%" há anos, e os dados atuais indicam um valor um pouco maior. **Texto que vale na E3:**

> O polo Petrolina (PE)–Juazeiro (BA), no Submédio do Vale do São Francisco, responde por quase todas as exportações brasileiras de uva fresca: Pernambuco e Bahia somaram **98,0% do volume exportado em 2024 e 97,6% em 2025** (Comex Stat/MDIC, NCM 0806.10.00). O número se refere às exportações, e não à produção nacional de uva de mesa.

**1.4, texto que vale na E3** (substitui o §3.3 da E1):

> Não encontramos descrição pública de um produto de medição de bagas por foto em uso no Vale do São Francisco. Há, porém, um sinal de que isso já acontece: um perfil profissional de uma supervisora agrícola em Petrolina cita, entre 2024 e 2025, o "acompanhamento das medições de diâmetro de baga por meio de aplicativo com IA que utiliza fotos", sem identificar a empresa. Por isso não afirmamos que a medição por foto é inédita na região.

---

## 2. Inovação e trabalhos relacionados

| # | Item | Situação |
|---|---|---|
| 2.1 | Reformular a inovação do §3.3 | **corrigido na E3** (abaixo) |
| 2.2 | Seção de Trabalhos Relacionados com tabela comparativa | **feito**: README §12 e abaixo |

**2.1, inovação que vale na E3:**

> Medir bagas por foto não é novo. O app WineOz SmartGrape (Schmidtke, 2018) já usava a transformada de Hough, Roscher et al. (2014) usaram detecção de estruturas circulares, e Li et al. (2026) usaram YOLOv8 com uma régua de 1 cm. A contribuição do SmartVine é a **combinação** de três coisas: (i) segmentação de instância do cacho (YOLOv8n-seg); (ii) medição das bagas **dentro da máscara** de cada cacho, com escala por marcador ArUco no plano do cacho; e (iii) aplicação para o **pequeno produtor de uva de mesa do Nordeste**, inclusive offline, no celular.

### Trabalhos relacionados

| Trabalho | Método | Sensor | Referência de escala | Erro (mm) | Tipo de uva |
|---|---|---|---|---|---|
| WineOz SmartGrape (Schmidtke, 2018; projeto Wine Australia CSU 1501) | 5 etapas: sonda de referência, tons de cinza, equalização, Hough circular e SVM para filtrar | smartphone Android | sonda de 0,8 cm inserida no cacho | sem erro em mm publicado; em 2018 o volume teve **baixa correlação** com o Dyostem, e o relatório atribui parte do erro à sonda pequena | vinho |
| Roscher et al. (2014) | detecção de estruturas circulares + *conditional random fields* | câmera RGB | objeto de referência na imagem | correlação de 0,88 com a medida manual (sem MAE em mm) | vinho |
| Li et al. (2026), *The Horticulture Journal* | YOLOv8s (caixa da baga) + suavização monotônica | câmera de mão | régua de 1 cm na imagem | **MAE 0,8 mm**, RMSE 0,9 mm, viés +0,7 mm, MAPE 7,2%, R² = 0,97 (n = 89 bagas **destacadas, em fundo branco**); no campo, só tendência relativa | vinho |
| Santos et al. (2020), artigo-base do WGISD | Mask R-CNN (cachos) + associação 3D | DSLR + smartphone | — (não mede bagas) | — | vinho |
| Khoroshevsky et al. (2021) / Deng et al. (2020) | contagem de bagas por pontos | WGISD | — | — (contagem, não diâmetro) | vinho |
| **SmartVine (este projeto)** | YOLOv8n-seg (cacho) + CLAHE/Hough dentro da máscara | smartphone (app offline) ou web | **marcador ArUco** no plano do cacho (ou calibração por 2 pontos) | **não medido** (sem coleta com paquímetro); localização de bagas 96,4% no WGISD; escala ArUco com 0,8% de erro no teste sintético | **mesa** (alvo); avaliado em vinho (WGISD) |

---

## 3. Dados

| # | Item | Situação | Onde / resultado |
|---|---|---|---|
| 3.1 | WGISD não é "o mesmo tipo de captura" (espaldeira × latada) | **corrigido na E3** (texto) | README §11, risco 9 |
| 3.2 | Duas câmeras, com resultados separados para o smartphone | **feito** | notebook §3–5; tabela abaixo |
| 3.3 | Vazamento entre as partições de bagas | **feito**: **nenhum vazamento** | notebook §2; `particoes_intersecoes.csv` |
| 3.4 | Anotações de Deng et al. (187.374 bagas) e citações | **feito**: já eram usadas na avaliação e agora estão citadas | README §7.3 e Referências |
| 3.5 | O WGISD não tem diâmetro anotado | **feito** (texto) | README §7.3 e §11 |

**3.1, texto que vale na E3** (substitui o §5.1 da E1):

> O WGISD é de **uva de vinho conduzida em espaldeira**, fotografada de lado a 1–2 m. A uva de mesa no Nordeste costuma ser conduzida em **latada**, com cachos maiores e fotografados de baixo. Essa diferença de domínio é o **risco central** do projeto: o modelo de cachos e a faixa de raios do Hough foram ajustados em outro tipo de cena, e esta entrega não inclui fotos nem medidas de um parreiral de uva de mesa. Para reduzir parte do risco, a faixa de raios pode ser trocada para "uva de mesa" (10–30 mm) na API, na web e no app.

**3.2, câmeras.** O WGISD usou uma Canon EOS REBEL T3i (DSLR, 240 imagens, 2048×1365) e um Motorola Z2 Play (smartphone, 60 imagens, 2048×1536, sem Syrah). No teste, são 49 DSLR + 9 smartphone em `test` e 23 + 4 em `test_masked`.

| IoU 0,5 | Todas | DSLR | Smartphone |
|---|---|---|---|
| F1 de máscara (`test_masked`) | 0,788 (27 img) | 0,789 (23) | 0,778 (4) |
| F1 de caixa (`test`) | 0,764 (58) | 0,762 (49) | 0,773 (9) |
| Precisão de localização das bagas | 0,964 | 0,964 | 0,959 |

Com só 4 e 9 imagens de smartphone, a diferença entre as câmeras não é conclusiva.

**3.3, vazamento.** As 7.349 bagas de Khoroshevsky et al. estão em 62 imagens de treino, 24 de validação e 25 de teste. Todas as 62 + 24 são de `train.txt`, e as 25 de `test_berries` são de `test.txt`. Nenhuma interseção crítica é diferente de zero: `test ∩ train_berries`, `test ∩ val_berries`, `test_masked ∩ train_berries`, `train ∩ test_berries`, `train ∩ test` e `train_masked ∩ test_masked`. Os parâmetros do Hough da E2/E3 não foram ajustados com imagens de teste. A lista de imagens que **podem** ser usadas para ajustar o Hough está em `resultados/revisao/imagens_permitidas_ajuste_hough.txt`.

---

## 4. Medição do diâmetro (ponto mais crítico)

| # | Item | Situação | Onde |
|---|---|---|---|
| 4.1 | Validação com paquímetro (MAE, MAPE, Bland-Altman) | **fora do escopo**: a coleta não será feita. A limitação está declarada abaixo e no README | trabalho futuro |
| 4.2 | Módulo geométrico na resolução original | **feito** (já era assim; agora está medido) | notebook §5 |
| 4.3 | Referência padronizada (ArUco) e fim do modo relativo como proposta principal | **feito** na API, na web e no app | `pipeline.escala_por_aruco` / `escalaPorAruco`; opção "Escala por marcador ArUco" |
| 4.4 | Bagas parcialmente ocultas | **feito**: filtro opcional e contagem informada (API, web e app) | `min_suporte_borda`, `Suporte_Borda_Medio`, `Qtd_Bagas` |
| 4.5 | Faixa de raios do Hough por domínio | **feito**: opcional (API, web e app) | `parametros_por_escala` / `parametrosPorEscala`; opção "Faixa de tamanho das bagas" |

**4.1, o que vale sem o paquímetro.** Sem a coleta, o diâmetro em mm **não tem validação física** nesta entrega. O que está medido é:

- a **localização** das bagas: 96,4% dos círculos caem sobre uma baga anotada no WGISD;
- a **escala** por ArUco: 0,8% de erro no teste sintético (41,67 px/cm estimados para 42 px/cm reais);
- a **reprodutibilidade**: API, web e app dão os mesmos números.

Não medimos o erro do diâmetro em si: o raio do Hough contra a borda real da baga, a oclusão e a perspectiva. O único número externo comparável é o de Li et al. (2026), com MAE de 0,8 mm. Ele foi obtido com bagas destacadas em fundo branco, e por isso **não serve como estimativa** do erro do SmartVine no campo. Os mm devem ser lidos como **estimativa não validada**, e a comparação com o calibre-alvo como **indicativa**.

**4.2, resolução.** A E3 já media na resolução original: as imagens do WGISD têm 2048 px de largura, e a inferência usa `retina_masks=True`, que devolve a máscara já no tamanho original. O notebook compara com o Hough rodando na imagem reduzida para 640 px:

| Configuração (58 imagens de teste) | Bagas medidas | Precisão de localização | Diâmetro médio (px, na escala original) |
|---|---|---|---|
| **E3: resolução original, raio 6–32 px** | **3.648** | **0,964** | 34,6 ± 11,1 |
| Mesma regra em 640 px | 7 | 1,000 | 45,7 ± 5,3 |
| Suporte de borda ≥ 0,6 | 3.633 | 0,963 | 34,5 ± 11,0 |
| Faixa por escala (vinho, 6–18 mm a 42 px/cm → raio 12–38 px) | 3.115 | 0,973 | 42,6 ± 13,5 |
| Faixa por escala + suporte ≥ 0,6 | 3.084 | 0,974 | 42,5 ± 13,5 |

- Em 640 px, o Hough praticamente para de achar bagas: 7 em 58 imagens. Isso confirma que medir na resolução original é necessário.
- A faixa de raios por domínio descarta círculos pequenos demais para uma baga real. A precisão sobe de 0,964 para 0,973, e o diâmetro médio sobe de 34,6 para 42,6 px. Isso indica que a faixa fixa de 6–32 px incluía círculos pequenos, que puxavam a média para baixo. Ela fica **opcional** (`dominio` na API e "Faixa de tamanho das bagas" na web e no app), e o padrão continua sendo o da E3 para não mudar os números já entregues.
- O filtro de **suporte de borda** removeu só 0,4% das bagas, porque o Hough já escolhe círculos com borda forte (suporte médio de 0,83). Ele **não resolve sozinho** o viés das bagas ocultas. O filtro fica disponível, e a mitigação principal continua sendo: medir só bagas longe da borda da máscara (regra da E3), manter no máximo 20% de sobreposição entre círculos e **informar quantas bagas entraram na medida** (`Qtd_Bagas`). O tamanho desse viés só poderia ser medido com o paquímetro, que fica fora do escopo (4.1).

**4.3, ArUco.** `pipeline.escala_por_aruco` detecta um marcador `DICT_4X4_50` de lado conhecido e calcula px/cm na própria foto. No teste sintético do notebook (marcador de 30 mm colado a 42 px/cm), a escala estimada foi **41,67 px/cm**, um erro de 0,8% que vem só do arredondamento do lado para 125 px. O marcador para imprimir está em `resultados/revisao/marcador_aruco_id0_imprimir_30mm.png`. Com isso, o diâmetro em px deixa de ser apresentado como modo "relativo" de uso: a proposta principal é **mm com ArUco**.

Na **web** e no **app**, a opção "Escala por marcador ArUco" vem ligada (lado de 30 mm). Quando o marcador é encontrado, a escala de cada foto é medida nela mesma. Quando não é, vale o px/cm informado ou calibrado por 2 pontos. Cada resultado mostra a escala usada e a sua origem, e o CSV ganhou a coluna `Origem_Escala`. No app, a detecção roda no aparelho com o módulo `aruco` do OpenCV.js 4.10 e funciona sem internet.

---

## 5. Baselines e avaliação

| # | Item | Situação | Onde |
|---|---|---|---|
| 5.1 | Substituir o B0 (COCO sem a classe uva) | **fora do escopo** (exige treinos em GPU) | README §11, item 14 |
| 5.2 | Comparação direta com o artigo (P/R/F1 com IoU 0,3–0,8; treino final nas 110 imagens) | **feito** para o modelo atual; o treino nas 110 imagens ficou **fora do escopo** | notebook §4 |
| 5.3 | IC95% com t (t₄ = 2,776); validação cruzada em 5 folds | **fora do escopo** (depende dos treinos do item 5.1) | README §11, item 14 |
| 5.4 | Conferir os números do modelo | **feito** | abaixo |

**5.2, P/R/F1 do modelo do protótipo em `test_masked` (máscara, 27 imagens):**

| IoU | 0,3 | 0,4 | 0,5 | 0,6 | 0,7 | 0,8 |
|---|---|---|---|---|---|---|
| P | 0,847 | 0,842 | 0,767 | 0,686 | 0,605 | 0,395 |
| R | 0,892 | 0,887 | 0,809 | 0,723 | 0,637 | 0,417 |
| **F1** | **0,869** | **0,864** | **0,788** | **0,704** | **0,621** | **0,406** |

Para a comparação ficar direta, coloquem esta tabela ao lado da tabela do Mask R-CNN no artigo de Santos et al. (2020). Uma ressalva: o modelo atual foi treinado nas 242 imagens de `train.txt`, com rótulos de cacho, e não só nas 110 de `train_masked`. O treino nas 110, com a época escolhida por validação cruzada, ficou fora do escopo desta entrega.

**5.4, números do modelo.** Na tabela oficial da Ultralytics (COCO, 640 px), o YOLOv8n-seg tem **3,4 M parâmetros e 12,6 GFLOPs**. Os 3,26 M e 11,3 GFLOPs da E2 são do modelo **fundido e com 1 classe**, e o README agora informa os dois. Os ≈ 44 M parâmetros correspondem ao Mask R-CNN **R50-FPN**. Santos et al. (2020) compararam ResNet-50 e ResNet-101 na implementação da Matterport e obtiveram os melhores resultados com o **ResNet-101** (R101-FPN, ≈ 63 M parâmetros). Ao comparar com o artigo, o número correto é ≈ 63 M.

---

## 6. Aplicação e uso

| # | Item | Situação | Onde |
|---|---|---|---|
| 6.1 | Conectividade no campo | **feito** (já existia): app Android **offline** | `apk/`, README §5.4 |
| 6.2 | Ligar a saída à decisão (calibre × alvo) | **feito** na API, na web e no app | `calibre_alvo_min_mm`/`calibre_alvo_max_mm` → `Situacao_Calibre` por cacho; opção "Comparar com calibre-alvo" |
| 6.3 | Detalhar o teste com o usuário | **não realizado**: ficou **fora do escopo** por tempo | README §8 e §11, item 13 |

**6.2.** Na web e no app, a opção "Comparar com calibre-alvo" (desligada por padrão) marca cada cacho como abaixo, dentro ou acima do alvo. O resumo do lote mostra quantos cachos estão dentro do alvo. O valor inicial de 18–22 mm (BRS Vitória) é **apenas uma referência editável**. Como não houve entrevista com o produtor nem validação com paquímetro, a interface diz que o alvo deve ser ajustado pelo produtor, e a comparação deve ser lida como indicativa (4.1).

---

## 7. Documentação

| # | Item | Situação |
|---|---|---|
| 7.1 | Referências completas (Ammoniaci, Ariza-Sentís e novas) | **feito**: todas completas, abaixo e no README |

### Referências (ABNT)

AMMONIACI, M.; KARTSIOTIS, S.-P.; PERRIA, R.; STORCHI, P. State of the art of monitoring technologies and data processing for precision viticulture. **Agriculture**, v. 11, n. 3, 201, 2021. DOI: https://doi.org/10.3390/agriculture11030201.

ARIZA-SENTÍS, M.; BAJA, H.; VÉLEZ, S.; VALENTE, J. Object detection and tracking on UAV RGB videos for early extraction of grape phenotypic traits. **Computers and Electronics in Agriculture**, v. 211, 108051, ago. 2023. DOI: https://doi.org/10.1016/j.compag.2023.108051.

BRASIL. Ministério do Desenvolvimento, Indústria, Comércio e Serviços. **Comex Stat**: exportações por NCM e UF do produto, NCM 0806.10.00 (uvas frescas), 2024–2025. Brasília: MDIC, 2026. Disponível em: https://comexstat.mdic.gov.br. Microdados: https://balanca.economia.gov.br/balanca/bd/comexstat-bd/ncm/. Acesso em: 28 nov. 2026.

DENG, G.; GENG, T.; HE, C.; WANG, X.; HE, B.; DUAN, L. TSGYE: two-stage grape yield estimation. In: INTERNATIONAL CONFERENCE ON NEURAL INFORMATION PROCESSING (ICONIP), 27., 2020. **Proceedings** [...]. Cham: Springer, 2020. p. 580–588. DOI: https://doi.org/10.1007/978-3-030-63820-7_66.

GARRIDO-JURADO, S.; MUÑOZ-SALINAS, R.; MADRID-CUEVAS, F. J.; MARÍN-JIMÉNEZ, M. J. Automatic generation and detection of highly reliable fiducial markers under occlusion. **Pattern Recognition**, v. 47, n. 6, p. 2280–2292, 2014. DOI: https://doi.org/10.1016/j.patcog.2014.01.005.

JOCHER, G.; CHAURASIA, A.; QIU, J. **Ultralytics YOLOv8**. Versão 8.0.0. 2023. Licença AGPL-3.0. Disponível em: https://github.com/ultralytics/ultralytics.

KHOROSHEVSKY, F.; KHOROSHEVSKY, S.; MARKOVICH, O.; GRANITZ, O.; BAR-HILLEL, A. Phenotyping problems of parts-per-object count. In: COMPUTER VISION – ECCV 2020 WORKSHOPS. **Proceedings** [...]. Cham: Springer, 2021. p. 261–278. DOI: https://doi.org/10.1007/978-3-030-65414-6_19.

LI, J.; SONE, T.; MENG, X.; HIRAYAMA, K.; IKUTA, M.; INOSE, Y.; HOSHINO, Y. Monitoring relative grape berry growth in the field with YOLOv8 and biology-informed smoothing. **The Horticulture Journal**, v. 95, p. 378–388, 2026. DOI: https://doi.org/10.2503/hortj.SZD-110.

ROSCHER, R.; HERZOG, K.; KUNKEL, A.; KICHERER, A.; TÖPFER, R.; FÖRSTNER, W. Automated image analysis framework for high-throughput determination of grapevine berry sizes using conditional random fields. **Computers and Electronics in Agriculture**, v. 100, p. 148–158, 2014. DOI: https://doi.org/10.1016/j.compag.2013.11.008.

SANTOS, T. T.; DE SOUZA, L. L.; DOS SANTOS, A. A.; AVILA, S. Grape detection, segmentation, and tracking using deep neural networks and three-dimensional association. **Computers and Electronics in Agriculture**, v. 170, 105247, 2020. DOI: https://doi.org/10.1016/j.compag.2020.105247.

SANTOS, T. T.; DE SOUZA, L. L.; DOS SANTOS, A. A.; AVILA, S. **Embrapa Wine Grape Instance Segmentation Dataset (WGISD)**. Zenodo, 2019. DOI: https://doi.org/10.5281/zenodo.3361736.

SCHMIDTKE, L. **Developing a phone-based imaging tool to inform on fruit volume and potential optimal harvest time**: final report to Wine Australia, project CSU 1501. Wagga Wagga: National Wine and Grape Industry Centre, Charles Sturt University, jun. 2018. Disponível em: https://www.wineaustralia.com/getmedia/e6bd77f2-8723-4c2f-ab55-c711713298c0/CSU-1501-Final-Report.

> Conferência: os DOIs foram checados no Crossref, e os dados de Li et al. (2026) e do relatório CSU 1501 foram conferidos no texto original. Li et al. (2026) usam bagas destacadas em fundo branco para validar o diâmetro: o MAE de 0,08 cm vem dessa condição de laboratório, não do campo. O relatório CSU 1501 descreve um pipeline de **5 etapas** com sonda de **0,8 cm**, e não "5 faixas de raio", como estava na versão anterior desta tabela.

---

## 8. Escopo final e trabalho futuro

**Fora do escopo desta entrega** (decisão da equipe):

1. **Coleta com paquímetro e entrevista com o produtor.** O diâmetro em mm fica sem validação física (4.1), e o calibre-alvo, sem confirmação.
2. **Revisão da proposta (E1).** A E1 não será reeditada. As correções dos itens 1.1, 1.2, 1.4, 2.1 e 3.1 valem a partir desta E3 e estão neste documento e no README.
3. **Treinos em GPU:** novos baselines, 5 sementes, validação cruzada e IC95% com t (5.1–5.3).
4. **Teste com usuários:** não realizado, por falta de tempo.
