# SmartVine — Relatório técnico final (E4)

**Disciplina:** Tópicos Avançados em IA — Projeto Aplicado · **Grupo:** G02
**Integrantes:** Marilio Cavalcanti de Moura · José Antonio
**Versão:** `e4-v1.0` (API 4.0.0, `best.onnx` da E2) · **Data:** 07/12/2026

Este relatório reúne, em um texto só, o que foi construído nas etapas E1 a E3 e consolidado na E4. Os detalhes de execução, os comandos e os arquivos de origem de cada número estão no [`README.md`](README.md); a resposta item a item à revisão técnica está em [`REVISAO_TECNICA.md`](REVISAO_TECNICA.md).

---

## 1. Problema

Na uva de mesa, o diâmetro da baga orienta o raleio, o manejo e a estimativa de colheita. Hoje essa medida é feita à mão, por amostragem: o técnico mede algumas bagas com anel de medição ou paquímetro e extrapola. O processo é lento, varia de quem mede e não deixa registro por cacho. Segundo a *Folha de Pernambuco*, a estimativa de colheita feita a partir dessa medição tem cerca de **70% de assertividade**.

O beneficiário é o pequeno produtor e o técnico de campo da uva de mesa do Vale do São Francisco. Pernambuco e Bahia somaram **98,0%** do peso exportado de uva fresca em 2024 e **97,6%** em 2025 (Comex Stat/MDIC, NCM 0806.10.00). O número é de exportação, não de produção.

**Resultado esperado.** A partir de uma foto do cacho no parreiral, o sistema deve (i) segmentar cada cacho, (ii) medir algumas bagas visíveis dentro de cada cacho e (iii) informar o diâmetro em pixels e, com uma escala, em milímetros, com exportação em CSV. O uso pretendido é **apoio à decisão**: o resultado orienta a amostragem manual, não a substitui.

## 2. Fundamentação

| Elemento | Fonte | Como foi usado |
|---|---|---|
| Artigo-base | Santos et al. (2020): detecção, segmentação e rastreamento de cachos no WGISD com Mask R-CNN | Mesma tarefa (segmentação de instância de cachos), mesmo dataset, mesmas partições e métrica por instância |
| Modelo pré-treinado | YOLOv8n-seg (Jocher; Chaurasia; Qiu, 2023), COCO | Ponto de partida do ajuste; escolhido no lugar do Mask R-CNN por rodar em CPU e no celular (3,4 M parâmetros, 13,4 MB em ONNX) |
| Dados | WGISD (Santos et al., 2019), CC BY-NC 4.0 | 300 imagens, 5 variedades; partições oficiais |
| Pontos de bagas | Deng et al. (2020) / Khoroshevsky et al. (2021) | Só avaliação: medem se os círculos caem sobre bagas reais |
| Medição de bagas | Roscher et al. (2014); relatório CSU 1501 (Schmidtke, 2018) | Detecção de círculos por transformada de Hough, sem treino |
| Escala | Garrido-Jurado et al. (2014) | Marcador ArUco de 30 mm para obter px/cm automaticamente |

**Correspondência método × implementação.** O que foi treinado é o segmentador de cachos. A medição de bagas é geométrica: a máscara do cacho é convertida para cinza, realçada por CLAHE e passada a `cv2.HoughCircles`; os círculos são filtrados por sobreposição (e, opcionalmente, por suporte de borda), e no máximo 5 bagas por cacho são mantidas. A escala transforma px em mm por `mm = px ÷ (px/cm) × 10`. O código está em `backend/smartvine_backend/pipeline.py` e é o mesmo usado pela avaliação, pela API e (em TypeScript) pelo APK.

## 3. Dados e partições

| Partição | Imagens | Instâncias | Uso |
|---|---|---|---|
| `train.txt` | 242 | — | ajuste do modelo |
| `test.txt` | 58 | 850 cachos | avaliação em caixa e contagem |
| `test_masked.txt` | 27 | 408 cachos | avaliação em máscara |
| `b1_ajuste.txt` | 23 (do treino) | — | grade do baseline B1 |

