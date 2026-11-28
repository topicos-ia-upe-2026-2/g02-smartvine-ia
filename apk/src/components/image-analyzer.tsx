import { useCallback, useEffect, useRef, useState } from "react"
import { useSWRConfig } from "swr"
import { toast } from "sonner"
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  History as HistoryIcon,
  ImageIcon,
  ImagePlus,
  Images,
  Loader2,
  Share2,
  X,
} from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { CalibrationDialog } from "@/components/calibration-dialog"
import { EngineStatus } from "@/components/engine-status"
import { FORM_PADRAO, MeasurementOptions, lerOpcoes, type FormOpcoes } from "@/components/measurement-options"
import { ResultCard } from "@/components/result-card"
import { ScaleSettings, parsePixelsPorCm } from "@/components/scale-settings"
import { analisarNoAparelho, useMotor } from "@/engine/motor"
import { compartilharArquivos, salvarArquivos, type ArquivoExportado } from "@/lib/arquivos"
import { gerarCsv, semExtensao } from "@/lib/csv"
import { CHAVE_HISTORICO, salvarLote } from "@/lib/historico"
import {
  DEFAULT_PIXELS_POR_CM,
  MAX_ARQUIVOS_POR_LOTE,
  MAX_MB_POR_ARQUIVO,
  type BatchAnalysisResult,
  type CachoData,
  type ResultadoIndividual,
} from "@/lib/tipos"

interface FilePreview {
  file: File
  preview: string
}

const PREF_ESCALA = "smartvine:pixels_por_cm"
const PREF_HISTORICO = "smartvine:salvar_historico"
const PREF_OPCOES = "smartvine:opcoes_medicao"

function lerFormSalvo(): FormOpcoes {
  try {
    return { ...FORM_PADRAO, ...JSON.parse(localStorage.getItem(PREF_OPCOES) ?? "{}") }
  } catch {
    return FORM_PADRAO
  }
}

const erroDeCancelamento = (e: unknown) => e instanceof Error && /cancel/i.test(e.message)

