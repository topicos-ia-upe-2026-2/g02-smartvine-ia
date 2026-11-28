# Guia de defesa

Os dois integrantes devem conseguir responder a qualquer pergunta abaixo. Slides: `slides/SmartVine_E4_apresentacao.pdf` (16 slides).

## Onde está cada parte do código

| Pergunta provável | Arquivo e função |
|---|---|
| Onde o modelo é carregado e roda? | `backend/smartvine_backend/pipeline.py` → `carregar_modelo`, `analisar` |
| Onde as bagas são medidas? | `pipeline.py` → `encontrar_bagas_detalhado`, `_suporte_borda` |
| Como px vira mm? | `pipeline.py` → `_px_para_mm`; ArUco em `escala_por_aruco` |
| Qual é o endpoint? | `backend/smartvine_backend/main.py` → `POST /analisar`, `GET /health`, `/lotes` |
| O que vai para o banco? | `backend/smartvine_backend/crud.py` e `models.py` (só números) |
| Onde foi o treino? | `notebooks/uva_testes_bagas.ipynb`, seção 3; config em `resultados/treino_ft0/args.yaml` |
| Como se calcula o F1? | `src/metrics.py` → `greedy_match`, `mask_iou_matrix`; `src/evaluate.py` → `evaluate` |
| Onde estão os baselines? | `src/evaluate.py` (`YoloPredictor`, `HSVPredictor`, `tune_b1`) e `src/baseline_hsv.py` |
| Como o protótipo foi avaliado? | `avaliacao/avaliar_prototipo.py` (usa o mesmo `pipeline.py`) |
| E o APK? | `apk/src/engine/pipeline.ts` (porta do `pipeline.py`), `worker.ts`, `motor.ts` |

## Perguntas e respostas preparadas

**Por que YOLOv8n-seg e não o Mask R-CNN do artigo?**
Precisávamos rodar em CPU comum e no celular. O YOLOv8n-seg tem 3,4 M parâmetros (13,4 MB em ONNX) e faz a inferência em 84 ms em 2 vCPU. O preço é ficar abaixo do artigo (0,788 contra ≈ 0,91, com protocolos diferentes).

**Vocês fizeram fine-tuning ou só usaram o modelo pronto?**
Fine-tuning completo: todas as camadas foram atualizadas e a cabeça passou de 80 classes do COCO para 1 classe. Sem o ajuste (B0), o F1 de máscara é 0,043.

**O val ser o teste não invalida o resultado?**
Não houve early stopping nem escolha de checkpoint ou hiperparâmetro por ele: as 50 épocas rodaram até o fim e o `best.pt` é a última época. Ainda assim é uma falha de protocolo e está declarada; a correção é uma partição de validação separada.

**Por que IoU 0,5 se o artigo usa 0,3?**
0,5 é mais exigente e é o padrão de detecção. Com 0,3, como no artigo, o F1 sobe para 0,869. Mostramos as duas.

**As bagas foram treinadas?**
Não. É transformada de Hough dentro da máscara do cacho, com CLAHE e filtro de sobreposição (o filtro de suporte de borda é opcional). Avaliamos só a localização: 96,4% dos círculos caem sobre uma baga anotada.

**O diâmetro em mm está certo?**
Não sabemos com precisão: o WGISD não tem diâmetro anotado e não fizemos coleta com paquímetro. Por isso tratamos os mm como estimativa e recomendamos conferir uma amostra à mão.

**Por que só até 5 bagas por cacho?**
Para medir as bagas mais visíveis, como o técnico faz na amostragem; mais círculos aumentam os falsos positivos em bagas parcialmente cobertas.

**Qual o custo de operação?**
Não usa GPU nem serviço pago: 0,80 s por foto em 2 vCPU e cerca de 0,6 GB de RAM. No APK, o custo de servidor é zero e a análise leva 4,7 s por foto.

**Funciona em uva de mesa?**
Não foi testado. O WGISD é uva de vinho em espaldeira. É o principal risco e o primeiro trabalho futuro.

**O que acontece com as fotos do usuário?**
A API processa em memória e não grava imagens nem CSV. O histórico guarda só números. O APK não envia nada.

**O APK dá o mesmo resultado da API?**
Sim: em 6 cachos × 3 configurações, 18 de 18 casos idênticos, inclusive o suporte de borda; o ArUco deu 41,667 px/cm nas duas versões.

**Qual a contribuição de cada um?**
Trabalhamos juntos em todas as partes (ver `CONTRIBUICOES.md`). Qualquer um dos dois pode explicar o treino, a avaliação, a API, a web e o APK.

**O que vocês fariam com mais tempo?**
Validar o diâmetro com paquímetro, fotografar uva de mesa em latada, separar validação e rodar 5 sementes, e reduzir a latência rodando o Hough só no recorte de cada cacho.
