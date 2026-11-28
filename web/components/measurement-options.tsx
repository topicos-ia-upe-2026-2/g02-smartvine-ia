"use client"

import { useId } from "react"
import { QrCode, Target } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

/** Valores digitados no formulário; `lerOpcoes` converte e valida. */
export interface FormOpcoes {
  usarAruco: boolean
  ladoAruco: string
  dominio: "" | "vinho" | "mesa"
  filtroBorda: boolean
  usarAlvo: boolean
  alvoMin: string
  alvoMax: string
}

export const FORM_PADRAO: FormOpcoes = {
  usarAruco: true,
  ladoAruco: "30",
  dominio: "",
  filtroBorda: false,
  usarAlvo: false,
  alvoMin: "18",
  alvoMax: "22",
}

/** Limiar medido no notebook da revisão (§5): suporte de borda ≥ 0,6. */
export const SUPORTE_BORDA_FILTRO = 0.6

export interface OpcoesLidas {
  ladoArucoMm: number | null
  dominio: "vinho" | "mesa" | null
  minSuporteBorda: number
  calibreAlvoMm: [number, number] | null
}

const num = (v: string) => Number.parseFloat(v.replace(",", "."))

export function lerOpcoes(f: FormOpcoes): { opcoes: OpcoesLidas | null; erro: string | null } {
  let ladoArucoMm: number | null = null
  if (f.usarAruco) {
    const lado = num(f.ladoAruco)
    if (!(lado > 0 && lado <= 500)) return { opcoes: null, erro: "Informe o lado do marcador entre 1 e 500 mm." }
    ladoArucoMm = lado
  }
  let calibreAlvoMm: [number, number] | null = null
  if (f.usarAlvo) {
    const lo = num(f.alvoMin)
    const hi = num(f.alvoMax)
    if (!(lo > 0 && hi > 0 && lo <= 60 && hi <= 60)) return { opcoes: null, erro: "O calibre-alvo deve ficar entre 1 e 60 mm." }
    if (lo >= hi) return { opcoes: null, erro: "O mínimo do calibre-alvo deve ser menor que o máximo." }
    calibreAlvoMm = [lo, hi]
  }
  return {
    opcoes: {
      ladoArucoMm,
      dominio: f.dominio || null,
      minSuporteBorda: f.filtroBorda ? SUPORTE_BORDA_FILTRO : 0,
      calibreAlvoMm,
    },
    erro: null,
  }
}

const FAIXAS: { valor: FormOpcoes["dominio"]; titulo: string; desc: string }[] = [
  { valor: "", titulo: "Padrão E3", desc: "raio fixo de 6–32 px" },
  { valor: "vinho", titulo: "Uva de vinho", desc: "bagas de 6–18 mm" },
  { valor: "mesa", titulo: "Uva de mesa", desc: "bagas de 10–30 mm" },
]

interface MeasurementOptionsProps {
  valor: FormOpcoes
  onChange: (v: FormOpcoes) => void
  erro: string | null
}

