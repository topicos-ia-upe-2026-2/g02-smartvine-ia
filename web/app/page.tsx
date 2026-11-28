import { Header } from "@/components/header"
import { HowItWorks } from "@/components/how-it-works"
import { Footer } from "@/components/footer"
import { AppTabs } from "@/components/app-tabs"

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main>
        <section className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 pb-10 pt-14 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">YOLOv8n-seg ajustado no WGISD</p>
          <h1 className="font-display text-4xl font-bold text-balance text-foreground md:text-6xl">
            Medição de bagas de uva a partir de fotos
          </h1>
          <p className="max-w-2xl leading-relaxed text-muted-foreground text-pretty">
            Envie as fotos do vinhedo, informe a escala em pixels por centímetro e receba a imagem anotada com os
            cachos segmentados e uma tabela com o diâmetro das bagas em px e mm.
          </p>
        </section>

        <section id="analise" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-16">
          <AppTabs />
        </section>

        <section className="bg-muted/40">
          <div className="mx-auto max-w-7xl px-4">
            <HowItWorks />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
