# Peso usado pelo protótipo (E3)

| Arquivo | Tamanho | SHA-256 |
|---|---|---|
| `best.onnx` | 13,4 MB | `0fdd170785b1b97d38777fb974906cafe18cbee4c10f117d58c2d4a79675af1f` |

- **Modelo:** YOLOv8n-seg (Ultralytics 8.4), fine-tuning completo no WGISD, 1 classe (cacho de uva), entrada 640 px, eixos dinâmicos. Treino descrito no README principal ([`../../README.md`](../../README.md), §3).
- **Origem:** exportação ONNX do `best.pt` gerado no treino da E2 ([`../../weights/best.pt`](../../weights/)).
- **Hash diferente do `best.onnx` da E2** (`3fed83ad…`, em [`../../weights/`](../../weights/)): é uma nova exportação do mesmo `best.pt`. Nos dois conjuntos de teste ela dá **exatamente** os mesmos TP/FP/FN que o `best.pt` (ver `../../resultados/comparacao_baseline/`), então o comportamento é o mesmo.
- **Para gerar de novo** (a partir de `entrega_e3/`):

```python
from ultralytics import YOLO
YOLO("weights/best.pt").export(format="onnx", imgsz=640, dynamic=True)
```

- **Outro caminho:** defina `MODEL_PATH` no `.env` (aceita `.onnx` ou `.pt`).

## Licenças

Derivado do `yolov8n-seg.pt` (**AGPL-3.0**, Ultralytics) e treinado no WGISD (**CC BY-NC 4.0**): uso não comercial, com atribuição a Santos et al.
