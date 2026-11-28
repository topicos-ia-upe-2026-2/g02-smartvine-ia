// Copia para public/ os arquivos que o app embute para funcionar offline:
//   - o mesmo modelo usado pela API (../backend/modelos/best.onnx)
//   - o OpenCV.js (carregado como script clássico dentro do worker)
// O runtime WASM do onnxruntime-web é empacotado pelo próprio Vite.
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..")

const copias = [
  [join(raiz, "../backend/modelos/best.onnx"), join(raiz, "public/modelos/best.onnx")],
  [join(raiz, "node_modules/@techstark/opencv-js/dist/opencv.js"), join(raiz, "public/opencv/opencv.js")],
]

for (const [origem, destino] of copias) {
  if (!existsSync(origem)) {
    console.error(`[assets] Arquivo não encontrado: ${origem}`)
    process.exit(1)
  }
  if (existsSync(destino) && statSync(destino).size === statSync(origem).size) continue
  mkdirSync(dirname(destino), { recursive: true })
  copyFileSync(origem, destino)
  console.log(`[assets] ${origem} -> ${destino}`)
}
