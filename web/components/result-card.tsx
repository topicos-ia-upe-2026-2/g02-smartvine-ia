"use client"

import { AlertCircle, Download, ImageDown, ZoomIn } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { ResultadoIndividual } from "@/lib/api"

interface ResultCardProps {
  item: ResultadoIndividual
  imageUrl: string
  onZoom: (url: string) => void
  onDownloadImage: () => void
  onDownloadCsv: () => void
}

const VARIANTE_CALIBRE = {
  "abaixo do alvo": "secondary",
  "dentro do alvo": "default",
  "acima do alvo": "outline",
} as const

export function ResultCard({ item, imageUrl, onZoom, onDownloadImage, onDownloadCsv }: ResultCardProps) {
  const comCalibre = item.csv_data.some((c) => c.Situacao_Calibre)
  const colunas = comCalibre ? 7 : 6
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col lg:flex-row">
        <div className="flex w-full flex-col gap-4 border-b border-border bg-muted/40 p-4 lg:w-2/5 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-foreground" title={item.fileName}>
              {item.fileName}
            </p>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">
              {item.largura_px}×{item.altura_px} px
            </span>
          </div>

          <button
            type="button"
            onClick={() => onZoom(imageUrl)}
            className="group relative w-full overflow-hidden rounded-lg border border-border"
            aria-label={`Ampliar imagem anotada de ${item.fileName}`}
          >
            <img src={imageUrl || "/placeholder.svg"} alt={`Resultado anotado de ${item.fileName}`} className="h-auto w-full" />
            <span className="absolute inset-0 flex items-center justify-center bg-foreground/0 transition-colors group-hover:bg-foreground/20">
              <span className="flex items-center gap-2 rounded-full bg-background/90 px-3 py-1.5 text-sm font-medium text-foreground opacity-0 transition-opacity group-hover:opacity-100">
                <ZoomIn className="size-4" aria-hidden="true" />
                Ampliar
              </span>
            </span>
          </button>

          <div className="flex gap-2">
            <Button variant="secondary" size="sm" className="flex-1" onClick={onDownloadImage}>
              <ImageDown aria-hidden="true" />
              Imagem
            </Button>
            <Button variant="secondary" size="sm" className="flex-1" onClick={onDownloadCsv} disabled={item.csv_data.length === 0}>
              <Download aria-hidden="true" />
              CSV
            </Button>
          </div>
        </div>

        <div className="flex w-full flex-col gap-4 p-4 lg:w-3/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Detalhamento</h4>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Detectados: {item.total_cachos_detectados}</Badge>
              <Badge>Medidos: {item.cachos_com_medicao}</Badge>
              <Badge variant="secondary" className="font-mono">
                {(item.latencia_ms.total / 1000).toFixed(2)} s
              </Badge>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Escala: <span className="font-mono text-foreground">{item.pixels_por_cm} px/cm</span>{" "}
            {item.origem_escala === "aruco" ? "(medida pelo marcador ArUco)" : "(informada; nenhum marcador encontrado)"}
          </p>

          <div className="max-h-96 overflow-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <caption className="sr-only">Medidas por cacho de {item.fileName}</caption>
              <thead className="sticky top-0 bg-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-semibold">ID</th>
                  <th scope="col" className="px-3 py-2 text-center font-semibold">Conf.</th>
                  <th scope="col" className="px-3 py-2 text-center font-semibold">Bagas</th>
                  <th scope="col" className="px-3 py-2 text-center font-semibold">Média (px)</th>
                  <th scope="col" className="px-3 py-2 text-center font-semibold">Média (mm)</th>
                  <th scope="col" className="px-3 py-2 text-center font-semibold text-muted-foreground">Mín / Máx (mm)</th>
                  {comCalibre && (
                    <th scope="col" className="px-3 py-2 text-center font-semibold">
                      Calibre
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {item.csv_data.length > 0 ? (
                  item.csv_data.map((c) => (
                    <tr key={c.Cacho_ID} className="border-t border-border">
                      <td className="px-3 py-2 font-medium text-muted-foreground">#{c.Cacho_ID}</td>
                      <td className="px-3 py-2 text-center font-mono text-xs">{c.Confianca.toFixed(2)}</td>
                      <td className="px-3 py-2 text-center">{c.Qtd_Bagas}</td>
                      <td className="px-3 py-2 text-center font-mono">{c.Diametro_Medio_px.toFixed(1)}</td>
                      <td className="px-3 py-2 text-center font-mono font-semibold text-primary">
                        {c.Diametro_Medio_mm.toFixed(1)}
                      </td>
                      <td className="px-3 py-2 text-center font-mono text-xs text-muted-foreground">
                        {c.Diametro_Min_mm.toFixed(1)} / {c.Diametro_Max_mm.toFixed(1)}
                      </td>
                      {comCalibre && (
                        <td className="px-3 py-2 text-center">
                          {c.Situacao_Calibre && (
                            <Badge variant={VARIANTE_CALIBRE[c.Situacao_Calibre]} className="whitespace-nowrap">
                              {c.Situacao_Calibre.replace(" do alvo", "")}
                            </Badge>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={colunas} className="px-3 py-10 text-center text-muted-foreground">
                      <AlertCircle className="mx-auto mb-2 size-6 opacity-40" aria-hidden="true" />
                      Nenhum cacho com bagas medidas nesta imagem.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p className="font-mono text-xs text-muted-foreground">
            pré {item.latencia_ms.pre_processamento} ms · inferência {item.latencia_ms.inferencia} ms · bagas{" "}
            {item.latencia_ms.pos_processamento} ms
          </p>
        </div>
      </div>
    </Card>
  )
}
