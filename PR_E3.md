# E3 — Protótipo SmartVine integrado (web + API + modelo ajustado)

## Resumo

Aplicação web (Next.js) + API (FastAPI) que executa o YOLOv8n-seg ajustado no WGISD (`best.onnx`) e mede as bagas de cada cacho. O usuário envia as fotos, informa a escala em **px/cm** (ou calibra com dois cliques sobre uma régua na imagem), aciona a análise e recebe a imagem anotada, a tabela por cacho em px e mm e o CSV.

**Versão:** API `4.0.0` · tag sugerida `e3-v1.0`. Documentação completa em [`entrega_e3/README.md`](README.md).

## O que muda

- `entrega_e3/backend/`: API refatorada, com o pipeline de visão em `pipeline.py`, escala por requisição, nenhuma imagem ou CSV gravado no servidor e histórico só com métricas (SQLite por padrão).
- `entrega_e3/web/`: campo de escala, calibração na imagem, colunas em px e mm, latência por etapa, histórico numérico; o modo demonstração com dados aleatórios foi removido.
- `entrega_e3/apk/`: app Android offline (Capacitor) com o mesmo pipeline rodando no celular; APK pronto em `apk/dist-apk/SmartVine-debug.apk` (24,8 MB, Android 7+). Na foto `CDY_2054` dá os mesmos 14 cachos / 12 medidos / 51 bagas do backend Python. Comparação de telas web × app no README §5.4.
- `entrega_e3/avaliacao/`: avaliação do pipeline completo no teste do WGISD.
- `entrega_e3/resultados/`: comparação com os baselines, métricas, latência e exemplos de sucesso/falha.
- `entrega_e3/notebooks/` e `entrega_e3/REVISAO_TECNICA.md`: análises e resposta à revisão técnica.
- Material da E2 incluído nesta pasta (README cumulativo, Parte 1): notebook de treino `notebooks/uva_testes_bagas.ipynb`, `data/`, `src/`, `weights/`, `requirements.txt` e os resultados do treino e dos baselines em `resultados/{metricas,figuras,treino_ft0,bagas}/`.
- Lista de ajustes: [`AJUSTES_FINAIS.md`](AJUSTES_FINAIS.md).

## Resultados (58 imagens de teste, não usadas no ajuste; CPU com 2 vCPU)

| Método | F1 máscara (test_masked) | F1 caixa (test) | Erro de contagem (cachos/img) |
|---|---|---|---|
| B0: COCO sem ajuste | 0,043 | 0,032 | 14,33 |
| B1: regra HSV | 0,081 | 0,073 | 8,21 |
| **Adaptado (`best.onnx`)** | **0,788** | **0,764** | **2,16** |

- Bagas: 96,4% dos círculos medidos estão sobre uma baga anotada (3.515 de 3.648).
- Latência no servidor: 0,80 s/imagem em média (inferência 84 ms; módulo de bagas 716 ms). Ponta a ponta via HTTP: ≈ 1,1 s/imagem.

## Como testar

```bash
cd entrega_e3/backend && pip install -r requirements.txt && cp .env.example .env
uvicorn smartvine_backend.main:app --port 8000
cd ../web && pnpm install && pnpm dev     # http://localhost:3000
```

Use as imagens de `entrega_e3/dados_exemplo/`.

**Android:** instale `entrega_e3/apk/dist-apk/SmartVine-debug.apk` no celular (permitir apps desconhecidos). Funciona sem internet.

## Fora do escopo desta entrega

- Teste de tarefa com representante do público-alvo: não realizado por falta de tempo (README §8).
- Validação do diâmetro com paquímetro e novos baselines com várias sementes (README §11, itens 1 e 14).

## Depois do merge

- [ ] Criar a tag `e3-v1.0` no commit do merge.

## Checklist

- [x] Fluxo funcional: entrada → processamento → saída útil
- [x] Inferência com o modelo do grupo; pré/pós-processamento e dependências documentados
- [x] Comparação com os baselines em dados não usados no ajuste
- [x] Métricas, exemplos de sucesso e falha, latência
- [ ] Validação do uso com representante do público-alvo: **fora do escopo** (limitação declarada)
- [x] README, dependências, comandos, dados de exemplo, pesos
- [x] Nenhum segredo versionado (`.env` no `.gitignore`, só `.env.example`)
