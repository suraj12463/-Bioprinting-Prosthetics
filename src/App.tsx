/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { ControlPanel } from "./components/ControlPanel";
import { DigitalTwin } from "./components/DigitalTwin";
import { ResultsPanel } from "./components/ResultsPanel";
import { generateProstheticDesign, PatientData, AIRecommendation } from "./services/gemini";

export default function App() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [stressLevel, setStressLevel] = useState(0);
  const [recommendation, setRecommendation] = useState<AIRecommendation | null>(null);

  const handleGenerate = async (data: PatientData) => {
    setIsGenerating(true);
    setRecommendation(null);
    try {
      const result = await generateProstheticDesign(data);
      setRecommendation(result);
    } catch (error) {
      console.error("Failed to generate design:", error);
      // In a real app, we'd show a toast notification here
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-200 overflow-hidden font-sans">
      <ControlPanel
        onGenerate={handleGenerate}
        isGenerating={isGenerating}
        stressLevel={stressLevel}
        onStressChange={setStressLevel}
      />
      
      <main className="flex-1 flex flex-col p-6 gap-6 min-w-0">
        <div className="flex-1 min-h-0 relative">
          <DigitalTwin 
            stressLevel={stressLevel} 
            isGenerating={isGenerating} 
            materialType={recommendation?.primaryMaterial} 
            geometryParameters={recommendation?.geometryParameters}
          />
        </div>
        
        <div className="h-1/3 min-h-[300px] flex-shrink-0">
          <ResultsPanel 
            recommendation={recommendation} 
            isGenerating={isGenerating} 
            stressLevel={stressLevel}
            materialType={recommendation?.primaryMaterial || "Default"}
          />
        </div>
      </main>
    </div>
  );
}
