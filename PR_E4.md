# E4 — Apresentação e entrega final do SmartVine

## Resumo

Entrega final do SmartVine (G02): relatório técnico, slides da apresentação de 20 minutos, roteiro da demonstração de um caso completo, guia de defesa e registro das contribuições. **O código, o modelo e os números são os mesmos da E3**; a E4 consolida e apresenta o projeto.

**Versão:** API `4.0.0` · tag sugerida `e4-v1.0` · pasta `entrega_e4/`.

## O que entra

- `RELATORIO_TECNICO.md`: problema e beneficiário, fundamentação com a correspondência método × implementação, dados, implementação, experimentos, falhas, demonstração, limitações, custo, cuidados de uso, trabalho futuro e referências em ABNT.
- `slides/SmartVine_E4_apresentacao.pdf`: os 16 slides da apresentação final.
- `apresentacao/ROTEIRO_DEMONSTRACAO.md`: checklist antes da aula, passo a passo ao vivo, limitações a declarar e plano B.
- `apresentacao/GUIA_DEFESA.md`: divisão do tempo, mapa do código e respostas preparadas.
- `apresentacao/CONTRIBUICOES.md`: os dois integrantes trabalharam juntos em todas as etapas.
- `resultados/demonstracao/`: saída de referência do caso `CDY_2054` (imagem anotada, CSV, JSON).
- README cumulativo com a Parte 4 (§14–18) e o checklist da E4.

## Resultados (os mesmos da E3; 58 imagens de teste)

| Método | F1 máscara (test_masked) | F1 caixa (test) | Erro de contagem (cachos/img) |
|---|---|---|---|
| B0: COCO sem ajuste | 0,043 | 0,032 | 14,33 |
| B1: regra HSV | 0,081 | 0,073 | 8,21 |
| **Adaptado (`best.onnx`)** | **0,788** | **0,764** | **2,16** |

Bagas: 96,4% dos círculos sobre uma baga anotada. Latência: 0,80 s por foto em CPU com 2 vCPU.

## Como conferir

1. Abrir `slides/SmartVine_E4_apresentacao.pdf`.
2. Subir a API e a web (README §9.3–9.5) e seguir `apresentacao/ROTEIRO_DEMONSTRACAO.md` com `dados_exemplo/CDY_2054.jpg` a 42 px/cm: deve dar 14 cachos, 12 medidos e 51 bagas.
3. Ou instalar `apk/dist-apk/SmartVine-debug.apk` e repetir offline.

## Limitações declaradas

Diâmetro em mm sem validação com paquímetro; modelo ajustado em uva de vinho (uva de mesa em latada não testada); escala única por foto; validação do treino apontando para o teste (só monitoramento) e uma semente; sem teste com usuário. Detalhes no relatório §8 e no README §11.
