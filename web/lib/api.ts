export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "")

export const DEFAULT_PIXELS_POR_CM = 42

export interface HealthResponse {
  api_status: string
  versao: string
  modelo_pronto: boolean
  modelo: string
  pixels_por_cm: number
  conf: number
  imgsz: number
  salva_historico: boolean
  max_arquivos: number
  max_mb_arquivo: number
}

export type SituacaoCalibre = "abaixo do alvo" | "dentro do alvo" | "acima do alvo"
export type OrigemEscala = "informada" | "aruco"

export interface CachoData {
  Arquivo: string
  Pixels_por_cm: number
  Origem_Escala?: OrigemEscala
  Suporte_Borda_Medio?: number
  Situacao_Calibre?: SituacaoCalibre
  Cacho_ID: number
  Confianca: number
  Qtd_Bagas: number
  Diametro_Min_px: number
  Diametro_Medio_px: number
  Diametro_Max_px: number
  Diametro_Min_mm: number
  Diametro_Medio_mm: number
  Diametro_Max_mm: number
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
  processed_image: string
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

export async function fetcher<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`)
  if (!res.ok) throw new Error(`Erro ${res.status}`)
  return res.json()
}

export const CSV_COLUNAS: (keyof CachoData)[] = [
  "Arquivo",
  "Cacho_ID",
  "Confianca",
  "Qtd_Bagas",
  "Pixels_por_cm",
  "Origem_Escala",
  "Diametro_Min_px",
  "Diametro_Medio_px",
  "Diametro_Max_px",
  "Diametro_Min_mm",
  "Diametro_Medio_mm",
  "Diametro_Max_mm",
  "Suporte_Borda_Medio",
  "Situacao_Calibre",
]

export function gerarCsv(linhas: CachoData[]): Blob {
  const escapar = (v: unknown) => {
    const s = String(v ?? "")
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const corpo = [CSV_COLUNAS.join(","), ...linhas.map((l) => CSV_COLUNAS.map((c) => escapar(l[c])).join(","))]
  return new Blob([corpo.join("\n")], { type: "text/csv;charset=utf-8;" })
}

export function baixarArquivo(url: string, nome: string) {
  const a = document.createElement("a")
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export function baixarBlob(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob)
  baixarArquivo(url, nome)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
