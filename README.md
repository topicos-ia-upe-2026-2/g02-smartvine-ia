# E4 — Apresentação e entrega final

**Projeto:** SmartVine (G02) — segmentação de cachos e medição de bagas de uva com YOLOv8n-seg ajustado no WGISD  
**Equipe:** Marilio Cavalcanti de Moura · José Antonio  
**Datas:** 22/11/2026 (E2: versionamento no Git, Pull Request) · 23/11/2026 (E2: alinhamento com o professor) · 29/11/2026 (E3: versionamento no Git, Pull Request) · 30/11/2026 (E3: alinhamento com o professor) · 07/12/2026 (E4: versionamento no Git, Pull Request e apresentação final, 20 min + 5 min de perguntas)  
**Versão identificada:** API `4.0.0` (`backend/smartvine_backend/__init__.py`) · tag sugerida `e4-v1.0`

Este README é **cumulativo**: as seções 1 a 4 trazem tudo o que foi entregue na E2 (dados, baselines, fine-tuning, primeiros resultados), as seções 5 a 13 acrescentam o que foi feito na E3 e a **Parte 4 (§14–18)** reúne o material da entrega final: relatório técnico, slides, demonstração, guia de defesa e contribuições.

> **Entrega final (E4):** relatório técnico em [`RELATORIO_TECNICO.md`](RELATORIO_TECNICO.md) · slides em [`slides/SmartVine_E4_apresentacao.pdf`](slides/SmartVine_E4_apresentacao.pdf) · demonstração em [`apresentacao/ROTEIRO_DEMONSTRACAO.md`](apresentacao/ROTEIRO_DEMONSTRACAO.md) · texto do PR em [`PR_E4.md`](PR_E4.md). O código, o modelo e os números são os mesmos da E3; a E4 não muda o pipeline.

O protótipo da E3 é uma **aplicação web (Next.js) + API (FastAPI)**. O usuário envia fotos do vinhedo, informa a escala da imagem em **pixels por centímetro** (medida automaticamente num marcador ArUco na foto, digitada ou calibrada com dois cliques sobre uma régua), aciona a análise e recebe a imagem anotada com os cachos segmentados e uma tabela por cacho com o diâmetro das bagas **em px e em mm**, com download do CSV.

Há também um **app Android offline** (`apk/`, Capacitor + Vite): o mesmo pipeline (modelo, OpenCV e regra das bagas) roda inteiramente no celular, sem servidor nem internet. O APK pronto para instalar está em [`apk/dist-apk/SmartVine-debug.apk`](apk/dist-apk/SmartVine-debug.apk) (ver §5.4 e §9.6).

> **Revisão técnica:** a resposta item por item está em [`REVISAO_TECNICA.md`](REVISAO_TECNICA.md), e as medições, no notebook [`notebooks/SmartVine_E3_revisao.ipynb`](notebooks/SmartVine_E3_revisao.ipynb) (ver §12).

## Estrutura do repositório

```
entrega_e4/
├── README.md                     # este documento (E2 + E3 + E4)
├── RELATORIO_TECNICO.md          # [E4] relatório técnico final
├── PR_E4.md                      # [E4] texto do Pull Request da entrega final
├── PR_E3.md                      # texto do Pull Request da E3 (histórico)
├── slides/                       # [E4]
│   └── SmartVine_E4_apresentacao.pdf   # 16 slides da apresentação final
├── apresentacao/                 # [E4] roteiro da demonstração, guia de defesa, contribuições
├── AJUSTES_FINAIS.md             # lista de ajustes finais (E2 → E3)
├── REVISAO_TECNICA.md            # resposta item por item à revisão técnica
├── requirements.txt              # [E2] ambiente do treino, dos baselines e do módulo de bagas
├── .gitignore                    # .env, banco local, __pycache__, dataset
├── notebooks/
│   ├── uva_testes_bagas.ipynb    # [E2] notebook usado: preparação, treino, bagas, inferência e ONNX
│   └── SmartVine_E3_revisao.ipynb  # [E3] análises da revisão técnica (CPU)
├── data/                         # [E2]
│   ├── README.md                 # origem e licença dos dados
│   ├── imagens/                  # só README: onde obter as 300 imagens do WGISD (não versionadas)
│   ├── labels/                   # só README: formato e origem das labels (não versionadas)
│   └── b1_ajuste.txt             # 23 imagens de treino usadas para ajustar o baseline B1
├── src/                          # [E2] avaliação: evaluate, baseline_hsv, metrics, berries
├── weights/                      # [E2]
│   ├── README.md                 # hashes e licenças
│   └── best.pt · best.onnx       # modelo gerado no treino
├── backend/                      # [E3] API
│   ├── .env.example              # variáveis (o .env real não é versionado)
│   ├── requirements.txt
│   ├── modelos/
│   │   ├── README.md             # hash e origem do peso
│   │   └── best.onnx             # YOLOv8n-seg ajustado, reexportado do best.pt (13,4 MB)
│   ├── scripts/cliente_cli.py    # cliente de linha de comando + medição de latência
│   └── smartvine_backend/
│       ├── main.py               # API FastAPI (endpoints)
│       ├── pipeline.py           # pré-processamento, inferência, bagas, renderização
│       ├── config.py · database.py · models.py · crud.py
├── web/                          # [E3] Next.js 16 + shadcn/ui + SWR
│   ├── app/                      # página
│   ├── components/               # image-analyzer, scale-settings, calibration-dialog, result-card, history...
│   └── lib/api.ts                # cliente da API, tipos e geração do CSV
├── apk/                          # [E3] app Android offline (Capacitor 8 + Vite + React 19)
│   ├── dist-apk/SmartVine-debug.apk  # APK gerado, pronto para instalar (≈ 24 MB)
│   ├── src/engine/               # pipeline local: ONNX Runtime Web + opencv.js
│   ├── src/components/           # telas (análise, histórico, como funciona)
│   ├── scripts/                  # copia best.onnx/opencv.js e o APK gerado
│   └── android/                  # projeto nativo gerado pelo Capacitor
├── avaliacao/                    # [E3]
│   ├── avaliar_prototipo.py      # avalia o pipeline da API no teste do WGISD
│   └── revisao_tecnica.py        # vazamento, câmeras, IoU 0,3–0,8, bagas por configuração
├── dados_exemplo/                # [E3] 3 imagens de teste do WGISD para demonstração
├── resultados/
│   ├── metricas/                 # [E2] JSON/CSV de B0, B1 e do modelo ajustado · [E3] prototipo_e3.json, por_imagem_e3.csv
│   ├── figuras/                  # [E2] comparação entre métodos e exemplo qualitativo
│   ├── treino_ft0/               # [E2] args.yaml, results.csv, curvas e matrizes do treino
│   ├── bagas/                    # [E2] saída do módulo de bagas
│   ├── comparacao_baseline/      # [E3] B0, B1 e modelo adaptado reexecutados com o best.onnx do protótipo
│   ├── exemplos/                 # [E3] 2 casos de sucesso e 2 de falha
│   ├── demonstracao/             # [E4] caso da demonstração (CDY_2054): imagem anotada, CSV, JSON
│   └── revisao/                  # [E3] saídas do notebook da revisão (CSV, figuras, marcador ArUco)
```

---

## Sumário

**Parte 1 — E2: dados preparados e primeira adaptação**