- **Sem vazamento:** nenhuma imagem do teste foi usada no ajuste nem na grade do B1. O notebook da revisão confirma interseções nulas entre as partições de cachos e de bagas.
- **Limpeza:** não foi necessária (300 de 300 imagens e anotações encontradas). Nenhuma anotação nova foi criada pela equipe.
- **Ressalva:** no treino, o `val` do Ultralytics apontou para o próprio teste, apenas para monitorar. Não houve early stopping nem escolha de checkpoint: o `best.pt` é a época 50 (última). Fica registrado como limitação; a correção é uma partição de validação separada (§8).

## 4. Implementação

**Ajuste (FT-0).** Fine-tuning completo do `yolov8n-seg.pt`, 1 classe (`grape_cluster`), 50 épocas, batch 32, `imgsz` 640, `optimizer=auto` (o Ultralytics escolheu AdamW com lr 0,002 e ignorou o `lr0`), weight decay 5×10⁻⁴, warmup de 3 épocas, augmentações padrão (HSV, flip horizontal, escala ±50%, translação 10%, mosaic até a época 40), semente 0, modo determinístico. GPU NVIDIA RTX 4000 Ada, 189 s. Configuração completa em `resultados/treino_ft0/args.yaml`; curvas em `resultados/treino_ft0/results.csv`. Da época 1 à 50, `seg_loss` caiu 65% e `cls_loss`, 81%.

**Protótipo.** Três formas de uso, com o mesmo pipeline:

- **API** (FastAPI, `backend/`): `POST /analisar` recebe até 20 fotos de até 15 MB, a escala em px/cm (ou um marcador ArUco) e devolve a imagem anotada, a tabela por cacho e a latência por etapa. O histórico guarda só números (SQLite); nenhuma imagem ou CSV é gravado.
- **Web** (Next.js, `web/`): envio das fotos, escala digitada ou calibrada com dois cliques sobre uma régua, tabela em px e mm, CSV e histórico.
- **APK** (Capacitor, `apk/`): roda o mesmo modelo (onnxruntime-web) e o mesmo módulo de bagas (opencv.js) no celular, sem internet. Na comparação com a API, **18 de 18 casos idênticos** (6 cachos × 3 configurações).

## 5. Experimentos

**Protocolo.** Todos os métodos são avaliados nas mesmas imagens, com a mesma regra: casamento guloso 1:1 por IoU, ordenado pela confiança, limiar IoU ≥ 0,5, confiança 0,25 e 640 px. Métricas: precisão, revocação e F1 por instância, mAP50 (Ultralytics) e erro absoluto médio de contagem de cachos por imagem.

**Baselines.**

- **B0:** YOLOv8n-seg do COCO sem ajuste, aceitando qualquer classe como cacho. Mede o que o pré-treino sozinho entrega.
- **B1:** regra de cor HSV com 32 combinações de limiares escolhidas em 23 imagens do treino. Mede o que uma solução clássica, sem aprendizado, entrega.

**Resultados (58 imagens de teste).**

| Método | F1 máscara (test_masked) | mAP50 máscara | F1 caixa (test) | Erro de contagem (cachos/img) |
|---|---|---|---|---|
| B0: COCO sem ajuste | 0,043 | 0,117 | 0,032 | 14,33 |
| B1: regra HSV | 0,081 | — | 0,073 | 8,21 |
| **Adaptado (`best.onnx`)** | **0,788** | **0,857** | **0,764** | **2,16** |

O protótipo integrado reproduz exatamente o modelo da E2 (mesmos TP, FP e FN), ou seja, a integração não alterou o modelo.

**Sensibilidade.** F1 de máscara de 0,869 com IoU 0,3 (o limiar do artigo), 0,788 com 0,5 e 0,406 com 0,8: o contorno é aproximado, não exato. DSLR e smartphone ficaram próximos (0,789 × 0,778), mas há só 4 imagens de smartphone no `test_masked`, então a diferença não é conclusiva. O Mask R-CNN de Santos et al. chega a cerca de 0,91 com protocolo diferente; **não superamos o artigo**.

