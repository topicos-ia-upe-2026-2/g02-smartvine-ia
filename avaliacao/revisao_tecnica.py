"""Análises pedidas na revisão técnica (E3).

Funções usadas pelo notebook `notebooks/SmartVine_E3_revisao.ipynb`:

  - checar_vazamento      : cruza as partições do WGISD (cachos e bagas).
  - camera_da_imagem      : DSLR (2048x1365) ou smartphone Motorola Z2 (2048x1536).
  - coletar_predicoes     : roda o pipeline do protótipo uma vez por imagem de teste
                            e guarda IoUs, confianças e bagas (várias configurações).
  - varredura_iou         : P / R / F1 com IoU de 0,3 a 0,8 (como Santos et al., 2020),
                            separado por câmera.
  - avaliar_bagas         : precisão de localização das bagas (pontos de Deng et al.)
                            e estatísticas do diâmetro por configuração.
"""

from __future__ import annotations

import sys
import time
from dataclasses import dataclass, field
from pathlib import Path

import cv2
import numpy as np
import pandas as pd

RAIZ_E3 = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ_E3 / "backend"))
sys.path.insert(0, str(RAIZ_E3 / "src"))

from metrics import box_iou_matrix, greedy_match, mask_iou_matrix  # noqa: E402
from smartvine_backend import pipeline  # noqa: E402

LIMIARES_IOU = (0.3, 0.4, 0.5, 0.6, 0.7, 0.8)


# --------------------------------------------------------------------------- dados

def ler_lista(path: Path) -> list[str]:
    return [Path(l.split()[0]).stem for l in Path(path).read_text().splitlines() if l.strip()]


