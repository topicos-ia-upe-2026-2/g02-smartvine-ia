import { useSyncExternalStore } from "react"
import type { InfoMotor, OpcoesMedicao } from "../lib/tipos"
import type { AnalisePublica, PedidoMotor, RespostaMotor } from "./protocolo"

export type EstadoMotor =
  | { status: "carregando"; etapa?: string }
  | { status: "pronto"; info: InfoMotor }
  | { status: "erro"; erro: string }

interface Pendente {
  ok: (r: { analise: AnalisePublica; imagemAnotada: Blob }) => void
  falha: (e: Error) => void
}

let worker: Worker | null = null
let estado: EstadoMotor = { status: "carregando" }
let proximoId = 1
const pendentes = new Map<number, Pendente>()
const ouvintes = new Set<() => void>()

function definirEstado(novo: EstadoMotor) {
  estado = novo
  ouvintes.forEach((o) => o())
}

function enviar(pedido: PedidoMotor) {
  obterWorker().postMessage(pedido)
}

function obterWorker() {
  if (worker) return worker
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "smartvine-motor" })
  worker.onmessage = (e: MessageEvent<RespostaMotor>) => {
    const msg = e.data
    if (msg.tipo === "etapa") definirEstado({ status: "carregando", etapa: msg.texto })
    else if (msg.tipo === "pronto") definirEstado({ status: "pronto", info: msg.info })
    else if (msg.tipo === "falha-inicio") definirEstado({ status: "erro", erro: msg.erro })
    else {
      const p = pendentes.get(msg.id)
      if (!p) return
      pendentes.delete(msg.id)
      if (msg.tipo === "resultado") p.ok({ analise: msg.analise, imagemAnotada: msg.imagemAnotada })
      else p.falha(new Error(msg.erro))
    }
  }
  worker.onerror = (e) => definirEstado({ status: "erro", erro: e.message || "Falha ao iniciar o motor." })
  return worker
}

export function iniciarMotor() {
  if (estado.status === "pronto") return
  definirEstado({ status: "carregando" })
  enviar({ tipo: "iniciar", baseUrl: new URL(import.meta.env.BASE_URL, document.baseURI).href })
}

export function analisarNoAparelho(arquivo: Blob, pixelsPorCm: number, opcoes: OpcoesMedicao) {
  const id = proximoId++
  return new Promise<{ analise: AnalisePublica; imagemAnotada: Blob }>((ok, falha) => {
    pendentes.set(id, { ok, falha })
    enviar({ tipo: "analisar", id, arquivo, pixelsPorCm, opcoes })
  })
}

export function useMotor(): EstadoMotor {
  return useSyncExternalStore(
    (cb) => {
      ouvintes.add(cb)
      return () => ouvintes.delete(cb)
    },
    () => estado,
  )
}