**Bagas.** Dos 3.648 círculos medidos nas 58 imagens, **3.515 (96,4%)** estão sobre uma baga anotada. Com a faixa de vinho (6–18 mm), 97,3% de 3.115 bagas. Medindo em 640 px em vez da resolução original, a regra encontra só 7 bagas, o que justifica medir na imagem original. **Essa métrica avalia localização, não diâmetro**: o WGISD não tem diâmetro anotado.

**Escala.** Num teste sintético com o marcador ArUco a 42 px/cm, a escala estimada foi 41,67 px/cm (−0,8%). Não houve teste com marcador físico no campo.

**Latência e custo de operação** (CPU com 2 vCPU, sem GPU): inferência de 84 ms, módulo de bagas de 716 ms (89% do total), 0,80 s por foto em média no servidor (p95 de 1,27 s) e cerca de 1,1 s ponta a ponta via HTTP. A API usa cerca de 0,6 GB de RAM. No APK (WASM, Chromium de desktop), 4,7 s por foto, sem custo de servidor.

## 6. Análise de falhas

Os erros vêm principalmente da cena:

- **Cachos encostados** são unidos numa máscara só ou divididos em dois (CFR_1651, F1 0,667; CFR_1666, F1 0,545).
- **Cachos do fundo**, fora de foco e não anotados no WGISD, contam como falsos positivos.
- **Profundidade:** com uma escala única por foto, os cachos de CDY_2054 vão de 4,8 a 11,8 mm. A escala só vale no plano do marcador.
- **Cachos sem baga medida:** em CDY_2054, 2 dos 14 cachos não tiveram nenhum círculo aceito (máscaras pequenas ou bagas muito sobrepostas).

Exemplos lado a lado (anotação × predição) em `resultados/exemplos/`.

## 7. Demonstração

Caso completo com a foto `dados_exemplo/CDY_2054.jpg` e escala de 42 px/cm, executado com o pipeline desta entrega:

| Saída | Valor |
|---|---|
| Cachos detectados | 14 |
| Cachos com bagas medidas | 12 |
| Bagas medidas | 51 |
| Diâmetro médio por cacho (média do lote) | 9,52 mm |

A imagem anotada, o CSV e o JSON do caso estão em `resultados/demonstracao/`. O mesmo caso dá os mesmos números na web e no APK. O roteiro passo a passo está em [`apresentacao/ROTEIRO_DEMONSTRACAO.md`](apresentacao/ROTEIRO_DEMONSTRACAO.md).

## 8. Limitações, cuidados de uso e trabalho futuro

**Limitações.**

1. **Diâmetro sem validação física.** Não houve coleta com paquímetro; os valores em mm são estimativas.
2. **Domínio.** O WGISD é de uva de vinho em espaldeira, em Portugal. Uva de mesa em latada, no Vale do São Francisco, não foi testada.
3. **Escala única por foto.** Cachos fora do plano do marcador têm erro de escala.
4. **Validação = teste no treino** (só monitoramento) e **uma semente**: sem intervalo de confiança.
5. **Sem teste com usuário.** O teste com o público-alvo não foi feito.
6. **Licenças.** WGISD CC BY-NC 4.0 (uso não comercial) e Ultralytics AGPL-3.0.

**Cuidados de uso.** O SmartVine é apoio à decisão: não deve decidir raleio ou colheita sem supervisão. Recomenda-se fotografar com o marcador ArUco no plano do cacho, conferir à mão uma amostra das bagas e ler os valores em px como medida relativa entre fotos tiradas nas mesmas condições. Nenhuma foto nem CSV fica no servidor.

**Trabalho futuro.** Validar o diâmetro com paquímetro (MAE e Bland-Altman); fotografar uva de mesa em latada e repetir a avaliação; separar uma partição de validação e rodar 5 sementes com IC95%; restringir o Hough ao recorte de cada cacho para reduzir a latência; e fazer o teste de tarefa com produtores.

## 9. Referências

