/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { X } from "lucide-react";
import { ControlPanel } from "./components/ControlPanel";
import { DigitalTwin } from "./components/DigitalTwin";
import { ResultsPanel } from "./components/ResultsPanel";
import { generateProstheticDesign, PatientData, AIRecommendation } from "./services/gemini";

export default function App() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [stressLevel, setStressLevel] = useState(0.3);
  const [recommendation, setRecommendation] = useState<AIRecommendation | null>(null);
  const [banner, setBanner] = useState<{ tone: "error" | "info"; message: string } | null>(null);

  const handleGenerate = async (data: PatientData) => {
    setIsGenerating(true);
    setBanner(null);
    try {
      const result = await generateProstheticDesign(data);
      setRecommendation(result);
      if (result.warning) {
        setBanner({
          tone: result.source === "local" ? "info" : "error",
          message: result.warning,
        });
      }
    } catch (error) {
      console.error("Failed to generate design:", error);
      const message = error instanceof Error ? error.message : "Failed to generate prosthetic design.";
      setBanner({ tone: "error", message });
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
        {banner && (
          <div
            role="status"
            className={
              banner.tone === "error"
                ? "flex-shrink-0 flex items-start justify-between gap-3 rounded-lg border border-red-500/40 bg-red-950/70 px-4 py-3 text-sm text-red-100"
                : "flex-shrink-0 flex items-start justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-950/60 px-4 py-3 text-sm text-amber-100"
            }
          >
            <p>{banner.message}</p>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setBanner(null)}
              className="rounded p-0.5 text-current/70 hover:text-current"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 relative">
          <DigitalTwin
            stressLevel={stressLevel}
            isGenerating={isGenerating}
            materialType={recommendation?.primaryMaterial || "Default"}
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
