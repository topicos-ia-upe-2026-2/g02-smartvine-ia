"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useSWRConfig } from "swr"
import { AlertCircle, CheckCircle2, FileSpreadsheet, Image as ImageIcon, Images, Loader2, Upload, X } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { ApiConfig, useApiHealth } from "@/components/api-config"
import { CalibrationDialog } from "@/components/calibration-dialog"
import { FORM_PADRAO, MeasurementOptions, lerOpcoes, type FormOpcoes } from "@/components/measurement-options"
import { ResultCard } from "@/components/result-card"
import { ScaleSettings, parsePixelsPorCm } from "@/components/scale-settings"
import {
  API_URL,
  DEFAULT_PIXELS_POR_CM,
  baixarArquivo,
  baixarBlob,
  gerarCsv,
  type BatchAnalysisResult,
} from "@/lib/api"

interface FilePreview {
  file: File
  preview: string
}

const toDataUrl = (b64: string) => (b64.startsWith("data:") ? b64 : `data:image/jpeg;base64,${b64}`)
const semExtensao = (nome: string) => nome.replace(/\.[^/.]+$/, "")

export function ImageAnalyzer() {
  const { health, online } = useApiHealth()
  const { mutate } = useSWRConfig()

  const [selectedFiles, setSelectedFiles] = useState<FilePreview[]>([])
  const [pixelsPorCm, setPixelsPorCm] = useState(String(DEFAULT_PIXELS_POR_CM))
  const [salvarHistorico, setSalvarHistorico] = useState(true)
  const [formOpcoes, setFormOpcoes] = useState<FormOpcoes>(FORM_PADRAO)
  const [calibrando, setCalibrando] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<BatchAnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [zoomedImage, setZoomedImage] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const filesRef = useRef<FilePreview[]>([])
  filesRef.current = selectedFiles

  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.preview)), [])

  const escala = parsePixelsPorCm(pixelsPorCm)
  const { opcoes, erro: erroOpcoes } = lerOpcoes(formOpcoes)
  const maxArquivos = health?.max_arquivos ?? 20

  const adicionarArquivos = useCallback((files: File[]) => {
    const imagens = files.filter((f) => f.type.startsWith("image/"))
    if (imagens.length === 0) return
    setSelectedFiles((prev) => [...prev, ...imagens.map((file) => ({ file, preview: URL.createObjectURL(file) }))])
    setResult(null)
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
    setResult(null)
    setError(null)
  }

  const processarImagens = async () => {
    if (selectedFiles.length === 0 || !escala || !opcoes || !online) return
    if (selectedFiles.length > maxArquivos) {
      setError(`Envie no máximo ${maxArquivos} imagens por lote.`)
      return
    }
    setIsProcessing(true)
    setError(null)
    try {
      const formData = new FormData()
      selectedFiles.forEach((f) => formData.append("files", f.file))
      formData.append("pixels_por_cm", String(escala))
      formData.append("salvar_historico", String(salvarHistorico && !!health?.salva_historico))
      formData.append("min_suporte_borda", String(opcoes.minSuporteBorda))
      if (opcoes.ladoArucoMm) formData.append("lado_aruco_mm", String(opcoes.ladoArucoMm))
      if (opcoes.dominio) formData.append("dominio", opcoes.dominio)
      if (opcoes.calibreAlvoMm) {
        formData.append("calibre_alvo_min_mm", String(opcoes.calibreAlvoMm[0]))
        formData.append("calibre_alvo_max_mm", String(opcoes.calibreAlvoMm[1]))
      }

      const response = await fetch(`${API_URL}/analisar`, { method: "POST", body: formData })
      if (!response.ok) {
        const corpo = await response.json().catch(() => null)
        const detalhe = corpo?.detail
        const msg = typeof detalhe === "string" ? detalhe : (detalhe?.mensagem ?? response.statusText)
        throw new Error(`${response.status} — ${msg}`)
      }
      setResult(await response.json())
      mutate("/lotes?limit=50")
    } catch (err) {
      setError(`Erro ao processar lote: ${err instanceof Error ? err.message : "erro desconhecido"}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const baixarTodasImagens = () => {
    result?.resultados_individuais.forEach((item, i) => {
      setTimeout(() => baixarArquivo(toDataUrl(item.processed_image), `smartvine_${semExtensao(item.fileName)}.jpg`), i * 300)
    })
  }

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
    <div className="flex flex-col gap-6">
      <Dialog open={!!zoomedImage} onOpenChange={(o) => !o && setZoomedImage(null)}>
        <DialogContent className="max-w-[95vw] p-2 sm:max-w-[95vw]">
          <DialogTitle className="sr-only">Imagem anotada ampliada</DialogTitle>
          {zoomedImage && (
            <img src={zoomedImage || "/placeholder.svg"} alt="Imagem anotada ampliada" className="max-h-[88vh] w-full object-contain" />
          )}
        </DialogContent>
      </Dialog>

      <CalibrationDialog
        open={calibrando}
        onOpenChange={setCalibrando}
        imagens={selectedFiles.map((f) => ({ nome: f.file.name, url: f.preview }))}
        onApply={(v) => setPixelsPorCm(String(v))}
      />

      <ApiConfig />

      <ScaleSettings
        pixelsPorCm={pixelsPorCm}
        onPixelsPorCmChange={setPixelsPorCm}
        onCalibrar={() => setCalibrando(true)}
        podeCalibrar={selectedFiles.length > 0}
        salvarHistorico={salvarHistorico}
        onSalvarHistoricoChange={setSalvarHistorico}
        historicoDisponivel={health?.salva_historico ?? true}
      />

      {!result && <MeasurementOptions valor={formOpcoes} onChange={setFormOpcoes} erro={erroOpcoes} />}

      {!result && (
        <div
          role="button"
          tabIndex={0}
          aria-label="Selecionar imagens para análise"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault()
              fileInputRef.current?.click()
            }
          }}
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
          className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            arrastando ? "border-primary bg-primary/5" : "border-border hover:border-primary/60"
          }`}
        >
          <div className="flex size-14 items-center justify-center rounded-full bg-primary/10">
            <Upload className="size-7 text-primary" aria-hidden="true" />
          </div>
          <p className="text-lg font-semibold text-foreground">Arraste imagens ou clique para selecionar</p>
          <p className="text-sm text-muted-foreground">
            JPG ou PNG · até {maxArquivos} fotos por lote · até {health?.max_mb_arquivo ?? 15} MB cada
          </p>
          <input
            ref={fileInputRef}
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
      )}

      {selectedFiles.length > 0 && !result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="size-5" aria-hidden="true" />
              Imagens selecionadas ({selectedFiles.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
              {selectedFiles.map((f, idx) => (
                <li key={f.preview} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted">
                  <img src={f.preview || "/placeholder.svg"} alt={f.file.name} className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removerArquivo(idx)}
                    className="absolute right-1 top-1 rounded-full bg-background/90 p-1 text-foreground hover:bg-destructive hover:text-primary-foreground"
                    aria-label={`Remover ${f.file.name}`}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                  <span className="absolute inset-x-0 bottom-0 truncate bg-background/85 px-1 py-0.5 text-center text-xs text-foreground">
                    {f.file.name}
                  </span>
                </li>
              ))}
            </ul>

            <Button
              onClick={processarImagens}
              disabled={isProcessing || !online || !escala || !opcoes}
              size="lg"
              className="w-full"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Executando o modelo em {selectedFiles.length} {selectedFiles.length === 1 ? "imagem" : "imagens"}...
                </>
              ) : (
                <>
                  Analisar {selectedFiles.length} {selectedFiles.length === 1 ? "imagem" : "imagens"}
                  {escala && <span className="font-mono text-xs opacity-80">({escala} px/cm)</span>}
                </>
              )}
            </Button>
            {!online && (
              <p className="text-center text-sm text-muted-foreground">
                O botão é liberado quando o backend estiver online.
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
        <div className="flex flex-col gap-6">
          <Alert>
            <CheckCircle2 aria-hidden="true" />
            <AlertDescription>
              {result.total_imagens_processadas}{" "}
              {result.total_imagens_processadas === 1 ? "imagem processada" : "imagens processadas"} em{" "}
              {(result.latencia_lote_ms / 1000).toFixed(1)} s. {resumoEscala(result)}
              {result.erros.length > 0 && ` ${result.erros.length} arquivo(s) ignorado(s): ${result.erros.map((e) => `${e.arquivo} (${e.erro})`).join("; ")}.`}
            </AlertDescription>
          </Alert>

          <dl className={`grid grid-cols-2 gap-4 ${comAlvo.length > 0 ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
            {[
              { rotulo: "Cachos detectados", valor: String(totalCachos) },
              { rotulo: "Cachos medidos", valor: String(result.csv_completo.length) },
              { rotulo: "Bagas medidas", valor: String(totalBagas) },
              { rotulo: "Diâmetro médio", valor: `${mediaMm.toFixed(1)} mm`, extra: `${mediaPx.toFixed(1)} px` },
              ...(comAlvo.length > 0
                ? [{ rotulo: "Cachos no calibre-alvo", valor: `${dentroAlvo} de ${comAlvo.length}`, extra: "" }]
                : []),
            ].map((s) => (
              <div key={s.rotulo} className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4">
                <dt className="text-sm text-muted-foreground">{s.rotulo}</dt>
                <dd className="text-2xl font-bold text-foreground">
                  {s.valor}
                  {s.extra && <span className="ml-2 font-mono text-sm font-normal text-muted-foreground">{s.extra}</span>}
                </dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-col justify-end gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:flex-row">
            <Button onClick={baixarTodasImagens} variant="outline">
              <Images aria-hidden="true" />
              Baixar imagens anotadas
            </Button>
            <Button
              onClick={() => baixarBlob(gerarCsv(result.csv_completo), `smartvine_lote_${result.lote_id ?? "sem_historico"}.csv`)}
              disabled={result.csv_completo.length === 0}
            >
              <FileSpreadsheet aria-hidden="true" />
              Baixar CSV consolidado
            </Button>
          </div>

          <section className="flex flex-col gap-4" aria-labelledby="resultados-individuais">
            <h3 id="resultados-individuais" className="border-b border-border pb-2 text-xl font-semibold">
              Resultados por imagem
            </h3>
            {result.resultados_individuais.map((item) => {
              const url = toDataUrl(item.processed_image)
              return (
                <ResultCard
                  key={item.fileName + item.imagem_id}
                  item={item}
                  imageUrl={url}
                  onZoom={setZoomedImage}
                  onDownloadImage={() => baixarArquivo(url, `smartvine_${semExtensao(item.fileName)}.jpg`)}
                  onDownloadCsv={() => baixarBlob(gerarCsv(item.csv_data), `smartvine_${semExtensao(item.fileName)}.csv`)}
                />
              )
            })}
          </section>

          <Legenda />

          <Button variant="outline" onClick={limparTudo} size="lg" className="w-full">
            Analisar novo lote
          </Button>
        </div>
      )}
    </div>
  )
}

function resumoEscala(r: BatchAnalysisResult) {
  const total = r.resultados_individuais.length
  const aruco = r.resultados_individuais.filter((i) => i.origem_escala === "aruco").length
  if (aruco === 0) return `Escala informada: ${r.pixels_por_cm} px/cm.`
  if (aruco === total) return "Escala medida pelo marcador ArUco em todas as imagens."
  return `Escala pelo ArUco em ${aruco} de ${total} imagens; nas demais, ${r.pixels_por_cm} px/cm.`
}

function Legenda() {
  const itens = [
    { cor: "bg-[#00ff00]", forma: "rounded-sm", titulo: "Contorno do cacho", desc: "Máscara do modelo; cacho com bagas medidas" },
    { cor: "bg-[#ffa500]", forma: "rounded-sm", titulo: "Cacho sem medida", desc: "Detectado, mas nenhuma baga localizada" },
    { cor: "bg-[#ff0000]", forma: "rounded-full", titulo: "Baga medida", desc: "Círculo usado no diâmetro (até 5 por cacho)" },
    { cor: "bg-[#ffff00]", forma: "rounded-full", titulo: "Centro da baga", desc: "Ponto de referência do círculo" },
  ]
  return (
    <section aria-labelledby="legenda" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <h3 id="legenda" className="font-semibold text-foreground">
        Legenda da imagem anotada
      </h3>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {itens.map((i) => (
          <li key={i.titulo} className="flex items-start gap-3">
            <span className={`mt-1 size-4 shrink-0 ${i.forma} ${i.cor}`} aria-hidden="true" />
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
