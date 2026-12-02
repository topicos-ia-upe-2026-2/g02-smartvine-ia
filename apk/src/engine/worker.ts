/// <reference lib="webworker" />
/**
 * Worker do motor de IA: carrega OpenCV.js + onnxruntime-web uma vez e processa as imagens
 * sem travar a interface. Tudo roda no aparelho; nenhum dado sai do celular.
 */
import * as ort from "onnxruntime-web/wasm"
import {
  PARAMETROS_PADRAO,
  analisar,
  desenharFormas,
  escalaPorAruco,
  parametrosPorEscala,
  rotulos,
  type AnaliseCompleta,
  type ImagemRGBA,
} from "./pipeline"
import { CONF_THRESH, IMG_SIZE, MODELO, VERSAO_APP, type OrigemEscala } from "../lib/tipos"
import type { PedidoMotor, RespostaMotor } from "./protocolo"

declare const self: DedicatedWorkerGlobalScope

const LARGURA_MAX_RENDER = 1600
let base = new URL("./", self.location.href)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cv: any = null
let sessao: ort.InferenceSession | null = null
let iniciando: Promise<void> | null = null

async function carregarOpenCV() {
  // OpenCV.js é um script UMD/Emscripten: avaliado no escopo global ele define `self.cv`.
  const resposta = await fetch(new URL("opencv/opencv.js", base))
  if (!resposta.ok) throw new Error(`OpenCV.js não encontrado no app (${resposta.status}).`)
  ;(0, eval)(await resposta.text())
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const modulo = (self as any).cv
  await new Promise<void>((ok, falha) => {
    const inicio = performance.now()
    const timer = setInterval(() => {
      if (modulo?.Mat) {
        clearInterval(timer)
        ok()
      } else if (performance.now() - inicio > 120_000) {
        clearInterval(timer)
        falha(new Error("Tempo esgotado ao iniciar o OpenCV."))
      }
    }, 25)
  })
  // O módulo Emscripten é "thenable": sem remover `then`, devolvê-lo de uma função async faz a
  // Promise tentar adotá-lo para sempre e a inicialização nunca termina.
  delete modulo.then
  return modulo
}

async function iniciar() {
  const t0 = performance.now()
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1

  responder({ tipo: "etapa", texto: "Carregando OpenCV e o modelo..." })
  const modulo = await carregarOpenCV()
  responder({ tipo: "etapa", texto: "OpenCV pronto. Carregando o modelo..." })
  const [modelo] = await Promise.all([
    fetch(new URL(`modelos/${MODELO}`, base)).then((r) => {
      if (!r.ok) throw new Error(`Modelo ${MODELO} não encontrado no app (${r.status}).`)
      return r.arrayBuffer()
    }),
  ])
  responder({ tipo: "etapa", texto: "Preparando o YOLOv8n-seg..." })
  cv = modulo
  sessao = await ort.InferenceSession.create(modelo, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  })

  // Aquecimento (como na avaliação): a primeira inferência é sempre mais lenta.
  const aquecimento = new ort.Tensor("float32", new Float32Array(3 * 64 * 64), [1, 3, 64, 64])
  await sessao.run({ [sessao.inputNames[0]]: aquecimento })

  responder({
    tipo: "pronto",
    info: {
      modelo: MODELO,
      versao: VERSAO_APP,
      conf: CONF_THRESH,
      imgsz: IMG_SIZE,
      backend: `onnxruntime-web ${ort.env.versions.web ?? ""} (WASM${ort.env.wasm.numThreads! > 1 ? `, ${ort.env.wasm.numThreads} threads` : ""})`.trim(),
      carregamento_ms: Math.round(performance.now() - t0),
    },
  })
}

async function decodificar(arquivo: Blob): Promise<ImagemRGBA> {
  let bitmap: ImageBitmap
  try {
    // Respeita a orientação EXIF (como cv2.imread) e não converte perfil de cor.
    bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image", colorSpaceConversion: "none" })
  } catch {
    throw new Error("Não foi possível decodificar a imagem (use JPG ou PNG).")
  }
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const dados = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return { data: dados.data, width: dados.width, height: dados.height }
}

