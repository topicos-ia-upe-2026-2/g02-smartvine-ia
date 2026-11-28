import { Cpu, Download, Ruler, Upload, WifiOff } from "lucide-react"
import { VERSAO_APP } from "@/lib/tipos"

const ETAPAS = [
  {
    Icone: Upload,
    titulo: "1. Foto e escala",
    descricao:
      "Tire uma foto com um marcador ArUco no plano do cacho, e a escala é medida na própria foto. Sem marcador, informe o px/cm ou calibre com dois toques sobre uma régua.",
  },
  {
    Icone: Cpu,
    titulo: "2. Segmentação dos cachos",
    descricao:
      "O YOLOv8n-seg ajustado no WGISD (best.onnx, 640 px, conf 0,25) roda no próprio celular e gera uma máscara para cada cacho na resolução original.",
  },
  {
    Icone: Ruler,
    titulo: "3. Medição das bagas",
    descricao:
      "Dentro de cada máscara, CLAHE + transformada de Hough localiza até 5 bagas; o diâmetro sai em px e é convertido para mm pela escala.",
  },
  {
    Icone: Download,
    titulo: "4. Resultado",
    descricao:
      "Imagem anotada e tabela por cacho. Salve o CSV e as imagens em Documentos/SmartVine ou envie por WhatsApp, e-mail ou Drive.",
  },
]

export function HowItWorks() {
  return (
    <section aria-labelledby="como-funciona" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">YOLOv8n-seg ajustado no WGISD</p>
        <h1 id="como-funciona" className="font-display text-2xl font-bold text-balance text-foreground">
          Como funciona
        </h1>
        <p className="leading-relaxed text-muted-foreground text-pretty">
          O mesmo pipeline da versão web + API, agora executado inteiramente no aparelho.
        </p>
      </div>

      <ol className="flex flex-col gap-3">
        {ETAPAS.map(({ Icone, titulo, descricao }) => (
          <li key={titulo} className="flex gap-4 rounded-xl border border-border bg-card p-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Icone className="size-5 text-primary" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-semibold text-foreground">{titulo}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{descricao}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
        <WifiOff className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold text-foreground">Funciona sem internet</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            O modelo, o OpenCV e o runtime ONNX vão dentro do APK. Nenhuma foto sai do celular, e o histórico fica salvo
            localmente, guardando apenas números.
          </p>
        </div>
      </div>

      <footer className="flex flex-col gap-1 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        <span className="font-display font-semibold text-foreground">SmartVine · G02 · v{VERSAO_APP}</span>
        <p>
          Modelo treinado com o WGISD (Santos et al., CC BY-NC 4.0) a partir do YOLOv8n-seg (Ultralytics, AGPL-3.0).
          Uso acadêmico, não comercial.
        </p>
      </footer>
    </section>
  )
}
