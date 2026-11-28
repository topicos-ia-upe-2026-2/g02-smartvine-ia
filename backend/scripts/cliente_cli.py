"""Cliente de linha de comando da API SmartVine (substitui o antigo testar_visao.py).

Envia imagens ao POST /analisar com a escala escolhida, mostra a tabela por
cacho e mede a latência ponta a ponta (HTTP + modelo + bagas).
Por padrão NÃO grava nada; use --salvar-em para guardar CSV/imagens localmente.

Exemplos (a partir de entrega_e3/backend/):
    python scripts/cliente_cli.py ../dados_exemplo/CFR_1639.jpg --px-cm 42
    python scripts/cliente_cli.py ../dados_exemplo/*.jpg --repeticoes 5 --sem-historico
"""

from __future__ import annotations

import argparse
import base64
import csv
import statistics
import time
from pathlib import Path

import requests
from tabulate import tabulate


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("imagens", nargs="+", type=Path)
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--px-cm", type=float, default=42.0, help="Escala da imagem (pixels por cm)")
    ap.add_argument("--repeticoes", type=int, default=1, help="Repete o envio para medir latência")
    ap.add_argument("--sem-historico", action="store_true", help="Não registra métricas no histórico")
    ap.add_argument("--salvar-em", type=Path, help="Pasta local para salvar CSV e imagens anotadas")
    args = ap.parse_args()

    tempos, dados = [], None
    for rep in range(args.repeticoes):
        arquivos = [("files", (p.name, p.read_bytes(), "image/jpeg" if p.suffix.lower() in (".jpg", ".jpeg") else "image/png"))
                    for p in args.imagens]
        t0 = time.perf_counter()
        r = requests.post(
            f"{args.url}/analisar",
            files=arquivos,
            data={"pixels_por_cm": args.px_cm, "salvar_historico": str(not args.sem_historico).lower()},
            timeout=300,
        )
        tempos.append((time.perf_counter() - t0) * 1000)
        r.raise_for_status()
        dados = r.json()
        print(f"[{rep + 1}/{args.repeticoes}] {len(args.imagens)} imagem(ns) em {tempos[-1]:.0f} ms")

    assert dados is not None
    for item in dados["resultados_individuais"]:
        print(f"\n{item['fileName']}  ({item['largura_px']}x{item['altura_px']} px)  "
              f"cachos: {item['total_cachos_detectados']}  medidos: {item['cachos_com_medicao']}  "
              f"latência modelo+bagas: {item['latencia_ms']['total']:.0f} ms")
        linhas = [[c["Cacho_ID"], c["Confianca"], c["Qtd_Bagas"], c["Diametro_Medio_px"], c["Diametro_Medio_mm"],
                   f"{c['Diametro_Min_mm']} / {c['Diametro_Max_mm']}"] for c in item["csv_data"]]
        print(tabulate(linhas, headers=["ID", "Conf.", "Bagas", "Média px", "Média mm", "Mín/Máx mm"], tablefmt="github"))

    if dados["erros"]:
        print("\nArquivos ignorados:", dados["erros"])

    por_imagem = [t / len(args.imagens) for t in tempos]
    print(f"\nEscala usada: {dados['pixels_por_cm']} px/cm")
    print(f"Latência ponta a ponta por imagem: média {statistics.mean(por_imagem):.0f} ms"
          + (f" · p50 {statistics.median(por_imagem):.0f} ms · máx {max(por_imagem):.0f} ms" if len(tempos) > 1 else ""))

    if args.salvar_em:
        args.salvar_em.mkdir(parents=True, exist_ok=True)
        if dados["csv_completo"]:
            with open(args.salvar_em / "smartvine_resultado.csv", "w", newline="", encoding="utf-8") as f:
                w = csv.DictWriter(f, fieldnames=list(dados["csv_completo"][0]))
                w.writeheader()
                w.writerows(dados["csv_completo"])
        for item in dados["resultados_individuais"]:
            (args.salvar_em / f"anotada_{Path(item['fileName']).stem}.jpg").write_bytes(base64.b64decode(item["processed_image"]))
        print(f"Arquivos salvos localmente em {args.salvar_em}")


if __name__ == "__main__":
    main()
