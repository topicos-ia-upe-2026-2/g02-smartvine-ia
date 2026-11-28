import type { CachoData } from "./tipos"

/** Mesmas colunas e formato do CSV da versão web. */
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

export const semExtensao = (nome: string) => nome.replace(/\.[^/.]+$/, "")
