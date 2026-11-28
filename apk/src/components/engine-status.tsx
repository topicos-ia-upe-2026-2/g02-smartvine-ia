import { CheckCircle2, Cpu, Loader2, RefreshCw, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { iniciarMotor, useMotor } from "@/engine/motor"

export function EngineStatus() {
  const motor = useMotor()

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex min-w-0 items-center gap-3">
        <Cpu
          className={`size-5 shrink-0 ${motor.status === "erro" ? "text-destructive" : "text-primary"}`}
          aria-hidden="true"
        />
        <div className="flex min-w-0 flex-col">
          <p className="text-sm font-medium text-foreground">Motor de IA no aparelho</p>
          <p className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
            {motor.status === "carregando" && (motor.etapa ?? "Iniciando o motor...")}
            {motor.status === "pronto" &&
              `${motor.info.modelo} · conf ${motor.info.conf} · ${motor.info.imgsz} px · v${motor.info.versao}`}
            {motor.status === "erro" && motor.erro}
          </p>
        </div>
      </div>

      {motor.status === "carregando" && (
        <Badge variant="outline" className="shrink-0">
          <Loader2 className="animate-spin" aria-hidden="true" />
          Carregando
        </Badge>
      )}
      {motor.status === "pronto" && (
        <Badge className="shrink-0">
          <CheckCircle2 aria-hidden="true" />
          Pronto
        </Badge>
      )}
      {motor.status === "erro" && (
        <div className="flex shrink-0 items-center gap-2">
          <Badge variant="destructive">
            <XCircle aria-hidden="true" />
            Erro
          </Badge>
          <Button variant="ghost" size="icon" onClick={iniciarMotor} aria-label="Tentar carregar novamente">
            <RefreshCw aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  )
}
