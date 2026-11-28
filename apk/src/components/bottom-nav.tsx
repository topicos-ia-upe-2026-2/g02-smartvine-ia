import { History, Info, ScanSearch } from "lucide-react"
import { cn } from "@/lib/utils"

export type Aba = "analise" | "historico" | "sobre"

const ITENS: { id: Aba; rotulo: string; Icone: typeof ScanSearch }[] = [
  { id: "analise", rotulo: "Análise", Icone: ScanSearch },
  { id: "historico", rotulo: "Histórico", Icone: History },
  { id: "sobre", rotulo: "Como funciona", Icone: Info },
]

export function BottomNav({ aba, onChange }: { aba: Aba; onChange: (a: Aba) => void }) {
  return (
    <nav
      aria-label="Navegação principal"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-md"
    >
      <ul className="mx-auto flex max-w-3xl">
        {ITENS.map(({ id, rotulo, Icone }) => {
          const ativo = aba === id
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                onClick={() => onChange(id)}
                aria-current={ativo ? "page" : undefined}
                className={cn(
                  "flex w-full flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors",
                  ativo ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-colors",
                    ativo && "bg-primary/12",
                  )}
                >
                  <Icone className="size-5" aria-hidden="true" />
                </span>
                {rotulo}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
