import type { CapacitorConfig } from "@capacitor/cli"

const config: CapacitorConfig = {
  appId: "br.smartvine.app",
  appName: "SmartVine",
  webDir: "dist",
  backgroundColor: "#f5f9f6",
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
}

export default config
