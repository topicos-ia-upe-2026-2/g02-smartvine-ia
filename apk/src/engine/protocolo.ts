import type { CachoMedido, InfoMotor, Latencia, OpcoesMedicao, OrigemEscala } from "../lib/tipos"

export interface AnalisePublica {
  largura_px: number
  altura_px: number
  pixels_por_cm: number
  origem_escala: OrigemEscala
  total_cachos_detectados: number
  cachos_com_medicao: number
  cachos: CachoMedido[]
  latencia_ms: Latencia
}

export type PedidoMotor =
  | { tipo: "iniciar"; baseUrl: string }
  | { tipo: "analisar"; id: number; arquivo: Blob; pixelsPorCm: number; opcoes: OpcoesMedicao }

export type RespostaMotor =
  | { tipo: "etapa"; texto: string }
  | { tipo: "pronto"; info: InfoMotor }
  | { tipo: "falha-inicio"; erro: string }
  | { tipo: "resultado"; id: number; analise: AnalisePublica; imagemAnotada: Blob; renderizacao_ms: number }
  | { tipo: "erro"; id: number; erro: string }
