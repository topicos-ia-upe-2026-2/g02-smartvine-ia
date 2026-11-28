import { Ruler, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { DEFAULT_PIXELS_POR_CM } from "@/lib/tipos"

interface ScaleSettingsProps {
  pixelsPorCm: string
  onPixelsPorCmChange: (valor: string) => void
  onCalibrar: () => void
  podeCalibrar: boolean
  salvarHistorico: boolean
  onSalvarHistoricoChange: (valor: boolean) => void
}

export function parsePixelsPorCm(valor: string): number | null {
  const n = Number.parseFloat(valor.replace(",", "."))
  return Number.isFinite(n) && n > 0 && n <= 10000 ? n : null
}

export function ScaleSettings({
  pixelsPorCm,
  onPixelsPorCmChange,
  onCalibrar,
  podeCalibrar,
  salvarHistorico,
  onSalvarHistoricoChange,
}: ScaleSettingsProps) {
  const escala = parsePixelsPorCm(pixelsPorCm)

  return (
    <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="pixels-por-cm" className="text-base font-semibold">
            Escala da imagem (pixels por centímetro)
          </Label>
          <p id="pixels-por-cm-ajuda" className="text-sm leading-relaxed text-muted-foreground text-pretty">
            Quantos pixels da foto equivalem a 1 cm na cena. Os diâmetros em mm dependem desse valor; os valores em px
            não. Padrão: {DEFAULT_PIXELS_POR_CM} px/cm (não calibrado).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-36">
            <Input
              id="pixels-por-cm"
              inputMode="decimal"
              value={pixelsPorCm}
              onChange={(e) => onPixelsPorCmChange(e.target.value)}
              aria-describedby="pixels-por-cm-ajuda"
              aria-invalid={!escala}
              className="h-11 pr-14 font-mono text-base"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
              px/cm
            </span>
          </div>
          <Button variant="outline" onClick={onCalibrar} disabled={!podeCalibrar} className="h-11">
            <Ruler aria-hidden="true" />
            Calibrar na foto
          </Button>
        </div>
        {escala ? (
          <span className="font-mono text-xs text-muted-foreground">1 px = {(10 / escala).toFixed(3)} mm</span>
        ) : (
          <span className="text-xs text-destructive" role="alert">
            Informe um número maior que 0.
          </span>
        )}
        {!podeCalibrar && (
          <p className="text-xs text-muted-foreground">Selecione ao menos uma foto para calibrar tocando nela.</p>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="salvar-historico" className="text-sm font-medium">
            Guardar métricas no histórico
          </Label>
          <Switch id="salvar-historico" checked={salvarHistorico} onCheckedChange={onSalvarHistoricoChange} />
        </div>
        <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          Tudo é processado no celular, sem internet. O histórico guarda só números (contagens, diâmetros, escala e
          tempo); as fotos não são armazenadas.
        </p>
      </div>
    </div>
  )
}