export function ImageAnalyzer({ onVerHistorico }: { onVerHistorico: () => void }) {
  const motor = useMotor()
  const { mutate } = useSWRConfig()

  const [selectedFiles, setSelectedFiles] = useState<FilePreview[]>([])
  const [pixelsPorCm, setPixelsPorCm] = useState(
    () => localStorage.getItem(PREF_ESCALA) ?? String(DEFAULT_PIXELS_POR_CM),
  )
  const [salvarHistorico, setSalvarHistorico] = useState(() => localStorage.getItem(PREF_HISTORICO) !== "false")
  const [formOpcoes, setFormOpcoes] = useState<FormOpcoes>(lerFormSalvo)
  const [calibrando, setCalibrando] = useState(false)
  const [progresso, setProgresso] = useState<{ atual: number; total: number } | null>(null)
  const [result, setResult] = useState<BatchAnalysisResult | null>(null)
  const [urls, setUrls] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [zoomedImage, setZoomedImage] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState(false)

  const galeriaRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const filesRef = useRef<FilePreview[]>([])
  const urlsRef = useRef<string[]>([])
  filesRef.current = selectedFiles
  urlsRef.current = urls

  useEffect(
    () => () => {
      filesRef.current.forEach((f) => URL.revokeObjectURL(f.preview))
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    },
    [],
  )

  const escala = parsePixelsPorCm(pixelsPorCm)
  const { opcoes, erro: erroOpcoes } = lerOpcoes(formOpcoes)
  const pronto = motor.status === "pronto"
  const processando = progresso !== null

  const alterarOpcoes = (v: FormOpcoes) => {
    setFormOpcoes(v)
    localStorage.setItem(PREF_OPCOES, JSON.stringify(v))
  }

  const alterarEscala = (v: string) => {
    setPixelsPorCm(v)
    if (parsePixelsPorCm(v)) localStorage.setItem(PREF_ESCALA, v)
  }

  const alterarHistorico = (v: boolean) => {
    setSalvarHistorico(v)
    localStorage.setItem(PREF_HISTORICO, String(v))
  }

  const limparResultado = () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    setUrls([])
    setResult(null)
  }

  const adicionarArquivos = useCallback((files: File[]) => {
    const imagens = files.filter((f) => f.type.startsWith("image/"))
    if (imagens.length === 0) return
    setSelectedFiles((prev) => [...prev, ...imagens.map((file) => ({ file, preview: URL.createObjectURL(file) }))])
    setError(null)
  }, [])

  const removerArquivo = (indice: number) => {
    setSelectedFiles((prev) => {
      URL.revokeObjectURL(prev[indice].preview)
      return prev.filter((_, i) => i !== indice)
    })
  }

  const limparTudo = () => {
    selectedFiles.forEach((f) => URL.revokeObjectURL(f.preview))
    setSelectedFiles([])
    limparResultado()
    setError(null)
  }

  /** Mesmo fluxo do POST /analisar da API, executado no aparelho. */
  const processarImagens = async () => {
    if (selectedFiles.length === 0 || !escala || !opcoes || !pronto) return
    if (selectedFiles.length > MAX_ARQUIVOS_POR_LOTE) {
      setError(`Envie no máximo ${MAX_ARQUIVOS_POR_LOTE} imagens por lote.`)
      return
    }
    setError(null)
    limparResultado()
    const inicioLote = performance.now()
    const limiteBytes = MAX_MB_POR_ARQUIVO * 1024 * 1024
    const resultados: ResultadoIndividual[] = []
    const erros: { arquivo: string; erro: string }[] = []

    for (const [i, { file }] of selectedFiles.entries()) {
      setProgresso({ atual: i + 1, total: selectedFiles.length })
      const nome = file.name || `imagem_${i + 1}.jpg`
      if (!file.type.startsWith("image/")) {
        erros.push({ arquivo: nome, erro: "Arquivo não é uma imagem." })
        continue
      }
      if (file.size === 0) {
        erros.push({ arquivo: nome, erro: "Arquivo vazio." })
        continue
      }
      if (file.size > limiteBytes) {
        erros.push({ arquivo: nome, erro: `Maior que ${MAX_MB_POR_ARQUIVO} MB.` })
        continue
      }
      try {
        const { analise, imagemAnotada } = await analisarNoAparelho(file, escala, opcoes)
        const linhas: CachoData[] = analise.cachos.map((c) => ({
          Arquivo: nome,
          Pixels_por_cm: analise.pixels_por_cm,
          Origem_Escala: analise.origem_escala,
          ...c,
        }))
        resultados.push({
          imagem_id: null,
          fileName: nome,
          processed_image: imagemAnotada,
          largura_px: analise.largura_px,
          altura_px: analise.altura_px,
          pixels_por_cm: analise.pixels_por_cm,
          origem_escala: analise.origem_escala,
          total_cachos_detectados: analise.total_cachos_detectados,
          cachos_com_medicao: analise.cachos_com_medicao,
          latencia_ms: analise.latencia_ms,
          csv_data: linhas,
        })
      } catch (e) {
        erros.push({ arquivo: nome, erro: e instanceof Error ? e.message : "Erro desconhecido." })
      }
    }

    setProgresso(null)
    if (resultados.length === 0) {
      setError(
        `Nenhuma imagem válida foi processada. ${erros.map((e) => `${e.arquivo}: ${e.erro}`).join("; ")}`.trim(),
      )
      return
    }

    const latenciaLote = Math.round((performance.now() - inicioLote) * 10) / 10
    let loteId: number | null = null
    if (salvarHistorico) {
      try {
        const salvo = await salvarLote(
          escala,
          latenciaLote,
          resultados.map((r) => ({
            filename: r.fileName,
            largura_px: r.largura_px,
            altura_px: r.altura_px,
            total_cachos_detectados: r.total_cachos_detectados,
            cachos_com_medicao: r.cachos_com_medicao,
            latencia_ms: r.latencia_ms.total,
            cachos: r.csv_data,
          })),
        )
        loteId = salvo.loteId
        salvo.imagemIds.forEach((id, i) => (resultados[i].imagem_id = id))
        mutate(CHAVE_HISTORICO)
      } catch {
        toast.error("Análise concluída, mas não foi possível gravar no histórico.")
      }
    }

    setUrls(resultados.map((r) => URL.createObjectURL(r.processed_image)))
    setResult({
      lote_id: loteId,
      pixels_por_cm: escala,
      total_imagens_processadas: resultados.length,
      latencia_lote_ms: latenciaLote,
      resultados_individuais: resultados,
      csv_completo: resultados.flatMap((r) => r.csv_data),
      erros,
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const exportar = async (arquivos: ArquivoExportado[], compartilhar = false) => {
    try {
      if (compartilhar) await compartilharArquivos(arquivos)
      else toast.success(await salvarArquivos(arquivos))
    } catch (e) {
      if (!erroDeCancelamento(e)) toast.error("Não foi possível exportar o arquivo.")
    }
  }

  const imagemDe = (item: ResultadoIndividual): ArquivoExportado => ({
    blob: item.processed_image,
    nome: `smartvine_${semExtensao(item.fileName)}.jpg`,
  })
  const csvDe = (item: ResultadoIndividual): ArquivoExportado => ({
    blob: gerarCsv(item.csv_data),
    nome: `smartvine_${semExtensao(item.fileName)}.csv`,
  })
  const csvLote = (r: BatchAnalysisResult): ArquivoExportado => ({
    blob: gerarCsv(r.csv_completo),
    nome: `smartvine_lote_${r.lote_id ?? "sem_historico"}.csv`,
  })

  const totalCachos = result?.resultados_individuais.reduce((a, r) => a + r.total_cachos_detectados, 0) ?? 0
  const totalBagas = result?.csv_completo.reduce((a, c) => a + c.Qtd_Bagas, 0) ?? 0
  const mediaMm = result?.csv_completo.length
    ? result.csv_completo.reduce((a, c) => a + c.Diametro_Medio_mm, 0) / result.csv_completo.length
    : 0
  const mediaPx = result?.csv_completo.length
    ? result.csv_completo.reduce((a, c) => a + c.Diametro_Medio_px, 0) / result.csv_completo.length
    : 0
  const comAlvo = result?.csv_completo.filter((c) => c.Situacao_Calibre) ?? []
  const dentroAlvo = comAlvo.filter((c) => c.Situacao_Calibre === "dentro do alvo").length

  return (
    <div className="flex flex-col gap-4">
      <Dialog open={!!zoomedImage} onOpenChange={(o) => !o && setZoomedImage(null)}>
        <DialogContent className="max-h-[96dvh] max-w-[100vw] overflow-auto p-1 sm:max-w-[96vw]">
          <DialogTitle className="sr-only">Imagem anotada ampliada</DialogTitle>
          {zoomedImage && (
            <img src={zoomedImage} alt="Imagem anotada ampliada" className="h-auto w-full object-contain" />
          )}
        </DialogContent>
      </Dialog>

      <CalibrationDialog
        open={calibrando}
        onOpenChange={setCalibrando}
        imagens={selectedFiles.map((f) => ({ nome: f.file.name, url: f.preview }))}
        onApply={(v) => alterarEscala(String(v))}
      />

      {!result && (
        <>
          <div className="flex flex-col gap-2 pt-2">
            <h1 className="font-display text-2xl font-bold text-balance text-foreground">
              Medição de bagas de uva a partir de fotos
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
              Fotografe o vinhedo, informe a escala e receba a imagem anotada com os cachos segmentados e o diâmetro
              das bagas em px e mm.
            </p>
          </div>

          <EngineStatus />

          <ScaleSettings
            pixelsPorCm={pixelsPorCm}
            onPixelsPorCmChange={alterarEscala}
            onCalibrar={() => setCalibrando(true)}
            podeCalibrar={selectedFiles.length > 0}
            salvarHistorico={salvarHistorico}
            onSalvarHistoricoChange={alterarHistorico}
          />

          <MeasurementOptions valor={formOpcoes} onChange={alterarOpcoes} erro={erroOpcoes} />

          <div
            onDragOver={(e) => {
              e.preventDefault()
              setArrastando(true)
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={(e) => {
              e.preventDefault()
              setArrastando(false)
              adicionarArquivos(Array.from(e.dataTransfer.files))
            }}
            className={`flex flex-col items-center gap-4 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              arrastando ? "border-primary bg-primary/5" : "border-border"
            }`}
          >
            <div className="flex flex-col gap-1">
              <p className="font-semibold text-foreground">Adicionar fotos</p>
              <p className="text-xs text-muted-foreground">
                JPG ou PNG · até {MAX_ARQUIVOS_POR_LOTE} fotos por lote · até {MAX_MB_POR_ARQUIVO} MB cada
              </p>
            </div>
            <div className="grid w-full grid-cols-2 gap-3">
              <Button size="lg" className="h-14" onClick={() => cameraRef.current?.click()} disabled={processando}>
                <Camera aria-hidden="true" />
                Câmera
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-14"
                onClick={() => galeriaRef.current?.click()}
                disabled={processando}
              >
                <ImagePlus aria-hidden="true" />
                Galeria
              </Button>
            </div>
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                if (e.target.files) adicionarArquivos(Array.from(e.target.files))
                e.target.value = ""
              }}
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
            />
            <input
              ref={galeriaRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                if (e.target.files) adicionarArquivos(Array.from(e.target.files))
                e.target.value = ""
              }}
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
            />
          </div>
        </>
      )}

      {selectedFiles.length > 0 && !result && (
        <Card className="gap-4 py-4">
          <CardHeader className="px-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <ImageIcon className="size-5" aria-hidden="true" />
              Fotos selecionadas ({selectedFiles.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-4">
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {selectedFiles.map((f, idx) => (
                <li key={f.preview} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted">
                  <img src={f.preview} alt={f.file.name} className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removerArquivo(idx)}
                    disabled={processando}
                    className="absolute right-1 top-1 rounded-full bg-background/90 p-1.5 text-foreground"
                    aria-label={`Remover ${f.file.name}`}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>

            {progresso && (
              <div className="flex flex-col gap-2" aria-live="polite">
                <Progress value={((progresso.atual - 0.5) / progresso.total) * 100} aria-label="Progresso da análise" />
                <p className="text-center text-xs text-muted-foreground">
                  Processando foto {progresso.atual} de {progresso.total} no aparelho...
                </p>
              </div>
            )}

            <Button
              onClick={processarImagens}
              disabled={processando || !pronto || !escala || !opcoes}
              size="lg"
              className="h-12 w-full"
            >
              {processando ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Executando o modelo...
                </>
              ) : (
                <>
                  Analisar {selectedFiles.length} {selectedFiles.length === 1 ? "foto" : "fotos"}
                  {escala && <span className="font-mono text-xs opacity-80">({escala} px/cm)</span>}
                </>
              )}
            </Button>
            {!pronto && (
              <p className="text-center text-sm text-muted-foreground">
                O botão é liberado quando o motor de IA terminar de carregar.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {result && (
        <div className="flex flex-col gap-4">
          <Alert>
            <CheckCircle2 aria-hidden="true" />
            <AlertDescription>
              {result.total_imagens_processadas}{" "}
              {result.total_imagens_processadas === 1 ? "foto processada" : "fotos processadas"} em{" "}
              {(result.latencia_lote_ms / 1000).toFixed(1)} s. {resumoEscala(result)}
              {result.lote_id && ` Salvo como lote #${result.lote_id}.`}
              {result.erros.length > 0 &&
                ` ${result.erros.length} arquivo(s) ignorado(s): ${result.erros.map((e) => `${e.arquivo} (${e.erro})`).join("; ")}.`}
            </AlertDescription>
          </Alert>

          <dl className="grid grid-cols-2 gap-3">
            {[
              { rotulo: "Cachos detectados", valor: String(totalCachos) },
              { rotulo: "Cachos medidos", valor: String(result.csv_completo.length) },
              { rotulo: "Bagas medidas", valor: String(totalBagas) },
              { rotulo: "Diâmetro médio", valor: `${mediaMm.toFixed(1)} mm`, extra: `${mediaPx.toFixed(1)} px` },
              ...(comAlvo.length > 0
                ? [{ rotulo: "Cachos no calibre-alvo", valor: `${dentroAlvo} de ${comAlvo.length}`, extra: "" }]
                : []),
            ].map((s) => (
              <div key={s.rotulo} className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3 last:odd:col-span-2">
                <dt className="text-xs text-muted-foreground">{s.rotulo}</dt>
                <dd className="text-xl font-bold text-foreground">
                  {s.valor}
                  {s.extra && <span className="ml-1.5 font-mono text-xs font-normal text-muted-foreground">{s.extra}</span>}
                </dd>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/40 p-3">
            <Button onClick={() => exportar([csvLote(result)])} disabled={result.csv_completo.length === 0}>
              <FileSpreadsheet aria-hidden="true" />
              Salvar CSV
            </Button>
            <Button variant="outline" onClick={() => exportar(result.resultados_individuais.map(imagemDe))}>
              <Images aria-hidden="true" />
              Salvar imagens
            </Button>
            <Button
              variant="outline"
              className="col-span-2"
              onClick={() => exportar([csvLote(result), ...result.resultados_individuais.map(imagemDe)], true)}
            >
              <Share2 aria-hidden="true" />
              Compartilhar CSV e imagens
            </Button>
          </div>

          <section className="flex flex-col gap-3" aria-labelledby="resultados-individuais">
            <h2 id="resultados-individuais" className="border-b border-border pb-2 text-lg font-semibold">
              Resultados por foto
            </h2>
            {result.resultados_individuais.map((item, i) => (
              <ResultCard
                key={`${item.fileName}-${i}`}
                item={item}
                imageUrl={urls[i]}
                onZoom={setZoomedImage}
                onSalvarImagem={() => exportar([imagemDe(item)])}
                onSalvarCsv={() => exportar([csvDe(item)])}
                onCompartilhar={() => exportar([imagemDe(item), csvDe(item)], true)}
              />
            ))}
          </section>

          <Legenda />

          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="lg" onClick={onVerHistorico} disabled={!result.lote_id}>
              <HistoryIcon aria-hidden="true" />
              Ver histórico
            </Button>
            <Button size="lg" onClick={limparTudo}>
              Novo lote
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function resumoEscala(r: BatchAnalysisResult) {
  const total = r.resultados_individuais.length
  const aruco = r.resultados_individuais.filter((i) => i.origem_escala === "aruco").length
  if (aruco === 0) return `Escala informada: ${r.pixels_por_cm} px/cm.`
  if (aruco === total) return "Escala medida pelo marcador ArUco em todas as fotos."
  return `Escala pelo ArUco em ${aruco} de ${total} fotos; nas demais, ${r.pixels_por_cm} px/cm.`
}

function Legenda() {
  const itens = [
    { cor: "bg-[#00ff00]", forma: "rounded-sm", titulo: "Contorno do cacho", desc: "Cacho com bagas medidas" },
    { cor: "bg-[#ffa500]", forma: "rounded-sm", titulo: "Cacho sem medida", desc: "Detectado, sem baga localizada" },
    { cor: "bg-[#ff0000]", forma: "rounded-full", titulo: "Baga medida", desc: "Até 5 por cacho" },
    { cor: "bg-[#ffff00]", forma: "rounded-full", titulo: "Centro da baga", desc: "Referência do círculo" },
  ]
  return (
    <section aria-labelledby="legenda" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <h2 id="legenda" className="font-semibold text-foreground">
        Legenda da imagem anotada
      </h2>
      <ul className="grid grid-cols-2 gap-3">
        {itens.map((i) => (
          <li key={i.titulo} className="flex items-start gap-2">
            <span className={`mt-1 size-3.5 shrink-0 ${i.forma} ${i.cor}`} aria-hidden="true" />
            <span className="flex flex-col">
              <span className="text-sm font-medium text-foreground">{i.titulo}</span>
              <span className="text-xs text-muted-foreground">{i.desc}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
