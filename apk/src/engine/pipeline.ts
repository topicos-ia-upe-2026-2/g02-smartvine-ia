/**
 * pipeline.ts — Porte para o dispositivo do backend/smartvine_backend/pipeline.py.
 *
 * Mesmo fluxo da API, executado 100% offline no aparelho:
 *   1. Pré-processamento : RGBA → letterbox 640 px (cinza 114) → tensor CHW float32 / 255.
 *   2. Inferência        : YOLOv8n-seg ajustado no WGISD (best.onnx) via onnxruntime-web (WASM).
 *   3. Pós-processamento : NMS (IoU 0,7), máscaras na resolução original (equivalente a
 *                          `retina_masks=True`), CLAHE + Hough para até `max_bagas` bagas,
 *                          diâmetro em px e conversão para mm com a escala (px/cm).
 *   4. Renderização      : contornos, círculos e rótulos (mesmas cores da API).
 */

import type { InferenceSession, Tensor as OrtTensor } from "onnxruntime-web"
import type { CachoMedido, Latencia } from "../lib/tipos"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CV = any

export interface ParametrosBagas {
  maxBagas: number
  minRaioPx: number
  maxRaioPx: number
  minDistPx: number
  minSuporteBorda: number
  maxSobreposicao: number
}

export const PARAMETROS_PADRAO: ParametrosBagas = {
  maxBagas: 5,
  minRaioPx: 6,
  maxRaioPx: 32,
  minDistPx: 15,
  minSuporteBorda: 0,
  maxSobreposicao: 0.2,
}

export type Dominio = "vinho" | "mesa"

/** FAIXA_DIAMETRO_MM da API: uva de vinho (WGISD) e uva de mesa (ex.: BRS Vitória). */
export const FAIXA_DIAMETRO_MM: Record<Dominio, [number, number]> = {
  vinho: [6, 18],
  mesa: [10, 30],
}

/** parametros_por_escala() da API: faixa de diâmetro (mm) do domínio → raios do Hough (px). */
export function parametrosPorEscala(
  pixelsPorCm: number,
  dominio: Dominio,
  extra: Partial<ParametrosBagas> = {},
): ParametrosBagas {
  const [dMin, dMax] = FAIXA_DIAMETRO_MM[dominio]
  const pxPorMm = pixelsPorCm / 10
  const minRaio = Math.max(3, Math.floor((dMin / 2) * pxPorMm))
  const maxRaio = Math.max(minRaio + 2, Math.ceil((dMax / 2) * pxPorMm))
  return {
    ...PARAMETROS_PADRAO,
    minRaioPx: minRaio,
    maxRaioPx: maxRaio,
    minDistPx: Math.max(5, arredondarPar(1.5 * minRaio)),
    ...extra,
  }
}

export type SituacaoCalibre = "abaixo do alvo" | "dentro do alvo" | "acima do alvo"

export function classificarCalibre(diametroMm: number, alvo: [number, number] | null): SituacaoCalibre | null {
  if (!alvo) return null
  if (diametroMm < alvo[0]) return "abaixo do alvo"
  if (diametroMm > alvo[1]) return "acima do alvo"
  return "dentro do alvo"
}

export interface EscalaAruco {
  pixels_por_cm: number
  marcadores: number
  lado_medio_px: number
}

/** escala_por_aruco() da API: px/cm a partir de marcadores DICT_4X4_50 de lado conhecido. */
export function escalaPorAruco(cv: CV, imagem: ImagemRGBA, ladoMm: number): EscalaAruco | null {
  const rgba = cv.matFromImageData(imagem)
  const cinza = new cv.Mat()
  cv.cvtColor(rgba, cinza, cv.COLOR_RGBA2GRAY)
  rgba.delete()
  const dicionario = cv.getPredefinedDictionary(cv.DICT_4X4_50)
  const parametros = new cv.aruco_DetectorParameters()
  const refino = new cv.aruco_RefineParameters(10, 3, true)
  const detector = new cv.aruco_ArucoDetector(dicionario, parametros, refino)
  const cantos = new cv.MatVector()
  const ids = new cv.Mat()
  const rejeitados = new cv.MatVector()
  try {
    detector.detectMarkers(cinza, cantos, ids, rejeitados)
    const n = cantos.size()
    if (n === 0) return null
    const lados: number[] = []
    for (let i = 0; i < n; i++) {
      const c = cantos.get(i)
      const p = c.data32F as Float32Array
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4
        lados.push(Math.hypot(p[2 * k] - p[2 * j], p[2 * k + 1] - p[2 * j + 1]))
      }
      c.delete()
    }
    const ladoPx = lados.reduce((a, v) => a + v, 0) / lados.length
    return { pixels_por_cm: arred(ladoPx / (ladoMm / 10), 3), marcadores: n, lado_medio_px: arred(ladoPx, 2) }
  } finally {
    cinza.delete()
    cantos.delete()
    ids.delete()
    rejeitados.delete()
    detector.delete()
    refino.delete()
    parametros.delete()
    dicionario.delete()
  }
}

