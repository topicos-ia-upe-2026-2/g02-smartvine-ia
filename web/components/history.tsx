"use client"

import { useState } from "react"
import useSWR from "swr"
import { ChevronDown, Download, Loader2, Trash2 } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { API_URL, baixarBlob, fetcher, gerarCsv, type CachoData, type HistoricoLote } from "@/lib/api"

const CHAVE = "/lotes?limit=50"

function paraCsv(lote: HistoricoLote): CachoData[] {
  return lote.imagens.flatMap((img) =>
    img.cachos.map((c) => ({
      Arquivo: img.filename,
      Pixels_por_cm: lote.pixels_por_cm,
      Cacho_ID: c.cacho_id,
      Confianca: c.confianca ?? 0,
      Qtd_Bagas: c.qtd_bagas,
      Diametro_Min_px: c.diametro_min_px ?? 0,
      Diametro_Medio_px: c.diametro_medio_px ?? 0,
      Diametro_Max_px: c.diametro_max_px ?? 0,
      Diametro_Min_mm: c.diametro_min_mm ?? 0,
      Diametro_Medio_mm: c.diametro_medio_mm ?? 0,
      Diametro_Max_mm: c.diametro_max_mm ?? 0,
    })),
  )
}

export function History() {
  const { data, error, isLoading, mutate } = useSWR<HistoricoLote[]>(CHAVE, fetcher)
  const [aberto, setAberto] = useState<number | null>(null)
  const [apagando, setApagando] = useState<number | null>(null)

  const apagar = async (id: number) => {
    setApagando(id)
    try {
      await fetch(`${API_URL}/lotes/${id}`, { method: "DELETE" })
      await mutate()
    } finally {
      setApagando(null)
    }
  }

  if (isLoading) {
    return (
      <p className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Carregando histórico...
      </p>
    )
  }
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Não foi possível carregar o histórico. Verifique se o backend está online.</AlertDescription>
      </Alert>
    )
  }
  if (!data?.length) {
    return <p className="py-16 text-center text-muted-foreground">Nenhuma análise registrada ainda.</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground text-pretty">
        O histórico guarda apenas métricas numéricas. As fotos não ficam no servidor; o CSV é gerado no seu navegador.
      </p>
      {data.map((lote) => {
        const cachos = lote.imagens.reduce((a, i) => a + i.total_cachos_detectados, 0)
        const expandido = aberto === lote.id
        return (
          <Card key={lote.id} className="gap-0 p-0">
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setAberto(expandido ? null : lote.id)}
                aria-expanded={expandido}
                className="flex flex-1 items-center gap-3 text-left"
              >
                <ChevronDown
                  className={`size-4 shrink-0 text-muted-foreground transition-transform ${expandido ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
                <span className="flex flex-col">
                  <span className="font-medium text-foreground">
                    Lote #{lote.id} · {new Date(lote.created_at).toLocaleString("pt-BR")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {lote.total_imagens} {lote.total_imagens === 1 ? "imagem" : "imagens"} · {cachos} cachos ·{" "}
                    {lote.latencia_ms ? `${(lote.latencia_ms / 1000).toFixed(1)} s` : "—"}
                  </span>
                </span>
              </button>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono">
                  {lote.pixels_por_cm} px/cm
                </Badge>
                <Button size="sm" variant="secondary" onClick={() => baixarBlob(gerarCsv(paraCsv(lote)), `smartvine_lote_${lote.id}.csv`)}>
                  <Download aria-hidden="true" />
                  CSV
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => apagar(lote.id)}
                  disabled={apagando === lote.id}
                  aria-label={`Apagar lote ${lote.id}`}
                >
                  {apagando === lote.id ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
                </Button>
              </div>
            </div>

            {expandido && (
              <div className="overflow-x-auto border-t border-border">
                <table className="w-full text-sm">
                  <caption className="sr-only">Imagens do lote {lote.id}</caption>
                  <thead className="bg-muted">
                    <tr>
                      <th scope="col" className="px-4 py-2 text-left font-semibold">Arquivo</th>
                      <th scope="col" className="px-4 py-2 text-center font-semibold">Resolução</th>
                      <th scope="col" className="px-4 py-2 text-center font-semibold">Cachos</th>
                      <th scope="col" className="px-4 py-2 text-center font-semibold">Medidos</th>
                      <th scope="col" className="px-4 py-2 text-center font-semibold">Diâm. médio (mm)</th>
                      <th scope="col" className="px-4 py-2 text-center font-semibold">Tempo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lote.imagens.map((img) => {
                      const medidos = img.cachos.filter((c) => c.diametro_medio_mm != null)
                      const media = medidos.length
                        ? medidos.reduce((a, c) => a + (c.diametro_medio_mm ?? 0), 0) / medidos.length
                        : null
                      return (
                        <tr key={img.id} className="border-t border-border">
                          <td className="max-w-56 truncate px-4 py-2" title={img.filename}>{img.filename}</td>
                          <td className="px-4 py-2 text-center font-mono text-xs">
                            {img.largura_px}×{img.altura_px}
                          </td>
                          <td className="px-4 py-2 text-center">{img.total_cachos_detectados}</td>
                          <td className="px-4 py-2 text-center">{img.cachos_com_medicao}</td>
                          <td className="px-4 py-2 text-center font-mono">{media != null ? media.toFixed(1) : "—"}</td>
                          <td className="px-4 py-2 text-center font-mono text-xs">
                            {img.latencia_ms ? `${(img.latencia_ms / 1000).toFixed(2)} s` : "—"}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )
      })}
    </div>
  )
}