1. [Dados: limpeza, rotulagem, pré-processamento e partições](#1-dados)
2. [Baseline nas mesmas condições de teste](#2-baseline)
3. [Fine-tuning inicial](#3-fine-tuning-inicial)
4. [Resultados da E2, limitações e próximo passo](#4-resultados-da-e2-limitações-e-próximo-passo)

**Parte 2 — E3: protótipo integrado ao fluxo real de uso**

5. [Fluxo funcional](#5-fluxo-funcional)
6. [Integração com o modelo](#6-integração-com-o-modelo)
7. [Avaliação: modelo adaptado × baseline](#7-avaliação-modelo-adaptado--baseline)
8. [Validação do uso](#8-validação-do-uso)

**Parte 3 — Execução, licenças e situação atual**

9. [Instruções de execução](#9-instruções-de-execução)
10. [Origem dos dados, pesos, reprodutibilidade e licenças](#10-origem-dos-dados-pesos-reprodutibilidade-e-licenças)
11. [Limitações atuais](#11-limitações-atuais)
12. [Revisão técnica e trabalhos relacionados](#12-revisão-técnica-e-trabalhos-relacionados)
13. [Checklists do material esperado (E2 e E3)](#13-checklists-do-material-esperado-e2-e-e3)

**Parte 4 — E4: apresentação e entrega final**

14. [Relatório técnico](#14-relatório-técnico)
15. [Slides](#15-slides)
16. [Demonstração do caso completo](#16-demonstração-do-caso-completo)
17. [Defesa técnica e contribuições](#17-defesa-técnica-e-contribuições)
18. [Checklist da E4](#18-checklist-da-e4)

---

# Parte 1 — E2: dados preparados e primeira adaptação

## 1. Dados

### 1.1 Origem

| Item | Valor |
|---|---|
| Conjunto | Embrapa Wine Grape Instance Segmentation Dataset (WGISD) |
| Autores | Santos, T. T.; de Souza, L. L.; dos Santos, A. A.; Avila, S. |
| Repositório | https://github.com/thsant/wgisd |
| DOI | [10.5281/zenodo.3361736](https://doi.org/10.5281/zenodo.3361736) |
| Licença | CC BY-NC 4.0 (uso não comercial, com atribuição) |
| Conteúdo | 300 imagens, 5 variedades (CDY, CFR, CSV, SVB, SYH) |

Detalhes em [`data/README.md`](data/README.md).

### 1.2 Limpeza

Não foi necessária limpeza: as imagens e as labels vieram prontas do repositório. O notebook ([`uva_testes_bagas.ipynb`](notebooks/uva_testes_bagas.ipynb), seções 1 e 2) só confere se as pastas `images/` e `labels/` existem e se cada imagem listada em `train.txt` e `test.txt` está na pasta. Resultado: **300 imagens encontradas**, nenhuma ausente.

### 1.3 Rotulagem

A rotulagem veio do repositório: uma label YOLO-seg (`.txt`) por imagem, com os polígonos de cada cacho e uma classe (cacho de uva). Nenhuma anotação foi feita ou alterada pela equipe. Formato e origem em [`data/labels/README.md`](data/labels/README.md).

Na avaliação ([`src/evaluate.py`](src/evaluate.py)) a referência é a anotação original do WGISD: caixas (`.txt`) nas 58 imagens de `test.txt` e máscaras (`.npz`) nas 27 imagens de `test_masked.txt`.

> As imagens e labels **não são versionadas** neste repositório (tamanho e licença CC BY-NC 4.0). Elas são obtidas do repositório oficial do WGISD conforme a §9.

Na E3, a avaliação das bagas (§7.3) passou a usar também os pontos de centro das bagas do WGISD (`contrib/berries`, Deng et al., 2020), sem nenhuma anotação nova da equipe.

### 1.4 Pré-processamento

Feito pelo Ultralytics durante o treino (valores em [`args.yaml`](resultados/treino_ft0/args.yaml)):

- letterbox para 640 px e normalização;
- augmentações: HSV (h 0,015 · s 0,7 · v 0,4), translação 0,1, escala 0,5, flip horizontal 0,5, mosaic 1,0 (desligado nas 10 épocas finais), RandAugment e random erasing 0,4.

No protótipo da E3, o mesmo letterbox e a mesma normalização são aplicados antes do ONNX (§6).

### 1.5 Partições

Foram usadas as partições originais do repositório, como no artigo (Santos et al., 2020):

| Partição | Imagens | Arquivo |
|---|---|---|
| Treino | **242** | `train.txt` |
| Teste | **58** | `test.txt` |

No notebook (seção 2), essas listas são convertidas em `yolo_train.txt` e `yolo_test.txt` com os caminhos completos das imagens.

**Justificativa:** é o mesmo particionamento do artigo-base, o que permite comparar com a literatura. A divisão é por imagem e nenhuma imagem aparece nas duas listas. Na E3, o notebook da revisão confirmou que também não há vazamento entre as partições de cachos e as de bagas (§12).

**Validação (protocolo equivalente):** o WGISD não traz partição de validação, e nesta primeira execução não foi criada uma. No `wgisd.yaml`, o campo `val` aponta para `yolo_test.txt`, então as métricas por época do Ultralytics (`results.csv`) são calculadas no próprio teste e servem **apenas para monitorar** o treino. Isso não alterou a escolha do modelo:

- não houve early stopping (as 50 épocas rodaram até o fim, `patience = 20`);
- o `best.pt` é a **época 50**, a última, que também é a de maior *fitness* no `results.csv`; o checkpoint seria o mesmo sem validação;
- nenhum hiperparâmetro do FT-0 foi escolhido olhando o teste.

---

## 2. Baseline

### 2.1 Referências avaliadas

| ID | Descrição | Ajuste |
|---|---|---|
| **B0** | YOLOv8n-seg pré-treinado no COCO, **sem ajuste** (qualquer detecção conta como cacho) | nenhum |
| **B1** | Regra de cor HSV + morfologia + componentes conexos | grade de 32 combinações escolhida em 23 imagens de treino ([`data/b1_ajuste.txt`](data/b1_ajuste.txt)) |

Melhor configuração do B1 ([`b1_hsv_params.json`](resultados/metricas/b1_hsv_params.json)): H verde 20–50, S ≥ 80, V escuro ≤ 60, S escuro ≥ 30, kernel 13, área mínima 0,2% da imagem. F1 nas imagens de ajuste = 0,079.

### 2.2 Como foi gerado

- **Código:** [`src/evaluate.py`](src/evaluate.py) roda os três métodos (B0, B1 e o modelo ajustado) com o mesmo procedimento. [`src/baseline_hsv.py`](src/baseline_hsv.py) implementa a regra HSV e a busca em grade. [`src/metrics.py`](src/metrics.py) faz o casamento e calcula P, R e F1.
- **Comando:** `python src/evaluate.py --wgisd ../wgisd --tune-b1 --methods b0 b1 ft --weights weights/best.pt`
- **Ambiente:** CPU Intel Xeon 2,9 GHz (2 vCPU), Python 3.13, ultralytics 8.4.216. Data: 21/11/2026.
- **Saídas:** [`resultados/metricas/`](resultados/metricas/) (um JSON por método e conjunto, mais `comparacao.csv`) e as figuras em [`resultados/figuras/`](resultados/figuras/).

Na E3 os três métodos foram reexecutados com o `best.onnx` do protótipo, no mesmo protocolo; as saídas estão em [`resultados/comparacao_baseline/`](resultados/comparacao_baseline/) (§7.2).

### 2.3 Condições de teste (as mesmas para todos os métodos)

- **Conjuntos:** as 58 imagens de `test.txt` e, dentro delas, as 27 de `test_masked.txt`.
- **Casamento:** um-para-um guloso por confiança, IoU ≥ 0,5.
- **Inferência:** 640 px, `conf = 0,25`, máscaras na resolução original.

---

## 3. Fine-tuning inicial

### 3.1 Código e configuração

| Item | Arquivo |
|---|---|
| Notebook usado no treino | [`notebooks/uva_testes_bagas.ipynb`](notebooks/uva_testes_bagas.ipynb) |
| Configuração exata do treino | [`resultados/treino_ft0/args.yaml`](resultados/treino_ft0/args.yaml) |

O notebook tem 5 etapas:

1. **Setup:** caminhos, checagem da GPU e das pastas `images/` e `labels/`.
2. **Preparação do dataset:** gera `yolo_train.txt` e `yolo_test.txt` a partir de `train.txt` e `test.txt`.
3. **Treino:** `YOLO('yolov8n-seg.pt').train(...)` com os hiperparâmetros da §3.3.
4. **Bagas:** algoritmo geométrico que localiza as bagas dentro de cada máscara de cacho e mede o diâmetro.
5. **Análise, inferência e exportação:** análise das bagas por cacho, inferência em imagens novas (`conf = 0,50`) e exportação do `best.pt` para ONNX.

### 3.2 Parâmetros ajustados

- **Modelo base:** `yolov8n-seg.pt` (COCO).
- **Estratégia:** fine-tuning **completo**: backbone, neck e cabeça.
- **Cabeça:** trocada de 80 classes para **1** (cacho de uva).
- **Tamanho:** 3.258.259 parâmetros, 11,3 GFLOPs, 86 camadas (modelo fundido, 1 classe). Na tabela oficial da Ultralytics (COCO, 80 classes, 640 px), o YOLOv8n-seg tem 3,4 M parâmetros e 12,6 GFLOPs.

### 3.3 Hiperparâmetros

| Hiperparâmetro | Valor |
|---|---|
| Épocas | 50 (patience 20) |
| Batch | 32 |
| Resolução | 640 px |
| Otimizador | `optimizer=auto` → AdamW, lr 0,002, momentum 0,9 |
| `lr0` / `lrf` | 0,01 / 0,01 (com `optimizer=auto`, o Ultralytics ignora o `lr0` e usa o lr 0,002 acima) |
| Weight decay | 5e-4 |
| Warmup | 3 épocas (momentum 0,8, bias lr 0,1) |
| Perdas (pesos) | box 7,5 · cls 0,5 · dfl 1,5 |
| Máscaras | `overlap_mask=True`, `mask_ratio=4` |
| AMP | sim |
| Semente | 0, `deterministic=True` |
| `close_mosaic` | 10 |
| Workers | 8 |
| Augmentações | ver §1.4 |

### 3.4 Ambiente

| Item | Valor |
|---|---|
| Sistema | Windows, ambiente virtual Python local (`env_uva`) |
| GPU | NVIDIA RTX 4000 Ada (20 GB), 1 dispositivo CUDA |
| CPU | Intel Xeon |
| Bibliotecas | Ultralytics 8.4 · pandas 2.3.3 · numpy 2.0.1 · opencv-python |
| Dados de treino | 242 imagens de `train.txt` |
| Tempo total | 0,053 h ≈ 189 s (50 épocas) |
| Inferência na GPU | 1,0 ms por imagem (+ 0,1 ms de pré e 1,6 ms de pós-processamento) |
| Checkpoint | época 50 (`weights/best.pt`) |

### 3.5 Evidências de execução

- **Log por época:** [`resultados/treino_ft0/results.csv`](resultados/treino_ft0/results.csv) (50 linhas: perdas, métricas e taxa de aprendizado).
- **Curvas e matrizes:** [`resultados/treino_ft0/figuras/`](resultados/treino_ft0/figuras/) (`results.png`, curvas P/R/F1/PR de caixa e máscara, matriz de confusão, amostras de batch).
- **Saída completa do treino:** no próprio notebook, célula da seção 3.
- **Pesos:** [`weights/best.pt`](weights/) e `best.onnx`.

| Época | box_loss | seg_loss | cls_loss | dfl_loss | Tempo acumulado (s) |
|---|---|---|---|---|---|
| 1 | 2,308 | 4,799 | 3,502 | 1,863 | 7 |
| 10 | 1,346 | 2,336 | 1,012 | 1,090 | 39 |
| 20 | 1,247 | 2,095 | 0,886 | 1,062 | 75 |
| 30 | 1,183 | 1,967 | 0,796 | 1,038 | 109 |
| 40 | 1,135 | 1,891 | 0,727 | 1,007 | 144 |
| 50 | 1,032 | 1,680 | 0,659 | 0,972 | 189 |

Todas as perdas caem de forma consistente. A `seg_loss` cai 65% e a `cls_loss` 81% entre a primeira e a última época.

![Curvas de treino](resultados/treino_ft0/figuras/results.png)

---

## 4. Resultados da E2, limitações e próximo passo

### 4.1 Resultados medidos (21/11/2026)

Condições da §2.3: IoU ≥ 0,5, `conf = 0,25`, 640 px.

| Método | test_masked (27 img, 408 cachos) · máscara P / R / **F1** | test_masked · máscara mAP50 / mAP50-95 | test (58 img, 850 cachos) · caixa P / R / **F1** | Erro médio de contagem (cachos/img, test) |
|---|---|---|---|---|
| B0: YOLOv8n-seg COCO sem ajuste | 0,818 / 0,022 / **0,043** | 0,117 / 0,049 | 0,737 / 0,016 / **0,032** | 14,33 |
| B1: regra HSV | 0,118 / 0,061 / **0,081** | — | 0,106 / 0,055 / **0,073** | 8,21 |
| **FT-0: YOLOv8n-seg ajustado** | 0,767 / 0,809 / **0,788** | **0,857 / 0,544** | 0,737 / 0,793 / **0,764** | **2,16** |

Contagens brutas (TP / FP / FN):

| Método | test_masked · máscara | test_masked · caixa | test · caixa | s/img em CPU (test_masked · test) |
|---|---|---|---|---|
| B0 | 9 / 2 / 399 | 10 / 1 / 398 | 14 / 5 / 836 | 1,22 · 0,12 |
| B1 | 25 / 187 / 383 | 20 / 192 / 388 | 47 / 395 / 803 | 0,33 · 0,13 |
| FT-0 | 330 / 100 / 78 | 322 / 108 / 86 | 674 / 241 / 176 | 0,34 · 0,14 |

mAP do FT-0 em caixa no `test_masked`: mAP50 0,868 · mAP50-95 0,592.

Fontes: [`comparacao.csv`](resultados/metricas/comparacao.csv), [`map_test_masked_ultralytics.json`](resultados/metricas/map_test_masked_ultralytics.json) e os JSON de cada método em [`resultados/metricas/`](resultados/metricas/).

![Comparação entre métodos](resultados/figuras/comparacao_baselines.png)

![Exemplo qualitativo](resultados/figuras/comparacao_qualitativo_test.png)

### 4.2 Módulo de bagas

Saída em [`resultados/bagas/`](resultados/bagas/) para o `frame-00067` do WGISD:

| Arquivo | Gerado por | Unidade |
|---|---|---|
| [`medidas_bagas.csv`](resultados/bagas/medidas_bagas.csv) | `src/berries.py` (sem `--px-per-mm`) | **px** (diâmetro médio, mínimo e máximo por cacho) |
| [`dados_frame-00067.csv`](resultados/bagas/dados_frame-00067.csv) | notebook, seção 5 | mm, com a escala do notebook (`PIXELS_POR_CM = 42`) |
| [`visual_frame-00067.jpg`](resultados/bagas/visual_frame-00067.jpg) | `src/berries.py` | imagem anotada |

![Bagas no frame-00067](resultados/bagas/visual_frame-00067.jpg)

Nessa imagem, o diâmetro medido varia de 20 px a 62 px entre as bagas detectadas.

### 4.3 Leitura

- **B0:** o COCO não tem a classe "uva". O modelo quase não detecta cachos (revocação de 0,02); a precisão alta vem de só 11 detecções em 27 imagens.
- **B1:** a regra de cor confunde folhas e cachos verdes (precisão de 0,12).
- **FT-0:** o fine-tuning eleva o F1 de máscara de 0,043 (B0) e 0,081 (B1) para **0,788**, e o erro de contagem cai de 14,3 e 8,2 para **2,2 cachos por imagem**. Precisão e revocação ficam equilibradas (0,77 / 0,81).
- **Literatura:** o Mask R-CNN de Santos et al. (2020) tem F1 ≈ 0,91 no WGISD. O protocolo não é idêntico, então esse valor é uma referência, não uma comparação direta.
- **Latência:** 1 ms por imagem na GPU e cerca de 0,14 s em CPU (2 vCPU), o que viabiliza a aplicação web.

### 4.4 Limitações registradas na E2 e situação na E3

| # | Limitação (E2) | Situação na E3 |
|---|---|---|
| 1 | **Diâmetro das bagas:** o resultado principal está em px. Os valores em mm do notebook usam uma escala fixa (`PIXELS_POR_CM = 42`), sem calibração, e o módulo não foi comparado com anotações de bagas | **em parte resolvida:** a escala passou a ser informada, calibrada na foto ou medida por ArUco (§5.1), e a localização das bagas foi avaliada com as anotações de Deng et al. (precisão 0,964, §7.3). O diâmetro em mm continua **sem validação física** (§11, item 1) |
| 2 | **Sem partição de validação própria:** o `val` do treino é o próprio teste, usado só para monitorar (ver §1.5) | continua (§11, item 7) |
| 3 | **Treino único:** o modelo foi treinado uma única vez (semente 0), sem repetição com outras sementes nem variação de hiperparâmetros | continua (§11, itens 7 e 14) |
| 4 | **Caminhos fixos no notebook** (`E:\Projeto_Uva\...`): precisam ser ajustados à mão (ver §9.1) | continua no notebook de treino; o notebook da revisão e os scripts da E3 usam caminhos relativos |
| 5 | **Abaixo da referência da literatura:** F1 de máscara 0,788 contra ≈ 0,91 do Mask R-CNN de Santos et al. (protocolo não idêntico) | continua. Com IoU 0,3, como no artigo, o F1 de máscara sobe para 0,869 (§12) |

Na E2, essas limitações foram registradas como fora do escopo da E3, para serem tratadas apenas se houvesse tempo após a aplicação web.

### 4.5 Próximo passo definido na E2

| Ação | Critério de pronto | Situação |
|---|---|---|
| Primeira versão da aplicação web com o `best.onnx` | Upload → máscara → tabela CSV | **concluído na E3** (Parte 2) |

---

# Parte 2 — E3: protótipo integrado ao fluxo real de uso

## 5. Fluxo funcional

```
 Navegador (web/)                         API (backend/)                              Modelo
 ───────────────────────────────          ─────────────────────────────────────       ─────────────
 1. seleciona fotos (JPG/PNG)
 2. informa px/cm ou calibra   ──POST /analisar (multipart: files, pixels_por_cm)──▶
                                           3. decodifica em memória (OpenCV)
                                           4. YOLOv8n-seg ──────────────────────────▶ best.onnx
                                              640 px, conf 0,25, retina_masks          (ONNX Runtime)
                                           5. bagas: CLAHE + Hough em cada máscara
                                           6. px → mm com a escala recebida
                                           7. desenha anotações (JPEG base64)
 8. mostra imagem + tabela    ◀──────────── JSON (cachos, px, mm, latência) ─────────
 9. gera o CSV no navegador
```

- **Entrada:** uma ou mais fotos (até 20 por lote, 15 MB cada) e a escala em px/cm.
- **Processamento:** botão "Analisar"; o status do motor (online/offline, modelo, conf, resolução) aparece no topo.
- **Saída:** imagem anotada (contorno verde = cacho medido, laranja = cacho sem bagas localizadas, círculo vermelho = baga medida), resumo do lote, tabela por cacho (confiança, nº de bagas, diâmetro médio em px e mm, mín/máx em mm), tempo de processamento e CSV.
- **Histórico (opcional):** aba "Histórico" com os lotes anteriores — **somente números** (contagens, diâmetros, escala, tempo). Pode ser desligado por lote ou globalmente (`SALVAR_HISTORICO=false`).

### 5.1 Escala em px/cm

Na E2 a conversão usava `PIXELS_POR_CM = 42` fixo no código (§4.2). Agora:

- o campo **"Escala da imagem (px/cm)"** é enviado em cada requisição (`pixels_por_cm`, validado entre 0 e 10 000);
- o botão **"Calibrar na imagem"** abre a foto; o usuário clica em dois pontos de um objeto de tamanho conhecido (ex.: 1 cm de uma régua) e informa a distância real. A escala é calculada nos **pixels da imagem original** (as coordenadas do clique são convertidas pelo `naturalWidth`), que é a mesma resolução em que as bagas são medidas;
- a resposta, o CSV e o histórico registram a escala usada, e o diâmetro sai **também em px**, que não depende da escala.

### 5.2 Opções de medição (revisão técnica)

O painel **"Opções de medição"** é igual na web e no app. Os padrões reproduzem os números da E3.

| Opção | Padrão | Efeito |
|---|---|---|
| **Escala por marcador ArUco** (lado em mm) | ligada, 30 mm | procura um marcador `DICT_4X4_50` em cada foto; se achar, usa a escala medida nele. Se não achar, usa o px/cm informado. Cada resultado mostra a escala usada e a sua origem |
| **Faixa de tamanho das bagas** | Padrão E3 (raio 6–32 px) | "Uva de vinho" (6–18 mm) ou "Uva de mesa" (10–30 mm) converte a faixa em raios do Hough a partir da escala |
| **Descartar bagas parcialmente ocultas** | desligada | ignora círculos com menos de 60% do contorno sobre borda real |
| **Comparar com calibre-alvo** (mín.–máx. em mm) | desligada, 18–22 mm | marca cada cacho como abaixo, dentro ou acima do alvo e mostra no resumo quantos cachos estão no alvo. O valor inicial é só uma referência e deve ser ajustado pelo produtor (§11, item 1) |

O CSV ganhou as colunas `Origem_Escala`, `Suporte_Borda_Medio` e `Situacao_Calibre`. O marcador para imprimir está em [`resultados/revisao/marcador_aruco_id0_imprimir_30mm.png`](resultados/revisao/marcador_aruco_id0_imprimir_30mm.png).

### 5.3 Privacidade e armazenamento

- **Nenhuma imagem (original ou anotada) e nenhum CSV são gravados no servidor.** A foto é lida para a memória, processada e descartada; a imagem anotada volta como base64 na resposta; o CSV é montado no navegador (`web/lib/api.ts → gerarCsv`).
- Foram removidos da versão anterior: as pastas `outputs/originais`, `outputs/processadas` e `outputs/csv`, o `StaticFiles` em `/outputs` e as rotas `/download/*` e `/csv/*`.
- O banco (SQLite local por padrão, MySQL opcional) guarda só métricas. Cada lote pode ser apagado pela interface (`DELETE /lotes/{id}`).
- As fotos do WGISD não têm pessoas; mesmo assim o histórico não guarda imagens nem metadados EXIF.

### 5.4 App Android (APK) × sistema web

O app reaproveita as telas do web adaptadas ao celular e substitui a API por um motor local: `onnxruntime-web` (WASM) executa o mesmo `best.onnx`, e o `opencv.js` 4.10 faz o CLAHE + Hough com os mesmos parâmetros do `pipeline.py`. O histórico fica no IndexedDB do aparelho.

**Telas.** Mesma foto (`dados_exemplo/CDY_2054.jpg`, 42 px/cm) analisada nas duas versões. A web chamou a API; o app rodou tudo no navegador/celular, sem servidor. Os números batem: 14 cachos detectados, 12 medidos, 51 bagas, 9,5 mm de média.

| Versão web (navegador, 1440 px) | Versão mobile (app Android, 390 px) |
|---|---|
| ![Tela inicial da versão web](resultados/telas/web_inicio.png) | ![Tela inicial do app Android](resultados/telas/app_inicio.png) |
| Tela inicial: status da API **Online**, escala e opções de medição | Tela inicial: motor de IA **no aparelho** (selo Offline), botões Câmera e Galeria |
| ![Resultado da análise na versão web](resultados/telas/web_resultado.png) | ![Resultado da análise no app Android](resultados/telas/app_resultado.png) |
| Resultado: imagem anotada e tabela por cacho | Resultado: resumo do lote, exportação e imagem anotada |

As imagens estão em [`resultados/telas/`](resultados/telas/).

**Paridade numérica:** a foto `CDY_2054.jpg` (`dados_exemplo/`) analisada no app a 42 px/cm deu **14 cachos detectados, 12 medidos e 51 bagas**, exatamente os valores do pipeline Python para a mesma imagem em [`por_imagem_e3.csv`](resultados/metricas/por_imagem_e3.csv). As opções novas também foram comparadas. No módulo de bagas, 6 cachos × 3 configurações (padrão, suporte ≥ 0,6 e faixa de vinho) deram **18 de 18 casos idênticos** entre o OpenCV.js e o OpenCV/Python, inclusive o suporte de borda. Com o marcador ArUco e o calibre-alvo ligados, a tabela do app ficou igual à da web, linha a linha.

| Tela / função | Web + API | App Android | Situação |
|---|---|---|---|
| Entrada de fotos | arrastar e soltar ou clicar (JPG/PNG, até 20 × 15 MB) | botões **Câmera** e **Galeria**, mesmos limites | equivalente (adaptado ao toque) |
| Escala px/cm + "1 px = x mm" | sim | sim | igual |
| Calibração com 2 pontos na foto | 2 cliques | 2 toques | igual |
| Escala por marcador ArUco | sim (na API) | sim (no aparelho, sem internet) | igual |
| Faixa de bagas por domínio, filtro de bagas ocultas e calibre-alvo | sim | sim (as escolhas ficam salvas no aparelho) | igual |
| Chave "Guardar métricas no histórico" | sim (depende do `SALVAR_HISTORICO` do servidor) | sim (sempre disponível, local) | igual |
| Progresso e resumo do lote (cachos, medidos, bagas, diâmetro médio) | sim | sim | igual |
| Imagem anotada com zoom e legenda | sim | sim | igual |
| Tabela por cacho (conf., bagas, média px/mm, mín/máx mm e calibre) | sim | sim | igual |
| Latência por etapa | sim | sim | igual |
| Exportação | download do CSV e da imagem | salva CSV e imagens em `Documentos/SmartVine` **ou** compartilha (WhatsApp, e-mail, Drive) | app tem mais opções |
| Histórico (lotes, imagens com resolução, CSV, apagar) | sim (banco da API) | sim (IndexedDB) + compartilhar CSV | igual |
| "Como funciona" e créditos/licenças (WGISD, AGPL) | sim | sim (aba própria, com versão do app) | igual |
| Status do motor (online/offline) e link do Swagger | sim | selo **Offline**; não há API | não se aplica |
| Execução sem internet | não (precisa da API) | sim | só no app |

Não ficou faltando nenhuma função do fluxo do web no app; o que não existe no app (Swagger, status da API, endereço do backend) só faz sentido quando há servidor.

---

## 6. Integração com o modelo

| Etapa | Onde | O que faz |
|---|---|---|
| Pré-processamento | `pipeline.decodificar` + Ultralytics | bytes → BGR (OpenCV); letterbox para 640 px e normalização 0–1 feitos pelo Ultralytics antes do ONNX (os mesmos do treino, §1.4) |
| Inferência | `pipeline.analisar` | `YOLO("modelos/best.onnx", task="segment").predict(conf=0.25, imgsz=640, retina_masks=True)` no ONNX Runtime (CPU). Um *lock* evita chamadas simultâneas ao mesmo predictor |
| Pós-processamento (cachos) | `pipeline.analisar` | máscaras na resolução original, polígonos, caixas e confiança por cacho |
| Pós-processamento (bagas) | `pipeline.encontrar_bagas` | isola o cacho pela máscara → cinza → CLAHE (4,0; 8×8) → blur 3×3 → Hough (raio 6–32 px, distância mín. 15 px) → mantém círculos com centro dentro da máscara e longe da borda → até 5 bagas sem sobreposição por cacho. É o mesmo algoritmo do módulo de bagas da E2 (§4.2) |
| Conversão | `pipeline._px_para_mm` | `mm = px / pixels_por_cm × 10`, com a escala enviada pelo usuário |
| Renderização | `pipeline.renderizar` | contornos, círculos e rótulos com OpenCV; JPEG (≤ 1600 px de largura) em base64 |

**Dependências externas:** `ultralytics 8.4` + `onnxruntime` (inferência), `opencv-python-headless` e `numpy` (pré/pós), `fastapi`/`uvicorn`/`python-multipart` (API), `sqlalchemy` (histórico), `pydantic-settings` (configuração). Frontend: Next.js 16, React 19, SWR, shadcn/ui (Radix), lucide-react. Nenhum serviço pago ou externo é chamado em tempo de execução.

**Endpoints:** `GET /health` · `POST /analisar` · `GET /lotes` · `GET /lotes/{id}` · `DELETE /lotes/{id}`.

**Campos opcionais do `POST /analisar` (revisão técnica).** Todos são opcionais: sem eles, o resultado é idêntico ao da E3. A web os envia a partir do painel "Opções de medição", e o APK aplica os mesmos parâmetros no aparelho.

| Campo | Efeito |
|---|---|
| `lado_aruco_mm` | se houver um marcador ArUco `DICT_4X4_50` na foto, a escala px/cm é medida nele (`origem_escala = "aruco"`) |
| `dominio` (`vinho` \| `mesa`) | converte a faixa de diâmetro esperada (6–18 mm ou 10–30 mm) em raios do Hough usando a escala |
| `min_suporte_borda` (0–1) | descarta círculos com pouca borda real no perímetro (bagas parcialmente ocultas) |
| `calibre_alvo_min_mm`, `calibre_alvo_max_mm` | acrescenta `Situacao_Calibre` (abaixo / dentro / acima do alvo) a cada cacho |

Cada cacho também traz `Suporte_Borda_Medio`, e cada linha do CSV traz `Origem_Escala` (`informada` ou `aruco`).

---

## 7. Avaliação: modelo adaptado × baseline

### 7.1 Dados e condições

- **Dados não usados no ajuste:** as 58 imagens de `test.txt` do WGISD (850 cachos) e, dentro delas, as 27 de `test_masked.txt` (408 cachos com máscara). O treino usou apenas as 242 de `train.txt` (§1.5).
- **Protocolo (o mesmo da E2, §2.3):** casamento guloso um-para-um por confiança, IoU ≥ 0,5, `conf = 0,25`, 640 px, máscaras na resolução original.
- **Ambiente desta medição:** CPU x86_64 com 2 vCPU e 4 GB de RAM, Linux, Python 3.13, Ultralytics 8.4.217, ONNX Runtime 1.32 (CPU). Data: 23/11/2026.

### 7.2 Cachos — comparação com os baselines

Fonte: [`resultados/comparacao_baseline/comparacao.csv`](resultados/comparacao_baseline/comparacao.csv) (reexecutado nesta etapa com o `best.onnx` da E3).

| Método | Máscara · test_masked P / R / **F1** | Caixa · test P / R / **F1** | Erro médio de contagem (cachos/img, test) | s/img em CPU (test) |
|---|---|---|---|---|
| B0: YOLOv8n-seg COCO sem ajuste | 0,818 / 0,022 / **0,043** | 0,737 / 0,016 / **0,032** | 14,33 | 0,11 |
| B1: regra HSV | 0,118 / 0,061 / **0,081** | 0,106 / 0,055 / **0,073** | 8,21 | 0,15 |
| **Adaptado: YOLOv8n-seg ajustado (`best.onnx`)** | 0,767 / 0,809 / **0,788** | 0,737 / 0,793 / **0,764** | **2,16** | 0,12 |

- O modelo adaptado eleva o F1 de máscara de 0,04–0,08 para **0,79** e reduz o erro de contagem de 8–14 para **2,2 cachos por imagem**.
- Os números do `best.onnx` usado no protótipo são **idênticos** aos do `best.pt` medidos na E2 (§4.1, TP/FP/FN iguais nos dois conjuntos): a integração não alterou o comportamento do modelo.
- O **pipeline completo da API** (`avaliacao/avaliar_prototipo.py`, que chama `pipeline.analisar`) reproduz os mesmos valores: F1 de máscara 0,788 e F1 de caixa 0,764 ([`prototipo_e3.json`](resultados/metricas/prototipo_e3.json)).

### 7.3 Bagas

O WGISD não anota o diâmetro das bagas, então o valor em mm **não pode ser validado** com esses dados. O que foi medido é se cada baga desenhada pelo protótipo está sobre uma baga real, usando os pontos de centro de **todas** as bagas das imagens de teste (`contrib/berries`, Deng et al., 2020): uma baga medida é correta se houver um ponto anotado, ainda não usado, dentro do seu círculo.

| Imagens | Bagas medidas | Corretas | **Precisão de localização** |
|---|---|---|---|
| 58 (test) | 3.648 | 3.515 | **0,964** |

Ou seja, 96% dos círculos usados no cálculo do diâmetro estão sobre uma baga real. Isso **não** garante que o raio do círculo esteja certo, nem cobre a revocação (o módulo mede no máximo 5 bagas por cacho, por desenho).

As anotações de bagas usadas aqui são de Deng et al. (2020): 187.374 pontos nas 300 imagens. As 7.349 bagas de Khoroshevsky et al. (2021) têm partição própria e **não se sobrepõem ao teste** (verificado no notebook da revisão, §2). Como o WGISD **não tem diâmetro anotado** e a coleta com paquímetro ficou fora do escopo desta entrega, o diâmetro em mm **não tem validação física** (§11, item 1).

Na revisão, a mesma regra rodando em 640 px achou só 7 bagas nas 58 imagens. Isso confirma que medir na resolução original, como o protótipo faz, é necessário. Com a faixa de raios por domínio (vinho, 6–18 mm), a precisão sobe para 0,973. Detalhes em [`REVISAO_TECNICA.md`](REVISAO_TECNICA.md) §4.

### 7.4 Latência e custo

Por imagem de 2048×1365 px, nas 58 imagens de teste, sem concorrência ([`prototipo_e3.json`](resultados/metricas/prototipo_e3.json)):

| Etapa | Média (ms) | p50 | p95 |
|---|---|---|---|
| Pré-processamento (decodificação/cores) | 1,2 | 1,2 | 1,3 |
| Inferência YOLO (ONNX, CPU) | 83,7 | 82,2 | 95,4 |
| Pós-processamento (bagas) | 715,8 | 619,8 | 1.186,0 |
| Renderização da imagem anotada | 37,9 | 37,3 | 44,8 |
| **Total no servidor** | **800,7** | **700,2** | **1.272,2** |

- **Ponta a ponta via HTTP** (`scripts/cliente_cli.py`, 3 imagens de `dados_exemplo/`, 5 repetições): **≈ 1,1 s por imagem** (p50 1.132 ms, máx. 1.206 ms), incluindo upload, JSON e base64.
- O gargalo é o módulo de bagas (≈ 89% do tempo), que roda a transformada de Hough uma vez por cacho na imagem inteira. A inferência do modelo é ≈ 10%.
- **Comparação com a E2:** na GPU do treino a inferência levou 1 ms por imagem (§3.4); em CPU, o modelo sozinho leva ≈ 0,08–0,14 s.
- **Custo:** roda localmente em CPU comum; não usa GPU nem serviço pago. Memória do processo da API ≈ 0,6 GB.
- **App Android (motor WASM):** a mesma `CDY_2054.jpg` levou **4,7 s** (pré 88 ms, inferência 964 ms, bagas 3.292 ms) no build do app executado em Chromium headless na mesma VM de 2 vCPU. O WASM é ≈ 5× mais lento que o ONNX Runtime/OpenCV nativos do servidor; em celulares o tempo depende do processador e não foi medido em aparelho físico.

### 7.5 Exemplos de sucesso e falha

Painéis em [`resultados/exemplos/`](resultados/exemplos/): à esquerda a anotação do WGISD (ciano), à direita a saída do protótipo.

| Caso | Imagem | F1 de máscara | Leitura |
|---|---|---|---|
| Sucesso | `CDY_2043` | 0,909 | cachos separados e bem iluminados; contornos quase iguais aos anotados |
| Sucesso | `CDY_2054` | 0,903 | 14 detectados para 17 anotados; erro só em cachos pequenos e cortados na borda |
| Falha | `CFR_1651` | 0,667 | cachos encostados viram uma máscara só ou são divididos em dois |
| Falha | `CFR_1666` | 0,545 | 13 detectados para 9 anotados: cachos do fundo (fora de foco, não anotados) contam como falso positivo, e cachos grandes são divididos |

![Sucesso](resultados/exemplos/sucesso_CDY_2043.jpg)
![Falha](resultados/exemplos/falha_CFR_1666.jpg)

No caso `CFR_1666` também se vê o efeito da escala única: cachos do primeiro plano e do fundo estão a distâncias diferentes da câmera, então um único px/cm dá diâmetros em mm de 4,8 a 11,8 mm na mesma foto. Os valores em px continuam corretos para comparação relativa.

---

## 8. Validação do uso

> **Situação: não realizado nesta entrega.** Por falta de tempo, o teste de tarefa com um representante do público-alvo ficou **fora do escopo** da E3 e será feito em outro momento. Não há resultado de usuário neste repositório, e nenhum foi inventado.

A usabilidade do fluxo só foi verificada pela própria equipe, o que não substitui o teste com o público-alvo (§11, item 13).

---

# Parte 3 — Execução, licenças e situação atual

## 9. Instruções de execução

Pré-requisitos: **Python 3.10+** (testado com 3.13) e, para a web e o app, **Node.js 20+** com `pnpm` (ou `npm`). O protótipo roda em CPU; a GPU só foi usada no treino da E2. Os comandos abaixo partem de `entrega_e4/`, salvo indicação.

### 9.1 Treino (notebook `uva_testes_bagas.ipynb`, E2)

1. Crie o ambiente: `python -m venv env_uva` e `pip install -r requirements.txt`.
2. Baixe o WGISD (`git clone --depth 1 https://github.com/thsant/wgisd.git`) e organize os dados (as pastas [`data/imagens/`](data/imagens/) e [`data/labels/`](data/labels/) deste repositório só documentam a origem; os arquivos não são versionados):
   - imagens `.jpg` de `wgisd/data/` em `<PASTA_LOCAL>/images/`;
   - labels YOLO-seg (`.txt`, formato em [`data/labels/README.md`](data/labels/README.md)) em `<PASTA_LOCAL>/labels/`;
   - `train.txt` e `test.txt` do WGISD em `<BASE_DATASETS>/`.
3. Na seção 1 do notebook, ajuste `PROJETO_DIR`, `PASTA_LOCAL` e `BASE_DATASETS` (no original: `E:\Projeto_Uva\...`).
4. Rode a seção 2: ela gera `yolo_train.txt`, `yolo_test.txt` e o `wgisd.yaml` em `PROJETO_DIR` (`train: yolo_train.txt`, `val: yolo_test.txt`, classe `0: uva`). Ver §1.5 sobre o uso do teste como `val`.
5. Rode as células na ordem: setup → preparação → treino → bagas → análise/inferência → exportação ONNX.
6. Os pesos saem em `PROJETO_DIR/wgisd_treino_baga/weights/best.pt` (cópia em [`weights/best.pt`](weights/)).

### 9.2 Baselines e avaliação da E2

```bash
pip install -r requirements.txt

# Repositório do WGISD com train.txt, test.txt e test_masked.txt
git clone --depth 1 https://github.com/thsant/wgisd.git ../wgisd

# B0, B1 e modelo ajustado nas mesmas condições
python src/evaluate.py --wgisd ../wgisd --tune-b1 --methods b0 b1 ft --weights weights/best.pt

# Módulo de bagas (diâmetro em px; use --px-per-mm se houver escala)
python src/berries.py --weights weights/best.pt --source ../wgisd/extra/video_demo_frames/frame-00067.jpg
```

### 9.3 Backend (API)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate      Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                    # Windows: copy .env.example .env
uvicorn smartvine_backend.main:app --host 127.0.0.1 --port 8000
```

- Swagger: http://127.0.0.1:8000/docs · status: http://127.0.0.1:8000/health
- Se o `opencv-python` (com GUI) for instalado junto com o Ultralytics e der erro de `libxcb`/`libGL` em Linux sem interface gráfica: `pip uninstall -y opencv-python && pip install opencv-python-headless`.
- **MySQL (opcional):** descomente `pymysql`/`cryptography` no `requirements.txt` e defina `DB_URL=mysql+pymysql://USUARIO:SENHA@localhost:3306/smartvine_e3` no `.env`. Use um **banco novo**: o esquema mudou (sem caminhos de arquivo, com escala e latência) e o `create_all` não altera tabelas antigas.

### 9.4 Frontend (web)

```bash
cd web
pnpm install          # ou: npm install
pnpm dev              # http://localhost:3000
```

Por padrão o navegador chama a API em `http://127.0.0.1:8000`. Para outro endereço, crie `web/.env.local` a partir de `web/.env.example` (`NEXT_PUBLIC_API_URL=...`). Alternativa sem CORS: `BACKEND_URL=http://127.0.0.1:8000 NEXT_PUBLIC_API_URL=/backend pnpm dev` (o Next repassa `/backend/*` à API).

### 9.5 Demonstração rápida

1. Abra http://localhost:3000 e confira o selo **Online**.
2. Arraste as imagens de [`dados_exemplo/`](dados_exemplo/).
3. Mantenha 42 px/cm ou clique em **Calibrar na imagem**, marque dois pontos e informe a distância real. Se a foto tiver o marcador ArUco impresso, a escala é medida nele automaticamente.
4. Se quiser, ajuste as **Opções de medição** (faixa de bagas, filtro de bagas ocultas, calibre-alvo).
5. Clique em **Analisar** e baixe o CSV.

Sem navegador:

```bash
cd backend
python scripts/cliente_cli.py ../dados_exemplo/*.jpg --px-cm 42 --repeticoes 5 --sem-historico
```

### 9.6 App Android (APK)

**Instalar:** copie [`apk/dist-apk/SmartVine-debug.apk`](apk/dist-apk/SmartVine-debug.apk) para o celular (Android 7.0 / API 24 ou superior), abra o arquivo e permita "instalar apps desconhecidos". Não precisa de internet nem da API.

| Campo | Valor |
|---|---|
| Pacote | `br.smartvine.app` · versão `1.1` (código 2) · motor `4.1.0-android` |
| SDK | mínimo 24, alvo/compilação 36 |
| Tamanho | 24,7 MB (inclui `best.onnx` 13,4 MB, `opencv.js` 10,4 MB e o runtime ONNX em WASM) |
| SHA-256 | `644ec083557e002094f496c8ebe4f50b0fd930cb07eb38d43de48969221644af` |
| Novidades da 1.1 | escala por ArUco, faixa de bagas por domínio, filtro de bagas ocultas e calibre-alvo, com os mesmos números da API |
| Assinatura | chave de debug (para avaliação; para a Play Store use `pnpm apk:release` com um keystore próprio) |

**Gerar de novo** (requer Node 20+, pnpm, **JDK 21** e Android SDK com `platforms;android-36` e `build-tools;36.0.0`; defina `ANDROID_HOME`):

```bash
cd apk
pnpm install
pnpm apk:debug        # build web → cap sync → gradlew assembleDebug → dist-apk/SmartVine-debug.apk
```

O `pnpm build` copia automaticamente o `backend/modelos/best.onnx` e o `opencv.js` para `public/`. Para testar no navegador sem celular: `pnpm dev` (http://localhost:5173).

### 9.7 Reproduzir a avaliação do protótipo (E3)

```bash
git clone --depth 1 https://github.com/thsant/wgisd.git ../wgisd
pip install -r backend/requirements.txt

# (a) pipeline completo do protótipo: cachos, bagas, latência e exemplos
python avaliacao/avaliar_prototipo.py --wgisd ../wgisd

# (b) baselines B0/B1 e modelo adaptado no protocolo da E2 (baixa o yolov8n-seg.pt do COCO)
python src/evaluate.py --wgisd ../wgisd --methods b0 b1 ft \
  --weights backend/modelos/best.onnx \
  --b1-params resultados/metricas/b1_hsv_params.json \
  --out resultados/comparacao_baseline
```

As análises da revisão técnica têm instruções próprias na §12.

---

## 10. Origem dos dados, pesos, reprodutibilidade e licenças

| Item | Onde / como obter | Licença |
|---|---|---|
| WGISD (imagens, listas e anotações) | https://github.com/thsant/wgisd; registro em [`data/README.md`](data/README.md). Para rodar: `git clone --depth 1 https://github.com/thsant/wgisd.git` | CC BY-NC 4.0 |
| Imagens e labels usadas no treino | não versionadas; origem documentada em [`data/imagens/`](data/imagens/README.md) e [`data/labels/`](data/labels/README.md) | CC BY-NC 4.0 |
| Anotações de bagas (avaliação da E3) | `contrib/berries` do WGISD (Deng et al., 2020), não versionadas | CC BY-NC 4.0 |
| Dados de exemplo | [`dados_exemplo/`](dados_exemplo/): 3 imagens do conjunto de **teste** do WGISD, com atribuição | CC BY-NC 4.0 |
| `weights/best.pt` (6,8 MB) · `weights/best.onnx` (13,4 MB) | pesos gerados no treino da E2; hashes em [`weights/README.md`](weights/README.md) | AGPL-3.0 (Ultralytics) + uso não comercial (WGISD) |
| `backend/modelos/best.onnx` (13,4 MB) | peso usado pelo protótipo, reexportado do mesmo `best.pt`; hash e origem em [`backend/modelos/README.md`](backend/modelos/README.md) | AGPL-3.0 + uso não comercial |
| Código | este diretório (versão `4.0.0`) | — |
| Dependências | `requirements.txt` (treino e baselines), `backend/requirements.txt`, `web/package.json` + `web/pnpm-lock.yaml`, `apk/package.json` + `apk/pnpm-lock.yaml` | — |
| APK | [`apk/dist-apk/SmartVine-debug.apk`](apk/dist-apk/) (SHA-256 em §9.6) | — |
| Comandos | §9 | — |
| Segredos | nenhum no repositório. `.env` e `.env.local` estão no `.gitignore`; só `.env.example` é versionado. A configuração padrão (SQLite) não usa senha | — |

**Licenças:** pesos derivados do `yolov8n-seg.pt` (Ultralytics, **AGPL-3.0**: a redistribuição é permitida desde que o código continue aberto) e treinados no WGISD (**CC BY-NC 4.0**, uso não comercial com atribuição a Santos et al.). As imagens de `dados_exemplo/` seguem a licença do WGISD.

---

## 11. Limitações atuais

| # | Limitação | Efeito no uso |
|---|---|---|
| 1 | **Diâmetro em mm sem validação física:** o WGISD não tem medidas físicas das bagas, e a coleta com paquímetro ficou **fora do escopo** desta entrega. Estão medidas a localização das bagas (96,4%) e a escala por ArUco (0,8% de erro no teste sintético), mas não o erro do diâmetro | os mm são **estimativas não validadas**, e a comparação com o calibre-alvo é **indicativa**. A comparação com paquímetro (MAE, MAPE, Bland-Altman) fica como trabalho futuro |
| 2 | **Escala única por foto:** com ArUco, cada foto tem a sua escala; sem marcador, um px/cm vale para o lote inteiro. Em qualquer caso, um px/cm vale para a cena toda | erro em mm para cachos fora do plano do marcador ou a distâncias diferentes da câmera |
| 3 | **Até 5 bagas por cacho; raio de 6 a 32 px** por padrão | os limites assumem fotos de ≈ 2048 px a ≈ 1 m. Para outras distâncias ou para uva de mesa, escolha a faixa "Uva de vinho" ou "Uva de mesa" (web, app ou `dominio` na API), que converte a faixa em mm para px pela escala |
| 4 | **Cachos encostados ou no fundo** (ver §7.5) | contagem pode passar do real |
| 5 | **Sem dados reais de um produtor:** a avaliação usa o WGISD (dados representativos e autorizados) | o desempenho em outras variedades, câmeras e iluminação não foi medido |
| 6 | **Latência dominada pelas bagas** (≈ 0,7 s/img em CPU) | aceitável para lotes pequenos; lotes grandes levam minutos |
| 7 | Limitações da E2 continuam (§4.4): sem partição de validação própria e treino único (semente 0) | — |
| 8 | **APK assinado com chave de debug** e testado no build web em Chromium, não em aparelho físico | serve para instalar e avaliar; publicação exige assinatura de release e teste em celulares reais (tempo por foto varia com o processador) |
| 9 | **Diferença de domínio (risco central):** o WGISD é de uva de **vinho em espaldeira**, fotografada de lado; a uva de mesa no Nordeste costuma ser conduzida em **latada**, com cachos maiores fotografados de baixo | o desempenho em uva de mesa não foi medido: esta entrega não inclui fotos nem medidas de um parreiral de uva de mesa nem a entrevista com o produtor (fora do escopo) |
| 10 | **Poucas imagens de smartphone no teste** (9 em `test`, 4 em `test_masked`) | F1 de máscara no smartphone de 0,778 contra 0,789 na DSLR, com IoU 0,5; com tão poucas imagens, a diferença não é conclusiva |
| 11 | **Bagas parcialmente ocultas:** o filtro de suporte de borda removeu só 0,4% dos círculos | o tamanho do viés para baixo não foi medido (exigiria paquímetro); `Qtd_Bagas` informa quantas bagas entraram em cada média |
| 12 | **A proposta (E1) não foi reeditada** | as correções da revisão (fonte dos 95%, os 70% de assertividade, a Agrivale, a inovação e a diferença de domínio) valem a partir desta E3 e estão em `REVISAO_TECNICA.md` §1–3 |
| 13 | **Validação do uso não realizada:** o teste de tarefa com representante do público-alvo ficou fora do escopo por falta de tempo (§8) | não há evidência de que produtores ou técnicos entendam e usem o fluxo sem ajuda |
| 14 | **Baselines com uma semente só:** novos baselines (YOLOv8n-seg do zero, YOLOv8s-seg), 5 sementes com IC95% e validação cruzada não foram rodados (exigem GPU) | a diferença entre o modelo adaptado e B0/B1 é grande (F1 0,79 × 0,04–0,08), mas sem intervalo de confiança |
| 15 | **Caminhos fixos no notebook de treino** (`E:\Projeto_Uva\...`, §4.4 item 4) | precisam ser ajustados à mão antes de treinar de novo (§9.1) |

---

## 12. Revisão técnica e trabalhos relacionados

**Como rodar as análises da revisão** (≈ 5 min em CPU; baixa o WGISD se ele não existir em `../wgisd`):

```bash
cd notebooks
pip install -r ../backend/requirements.txt jupyter pandas matplotlib
jupyter nbconvert --to notebook --execute --inplace SmartVine_E3_revisao.ipynb   # ou abra no Jupyter/Colab
```

Principais resultados ([`resultados/revisao/`](resultados/revisao/)):

| Verificação | Resultado |
|---|---|
| Vazamento entre as partições de cachos e de bagas | nenhum (todas as interseções críticas são 0) |
| F1 de máscara em `test_masked` com IoU 0,3 / 0,5 / 0,8 | 0,869 / 0,788 / 0,406 |
| F1 de máscara com IoU 0,5: DSLR × smartphone | 0,789 (23 img) × 0,778 (4 img) |
| Bagas: resolução original × 640 px | 3.648 bagas (precisão 0,964) × 7 bagas |
| Faixa de raios por domínio (vinho 6–18 mm) | precisão 0,973 com 3.115 bagas |
| Escala por ArUco (teste sintético, 42 px/cm) | 41,67 px/cm (−0,8%) |
| Paridade API × APK nas opções novas (bagas e ArUco) | 18 de 18 casos idênticos; ArUco 41,667 px/cm nos dois |
| "95% da uva de mesa" | conferido: é das **exportações**. PE + BA = 98,0% (2024) e 97,6% (2025) do peso exportado de uva fresca (Comex Stat) |
| Validação com paquímetro | fora do escopo desta entrega (§11, item 1) |
| Novos baselines, 5 sementes, IC95% | fora do escopo desta entrega (§11, item 14) |

### Trabalhos relacionados

| Trabalho | Método | Sensor | Referência de escala | Erro (mm) | Tipo de uva |
|---|---|---|---|---|---|
| WineOz SmartGrape (Schmidtke, 2018; CSU 1501) | 5 etapas: sonda, cinza, equalização, Hough e SVM | smartphone Android | sonda de 0,8 cm no cacho | sem MAE publicado; baixa correlação com o Dyostem nos testes de 2018 | vinho |
| Roscher et al. (2014) | estruturas circulares + CRF | câmera RGB | objeto de referência | correlação de 0,88 com a medida manual | vinho |
| Li et al. (2026), *Hort. J.* | YOLOv8s (caixa da baga) | câmera de mão | régua de 1 cm na imagem | MAE 0,8 mm (n = 89, bagas destacadas em fundo branco) | vinho |
| Santos et al. (2020) | Mask R-CNN (cachos) | DSLR + smartphone | — | — | vinho |
| **SmartVine** | YOLOv8n-seg + Hough dentro da máscara | smartphone (offline) ou web | ArUco no plano do cacho | não medido (sem paquímetro) | **mesa** (alvo) |

A inovação defensável **não** é medir bagas por foto com Hough, que já existe. É a combinação de três coisas: máscara do cacho por segmentação de instância, medição dentro da máscara com escala por ArUco e aplicação para o pequeno produtor de uva de mesa do Nordeste, inclusive offline.

### Referências

As referências completas, em ABNT e com DOI ou link, estão em [`REVISAO_TECNICA.md`](REVISAO_TECNICA.md) §7: Ammoniaci et al. (2021), Ariza-Sentís et al. (2023), Comex Stat/MDIC (2026), Deng et al. (2020), Garrido-Jurado et al. (2014), Jocher et al. (2023), Khoroshevsky et al. (2021), Li et al. (2026), Roscher et al. (2014), Santos et al. (2019, 2020) e Schmidtke (2018).

---

## 13. Checklists do material esperado (E2 e E3)

### 13.1 E2 — dados preparados e primeira adaptação

- [x] Repositório atualizado (notebook, código de avaliação, relatórios nesta pasta)
- [x] Limpeza, rotulagem e pré-processamento documentados (§1.2–1.4)
- [x] Partições de treino e teste justificadas, com o protocolo de validação explicado (§1.5)
- [x] Baseline comparável avaliado nas mesmas condições de teste (§2, §4.1)
- [x] Fine-tuning inicial: código, configuração, parâmetros ajustados, hiperparâmetros e ambiente (§3.1–3.4)
- [x] Evidências de execução: log, curvas e métricas (§3.5)
- [x] Primeiros resultados, limitações e próximo passo até a E3 (§4)
- [x] Instruções de execução (§9.1–9.2)
- [x] Registro da origem dos dados (§1.1, §10)
- [x] Pesos entregues de forma permitida pela licença (§10)

### 13.2 E3 — protótipo integrado ao fluxo real de uso

A lista detalhada de ajustes está em [`AJUSTES_FINAIS.md`](AJUSTES_FINAIS.md).

| Item exigido | Onde |
|---|---|
| Fluxo funcional (entrada → processamento → saída útil) | §5, `web/`, `backend/` |
| Inferência com o modelo do grupo; pré/pós-processamento e dependências | §6, `backend/smartvine_backend/pipeline.py`, `backend/modelos/best.onnx` |
| Comparação com baseline em dados não usados no ajuste | §7.2, `resultados/comparacao_baseline/` |
| Métricas, exemplos de sucesso e falha, custo/latência | §7.2–7.5, `resultados/metricas/`, `resultados/exemplos/` |
| Validação do uso com representante do público-alvo | **não realizado** (fora do escopo por tempo): §8 e §11, item 13 |
| README, dependências, comandos, dados de exemplo, pesos | §9, §10, `dados_exemplo/`, `weights/`, `backend/modelos/` |
| Sem segredos no repositório | `.gitignore`, `.env.example` |
| Versão identificada do código | API `4.0.0`, tag `e3-v1.0` |
| Protótipo executável | §9.3–9.5 (web + API) e §9.6 (APK Android em `apk/dist-apk/`) |
| Comparação de telas web × app | §5.4 |
| Resultados experimentais | `resultados/` |
| Lista de ajustes finais | `AJUSTES_FINAIS.md` |
| Limitação de dados reais explicitada | §11, item 5 |
| Resposta à revisão técnica | [`REVISAO_TECNICA.md`](REVISAO_TECNICA.md), notebook [`notebooks/SmartVine_E3_revisao.ipynb`](notebooks/SmartVine_E3_revisao.ipynb), `resultados/revisao/` |
| Material da E2 incluído e atualizado nesta pasta | Parte 1 (§1–4), `notebooks/uva_testes_bagas.ipynb`, `data/`, `src/`, `weights/`, `resultados/{metricas,figuras,treino_ft0,bagas}/` |
| Texto do Pull Request | [`PR_E3.md`](PR_E3.md) |

---

# Parte 4 — E4: apresentação e entrega final

A E4 não altera o código, o modelo nem os números da E3. Ela consolida o projeto em um relatório, nos slides e numa demonstração preparada. A integridade foi conferida rodando de novo o pipeline desta pasta em `dados_exemplo/`: `CDY_2054` continua com 14 cachos, 12 medidos e 51 bagas, como na E3.

## 14. Relatório técnico

[`RELATORIO_TECNICO.md`](RELATORIO_TECNICO.md) traz, em um texto só: problema e beneficiário (§1), fundamentação e correspondência método × implementação (§2), dados e partições (§3), implementação do ajuste e do protótipo (§4), experimentos com baselines, sensibilidade, bagas, escala e custo (§5), análise de falhas (§6), o caso da demonstração (§7), limitações, cuidados de uso e trabalho futuro (§8) e referências em ABNT (§9). Cada número aponta para o arquivo de `resultados/` de onde saiu.

## 15. Slides

[`slides/SmartVine_E4_apresentacao.pdf`](slides/SmartVine_E4_apresentacao.pdf) tem 16 slides: 1 capa · 2 contexto · 3 trabalhos relacionados · 4 metodologia · 5 resultados preliminares · 6 dados (WGISD) · 7 treinamento · 8 baselines · 9 sensibilidade · 10 exemplos de sucesso e falha · 11 demonstração · 12 protótipo · 13 limitações · 14 conclusões · 15 referências · 16 encerramento.

## 16. Demonstração do caso completo

Caso: `dados_exemplo/CDY_2054.jpg` (imagem do teste, nunca usada no ajuste), escala de 42 px/cm, opções padrão.

| Saída | Valor |
|---|---|
| Cachos detectados / com bagas medidas | 14 / 12 |
| Bagas medidas | 51 |
| Diâmetro médio por cacho (média do lote) | 9,52 mm |

A saída de referência está em [`resultados/demonstracao/`](resultados/demonstracao/) (imagem anotada, CSV por cacho e JSON). O roteiro passo a passo, com checklist antes da aula, falas, limitações a declarar e plano B, está em [`apresentacao/ROTEIRO_DEMONSTRACAO.md`](apresentacao/ROTEIRO_DEMONSTRACAO.md). Para subir a API e a web, ver §9.3–9.5; o APK, §9.6.

**Custo de operação** (§7.4): 0,80 s por foto em CPU com 2 vCPU, cerca de 0,6 GB de RAM, sem GPU nem serviço pago; no APK, 4,7 s por foto e nenhum custo de servidor.

**Cuidados de uso:** o SmartVine é apoio à decisão e não deve decidir raleio ou colheita sem supervisão. Os mm são estimativas (sem validação com paquímetro), a escala só vale no plano do marcador e o modelo não foi testado em uva de mesa (§11).

## 17. Defesa técnica e contribuições

[`apresentacao/GUIA_DEFESA.md`](apresentacao/GUIA_DEFESA.md) traz onde está cada parte do código (função e arquivo) e respostas preparadas para as perguntas prováveis: escolha do modelo, fine-tuning, validação, IoU, bagas, diâmetro, custo, domínio, privacidade e paridade com o APK.

[`apresentacao/CONTRIBUICOES.md`](apresentacao/CONTRIBUICOES.md): Marilio Cavalcanti de Moura e José Antonio trabalharam juntos em todas as etapas (dados, treino, baselines, avaliação, API, web, APK e documentação). Os dois explicam código, treino e resultados.

## 18. Checklist da E4

| Item exigido | Onde |
|---|---|
| Relatório técnico | [`RELATORIO_TECNICO.md`](RELATORIO_TECNICO.md) |
| Slides | [`slides/SmartVine_E4_apresentacao.pdf`](slides/SmartVine_E4_apresentacao.pdf) |
| Repositório final com README | esta pasta, este README |
| Versão identificada | API `4.0.0`, tag `e4-v1.0` |
| Contexto: problema, beneficiário, processo atual, resultado esperado | Relatório §1; slide 2 |
| Fundamentação: artigo, modelo, dados, correspondência método × implementação | Relatório §2–3; slides 3, 4 e 6 |
| Implementação, treino/adaptação, avaliação | Relatório §4–5; slides 4–9; Partes 1 e 2 deste README |
| Comparação com baseline, métricas e análise de falhas | Relatório §5–6; slides 8–10; `resultados/` |
| Demonstração de caso completo | §16; slides 11–12; `apresentacao/ROTEIRO_DEMONSTRACAO.md`; `resultados/demonstracao/` |
| Limitações, custo de operação e cuidados de uso | Relatório §5 e §8; slide 13; §11 |
| Conclusões: o que foi implementado, treinado, avaliado e aprendido | Relatório §8; slide 14 |
| Defesa técnica (código, treino e resultados) | `apresentacao/GUIA_DEFESA.md` |
| Contribuição de cada integrante | `apresentacao/CONTRIBUICOES.md`; slide 1 |
| Texto do Pull Request | [`PR_E4.md`](PR_E4.md) |
