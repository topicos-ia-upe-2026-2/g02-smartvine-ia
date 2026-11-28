import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { ChevronDown, Download, History as HistoryIcon, Loader2, Share2, Trash2 } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { compartilharArquivos, salvarArquivos } from "@/lib/arquivos"
import { gerarCsv } from "@/lib/csv"
import { CHAVE_HISTORICO, apagarLote, listarLotes } from "@/lib/historico"
import type { CachoData, HistoricoLote } from "@/lib/tipos"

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

const csvDoLote = (lote: HistoricoLote) => ({ blob: gerarCsv(paraCsv(lote)), nome: `smartvine_lote_${lote.id}.csv` })

export function History() {
  const { data, error, isLoading, mutate } = useSWR(CHAVE_HISTORICO, () => listarLotes(50))
  const [aberto, setAberto] = useState<number | null>(null)
  const [apagando, setApagando] = useState<number | null>(null)

  const apagar = async (id: number) => {
    setApagando(id)
    try {
      await apagarLote(id)
      await mutate()
      toast.success(`Lote #${id} apagado.`)
    } finally {
      setApagando(null)
    }
  }

  const exportar = async (lote: HistoricoLote, compartilhar: boolean) => {
    try {
      if (compartilhar) await compartilharArquivos([csvDoLote(lote)])
      else toast.success(await salvarArquivos([csvDoLote(lote)]))
    } catch (e) {
      if (e instanceof Error && /cancel/i.test(e.message)) return
      toast.error("Não foi possível exportar o CSV.")
    }
  }

  return (
    <section aria-labelledby="titulo-historico" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 id="titulo-historico" className="font-display text-2xl font-bold text-foreground">
          Histórico
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Salvo no próprio aparelho. Guarda apenas métricas numéricas; o CSV é gerado na hora.
        </p>
      </div>

      {isLoading && (
        <p className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Carregando histórico...
        </p>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>Não foi possível ler o histórico local.</AlertDescription>
        </Alert>
      )}

      {!isLoading && !error && !data?.length && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-14 text-center">
          <HistoryIcon className="size-8 text-muted-foreground/60" aria-hidden="true" />
          <p className="text-muted-foreground">Nenhuma análise registrada ainda.</p>
        </div>
      )}

      {data?.map((lote) => {
        const cachos = lote.imagens.reduce((a, i) => a + i.total_cachos_detectados, 0)
        const expandido = aberto === lote.id
        return (
          <Card key={lote.id} className="gap-0 p-0">
            <div className="flex flex-col gap-3 p-4">
              <button
                type="button"
                onClick={() => setAberto(expandido ? null : lote.id)}
                aria-expanded={expandido}
                className="flex items-center gap-3 text-left"
              >
                <ChevronDown
                  className={`size-4 shrink-0 text-muted-foreground transition-transform ${expandido ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
                <span className="flex min-w-0 flex-1 flex-col">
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
                <div className="ml-auto flex items-center gap-1">
                  <Button size="sm" variant="secondary" onClick={() => exportar(lote, false)}>
                    <Download aria-hidden="true" />
                    CSV
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => exportar(lote, true)}
                    aria-label={`Compartilhar CSV do lote ${lote.id}`}
                  >
                    <Share2 aria-hidden="true" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => apagar(lote.id)}
                    disabled={apagando === lote.id}
                    aria-label={`Apagar lote ${lote.id}`}
                  >
                    {apagando === lote.id ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {expandido && (
              <div className="overflow-x-auto border-t border-border">
                <table className="w-full text-sm">
                  <caption className="sr-only">Imagens do lote {lote.id}</caption>
                  <thead className="bg-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left font-semibold">Arquivo</th>
                      <th scope="col" className="px-3 py-2 text-center font-semibold">Cachos</th>
                      <th scope="col" className="px-3 py-2 text-center font-semibold">Medidos</th>
                      <th scope="col" className="px-3 py-2 text-center font-semibold">Média mm</th>
                      <th scope="col" className="px-3 py-2 text-center font-semibold">Tempo</th>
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
                          <td className="max-w-36 truncate px-3 py-2" title={img.filename}>
                            {img.filename}
                            <span className="block font-mono text-xs text-muted-foreground">
                              {img.largura_px}×{img.altura_px}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center">{img.total_cachos_detectados}</td>
                          <td className="px-3 py-2 text-center">{img.cachos_com_medicao}</td>
                          <td className="px-3 py-2 text-center font-mono">{media != null ? media.toFixed(1) : "—"}</td>
                          <td className="px-3 py-2 text-center font-mono text-xs">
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
    </section>
  )
}
