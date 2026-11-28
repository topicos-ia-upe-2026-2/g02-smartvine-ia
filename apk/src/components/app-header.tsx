import { Grape, WifiOff } from "lucide-react"

export function AppHeader() {
  return (
    <header className="pt-safe sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary">
            <Grape className="size-5 text-primary-foreground" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold leading-tight tracking-tight text-foreground">SmartVine</span>
            <span className="text-xs leading-tight text-muted-foreground">Medição de bagas com IA</span>
          </div>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
          <WifiOff className="size-3.5 text-primary" aria-hidden="true" />
          Offline
        </span>
      </div>
    </header>
  )
}
