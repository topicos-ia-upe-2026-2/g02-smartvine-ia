"use client"

import { History as HistoryIcon, ScanSearch } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ImageAnalyzer } from "@/components/image-analyzer"
import { History } from "@/components/history"

export function AppTabs() {
  return (
    <Tabs defaultValue="analise" className="gap-6">
      <TabsList className="mx-auto">
        <TabsTrigger value="analise">
          <ScanSearch aria-hidden="true" />
          Análise
        </TabsTrigger>
        <TabsTrigger value="historico">
          <HistoryIcon aria-hidden="true" />
          Histórico
        </TabsTrigger>
      </TabsList>
      <TabsContent value="analise">
        <ImageAnalyzer />
      </TabsContent>
      <TabsContent value="historico">
        <History />
      </TabsContent>
    </Tabs>
  )
}