export interface ImagemRGBA {
  data: Uint8ClampedArray
  width: number
  height: number
}

export interface Baga {
  x: number
  y: number
  r: number
  suporte: number
}

export interface Deteccao {
  confianca: number
  caixa: [number, number, number, number]
  poligono: number[][]
  bagas: Baga[]
}

export interface AnaliseCompleta {
  largura_px: number
  altura_px: number
  pixels_por_cm: number
  total_cachos_detectados: number
  cachos_com_medicao: number
  cachos: CachoMedido[]
  latencia_ms: Latencia
  deteccoes: Deteccao[]
}

// Padrões de predição do Ultralytics 8.4 (cfg/default.yaml): iou = 0,5; max_det = 300.
const IOU_NMS = 0.5
const MAX_DET = 300
const N_MASCARAS = 32
const STRIDE = 32

/** np.round / round() do Python: arredondamento "meio para par". */
export function arredondarPar(v: number): number {
  const piso = Math.floor(v)
  const diff = v - piso
  if (diff > 0.5) return piso + 1
  if (diff < 0.5) return piso
  return piso % 2 === 0 ? piso : piso + 1
}

const arred = (v: number, casas: number) => {
  const f = 10 ** casas
  return arredondarPar(v * f) / f
}

const pxParaMm = (px: number, pixelsPorCm: number) => (px / pixelsPorCm) * 10

const agora = () => performance.now()

interface Letterbox {
  tensor: Float32Array
  largura: number
  altura: number
  ganhoX: number
  ganhoY: number
  padX: number
  padY: number
}

function letterbox(cv: CV, rgba: CV, imgsz: number): Letterbox {
  const h = rgba.rows
  const w = rgba.cols
  const ganho = Math.min(imgsz / h, imgsz / w)
  const nw = arredondarPar(w * ganho)
  const nh = arredondarPar(h * ganho)
  // Modo retangular do Ultralytics (auto=True em ONNX dinâmico): completa só até múltiplo de 32.
  const larguraEntrada = Math.ceil(nw / STRIDE) * STRIDE
  const alturaEntrada = Math.ceil(nh / STRIDE) * STRIDE
  const dw = (larguraEntrada - nw) / 2
  const dh = (alturaEntrada - nh) / 2
  const top = arredondarPar(dh - 0.1)
  const bottom = arredondarPar(dh + 0.1)
  const left = arredondarPar(dw - 0.1)
  const right = arredondarPar(dw + 0.1)

  const rgb = new cv.Mat()
  cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB)
  const redim = new cv.Mat()
  if (nw !== w || nh !== h) cv.resize(rgb, redim, new cv.Size(nw, nh), 0, 0, cv.INTER_LINEAR)
  else rgb.copyTo(redim)
  const pad = new cv.Mat()
  cv.copyMakeBorder(redim, pad, top, bottom, left, right, cv.BORDER_CONSTANT, new cv.Scalar(114, 114, 114, 255))

  const area = larguraEntrada * alturaEntrada
  const tensor = new Float32Array(3 * area)
  const px = pad.data as Uint8Array
  for (let i = 0, j = 0; i < area; i++, j += 3) {
    tensor[i] = px[j] / 255
    tensor[area + i] = px[j + 1] / 255
    tensor[2 * area + i] = px[j + 2] / 255
  }
  rgb.delete()
  redim.delete()
  pad.delete()
  return { tensor, largura: larguraEntrada, altura: alturaEntrada, ganhoX: nw / w, ganhoY: nh / h, padX: left, padY: top }
}

function iou(a: number[], b: number[]) {
  const x1 = Math.max(a[0], b[0])
  const y1 = Math.max(a[1], b[1])
  const x2 = Math.min(a[2], b[2])
  const y2 = Math.min(a[3], b[3])
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1)
  const ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
  return ua > 0 ? inter / ua : 0
}