AMMONIACI, M.; KARTSIOTIS, S.-P.; PERRIA, R.; STORCHI, P. State of the art of monitoring technologies and data processing for precision viticulture. **Agriculture**, v. 11, n. 3, 201, 2021. DOI: https://doi.org/10.3390/agriculture11030201.

ARIZA-SENTÍS, M.; BAJA, H.; VÉLEZ, S.; VALENTE, J. Object detection and tracking on UAV RGB videos for early extraction of grape phenotypic traits. **Computers and Electronics in Agriculture**, v. 211, 108051, ago. 2023. DOI: https://doi.org/10.1016/j.compag.2023.108051.

BRASIL. Ministério do Desenvolvimento, Indústria, Comércio e Serviços. **Comex Stat**: exportações por NCM e UF do produto, NCM 0806.10.00 (uvas frescas), 2024–2025. Brasília: MDIC, 2026. Disponível em: https://comexstat.mdic.gov.br. Acesso em: 28 nov. 2026.

DENG, G.; GENG, T.; HE, C.; WANG, X.; HE, B.; DUAN, L. TSGYE: two-stage grape yield estimation. In: INTERNATIONAL CONFERENCE ON NEURAL INFORMATION PROCESSING (ICONIP), 27., 2020. **Proceedings** [...]. Cham: Springer, 2020. p. 580–588. DOI: https://doi.org/10.1007/978-3-030-63820-7_66.

GARRIDO-JURADO, S.; MUÑOZ-SALINAS, R.; MADRID-CUEVAS, F. J.; MARÍN-JIMÉNEZ, M. J. Automatic generation and detection of highly reliable fiducial markers under occlusion. **Pattern Recognition**, v. 47, n. 6, p. 2280–2292, 2014. DOI: https://doi.org/10.1016/j.patcog.2014.01.005.

JOCHER, G.; CHAURASIA, A.; QIU, J. **Ultralytics YOLOv8**. Versão 8.0.0. 2023. Licença AGPL-3.0. Disponível em: https://github.com/ultralytics/ultralytics.

KHOROSHEVSKY, F.; KHOROSHEVSKY, S.; MARKOVICH, O.; GRANITZ, O.; BAR-HILLEL, A. Phenotyping problems of parts-per-object count. In: COMPUTER VISION – ECCV 2020 WORKSHOPS. **Proceedings** [...]. Cham: Springer, 2021. p. 261–278. DOI: https://doi.org/10.1007/978-3-030-65414-6_19.

LI, J.; SONE, T.; MENG, X.; HIRAYAMA, K.; IKUTA, M.; INOSE, Y.; HOSHINO, Y. Monitoring relative grape berry growth in the field with YOLOv8 and biology-informed smoothing. **The Horticulture Journal**, v. 95, p. 378–388, 2026. DOI: https://doi.org/10.2503/hortj.SZD-110.

ROSCHER, R.; HERZOG, K.; KUNKEL, A.; KICHERER, A.; TÖPFER, R.; FÖRSTNER, W. Automated image analysis framework for high-throughput determination of grapevine berry sizes using conditional random fields. **Computers and Electronics in Agriculture**, v. 100, p. 148–158, 2014. DOI: https://doi.org/10.1016/j.compag.2013.11.008.

SANTOS, T. T.; DE SOUZA, L. L.; DOS SANTOS, A. A.; AVILA, S. Grape detection, segmentation, and tracking using deep neural networks and three-dimensional association. **Computers and Electronics in Agriculture**, v. 170, 105247, 2020. DOI: https://doi.org/10.1016/j.compag.2020.105247.

SANTOS, T. T.; DE SOUZA, L. L.; DOS SANTOS, A. A.; AVILA, S. **Embrapa Wine Grape Instance Segmentation Dataset (WGISD)**. Zenodo, 2019. DOI: https://doi.org/10.5281/zenodo.3361736.

SCHMIDTKE, L. **Developing a phone-based imaging tool to inform on fruit volume and potential optimal harvest time**: final report to Wine Australia, project CSU 1501. Wagga Wagga: National Wine and Grape Industry Centre, Charles Sturt University, jun. 2018.
