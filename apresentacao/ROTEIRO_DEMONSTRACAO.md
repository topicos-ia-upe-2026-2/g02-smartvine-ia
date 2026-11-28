# Roteiro da demonstração (slide 11)

Caso de uso completo: **uma foto de cacho → cachos segmentados → bagas medidas → tabela em mm → CSV**.

Saída de referência (para conferir ao vivo): `resultados/demonstracao/` — 14 cachos detectados, 12 medidos, 51 bagas, diâmetro médio do lote 9,52 mm, com `dados_exemplo/CDY_2054.jpg` e 42 px/cm.

## Antes da aula (checklist)

- [ ] API rodando: `cd backend && uvicorn smartvine_backend.main:app --port 8000` .
- [ ] `GET /health` responde `"modelo_carregado": true`.
- [ ] Web rodando (`cd web && pnpm dev`) e mostrando **Online** no topo.
- [ ] Uma análise de aquecimento já feita (a primeira chamada carrega o modelo e é mais lenta).
- [ ] Celular com o APK instalado (`apk/dist-apk/SmartVine-debug.apk`) e a foto `CDY_2054.jpg` na galeria — opcional.
- [ ] Histórico limpo ou com só uma análise anterior, para não poluir a tela.

## Passo a passo ao vivo

| # | Ação | O que falar |
|---|---|---|
| 1 | Abrir a web, apontar o indicador **Online** | "A interface chama a API, que carrega o `best.onnx`." |
| 2 | Arrastar `dados_exemplo/CDY_2054.jpg` | "Uma foto do WGISD, do conjunto de teste; o modelo nunca a viu." |
| 3 | Digitar **42** px/cm (ou calibrar com dois cliques numa distância conhecida) | "Sem escala, só temos pixels. A escala vale para o plano do objeto de referência." |
| 4 | Clicar **Analisar** | Enquanto processa: "Primeiro o YOLO segmenta os cachos; depois o Hough procura círculos só dentro de cada máscara." |
| 5 | Mostrar a imagem anotada | "Verde: cacho medido. Laranja: cacho sem baga aceita. Círculos vermelhos: bagas." |
| 6 | Mostrar a tabela e ler um cacho | "Confiança, quantidade de bagas, diâmetro mínimo, médio e máximo em px e em mm." |
| 7 | Mostrar a latência por etapa | "A rede leva menos de 0,1 s; o gargalo é o módulo de bagas." |
| 8 | Baixar o CSV | "O CSV é gerado no navegador; nada fica gravado no servidor." |
| 9 | (Opcional) Repetir no APK, em modo avião | "Mesmo modelo e mesmo código de bagas, no celular: os mesmos 14 / 12 / 51." |

## Limitações a dizer durante a demonstração

- Os valores em **mm são estimativas**: não comparamos com paquímetro.
- Os cachos do fundo ficam menores em mm porque a escala é uma só por foto.
- O modelo foi ajustado em uva de vinho; uva de mesa em latada não foi testada.

## Se algo der errado

| Problema | Ação |
|---|---|
| Web mostra **Offline** | Reiniciar a API; se não voltar em 30 s, usar o APK no celular. |
| Análise demora mais de 10 s | Primeira chamada (aquecimento): esperar; se persistir, usar o APK. |
| Sem internet / projetor sem acesso à rede | Usar o APK no celular (offline). |
| Números diferentes dos de referência | Conferir se a escala é 42 px/cm e as opções padrão (filtro de suporte desligado, faixa geral, até 5 bagas). |
