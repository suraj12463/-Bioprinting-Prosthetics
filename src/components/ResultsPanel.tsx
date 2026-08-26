import { useState, useMemo } from "react";
import Markdown from "react-markdown";
import { AIRecommendation } from "../services/gemini";
import { Code2, FlaskConical, AlertCircle, Copy, Check, Activity } from "lucide-react";
import { cn } from "../lib/utils";
import { useMaterialProperties } from "../lib/materials";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

interface ResultsPanelProps {
  recommendation: AIRecommendation | null;
  isGenerating: boolean;
  stressLevel: number;
  materialType: string;
}

export function ResultsPanel({ recommendation, isGenerating, stressLevel, materialType }: ResultsPanelProps) {
  const [activeTab, setActiveTab] = useState<"cad" | "material" | "fatigue">("cad");
  const [copied, setCopied] = useState(false);

  const { fatigue: fatigueProps } = useMaterialProperties(materialType);

  const fatigueData = useMemo(() => {
    const data = [];
    let currentFatigue = 0;
    const { endurance, rate } = fatigueProps;
    
    // Simulate over 60 seconds
    for (let t = 0; t <= 60; t++) {
      data.push({
        time: t,
        fatigue: Math.min(100, currentFatigue * 100) // Convert to percentage
      });
      
      if (stressLevel > endurance) {
        currentFatigue += (stressLevel - endurance) * rate * 1; // 1 second delta
      } else if (currentFatigue > 0 && stressLevel < 0.1) {
        currentFatigue = Math.max(0, currentFatigue - 1 * 0.05);
      }
    }
    return data;
  }, [stressLevel, fatigueProps]);

  const handleCopy = () => {
    if (recommendation?.cadCode) {
      navigator.clipboard.writeText(recommendation.cadCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-xl">
      <div className="flex items-center border-b border-slate-800 bg-slate-800/50">
        <button
          onClick={() => setActiveTab("cad")}
          className={cn(
            "flex-1 py-3 px-4 text-sm font-medium transition-colors flex items-center justify-center gap-2",
            activeTab === "cad"
              ? "text-indigo-400 bg-slate-800 border-b-2 border-indigo-500"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/80"
          )}
        >
          <Code2 className="w-4 h-4" />
          Generative CAD (Python)
        </button>
        <button
          onClick={() => setActiveTab("material")}
          className={cn(
            "flex-1 py-3 px-4 text-sm font-medium transition-colors flex items-center justify-center gap-2",
            activeTab === "material"
              ? "text-emerald-400 bg-slate-800 border-b-2 border-emerald-500"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/80"
          )}
        >
          <FlaskConical className="w-4 h-4" />
          Material Science
        </button>
        <button
          onClick={() => setActiveTab("fatigue")}
          className={cn(
            "flex-1 py-3 px-4 text-sm font-medium transition-colors flex items-center justify-center gap-2",
            activeTab === "fatigue"
              ? "text-rose-400 bg-slate-800 border-b-2 border-rose-500"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/80"
          )}
        >
          <Activity className="w-4 h-4" />
          Fatigue Analysis
        </button>
      </div>

      <div className="flex-grow overflow-y-auto p-6 relative">
        {isGenerating && activeTab !== "fatigue" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 gap-4">
            <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <p className="font-mono text-sm animate-pulse">AI Engine Processing...</p>
          </div>
        ) : (
          <div className="h-full">
            {activeTab === "cad" && (
              recommendation ? (
                <div className="relative h-full">
                  {recommendation.source && (
                    <div className="absolute top-2 left-2 z-10 text-[10px] font-mono uppercase tracking-wider px-2 py-1 rounded border bg-slate-900/90 text-slate-300 border-slate-700">
                      Source: {recommendation.source}
                    </div>
                  )}
                  <button
                    onClick={handleCopy}
                    className="absolute top-2 right-2 p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md transition-colors border border-slate-600 z-10"
                    title="Copy Code"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <div className="bg-slate-950 rounded-lg p-4 h-full overflow-y-auto border border-slate-800 font-mono text-sm text-slate-300 whitespace-pre-wrap">
                    {recommendation.cadCode}
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-4">
                  <AlertCircle className="w-12 h-12 opacity-50" />
                  <p className="font-mono text-sm text-center max-w-xs">
                    Configure patient parameters and run Generate Prosthetic to produce CAD. Fatigue analysis is available without a generated design.
                  </p>
                </div>
              )
            )}

            {activeTab === "material" && (
              recommendation ? (
                <div className="prose prose-invert prose-slate max-w-none prose-headings:text-emerald-400 prose-a:text-indigo-400 h-full overflow-y-auto pr-4">
                  <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
                    Source: {recommendation.source}
                  </p>
                  <Markdown>{recommendation.materialRecommendation}</Markdown>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-4">
                  <AlertCircle className="w-12 h-12 opacity-50" />
                  <p className="font-mono text-sm text-center max-w-xs">
                    Generate a prosthetic to see material recommendations. Fatigue analysis uses the Default material until then.
                  </p>
                </div>
              )
            )}

            {activeTab === "fatigue" && (
              <div className="h-full flex flex-col">
                <div className="mb-4">
                  <h3 className="text-lg font-medium text-rose-400 mb-1">Fatigue Projection</h3>
                  <p className="text-sm text-slate-400">
                    Simulated material degradation over 60 seconds at current stress level ({(stressLevel * 100).toFixed(0)}%).
                    Material: <span className="text-slate-200 font-medium">{materialType}</span>
                    {!recommendation && (
                      <span className="text-slate-500"> (Default — generate a design to apply AI material properties)</span>
                    )}
                  </p>
                </div>
                
                <div className="flex-1 min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={fatigueData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                      <XAxis 
                        dataKey="time" 
                        stroke="#94a3b8" 
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) => `${value}s`}
                      />
                      <YAxis 
                        stroke="#94a3b8" 
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        domain={[0, 100]}
                        tickFormatter={(value) => `${value}%`}
                      />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '0.5rem', color: '#f8fafc' }}
                        itemStyle={{ color: '#fb7185' }}
                        formatter={(value: number) => [`${value.toFixed(1)}%`, 'Fatigue']}
                        labelFormatter={(label) => `Time: ${label}s`}
                      />
                      <ReferenceLine y={100} stroke="#ef4444" strokeDasharray="3 3" label={{ position: 'top', value: 'Failure Threshold', fill: '#ef4444', fontSize: 12 }} />
                      <Line 
                        type="monotone" 
                        dataKey="fatigue" 
                        stroke="#fb7185" 
                        strokeWidth={3}
                        dot={false}
                        activeDot={{ r: 6, fill: '#fb7185', stroke: '#1e293b', strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
