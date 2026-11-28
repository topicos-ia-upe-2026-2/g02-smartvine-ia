"use client"

import useSWR from "swr"
import { Activity, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { API_URL, fetcher, type HealthResponse } from "@/lib/api"

export function useApiHealth() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<HealthResponse>("/health", fetcher, {
    refreshInterval: 30000,
    shouldRetryOnError: false,
  })
  const online = !!data?.modelo_pronto && !error
  return { health: data, online, error, isLoading, isValidating, mutate }
}

export function ApiConfig() {
  const { health, online, error, isLoading, isValidating, mutate } = useApiHealth()

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Activity className={`size-5 shrink-0 ${online ? "text-primary" : "text-destructive"}`} aria-hidden="true" />
        <div className="flex flex-col">
          <p className="text-sm font-medium text-foreground">
            Motor de IA{" "}
            <span className="font-mono text-xs text-muted-foreground">{API_URL}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {isLoading
              ? "Verificando conexão..."
              : online
                ? `Modelo ${health?.modelo} · conf ${health?.conf} · ${health?.imgsz} px · v${health?.versao}`
                : error
                  ? "Backend offline. Inicie a API (veja o README) e clique em atualizar."
                  : "Servidor online, mas o modelo não foi carregado."}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isLoading ? (
          <Badge variant="outline">
            <Loader2 className="animate-spin" aria-hidden="true" />
            Verificando
          </Badge>
        ) : online ? (
          <Badge>
            <CheckCircle2 aria-hidden="true" />
            Online
          </Badge>
        ) : (
          <Badge variant="destructive">
            <XCircle aria-hidden="true" />
            Offline
          </Badge>
        )}
        <Button variant="ghost" size="sm" onClick={() => mutate()} disabled={isValidating}>
          <RefreshCw className={isValidating ? "animate-spin" : ""} aria-hidden="true" />
          Atualizar
        </Button>
      </div>
    </div>
  )
}
