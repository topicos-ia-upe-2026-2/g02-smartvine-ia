import { Upload, Cpu, Ruler, Download } from "lucide-react"

const steps = [
  {
    icon: Upload,
    title: "1. Envio e escala",
    description:
      "Envie fotos (JPG/PNG) com um marcador ArUco no plano do cacho, e a escala é medida na própria imagem. Sem marcador, informe o px/cm ou calibre com dois cliques sobre uma régua.",
  },
  {
    icon: Cpu,
    title: "2. Segmentação dos cachos",
    description:
      "O YOLOv8n-seg ajustado no WGISD (best.onnx, 640 px, conf 0,25) gera uma máscara para cada cacho na resolução original.",
  },
  {
    icon: Ruler,
    title: "3. Medição das bagas",
    description:
      "Dentro de cada máscara, CLAHE + transformada de Hough localiza até 5 bagas; o diâmetro sai em px e é convertido para mm pela escala.",
  },
  {
    icon: Download,
    title: "4. Resultado",
    description:
      "Imagem anotada e tabela por cacho, com download do CSV gerado no navegador. Nenhuma foto ou CSV fica gravado no servidor.",
  },
]

export function HowItWorks() {
  return (
    <section id="como-funciona" className="py-16">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-bold text-foreground mb-3" style={{ fontFamily: 'var(--font-display)' }}>
          Como Funciona
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Processo simples em 4 etapas para analisar suas imagens de uvas
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {steps.map((step, index) => (
          <div
            key={index}
            className="relative p-6 rounded-xl bg-card border border-border hover:border-primary/50 transition-colors"
          >
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <step.icon className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">{step.title}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{step.description}</p>
            
            {/* Connector line for desktop */}
            {index < steps.length - 1 && (
              <div className="hidden lg:block absolute top-10 -right-3 w-6 h-0.5 bg-border" />
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