interface Candidato {
  caixa: number[]
  conf: number
  coef: Float32Array
}

function decodificarSaida(saida: Float32Array, nAnchors: number, nCanais: number, conf: number): Candidato[] {
  const cands: Candidato[] = []
  for (let a = 0; a < nAnchors; a++) {
    const score = saida[4 * nAnchors + a]
    if (score <= conf) continue
    const cx = saida[a]
    const cy = saida[nAnchors + a]
    const w = saida[2 * nAnchors + a]
    const h = saida[3 * nAnchors + a]
    const coef = new Float32Array(N_MASCARAS)
    for (let k = 0; k < N_MASCARAS && 5 + k < nCanais; k++) coef[k] = saida[(5 + k) * nAnchors + a]
    cands.push({ caixa: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], conf: score, coef })
  }
  cands.sort((p, q) => q.conf - p.conf)
  const mantidos: Candidato[] = []
  for (const c of cands) {
    if (mantidos.every((m) => iou(m.caixa, c.caixa) <= IOU_NMS)) {
      mantidos.push(c)
      if (mantidos.length >= MAX_DET) break
    }
  }
  return mantidos
}

/** letterbox_span() do Ultralytics: região da imagem original dentro da entrada do modelo. */
function letterboxSpan(alturaEntrada: number, larguraEntrada: number, altura: number, largura: number) {
  const ganho = Math.min(alturaEntrada / altura, larguraEntrada / largura)
  const ch = Math.max(arredondarPar(altura * ganho), 1)
  const cw = Math.max(arredondarPar(largura * ganho), 1)
  return {
    top: arredondarPar((alturaEntrada - ch) / 2 - 0.1),
    left: arredondarPar((larguraEntrada - cw) / 2 - 0.1),
    ch,
    cw,
  }
}

/** Coordenada no protótipo (índice + peso) de cada linha/coluna da imagem original. */
function amostragem(n: number, span: number, inicio: number) {
  const idx = new Int32Array(n)
  const peso = new Float32Array(n)
  const escala = span / n
  for (let i = 0; i < n; i++) {
    const v = Math.min(Math.max((i + 0.5) * escala + inicio, inicio + 2), inicio + span - 2) / 4 - 0.5
    const base = Math.trunc(v)
    idx[i] = base
    peso[i] = v - base
  }
  return { idx, peso }
}

interface GradeMascara {
  ix: Int32Array
  wx: Float32Array
  iy: Int32Array
  wy: Float32Array
}

function gradeMascara(mh: number, mw: number, largura: number, altura: number): GradeMascara {
  const { top, left, ch, cw } = letterboxSpan(4 * mh, 4 * mw, altura, largura)
  const x = amostragem(largura, cw, left)
  const y = amostragem(altura, ch, top)
  return { ix: x.idx, wx: x.peso, iy: y.idx, wy: y.peso }
}

/**
 * Máscara binária (CV_8U, 0/1) na resolução original — porte de process_mask_local do
 * Ultralytics 8.4 (usado com retina_masks em imagens grandes): interpolação bilinear dos
 * logits do protótipo apenas dentro da caixa, limiar > 0.
 */
