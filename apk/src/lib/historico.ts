/**
 * Histórico local (IndexedDB) — substitui as tabelas lotes → imagens → cachos do backend.
 * Como na API, guarda apenas números: contagens, diâmetros, escala e latência. Nenhuma foto.
 */
import { openDB, type DBSchema } from "idb"
import type { CachoMedido, HistoricoImagem, HistoricoLote } from "./tipos"

interface EsquemaSmartVine extends DBSchema {
  lotes: { key: number; value: HistoricoLote; indexes: { por_data: string } }
  contadores: { key: string; value: number }
}

export const CHAVE_HISTORICO = "historico/lotes"

const banco = () =>
  openDB<EsquemaSmartVine>("smartvine", 1, {
    upgrade(db) {
      const lotes = db.createObjectStore("lotes", { keyPath: "id" })
      lotes.createIndex("por_data", "created_at")
      db.createObjectStore("contadores")
    },
  })

async function proximoId(nome: "lote" | "imagem", quantidade = 1) {
  const db = await banco()
  const tx = db.transaction("contadores", "readwrite")
  const atual = (await tx.store.get(nome)) ?? 0
  await tx.store.put(atual + quantidade, nome)
  await tx.done
  return atual + 1
}

export interface ImagemParaSalvar {
  filename: string
  largura_px: number
  altura_px: number
  total_cachos_detectados: number
  cachos_com_medicao: number
  latencia_ms: number
  cachos: CachoMedido[]
}

const timestampStr = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

/** Grava um lote e devolve o id do lote e os ids das imagens (na mesma ordem). */
export async function salvarLote(pixelsPorCm: number, latenciaMs: number, imagens: ImagemParaSalvar[]) {
  const agora = new Date()
  const loteId = await proximoId("lote")
  const primeiraImagem = await proximoId("imagem", imagens.length)
  const registros: HistoricoImagem[] = imagens.map((img, i) => ({
    id: primeiraImagem + i,
    filename: img.filename,
    largura_px: img.largura_px,
    altura_px: img.altura_px,
    total_cachos_detectados: img.total_cachos_detectados,
    cachos_com_medicao: img.cachos_com_medicao,
    latencia_ms: img.latencia_ms,
    cachos: img.cachos.map((c) => ({
      cacho_id: c.Cacho_ID,
      confianca: c.Confianca,
      qtd_bagas: c.Qtd_Bagas,
      diametro_min_px: c.Diametro_Min_px,
      diametro_medio_px: c.Diametro_Medio_px,
      diametro_max_px: c.Diametro_Max_px,
      diametro_min_mm: c.Diametro_Min_mm,
      diametro_medio_mm: c.Diametro_Medio_mm,
      diametro_max_mm: c.Diametro_Max_mm,
    })),
  }))
  const db = await banco()
  await db.put("lotes", {
    id: loteId,
    timestamp_str: timestampStr(agora),
    total_imagens: imagens.length,
    pixels_por_cm: pixelsPorCm,
    latencia_ms: latenciaMs,
    created_at: agora.toISOString(),
    imagens: registros,
  })
  return { loteId, imagemIds: registros.map((r) => r.id) }
}

export async function listarLotes(limite = 50): Promise<HistoricoLote[]> {
  const db = await banco()
  const lotes: HistoricoLote[] = []
  let cursor = await db.transaction("lotes").store.openCursor(null, "prev")
  while (cursor && lotes.length < limite) {
    lotes.push(cursor.value)
    cursor = await cursor.continue()
  }
  return lotes
}

export async function apagarLote(id: number) {
  const db = await banco()
  await db.delete("lotes", id)
}

export async function apagarTudo() {
  const db = await banco()
  await db.clear("lotes")
}
