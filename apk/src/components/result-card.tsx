import { AlertCircle, Download, ImageDown, Share2, ZoomIn } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { ResultadoIndividual } from "@/lib/tipos"

interface ResultCardProps {
  item: ResultadoIndividual
  imageUrl: string
  onZoom: (url: string) => void
  onSalvarImagem: () => void
  onSalvarCsv: () => void
  onCompartilhar: () => void
}

const VARIANTE_CALIBRE = {
  "abaixo do alvo": "secondary",
  "dentro do alvo": "default",
  "acima do alvo": "outline",
} as const

export function ResultCard({ item, imageUrl, onZoom, onSalvarImagem, onSalvarCsv, onCompartilhar }: ResultCardProps) {
  const comCalibre = item.csv_data.some((c) => c.Situacao_Calibre)
  const colunas = comCalibre ? 7 : 6
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-border bg-muted/40 p-4">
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
          className="relative w-full overflow-hidden rounded-lg border border-border"
          aria-label={`Ampliar imagem anotada de ${item.fileName}`}
        >
          <img src={imageUrl} alt={`Resultado anotado de ${item.fileName}`} className="h-auto w-full" />
          <span className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium text-foreground">
            <ZoomIn className="size-3.5" aria-hidden="true" />
            Ampliar
          </span>
        </button>

        <div className="grid grid-cols-3 gap-2">
          <Button variant="secondary" size="sm" onClick={onSalvarImagem}>
            <ImageDown aria-hidden="true" />
            Imagem
          </Button>
          <Button variant="secondary" size="sm" onClick={onSalvarCsv} disabled={item.csv_data.length === 0}>
            <Download aria-hidden="true" />
            CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={onCompartilhar}>
            <Share2 aria-hidden="true" />
            Enviar
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 p-4">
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
          Escala:{" "}
          <span className="font-mono text-foreground">{item.pixels_por_cm} px/cm</span>{" "}
          {item.origem_escala === "aruco" ? "(medida pelo marcador ArUco)" : "(informada; nenhum marcador encontrado)"}
        </p>

        <div className="max-h-80 overflow-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <caption className="sr-only">Medidas por cacho de {item.fileName}</caption>
            <thead className="sticky top-0 bg-muted">
              <tr>
                <th scope="col" className="px-2 py-2 text-left font-semibold">ID</th>
                <th scope="col" className="px-2 py-2 text-center font-semibold">Conf.</th>
                <th scope="col" className="px-2 py-2 text-center font-semibold">Bagas</th>
                <th scope="col" className="px-2 py-2 text-center font-semibold">Média px</th>
                <th scope="col" className="px-2 py-2 text-center font-semibold">Média mm</th>
                <th scope="col" className="px-2 py-2 text-center font-semibold text-muted-foreground">Mín/Máx mm</th>
                {comCalibre && (
                  <th scope="col" className="px-2 py-2 text-center font-semibold">
                    Calibre
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {item.csv_data.length > 0 ? (
                item.csv_data.map((c) => (
                  <tr key={c.Cacho_ID} className="border-t border-border">
                    <td className="px-2 py-2 font-medium text-muted-foreground">#{c.Cacho_ID}</td>
                    <td className="px-2 py-2 text-center font-mono text-xs">{c.Confianca.toFixed(2)}</td>
                    <td className="px-2 py-2 text-center">{c.Qtd_Bagas}</td>
                    <td className="px-2 py-2 text-center font-mono">{c.Diametro_Medio_px.toFixed(1)}</td>
                    <td className="px-2 py-2 text-center font-mono font-semibold text-primary">
                      {c.Diametro_Medio_mm.toFixed(1)}
                    </td>
                    <td className="px-2 py-2 text-center font-mono text-xs text-muted-foreground">
                      {c.Diametro_Min_mm.toFixed(1)}/{c.Diametro_Max_mm.toFixed(1)}
                    </td>
                    {comCalibre && (
                      <td className="px-2 py-2 text-center">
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
                  <td colSpan={colunas} className="px-3 py-8 text-center text-muted-foreground">
                    <AlertCircle className="mx-auto mb-2 size-6 opacity-40" aria-hidden="true" />
                    Nenhum cacho com bagas medidas nesta foto.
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
    </Card>
  )
}