function gerarMascara(
  cv: CV,
  protos: Float32Array,
  mh: number,
  mw: number,
  grade: GradeMascara,
  coef: Float32Array,
  caixa: number[],
  largura: number,
  altura: number,
): { mascara: CV; pixels: number } {
  const area = mh * mw
  const logits = new Float32Array(area)
  for (let k = 0; k < N_MASCARAS; k++) {
    const c = coef[k]
    if (c === 0) continue
    const base = k * area
    for (let i = 0; i < area; i++) logits[i] += c * protos[base + i]
  }

  // crop_mask: mantém x1 <= coluna < x2 e y1 <= linha < y2 (caixa arredondada para cima).
  const x1 = Math.max(0, Math.min(largura, Math.ceil(caixa[0])))
  const y1 = Math.max(0, Math.min(altura, Math.ceil(caixa[1])))
  const x2 = Math.max(0, Math.min(largura, Math.ceil(caixa[2])))
  const y2 = Math.max(0, Math.min(altura, Math.ceil(caixa[3])))
  const mascara = cv.Mat.zeros(altura, largura, cv.CV_8U)
  if (x2 <= x1 || y2 <= y1) return { mascara, pixels: 0 }

  const bw = x2 - x1
  const colunas = new Float32Array(mh * bw)
  for (let py = 0; py < mh; py++) {
    const linha = py * mw
    for (let i = 0; i < bw; i++) {
      const X = x1 + i
      const a = grade.ix[X]
      const b = Math.min(a + 1, mw - 1)
      const va = logits[linha + a]
      colunas[py * bw + i] = va + grade.wx[X] * (logits[linha + b] - va)
    }
  }

  const d = mascara.data as Uint8Array
  let pixels = 0
  for (let Y = y1; Y < y2; Y++) {
    const a = grade.iy[Y]
    const b = Math.min(a + 1, mh - 1)
    const wy = grade.wy[Y]
    const la = a * bw
    const lb = b * bw
    const destino = Y * largura + x1
    for (let i = 0; i < bw; i++) {
      const va = colunas[la + i]
      if (va + wy * (colunas[lb + i] - va) > 0) {
        d[destino + i] = 1
        pixels++
      }
    }
  }
  return { mascara, pixels }
}