export function MeasurementOptions({ valor, onChange, erro }: MeasurementOptionsProps) {
  const id = useId()
  const set = <K extends keyof FormOpcoes>(k: K, v: FormOpcoes[K]) => onChange({ ...valor, [k]: v })

  return (
    <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground">Opções de medição</h2>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Valem para todas as fotos do lote. Os padrões reproduzem os números da E3.
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-aruco`} className="flex items-center gap-2 text-sm font-medium">
              <QrCode className="size-4 text-primary" aria-hidden="true" />
              Escala por marcador ArUco
            </Label>
            <p id={`${id}-aruco-ajuda`} className="text-xs leading-relaxed text-muted-foreground">
              Se houver um marcador DICT_4X4_50 no plano do cacho, a escala é medida na própria foto. Sem marcador, vale
              o px/cm informado acima.
            </p>
          </div>
          <Switch
            id={`${id}-aruco`}
            checked={valor.usarAruco}
            onCheckedChange={(v) => set("usarAruco", v)}
            aria-describedby={`${id}-aruco-ajuda`}
          />
        </div>
        {valor.usarAruco && (
          <div className="flex items-center gap-3">
            <Label htmlFor={`${id}-lado`} className="text-sm text-muted-foreground">
              Lado do marcador
            </Label>
            <div className="relative w-28">
              <Input
                id={`${id}-lado`}
                inputMode="decimal"
                value={valor.ladoAruco}
                onChange={(e) => set("ladoAruco", e.target.value)}
                className="h-10 pr-10 font-mono"
              />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                mm
              </span>
            </div>
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2 border-t border-border pt-4">
        <legend className="float-left mb-2 w-full text-sm font-medium text-foreground">Faixa de tamanho das bagas</legend>
        <div className="grid grid-cols-3 gap-2">
          {FAIXAS.map((f) => {
            const ativo = valor.dominio === f.valor
            return (
              <label
                key={f.titulo}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border p-2.5 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                  ativo ? "border-primary bg-primary/10" : "border-border"
                }`}
              >
                <input
                  type="radio"
                  name={`${id}-dominio`}
                  value={f.valor}
                  checked={ativo}
                  onChange={() => set("dominio", f.valor)}
                  className="sr-only"
                />
                <span className="text-sm font-medium text-foreground">{f.titulo}</span>
                <span className="text-xs text-muted-foreground">{f.desc}</span>
              </label>
            )
          })}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Com vinho ou mesa, o raio do Hough é calculado a partir da escala e descarta círculos pequenos demais para uma
          baga.
        </p>
      </fieldset>

      <div className="flex items-start justify-between gap-3 border-t border-border pt-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-borda`} className="text-sm font-medium">
            Descartar bagas parcialmente ocultas
          </Label>
          <p id={`${id}-borda-ajuda`} className="text-xs leading-relaxed text-muted-foreground">
            Ignora círculos com menos de {SUPORTE_BORDA_FILTRO * 100}% do contorno sobre borda real.
          </p>
        </div>
        <Switch
          id={`${id}-borda`}
          checked={valor.filtroBorda}
          onCheckedChange={(v) => set("filtroBorda", v)}
          aria-describedby={`${id}-borda-ajuda`}
        />
      </div>

      <fieldset className="flex flex-col gap-3 border-t border-border pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-alvo`} className="flex items-center gap-2 text-sm font-medium">
              <Target className="size-4 text-primary" aria-hidden="true" />
              Comparar com calibre-alvo
            </Label>
            <p id={`${id}-alvo-ajuda`} className="text-xs leading-relaxed text-muted-foreground">
              Marca cada cacho como abaixo, dentro ou acima do alvo. O padrão 18–22 mm (BRS Vitória) é uma referência e
              deve ser ajustado pelo produtor.
            </p>
          </div>
          <Switch
            id={`${id}-alvo`}
            checked={valor.usarAlvo}
            onCheckedChange={(v) => set("usarAlvo", v)}
            aria-describedby={`${id}-alvo-ajuda`}
          />
        </div>
        {valor.usarAlvo && (
          <div className="flex items-center gap-2">
            <Label htmlFor={`${id}-min`} className="sr-only">
              Calibre mínimo (mm)
            </Label>
            <Input
              id={`${id}-min`}
              inputMode="decimal"
              value={valor.alvoMin}
              onChange={(e) => set("alvoMin", e.target.value)}
              className="h-10 w-20 font-mono"
            />
            <span className="text-sm text-muted-foreground">a</span>
            <Label htmlFor={`${id}-max`} className="sr-only">
              Calibre máximo (mm)
            </Label>
            <Input
              id={`${id}-max`}
              inputMode="decimal"
              value={valor.alvoMax}
              onChange={(e) => set("alvoMax", e.target.value)}
              className="h-10 w-20 font-mono"
            />
            <span className="text-sm text-muted-foreground">mm</span>
          </div>
        )}
      </fieldset>

      {erro && (
        <p className="text-xs text-destructive" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}
