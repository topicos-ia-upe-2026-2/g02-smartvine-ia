import { Grape } from "lucide-react"

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border py-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:px-6 md:flex-row lg:px-8">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary">
            <Grape className="size-4 text-primary-foreground" aria-hidden="true" />
          </div>
          <span className="font-display font-semibold text-foreground">SmartVine · G02</span>
        </div>
        <p className="max-w-xl text-center text-xs leading-relaxed text-muted-foreground md:text-right">
          Modelo treinado com o{" "}
          <a href="https://github.com/thsant/wgisd" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
            WGISD
          </a>{" "}
          (Santos et al., CC BY-NC 4.0) a partir do YOLOv8n-seg (Ultralytics, AGPL-3.0). Uso acadêmico, não comercial.
        </p>
      </div>
    </footer>
  )
}