def checar_vazamento(wgisd: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Tamanho de cada partição e interseções (em imagens) entre elas."""
    wgisd = Path(wgisd)
    listas = {
        "train": ler_lista(wgisd / "train.txt"),
        "test": ler_lista(wgisd / "test.txt"),
        "train_masked": ler_lista(wgisd / "train_masked.txt"),
        "test_masked": ler_lista(wgisd / "test_masked.txt"),
        "train_berries": ler_lista(wgisd / "train_berries.txt"),
        "val_berries": ler_lista(wgisd / "val_berries.txt"),
        "test_berries": ler_lista(wgisd / "test_berries.txt"),
    }
    conjuntos = {k: set(v) for k, v in listas.items()}
    tamanhos = pd.DataFrame(
        [{"particao": k, "imagens": len(s),
          "linhas": len(listas[k])} for k, s in conjuntos.items()]
    )
    nomes = list(conjuntos)
    inter = pd.DataFrame(0, index=nomes, columns=nomes)
    for a in nomes:
        for b in nomes:
            inter.loc[a, b] = len(conjuntos[a] & conjuntos[b])
    return tamanhos, inter


def camera_da_imagem(caminho: Path) -> str:
    """O WGISD redimensionou as fotos da DSLR para 2048x1365 e as do smartphone para 2048x1536."""
    img = cv2.imread(str(caminho), cv2.IMREAD_REDUCED_GRAYSCALE_8)
    if img is None:
        raise FileNotFoundError(caminho)
    altura = img.shape[0] * 8
    return "smartphone" if altura > 1450 else "dslr"


def variedade(nome: str) -> str:
    return nome.split("_")[0]


def gt_caixas(data_dir: Path, nome: str, w: int, h: int) -> np.ndarray:
    rows = np.loadtxt(data_dir / f"{nome}.txt", ndmin=2)
    cx, cy, bw, bh = rows[:, 1] * w, rows[:, 2] * h, rows[:, 3] * w, rows[:, 4] * h
    return np.stack([cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2], axis=1)


def gt_mascaras(data_dir: Path, nome: str) -> list[np.ndarray]:
    m = np.load(data_dir / f"{nome}.npz")["arr_0"]
    return [m[:, :, i] > 0 for i in range(m.shape[2])]


def pontos_bagas(wgisd: Path, nome: str) -> np.ndarray | None:
    arq = Path(wgisd) / "contrib" / "berries" / f"{nome}-berries.txt"
    return np.loadtxt(arq, ndmin=2)[:, :2] if arq.exists() else None


# --------------------------------------------------------------------- predições

@dataclass
class ConfigBagas:
    """Uma variação do módulo de bagas a comparar."""

    nome: str
    params: pipeline.ParametrosBagas = field(default_factory=pipeline.ParametrosBagas)
    largura_trabalho: int | None = None  # None = resolução original; ex.: 640 simula o redimensionamento


def _bagas_em_largura(img_rgb: np.ndarray, mascara: np.ndarray, cfg: ConfigBagas) -> list[dict]:
    if cfg.largura_trabalho is None or cfg.largura_trabalho >= img_rgb.shape[1]:
        return pipeline.encontrar_bagas_detalhado(img_rgb, mascara, cfg.params)
    f = cfg.largura_trabalho / img_rgb.shape[1]
    tam = (cfg.largura_trabalho, round(img_rgb.shape[0] * f))
    img_r = cv2.resize(img_rgb, tam, interpolation=cv2.INTER_AREA)
    m_r = cv2.resize(mascara.astype(np.uint8), tam, interpolation=cv2.INTER_NEAREST)
    p = cfg.params
    p_r = pipeline.ParametrosBagas(
        max_bagas=p.max_bagas,
        min_raio_px=max(2, round(p.min_raio_px * f)),
        max_raio_px=max(4, round(p.max_raio_px * f)),
        min_dist_px=max(3, round(p.min_dist_px * f)),
        min_suporte_borda=p.min_suporte_borda,
        max_sobreposicao=p.max_sobreposicao,
    )
    bagas = pipeline.encontrar_bagas_detalhado(img_r, m_r, p_r)
    return [{**b, "x": round(b["x"] / f), "y": round(b["y"] / f), "r": b["r"] / f} for b in bagas]


def coletar_predicoes(model, wgisd: Path, configs: list[ConfigBagas], nomes: list[str] | None = None,
                      conf: float = 0.25, imgsz: int = 640, verbose: bool = True) -> list[dict]:
    """Roda o modelo do protótipo uma vez por imagem de teste e guarda o necessário para as métricas."""
    wgisd = Path(wgisd)
    data_dir = wgisd / "data"
    nomes = nomes or ler_lista(wgisd / "test.txt")
    masked = set(ler_lista(wgisd / "test_masked.txt"))
    registros = []
    for k, nome in enumerate(nomes, 1):
        caminho = data_dir / f"{nome}.jpg"
        img = cv2.imread(str(caminho))
        h, w = img.shape[:2]
        sem_bagas = pipeline.ParametrosBagas(max_bagas=0)
        analise = pipeline.analisar(model, img, 42.0, conf=conf, imgsz=imgsz, params=sem_bagas)
        scores = analise["_confiancas"]
        reg = {
            "imagem": nome, "camera": camera_da_imagem(caminho), "variedade": variedade(nome),
            "largura": w, "altura": h, "scores": scores,
            "iou_caixa": box_iou_matrix(analise["_caixas"], gt_caixas(data_dir, nome, w, h)),
            "n_gt_caixa": len(gt_caixas(data_dir, nome, w, h)),
            "iou_mascara": None, "n_gt_mascara": None, "bagas": {}, "tempo_bagas_ms": {},
        }
        if nome in masked:
            gtm = gt_mascaras(data_dir, nome)
            reg["iou_mascara"] = mask_iou_matrix(analise["_mascaras"], gtm)
            reg["n_gt_mascara"] = len(gtm)
            del gtm
        img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        for cfg in configs:
            t0 = time.perf_counter()
            reg["bagas"][cfg.nome] = [b for m in analise["_mascaras"] for b in _bagas_em_largura(img_rgb, m, cfg)]
            reg["tempo_bagas_ms"][cfg.nome] = (time.perf_counter() - t0) * 1000
        reg["pontos"] = pontos_bagas(wgisd, nome)
        registros.append(reg)
        if verbose:
            print(f"[{k:02d}/{len(nomes)}] {nome} ({reg['camera']}): {len(scores)} cachos")
    return registros


# --------------------------------------------------------------------- métricas

def _prf(tp: int, n_pred: int, n_gt: int) -> dict:
    p = tp / n_pred if n_pred else 0.0
    r = tp / n_gt if n_gt else 0.0
    f1 = 2 * p * r / (p + r) if p + r else 0.0
    return {"TP": tp, "FP": n_pred - tp, "FN": n_gt - tp, "P": round(p, 3), "R": round(r, 3), "F1": round(f1, 3)}


def varredura_iou(registros: list[dict], limiares=LIMIARES_IOU) -> pd.DataFrame:
    linhas = []
    grupos = {"todas": lambda r: True, "dslr": lambda r: r["camera"] == "dslr",
              "smartphone": lambda r: r["camera"] == "smartphone"}
    for tipo, chave_iou, chave_gt in (("mascara (test_masked)", "iou_mascara", "n_gt_mascara"),
                                       ("caixa (test)", "iou_caixa", "n_gt_caixa")):
        for grupo, filtro in grupos.items():
            regs = [r for r in registros if filtro(r) and r[chave_iou] is not None]
            if not regs:
                continue
            for t in limiares:
                tp = sum(greedy_match(r[chave_iou], r["scores"], t) for r in regs)
                n_pred = sum(len(r["scores"]) for r in regs)
                n_gt = sum(r[chave_gt] for r in regs)
                linhas.append({"avaliacao": tipo, "camera": grupo, "imagens": len(regs), "IoU": t,
                               **_prf(tp, n_pred, n_gt)})
    return pd.DataFrame(linhas)


def _casar_bagas(bagas: list[dict], pontos: np.ndarray) -> int:
    if not bagas or pontos is None or len(pontos) == 0:
        return 0
    usados = np.zeros(len(pontos), dtype=bool)
    tp = 0
    for b in bagas:
        d = np.hypot(pontos[:, 0] - b["x"], pontos[:, 1] - b["y"])
        d[usados] = np.inf
        j = int(np.argmin(d))
        if d[j] <= b["r"]:
            usados[j] = True
            tp += 1
    return tp


def avaliar_bagas(registros: list[dict]) -> pd.DataFrame:
    """Por configuração e câmera: bagas medidas, precisão de localização e diâmetro (px)."""
    linhas = []
    configs = list(registros[0]["bagas"]) if registros else []
    for cfg in configs:
        for grupo in ("todas", "dslr", "smartphone"):
            regs = [r for r in registros if r["pontos"] is not None and (grupo == "todas" or r["camera"] == grupo)]
            if not regs:
                continue
            bagas = [b for r in regs for b in r["bagas"][cfg]]
            tp = sum(_casar_bagas(r["bagas"][cfg], r["pontos"]) for r in regs)
            diam = np.array([2 * b["r"] for b in bagas]) if bagas else np.array([np.nan])
            sup = np.array([b["suporte_borda"] for b in bagas]) if bagas else np.array([np.nan])
            linhas.append({
                "config": cfg, "camera": grupo, "imagens": len(regs), "bagas_medidas": len(bagas),
                "bagas_corretas": tp, "precisao_localizacao": round(tp / len(bagas), 3) if bagas else None,
                "diametro_medio_px": round(float(np.nanmean(diam)), 2),
                "diametro_dp_px": round(float(np.nanstd(diam)), 2),
                "suporte_borda_medio": round(float(np.nanmean(sup)), 3),
                "tempo_medio_ms": round(float(np.mean([r["tempo_bagas_ms"][cfg] for r in regs])), 1),
            })
    return pd.DataFrame(linhas)

