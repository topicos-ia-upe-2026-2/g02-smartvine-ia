"""Avaliação do PROTÓTIPO (E3) em dados não usados no ajuste.

Roda exatamente o mesmo pipeline da API (`smartvine_backend.pipeline`) nas
imagens de teste do WGISD e mede:

  1. Cachos  : P / R / F1 de máscara (test_masked, 27 img) e de caixa (test, 58 img),
               mesmo protocolo da E2 (casamento guloso, IoU >= 0,5, conf 0,25, 640 px).
  2. Bagas   : precisão de localização das bagas medidas, usando os pontos de
               centro de todas as bagas (`contrib/berries`, Deng et al., 2020):
               uma baga medida é correta se existir um ponto anotado ainda não
               usado dentro do círculo. Não há anotação de diâmetro no WGISD.
  3. Latência: pré-processamento, inferência, pós-processamento e renderização (ms).
  4. Exemplos: as 2 imagens com maior e as 2 com menor F1 de máscara (sucesso/falha).

Uso (a partir de entrega_e3/):
    python avaliacao/avaliar_prototipo.py --wgisd ../wgisd --weights backend/modelos/best.onnx
"""

from __future__ import annotations

import argparse
import base64
import csv
import json
import platform
import sys
import time
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np

RAIZ_E3 = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ_E3 / "backend"))
sys.path.insert(0, str(RAIZ_E3 / "src"))

from metrics import Counts, box_iou_matrix, greedy_match, mask_iou_matrix  # noqa: E402
from smartvine_backend import pipeline  # noqa: E402

IOU = 0.5
CONF = 0.25
IMGSZ = 640


def ler_lista(path: Path) -> list[str]:
    return [Path(l.strip()).stem for l in path.read_text().splitlines() if l.strip()]


def gt_caixas(data_dir: Path, nome: str, w: int, h: int) -> np.ndarray:
    rows = np.loadtxt(data_dir / f"{nome}.txt", ndmin=2)
    cx, cy, bw, bh = rows[:, 1] * w, rows[:, 2] * h, rows[:, 3] * w, rows[:, 4] * h
    return np.stack([cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2], axis=1)


def gt_mascaras(data_dir: Path, nome: str) -> list[np.ndarray]:
    m = np.load(data_dir / f"{nome}.npz")["arr_0"]
    return [m[:, :, i] > 0 for i in range(m.shape[2])]


def gt_bagas(wgisd: Path, nomes: list[str]) -> dict[str, np.ndarray]:
    """Pontos de centro de TODAS as bagas visíveis (Deng et al., 2020: contrib/berries)."""
    pontos = {}
    for nome in nomes:
        arq = wgisd / "contrib" / "berries" / f"{nome}-berries.txt"
        if arq.exists():
            pontos[nome] = np.loadtxt(arq, ndmin=2)[:, :2]
    return pontos


def casar_bagas(bagas: list[tuple[int, int, int]], pontos: np.ndarray) -> int:
    if len(bagas) == 0 or len(pontos) == 0:
        return 0
    usados = np.zeros(len(pontos), dtype=bool)
    tp = 0
    for x, y, r in bagas:
        d = np.hypot(pontos[:, 0] - x, pontos[:, 1] - y)
        d[usados] = np.inf
        j = int(np.argmin(d))
        if d[j] <= r:
            usados[j] = True
            tp += 1
    return tp


def resumo(valores: list[float]) -> dict:
    a = np.asarray(valores)
    return {"media": round(float(a.mean()), 1), "p50": round(float(np.percentile(a, 50)), 1),
            "p95": round(float(np.percentile(a, 95)), 1), "max": round(float(a.max()), 1)}


