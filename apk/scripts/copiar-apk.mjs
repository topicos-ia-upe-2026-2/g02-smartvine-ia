// Copia o APK gerado pelo Gradle para apk/dist-apk/SmartVine-<tipo>.apk
import { copyFileSync, existsSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const tipo = process.argv[2] === "release" ? "release" : "debug"
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..")
const pasta = join(raiz, "android/app/build/outputs/apk", tipo)
const candidatos = [`app-${tipo}.apk`, `app-${tipo}-unsigned.apk`].map((n) => join(pasta, n))
const origem = candidatos.find(existsSync)

if (!origem) {
  console.error(`[apk] Nenhum APK encontrado em ${pasta}`)
  process.exit(1)
}

const destino = join(raiz, "dist-apk", `SmartVine-${tipo}.apk`)
mkdirSync(dirname(destino), { recursive: true })
copyFileSync(origem, destino)
console.log(`[apk] ${destino}`)
