/** Mesmos formatos da API FastAPI (web/lib/api.ts), agora produzidos no aparelho. */

export const VERSAO_APP = "4.1.0-android"
export const MODELO = "best.onnx"
export const DEFAULT_PIXELS_POR_CM = 42
export const CONF_THRESH = 0.25
export const IMG_SIZE = 640
export const MAX_ARQUIVOS_POR_LOTE = 20
export const MAX_MB_POR_ARQUIVO = 15

export interface CachoMedido {
  Cacho_ID: number
  Confianca: number
  Qtd_Bagas: number
  Diametro_Min_px: number
  Diametro_Medio_px: number
  Diametro_Max_px: number
  Diametro_Min_mm: number
  Diametro_Medio_mm: number
  Diametro_Max_mm: number
  Suporte_Borda_Medio?: number
  Situacao_Calibre?: SituacaoCalibre
}

export type SituacaoCalibre = "abaixo do alvo" | "dentro do alvo" | "acima do alvo"
export type OrigemEscala = "informada" | "aruco"
export type Dominio = "vinho" | "mesa"

/** Mesmos campos opcionais do POST /analisar da API. */
export interface OpcoesMedicao {
  ladoArucoMm: number | null
  dominio: Dominio | null
  minSuporteBorda: number
  calibreAlvoMm: [number, number] | null
}

export interface CachoData extends CachoMedido {
  Arquivo: string
  Pixels_por_cm: number
  /** Ausente em lotes do histórico gravados antes da opção de ArUco. */
  Origem_Escala?: OrigemEscala
}

export interface Latencia {
  pre_processamento: number
  inferencia: number
  pos_processamento: number
  total: number
}

export interface ResultadoIndividual {
  imagem_id: number | null
  fileName: string
  processed_image: Blob
  largura_px: number
  altura_px: number
  pixels_por_cm: number
  origem_escala: OrigemEscala
  total_cachos_detectados: number
  cachos_com_medicao: number
  latencia_ms: Latencia
  csv_data: CachoData[]
}

export interface BatchAnalysisResult {
  lote_id: number | null
  pixels_por_cm: number
  total_imagens_processadas: number
  latencia_lote_ms: number
  resultados_individuais: ResultadoIndividual[]
  csv_completo: CachoData[]
  erros: { arquivo: string; erro: string }[]
}

export interface HistoricoCacho {
  cacho_id: number
  confianca: number | null
  qtd_bagas: number
  diametro_min_px: number | null
  diametro_medio_px: number | null
  diametro_max_px: number | null
  diametro_medio_mm: number | null
  diametro_min_mm: number | null
  diametro_max_mm: number | null
}

export interface HistoricoImagem {
  id: number
  filename: string
  largura_px: number | null
  altura_px: number | null
  total_cachos_detectados: number
  cachos_com_medicao: number
  latencia_ms: number | null
  cachos: HistoricoCacho[]
}

export interface HistoricoLote {
  id: number
  timestamp_str: string
  total_imagens: number
  pixels_por_cm: number
  latencia_ms: number | null
  created_at: string
  imagens: HistoricoImagem[]
}

export interface InfoMotor {
  modelo: string
  versao: string
  conf: number
  imgsz: number
  backend: string
  carregamento_ms: number
}
