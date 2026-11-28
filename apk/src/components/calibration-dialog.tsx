import { useState } from "react"
import { RotateCcw, Ruler } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface Ponto {
  x: number
  y: number
}

interface CalibrationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  imagens: { nome: string; url: string }[]
  onApply: (pixelsPorCm: number) => void
}

export function CalibrationDialog({ open, onOpenChange, imagens, onApply }: CalibrationDialogProps) {
  const [indice, setIndice] = useState(0)
  const [pontos, setPontos] = useState<Ponto[]>([])
  const [dim, setDim] = useState<{ w: number; h: number } | null>(null)
  const [distanciaCm, setDistanciaCm] = useState("1")

  const imagem = imagens[Math.min(indice, imagens.length - 1)]
  const distanciaPx = pontos.length === 2 ? Math.hypot(pontos[1].x - pontos[0].x, pontos[1].y - pontos[0].y) : 0
  const cm = Number.parseFloat(distanciaCm.replace(",", "."))
  const pxPorCm = distanciaPx > 0 && cm > 0 ? distanciaPx / cm : 0

  const trocarImagem = (i: number) => {
    setIndice(i)
    setPontos([])
    setDim(null)
  }

  const marcarPonto = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!dim) return
    const rect = e.currentTarget.getBoundingClientRect()
    const p = {
      x: ((e.clientX - rect.left) * dim.w) / rect.width,
      y: ((e.clientY - rect.top) * dim.h) / rect.height,
    }
    setPontos((prev) => (prev.length >= 2 ? [p] : [...prev, p]))
  }

  const raioMarcador = dim ? Math.max(dim.w, dim.h) / 140 : 6

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-4 overflow-y-auto p-4 sm:max-w-3xl sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="flex items-center gap-2">
            <Ruler className="size-5 text-primary" aria-hidden="true" />
            Calibrar escala na foto
          </DialogTitle>
          <DialogDescription className="text-pretty">
            Toque em dois pontos de um objeto de tamanho conhecido (por exemplo, duas marcas de uma régua) e informe a
            distância real entre eles. A escala é calculada em pixels da foto original.
          </DialogDescription>
        </DialogHeader>

        {imagens.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Escolher foto para calibrar">
            {imagens.map((img, i) => (
              <button
                key={img.url}
                type="button"
                onClick={() => trocarImagem(i)}
                aria-pressed={i === indice}
                aria-label={`Usar ${img.nome}`}
                className={`size-14 shrink-0 overflow-hidden rounded-md border-2 ${
                  i === indice ? "border-primary" : "border-transparent opacity-60"
                }`}
              >
                <img src={img.url} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {imagem && (
          <div className="relative w-full overflow-hidden rounded-lg border border-border bg-muted">
            <img
              src={imagem.url}
              alt={`Foto para calibração: ${imagem.nome}`}
              onLoad={(e) => setDim({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              onPointerUp={marcarPonto}
              className="block h-auto w-full cursor-crosshair touch-manipulation select-none"
              draggable={false}
            />
            {dim && pontos.length > 0 && (
              <svg
                viewBox={`0 0 ${dim.w} ${dim.h}`}
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 size-full"
                aria-hidden="true"
              >
                {pontos.length === 2 && (
                  <line
                    x1={pontos[0].x}
                    y1={pontos[0].y}
                    x2={pontos[1].x}
                    y2={pontos[1].y}
                    className="stroke-accent"
                    strokeWidth={raioMarcador / 2}
                  />
                )}
                {pontos.map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={raioMarcador}
                    className="fill-accent stroke-background"
                    strokeWidth={raioMarcador / 3}
                  />
                ))}
              </svg>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2 flex flex-col gap-2 sm:col-span-1">
            <Label htmlFor="distancia-cm">Distância real entre os pontos (cm)</Label>
            <Input
              id="distancia-cm"
              inputMode="decimal"
              value={distanciaCm}
              onChange={(e) => setDistanciaCm(e.target.value)}
              className="h-11 text-base"
            />
          </div>
          <div className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Distância medida</span>
            <span className="font-mono text-foreground" aria-live="polite">
              {pontos.length === 2 ? `${distanciaPx.toFixed(1)} px` : `${pontos.length}/2 pontos`}
            </span>
          </div>
          <div className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Escala resultante</span>
            <span className="font-mono font-semibold text-primary">
              {pxPorCm > 0 ? `${pxPorCm.toFixed(2)} px/cm` : "—"}
            </span>
          </div>
        </div>

        <DialogFooter className="flex-row gap-2 sm:justify-between">
          <Button variant="ghost" onClick={() => setPontos([])} disabled={pontos.length === 0} className="flex-1 sm:flex-none">
            <RotateCcw aria-hidden="true" />
            Limpar
          </Button>
          <Button
            onClick={() => {
              onApply(Math.round(pxPorCm * 100) / 100)
              onOpenChange(false)
            }}
            disabled={pxPorCm <= 0}
            className="flex-1 sm:flex-none"
          >
            Usar esta escala
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
