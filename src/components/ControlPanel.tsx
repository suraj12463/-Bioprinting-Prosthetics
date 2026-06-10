import { useState } from "react";
import { PatientData } from "../services/gemini";
import { BrainCircuit, Activity, Weight, Bone, MapPin, Play, Loader2 } from "lucide-react";

interface ControlPanelProps {
  onGenerate: (data: PatientData) => void;
  isGenerating: boolean;
  stressLevel: number;
  onStressChange: (level: number) => void;
}

export function ControlPanel({ onGenerate, isGenerating, stressLevel, onStressChange }: ControlPanelProps) {
  const [weight, setWeight] = useState(75);
  const [activityLevel, setActivityLevel] = useState("Moderate");
  const [boneDensity, setBoneDensity] = useState("Normal");
  const [region, setRegion] = useState("Sub-Saharan Africa");

  const handleGenerate = () => {
    onGenerate({ weight, activityLevel, boneDensity, region });
  };

  return (
    <div className="w-80 flex-shrink-0 bg-slate-900 border-r border-slate-800 p-6 flex flex-col h-full overflow-y-auto">
      <div className="flex items-center gap-3 mb-8 pb-6 border-b border-slate-800">
        <div className="bg-indigo-500/20 p-2 rounded-lg border border-indigo-500/30">
          <BrainCircuit className="w-6 h-6 text-indigo-400" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-slate-100 tracking-tight">REGEN-MED</h1>
          <p className="text-xs text-slate-400 font-mono">BIONIC AI ENGINE</p>
        </div>
      </div>

      <div className="space-y-6 flex-grow">
        <div className="space-y-4">
          <h2 className="text-sm font-medium text-slate-300 uppercase tracking-wider font-mono flex items-center gap-2">
            <Activity className="w-4 h-4 text-slate-500" />
            Patient Profile
          </h2>

          <div className="space-y-2">
            <label className="text-xs text-slate-400 font-mono flex items-center gap-2">
              <Weight className="w-3 h-3" /> Weight (kg)
            </label>
            <input
              type="range"
              min="30"
              max="150"
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
            <div className="text-right text-sm text-slate-300 font-mono">{weight} kg</div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-slate-400 font-mono flex items-center gap-2">
              <Activity className="w-3 h-3" /> Activity Level
            </label>
            <select
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Low">Low (Sedentary)</option>
              <option value="Moderate">Moderate (Daily Tasks)</option>
              <option value="High">High (Athletic/Labor)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-slate-400 font-mono flex items-center gap-2">
              <Bone className="w-3 h-3" /> Bone Density
            </label>
            <select
              value={boneDensity}
              onChange={(e) => setBoneDensity(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Low">Low (Osteoporosis risk)</option>
              <option value="Normal">Normal</option>
              <option value="High">High (Dense)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-slate-400 font-mono flex items-center gap-2">
              <MapPin className="w-3 h-3" /> Region (Material Sourcing)
            </label>
            <input
              type="text"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="e.g. Southeast Asia"
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Generating CAD...
            </>
          ) : (
            <>
              <Play className="w-5 h-5" />
              Generate Prosthetic
            </>
          )}
        </button>

        <div className="pt-6 border-t border-slate-800 space-y-4">
          <h2 className="text-sm font-medium text-slate-300 uppercase tracking-wider font-mono flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-500" />
            Live Simulation
          </h2>

          <div className="space-y-4 bg-slate-800/50 p-4 rounded-lg border border-slate-700">
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-mono flex justify-between items-center">
                <span>Scenario Preset</span>
              </label>
              <select
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (!isNaN(val)) onStressChange(val);
                }}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-md px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                value={
                  stressLevel === 0.1 ? "0.1" :
                  stressLevel === 0.3 ? "0.3" :
                  stressLevel === 0.6 ? "0.6" :
                  stressLevel === 0.9 ? "0.9" :
                  ""
                }
              >
                <option value="" disabled>Custom Load</option>
                <option value="0.1">Resting / Sitting (100N)</option>
                <option value="0.3">Standing (300N)</option>
                <option value="0.6">Walking (600N)</option>
                <option value="0.9">Running / Jumping (900N)</option>
              </select>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-700/50">
              <label className="text-xs text-slate-400 font-mono flex justify-between items-center">
                <span>Virtual Load (N)</span>
                <span className="text-emerald-400 font-bold">{Math.round(stressLevel * 1000)}N</span>
              </label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={stressLevel}
                onChange={(e) => onStressChange(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                <span>0N (Rest)</span>
                <span>1000N (Max Load)</span>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-700/50">
              <label className="text-xs text-slate-400 font-mono flex justify-between items-center">
                <span>Manual Stress Override (0-1)</span>
              </label>
              <input
                type="number"
                min="0"
                max="1"
                step="0.01"
                value={stressLevel}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "") {
                    onStressChange(0);
                    return;
                  }
                  const num = parseFloat(val);
                  if (!isNaN(num)) {
                    onStressChange(Math.min(1, Math.max(0, num)));
                  }
                }}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-md px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