def figura_exemplo(img: np.ndarray, gts: list[np.ndarray], analise: dict, titulo: str, destino: Path) -> None:
    esquerda = img.copy()
    for m in gts:
        contornos, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(esquerda, contornos, -1, (255, 255, 0), 3)
    direita = cv2.imdecode(np.frombuffer(base64.b64decode(pipeline.renderizar(img, analise, largura_max=img.shape[1])), np.uint8), cv2.IMREAD_COLOR)
    painel = np.hstack([esquerda, direita])
    escala = 1800 / painel.shape[1]
    painel = cv2.resize(painel, None, fx=escala, fy=escala, interpolation=cv2.INTER_AREA)
    faixa = np.full((44, painel.shape[1], 3), 255, np.uint8)
    cv2.putText(faixa, titulo, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.putText(faixa, "esq.: anotacao WGISD  |  dir.: prototipo", (painel.shape[1] - 560, 30),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (80, 80, 80), 2, cv2.LINE_AA)
    cv2.imwrite(str(destino), np.vstack([faixa, painel]), [cv2.IMWRITE_JPEG_QUALITY, 85])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--wgisd", type=Path, required=True)
    ap.add_argument("--weights", default=str(RAIZ_E3 / "backend/modelos/best.onnx"))
    ap.add_argument("--pixels-por-cm", type=float, default=42.0)
    ap.add_argument("--out", type=Path, default=RAIZ_E3 / "resultados")
    args = ap.parse_args()

    data_dir = args.wgisd / "data"
    (args.out / "metricas").mkdir(parents=True, exist_ok=True)
    (args.out / "exemplos").mkdir(parents=True, exist_ok=True)

    model = pipeline.carregar_modelo(args.weights)
    model.predict(np.zeros((640, 640, 3), np.uint8), imgsz=IMGSZ, verbose=False)  # aquecimento

    nomes_masked = set(ler_lista(args.wgisd / "test_masked.txt"))
    nomes_test = ler_lista(args.wgisd / "test.txt")
    pontos_bagas = gt_bagas(args.wgisd, nomes_test)

    caixa_test, caixa_masked, mascara_masked = Counts(), Counts(), Counts()
    bagas_tp = bagas_total = 0
    bagas_imgs = 0
    lat = defaultdict(list)
    por_imagem = []

    for nome in nomes_test:
        img = cv2.imread(str(data_dir / f"{nome}.jpg"))
        h, w = img.shape[:2]
        analise = pipeline.analisar(model, img, args.pixels_por_cm, conf=CONF, imgsz=IMGSZ)
        t0 = time.perf_counter()
        pipeline.renderizar(img, analise)
        lat["renderizacao"].append((time.perf_counter() - t0) * 1000)
        for k, v in analise["latencia_ms"].items():
            lat[k].append(v)

        scores = analise["_confiancas"]
        n_pred = len(scores)
        gtb = gt_caixas(data_dir, nome, w, h)
        tp_box = greedy_match(box_iou_matrix(analise["_caixas"], gtb), scores, IOU)
        caixa_test.add(tp_box, n_pred, len(gtb))
        linha = {"imagem": nome, "gt_cachos": len(gtb), "pred_cachos": n_pred, "TP_caixa": tp_box,
                 "cachos_medidos": analise["cachos_com_medicao"], "latencia_ms": analise["latencia_ms"]["total"]}

        if nome in nomes_masked:
            gtm = gt_mascaras(data_dir, nome)
            tp_m = greedy_match(mask_iou_matrix(analise["_mascaras"], gtm), scores, IOU)
            mascara_masked.add(tp_m, n_pred, len(gtm))
            caixa_masked.add(greedy_match(box_iou_matrix(analise["_caixas"], gtb), scores, IOU), n_pred, len(gtb))
            p = tp_m / n_pred if n_pred else 0.0
            r = tp_m / len(gtm) if gtm else 0.0
            linha["F1_mascara"] = round(2 * p * r / (p + r), 3) if p + r else 0.0
            del gtm

        if nome in pontos_bagas:
            bagas = [b for lista in analise["_bagas"] for b in lista]
            bagas_tp += casar_bagas(bagas, pontos_bagas[nome])
            bagas_total += len(bagas)
            bagas_imgs += 1
            linha["bagas_medidas"] = len(bagas)
        por_imagem.append(linha)
        print(f"{nome}: {n_pred} pred / {len(gtb)} gt  ({analise['latencia_ms']['total']:.0f} ms)")

    com_f1 = sorted((l for l in por_imagem if "F1_mascara" in l), key=lambda l: l["F1_mascara"])
    exemplos = [("falha", l) for l in com_f1[:2]] + [("sucesso", l) for l in com_f1[-2:]]
    for tipo, l in exemplos:
        titulo = f"{tipo.upper()} - {l['imagem']}  F1 mascara={l['F1_mascara']:.2f}  pred={l['pred_cachos']} gt={l['gt_cachos']}"
        img = cv2.imread(str(data_dir / f"{l['imagem']}.jpg"))
        analise = pipeline.analisar(model, img, args.pixels_por_cm, conf=CONF, imgsz=IMGSZ)
        figura_exemplo(img, gt_mascaras(data_dir, l["imagem"]), analise, titulo,
                       args.out / "exemplos" / f"{tipo}_{l['imagem']}.jpg")

    resultado = {
        "modelo": Path(args.weights).name,
        "ambiente": {"python": platform.python_version(), "sistema": platform.platform(),
                     "processador": platform.processor() or platform.machine()},
        "condicoes": {"iou": IOU, "conf": CONF, "imgsz": IMGSZ, "retina_masks": True},
        "test_masked": {"imagens": len(nomes_masked), "mascara": mascara_masked.summary(), "caixa": caixa_masked.summary()},
        "test": {"imagens": len(nomes_test), "caixa": caixa_test.summary()},
        "bagas": {"imagens_com_anotacao": bagas_imgs, "bagas_medidas": bagas_total, "bagas_corretas": bagas_tp,
                  "precisao_localizacao": round(bagas_tp / bagas_total, 3) if bagas_total else None},
        "latencia_ms_por_imagem": {k: resumo(v) for k, v in lat.items()},
        "exemplos": [{"tipo": t, "imagem": l["imagem"], "F1_mascara": l["F1_mascara"]} for t, l in exemplos],
    }
    (args.out / "metricas" / "prototipo_e3.json").write_text(json.dumps(resultado, indent=2, ensure_ascii=False))

    campos = ["imagem", "gt_cachos", "pred_cachos", "TP_caixa", "F1_mascara", "cachos_medidos", "bagas_medidas", "latencia_ms"]
    with open(args.out / "metricas" / "por_imagem_e3.csv", "w", newline="") as f:
        wr = csv.DictWriter(f, fieldnames=campos, extrasaction="ignore")
        wr.writeheader()
        wr.writerows(por_imagem)

    print(json.dumps({k: resultado[k] for k in ("test_masked", "test", "bagas", "latencia_ms_por_imagem")}, indent=2))


if __name__ == "__main__":
    main()