/** Equivalente a pipeline.renderizar(): formas com OpenCV, rótulos no canvas, JPEG 88%. */
async function renderizar(imagem: ImagemRGBA, analise: AnaliseCompleta): Promise<Blob> {
  const desenhada = desenharFormas(cv, imagem, analise)
  const canvas = new OffscreenCanvas(desenhada.width, desenhada.height)
  const ctx = canvas.getContext("2d")!
  ctx.putImageData(new ImageData(desenhada.data as Uint8ClampedArray<ArrayBuffer>, desenhada.width, desenhada.height), 0, 0)

  const { esp, itens } = rotulos(analise)
  const escala = 0.5 * esp
  const th = Math.round(21 * escala)
  ctx.font = `600 ${Math.round(th * 1.35)}px sans-serif`
  ctx.textBaseline = "alphabetic"
  for (const r of itens) {
    const tw = Math.ceil(ctx.measureText(r.texto).width)
    const x0 = Math.round(r.x)
    const y0 = Math.max(th + 8, Math.round(r.y) - 6)
    ctx.fillStyle = r.cor
    ctx.fillRect(x0, y0 - th - 6, tw + 8, th + 10)
    ctx.fillStyle = "#000"
    ctx.fillText(r.texto, x0 + 4, y0)
  }

  let final: OffscreenCanvas = canvas
  if (canvas.width > LARGURA_MAX_RENDER) {
    final = new OffscreenCanvas(LARGURA_MAX_RENDER, Math.round((canvas.height * LARGURA_MAX_RENDER) / canvas.width))
    const fctx = final.getContext("2d")!
    fctx.imageSmoothingQuality = "high"
    fctx.drawImage(canvas, 0, 0, final.width, final.height)
  }
  return final.convertToBlob({ type: "image/jpeg", quality: 0.88 })
}

function responder(msg: RespostaMotor) {
  self.postMessage(msg)
}

self.onmessage = async (evento: MessageEvent<PedidoMotor>) => {
  const pedido = evento.data
  if (pedido.tipo === "iniciar") {
    base = new URL(pedido.baseUrl)
    iniciando ??= iniciar().catch((e) => {
      iniciando = null
      responder({ tipo: "falha-inicio", erro: e instanceof Error ? e.message : String(e) })
    })
    return
  }

  if (pedido.tipo === "analisar") {
    try {
      if (iniciando) await iniciando
      if (!cv || !sessao) throw new Error("Motor ainda não carregado.")
      const imagem = await decodificar(pedido.arquivo)
      const { opcoes } = pedido
      // Mesma ordem do POST /analisar: ArUco (se achado) → faixa do domínio → análise.
      let escala = pedido.pixelsPorCm
      let origem: OrigemEscala = "informada"
      if (opcoes.ladoArucoMm) {
        const aruco = escalaPorAruco(cv, imagem, opcoes.ladoArucoMm)
        if (aruco) {
          escala = aruco.pixels_por_cm
          origem = "aruco"
        }
      }
      const params = opcoes.dominio
        ? parametrosPorEscala(escala, opcoes.dominio, { minSuporteBorda: opcoes.minSuporteBorda })
        : { ...PARAMETROS_PADRAO, minSuporteBorda: opcoes.minSuporteBorda }
      const analise = await analisar(cv, ort, sessao, imagem, {
        pixelsPorCm: escala,
        conf: CONF_THRESH,
        imgsz: IMG_SIZE,
        params,
        calibreAlvoMm: opcoes.calibreAlvoMm,
      })
      const t0 = performance.now()
      const imagemAnotada = await renderizar(imagem, analise)
      const { deteccoes: _deteccoes, ...publico } = analise
      responder({
        tipo: "resultado",
        id: pedido.id,
        analise: { ...publico, origem_escala: origem },
        imagemAnotada,
        renderizacao_ms: Math.round(performance.now() - t0),
      })
    } catch (e) {
      responder({ tipo: "erro", id: pedido.id, erro: e instanceof Error ? e.message : String(e) })
    }
  }
}
