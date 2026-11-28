import { Capacitor } from "@capacitor/core"
import { Directory, Filesystem } from "@capacitor/filesystem"
import { Share } from "@capacitor/share"

export interface ArquivoExportado {
  blob: Blob
  nome: string
}

const PASTA = "SmartVine"

export const ehNativo = () => Capacitor.isNativePlatform()

function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((ok, falha) => {
    const leitor = new FileReader()
    leitor.onload = () => ok(String(leitor.result).split(",")[1] ?? "")
    leitor.onerror = () => falha(leitor.error)
    leitor.readAsDataURL(blob)
  })
}

function baixarNoNavegador({ blob, nome }: ArquivoExportado) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function gravarNoCache(arquivo: ArquivoExportado) {
  const r = await Filesystem.writeFile({
    path: `${PASTA}/${arquivo.nome}`,
    data: await blobParaBase64(arquivo.blob),
    directory: Directory.Cache,
    recursive: true,
  })
  return r.uri
}

/**
 * Salva os arquivos em Documentos/SmartVine no Android (ou baixa no navegador).
 * Se o sistema não permitir gravar em Documentos, abre a folha de compartilhamento.
 */
export async function salvarArquivos(arquivos: ArquivoExportado[]): Promise<string> {
  if (arquivos.length === 0) return ""
  if (!ehNativo()) {
    arquivos.forEach((a, i) => setTimeout(() => baixarNoNavegador(a), i * 300))
    return arquivos.length === 1 ? `Download de ${arquivos[0].nome} iniciado.` : `${arquivos.length} downloads iniciados.`
  }
  try {
    for (const a of arquivos) {
      await Filesystem.writeFile({
        path: `${PASTA}/${a.nome}`,
        data: await blobParaBase64(a.blob),
        directory: Directory.Documents,
        recursive: true,
      })
    }
    return arquivos.length === 1
      ? `Salvo em Documentos/${PASTA}/${arquivos[0].nome}`
      : `${arquivos.length} arquivos salvos em Documentos/${PASTA}`
  } catch {
    await compartilharArquivos(arquivos)
    return "Escolha onde salvar ou compartilhar os arquivos."
  }
}

/** Abre a folha de compartilhamento do Android (WhatsApp, Drive, e-mail...). */
export async function compartilharArquivos(arquivos: ArquivoExportado[]) {
  if (arquivos.length === 0) return
  if (!ehNativo()) {
    const files = arquivos.map((a) => new File([a.blob], a.nome, { type: a.blob.type }))
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files, title: "SmartVine" })
      return
    }
    arquivos.forEach((a, i) => setTimeout(() => baixarNoNavegador(a), i * 300))
    return
  }
  const uris = await Promise.all(arquivos.map(gravarNoCache))
  await Share.share({ title: "SmartVine", files: uris, dialogTitle: "Compartilhar resultado" })
}
