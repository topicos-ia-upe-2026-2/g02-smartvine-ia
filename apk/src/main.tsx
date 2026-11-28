import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@fontsource-variable/inter"
import "@fontsource-variable/space-grotesk"
import "./index.css"
import { App } from "./App"
import { iniciarMotor } from "./engine/motor"

const temaEscuro = window.matchMedia("(prefers-color-scheme: dark)")
const aplicarTema = () => document.documentElement.classList.toggle("dark", temaEscuro.matches)
aplicarTema()
temaEscuro.addEventListener("change", aplicarTema)

iniciarMotor()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
