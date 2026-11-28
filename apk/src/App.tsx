import { Activity, useState } from "react"
import { Toaster } from "sonner"
import { AppHeader } from "@/components/app-header"
import { BottomNav, type Aba } from "@/components/bottom-nav"
import { ImageAnalyzer } from "@/components/image-analyzer"
import { History } from "@/components/history"
import { HowItWorks } from "@/components/how-it-works"

export function App() {
  const [aba, setAba] = useState<Aba>("analise")

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AppHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-4">
        <Activity mode={aba === "analise" ? "visible" : "hidden"}>
          <ImageAnalyzer onVerHistorico={() => setAba("historico")} />
        </Activity>
        <Activity mode={aba === "historico" ? "visible" : "hidden"}>
          <History />
        </Activity>
        <Activity mode={aba === "sobre" ? "visible" : "hidden"}>
          <HowItWorks />
        </Activity>
      </main>

      <BottomNav aba={aba} onChange={setAba} />
      <Toaster position="top-center" richColors closeButton offset={72} />
    </div>
  )
}
