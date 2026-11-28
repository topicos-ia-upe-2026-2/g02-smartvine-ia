import type { Metadata, Viewport } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import './globals.css'

const inter = Inter({ 
  subsets: ["latin"],
  variable: '--font-inter'
});

const spaceGrotesk = Space_Grotesk({ 
  subsets: ["latin"],
  variable: '--font-space-grotesk'
});

export const viewport: Viewport = {
  themeColor: '#2d5a3d',
}

export const metadata: Metadata = {
  title: 'SmartVine — Medição de bagas de uva',
  description: 'Protótipo E3: segmentação de cachos com YOLOv8n-seg ajustado no WGISD e medição do diâmetro das bagas em px e mm.',
  generator: 'SmartVine'
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" className="bg-background">
      <body className={`${inter.variable} ${spaceGrotesk.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  )
}