/** Maior contorno externo da máscara (como masks.xy do Ultralytics). */
function poligonoDaMascara(cv: CV, mascara: CV): number[][] {
  const contornos = new cv.MatVector()
  const hierarquia = new cv.Mat()
  cv.findContours(mascara, contornos, hierarquia, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
  let melhor = -1
  let maior = 0
  for (let i = 0; i < contornos.size(); i++) {
    const c = contornos.get(i)
    if (c.rows > maior) {
      maior = c.rows
      melhor = i
    }
    c.delete()
  }
  const pontos: number[][] = []
  if (melhor >= 0) {
    const c = contornos.get(melhor)
    const d = c.data32S as Int32Array
    for (let i = 0; i < c.rows; i++) pontos.push([d[2 * i], d[2 * i + 1]])
    c.delete()
  }
  contornos.delete()
  hierarquia.delete()
  return pontos
}

const N_ANGULOS = 48
const COS = Array.from({ length: N_ANGULOS }, (_, i) => Math.cos((2 * Math.PI * i) / N_ANGULOS))
const SEN = Array.from({ length: N_ANGULOS }, (_, i) => Math.sin((2 * Math.PI * i) / N_ANGULOS))

/** _suporte_borda() da API: fração do perímetro do círculo sobre borda (Canny dilatado). */
function suporteBorda(bordas: Uint8Array, w: number, h: number, x: number, y: number, r: number) {
  let acertos = 0
  for (let i = 0; i < N_ANGULOS; i++) {
    const xs = Math.min(w - 1, Math.max(0, arredondarPar(x + r * COS[i])))
    const ys = Math.min(h - 1, Math.max(0, arredondarPar(y + r * SEN[i])))
    if (bordas[ys * w + xs] > 0) acertos++
  }
  return acertos / N_ANGULOS
}

/** Localiza bagas (x, y, raio em px) dentro da máscara de um cacho — encontrar_bagas_detalhado() da API. */
export function encontrarBagas(cv: CV, rgba: CV, mascara: CV, p: ParametrosBagas): Baga[] {
  const isolada = new cv.Mat()
  cv.bitwise_and(rgba, rgba, isolada, mascara)
  const cinza = new cv.Mat()
  cv.cvtColor(isolada, cinza, cv.COLOR_RGBA2GRAY)
  isolada.delete()
  const clahe = new cv.CLAHE(4.0, new cv.Size(8, 8))
  const realcada = new cv.Mat()
  clahe.apply(cinza, realcada)
  clahe.delete()
  cinza.delete()
  cv.GaussianBlur(realcada, realcada, new cv.Size(3, 3), 0, 0, cv.BORDER_DEFAULT)

  const circulos = new cv.Mat()
  cv.HoughCircles(realcada, circulos, cv.HOUGH_GRADIENT, 1.0, p.minDistPx, 50, 25, p.minRaioPx, p.maxRaioPx)
  if (circulos.cols === 0) {
    realcada.delete()
    circulos.delete()
    return []
  }

  const canny = new cv.Mat()
  cv.Canny(realcada, canny, 25, 50)
  realcada.delete()
  const nucleo = cv.Mat.ones(3, 3, cv.CV_8U)
  const bordas = new cv.Mat()
  cv.dilate(canny, bordas, nucleo)
  canny.delete()
  nucleo.delete()
  const bd = bordas.data as Uint8Array

  const dist = new cv.Mat()
  cv.distanceTransform(mascara, dist, cv.DIST_L2, 5)
  const h = mascara.rows
  const w = mascara.cols
  const m = mascara.data as Uint8Array
  const dd = dist.data32F as Float32Array
  const cd = circulos.data32F as Float32Array

  const candidatos: { x: number; y: number; r: number; borda: number; suporte: number }[] = []
  for (let i = 0; i < circulos.cols; i++) {
    const x = arredondarPar(cd[3 * i])
    const y = arredondarPar(cd[3 * i + 1])
    const r = arredondarPar(cd[3 * i + 2])
    if (!(y >= 0 && y < h && x >= 0 && x < w) || m[y * w + x] === 0) continue
    const borda = dd[y * w + x]
    if (borda <= r * 0.5) continue
    const suporte = suporteBorda(bd, w, h, x, y, r)
    if (suporte < p.minSuporteBorda) continue
    candidatos.push({ x, y, r, borda, suporte })
  }
  circulos.delete()
  dist.delete()
  bordas.delete()

  candidatos.sort((a, b) => b.borda - a.borda)
  const fator = 1 - p.maxSobreposicao
  const bagas: Baga[] = []
  for (const c of candidatos) {
    if (bagas.some((b) => Math.hypot(c.x - b.x, c.y - b.y) < (c.r + b.r) * fator)) continue
    bagas.push({ x: c.x, y: c.y, r: c.r, suporte: arred(c.suporte, 3) })
    if (bagas.length >= p.maxBagas) break
  }
  return bagas
}

export interface OpcoesAnalise {
  pixelsPorCm: number
  conf?: number
  imgsz?: number
  params?: ParametrosBagas
  calibreAlvoMm?: [number, number] | null
}

export async function analisar(
  cv: CV,
  ort: { Tensor: typeof OrtTensor },
  sessao: InferenceSession,
  imagem: ImagemRGBA,
  { pixelsPorCm, conf = 0.25, imgsz = 640, params = PARAMETROS_PADRAO, calibreAlvoMm = null }: OpcoesAnalise,
): Promise<AnaliseCompleta> {
  const t0 = agora()
  const largura = imagem.width
  const altura = imagem.height
  const rgba = cv.matFromImageData(imagem)
  const lb = letterbox(cv, rgba, imgsz)

  const t1 = agora()
  const entrada = new ort.Tensor("float32", lb.tensor, [1, 3, lb.altura, lb.largura])
  const saidas = await sessao.run({ [sessao.inputNames[0]]: entrada })
  const t2 = agora()

  const out0 = saidas[sessao.outputNames[0]]
  const out1 = saidas[sessao.outputNames[1]]
  const [, nCanais, nAnchors] = out0.dims as number[]
  const [, , mh, mw] = out1.dims as number[]
  const candidatos = decodificarSaida(out0.data as Float32Array, nAnchors, nCanais, conf)
  const protos = out1.data as Float32Array

  const grade = gradeMascara(mh, mw, largura, altura)

  const deteccoes: Deteccao[] = []
  const cachos: CachoMedido[] = []
  for (const c of candidatos) {
    const caixa = [
      Math.max(0, Math.min(largura, (c.caixa[0] - lb.padX) / lb.ganhoX)),
      Math.max(0, Math.min(altura, (c.caixa[1] - lb.padY) / lb.ganhoY)),
      Math.max(0, Math.min(largura, (c.caixa[2] - lb.padX) / lb.ganhoX)),
      Math.max(0, Math.min(altura, (c.caixa[3] - lb.padY) / lb.ganhoY)),
    ] as [number, number, number, number]
    const { mascara, pixels } = gerarMascara(cv, protos, mh, mw, grade, c.coef, caixa, largura, altura)
    // Como no Ultralytics, detecções sem nenhum pixel de máscara são descartadas.
    if (pixels === 0) {
      mascara.delete()
      continue
    }
    const i = deteccoes.length
    const poligono = poligonoDaMascara(cv, mascara)
    const bagas = encontrarBagas(cv, rgba, mascara, params)
    mascara.delete()
    deteccoes.push({ confianca: c.conf, caixa, poligono, bagas })

    if (bagas.length === 0) continue
    const diam = bagas.map((b) => 2 * b.r)
    const medio = diam.reduce((a, v) => a + v, 0) / diam.length
    const min = Math.min(...diam)
    const max = Math.max(...diam)
    const medioMm = pxParaMm(medio, pixelsPorCm)
    const situacao = classificarCalibre(medioMm, calibreAlvoMm)
    cachos.push({
      Cacho_ID: i + 1,
      Confianca: arred(c.conf, 3),
      Qtd_Bagas: bagas.length,
      Diametro_Min_px: arred(min, 2),
      Diametro_Medio_px: arred(medio, 2),
      Diametro_Max_px: arred(max, 2),
      Diametro_Min_mm: arred(pxParaMm(min, pixelsPorCm), 2),
      Diametro_Medio_mm: arred(medioMm, 2),
      Diametro_Max_mm: arred(pxParaMm(max, pixelsPorCm), 2),
      Suporte_Borda_Medio: arred(bagas.reduce((a, b) => a + b.suporte, 0) / bagas.length, 3),
      ...(situacao ? { Situacao_Calibre: situacao } : {}),
    })
  }
  rgba.delete()
  const t3 = agora()

  return {
    largura_px: largura,
    altura_px: altura,
    pixels_por_cm: pixelsPorCm,
    total_cachos_detectados: deteccoes.length,
    cachos_com_medicao: cachos.length,
    cachos,
    latencia_ms: {
      pre_processamento: arred(t1 - t0, 1),
      inferencia: arred(t2 - t1, 1),
      pos_processamento: arred(t3 - t2, 1),
      total: arred(t3 - t0, 1),
    },
    deteccoes,
  }
}

const COR_CACHO = [0, 255, 0, 255]
const COR_SEM_DADOS = [255, 165, 0, 255]
const COR_BAGA = [255, 0, 0, 255]
const COR_CENTRO = [255, 255, 0, 255]

/** Desenha contornos e bagas com OpenCV (mesmas cores/espessuras da API). Devolve RGBA. */
export function desenharFormas(cv: CV, imagem: ImagemRGBA, analise: AnaliseCompleta): ImagemRGBA {
  const vis = cv.matFromImageData(imagem)
  const esp = Math.max(2, arredondarPar(Math.max(vis.rows, vis.cols) / 800))
  const medidos = new Set(analise.cachos.map((c) => c.Cacho_ID))

  analise.deteccoes.forEach((d, i) => {
    if (d.poligono.length < 3) return
    const cor = medidos.has(i + 1) ? COR_CACHO : COR_SEM_DADOS
    const pts = cv.matFromArray(d.poligono.length, 1, cv.CV_32SC2, d.poligono.flat())
    const vec = new cv.MatVector()
    vec.push_back(pts)
    cv.polylines(vis, vec, true, new cv.Scalar(...cor), esp, cv.LINE_AA)
    vec.delete()
    pts.delete()
    for (const b of d.bagas) {
      cv.circle(vis, new cv.Point(b.x, b.y), b.r, new cv.Scalar(...COR_BAGA), esp, cv.LINE_AA)
      cv.circle(vis, new cv.Point(b.x, b.y), esp + 1, new cv.Scalar(...COR_CENTRO), -1, cv.LINE_AA)
    }
  })

  const saida = { data: new Uint8ClampedArray(vis.data), width: vis.cols, height: vis.rows }
  vis.delete()
  return saida
}

export interface Rotulo {
  texto: string
  x: number
  y: number
  cor: string
}

export function rotulos(analise: AnaliseCompleta): { esp: number; itens: Rotulo[] } {
  const esp = Math.max(2, arredondarPar(Math.max(analise.largura_px, analise.altura_px) / 800))
  const medidos = new Map(analise.cachos.map((c) => [c.Cacho_ID, c]))
  const itens: Rotulo[] = []
  analise.deteccoes.forEach((d, i) => {
    if (d.poligono.length < 3) return
    const c = medidos.get(i + 1)
    itens.push({
      texto: c ? `#${i + 1}: ${c.Diametro_Medio_mm.toFixed(1)} mm` : `#${i + 1}: sem medida`,
      x: Math.min(...d.poligono.map((p) => p[0])),
      y: Math.min(...d.poligono.map((p) => p[1])),
      cor: c ? "rgb(0,255,0)" : "rgb(255,165,0)",
    })
  })
  return { esp, itens }
}
