import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Environment, ContactShadows, Html, Sparkles } from "@react-three/drei";
import { useRef, useMemo, useEffect, useState } from "react";
import * as THREE from "three";
import { AlertTriangle } from "lucide-react";
import { cn } from "../lib/utils";
import { useMaterialProperties } from "../lib/materials";

interface DigitalTwinProps {
  stressLevel: number; // 0 to 1
  isGenerating: boolean;
  materialType?: string;
  geometryParameters?: {
    thickness: number;
    height: number;
    radiusTop: number;
    radiusBottom: number;
  };
}

const playFailureSound = () => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    
    // Deep bass drop / snap
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, ctx.currentTime + 0.3);
    
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);

    // Noise burst (shatter/crunch)
    const bufferSize = ctx.sampleRate * 0.3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 1000;
    
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.8, ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start();
  } catch (e) {
    console.error("Audio playback failed", e);
  }
};

function ProstheticSocket({ 
  stressLevel, 
  isGenerating, 
  materialType = "Default",
  geometryParameters
}: { 
  stressLevel: number; 
  isGenerating: boolean; 
  materialType?: string;
  geometryParameters?: DigitalTwinProps["geometryParameters"];
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const fatigueRef = useRef(0);
  const fatigueTextRef = useRef<HTMLDivElement>(null);
  const originalPosition = useRef(new THREE.Vector3(0, -0.6, 0));
  const [isFailedState, setIsFailedState] = useState(false);

  useEffect(() => {
    if (geometryParameters?.height) {
      const heightDiff = geometryParameters.height - 1.6;
      originalPosition.current.y = -0.6 - (heightDiff / 2);
    } else {
      originalPosition.current.y = -0.6;
    }
  }, [geometryParameters?.height]);

  useEffect(() => {
    // Reset fatigue when material changes
    fatigueRef.current = 0;
    setIsFailedState(false);
    if (meshRef.current) {
      meshRef.current.position.copy(originalPosition.current);
      meshRef.current.scale.set(1, 1, 1);
      meshRef.current.rotation.set(0, 0, 0);
    }
    if (materialRef.current) {
      materialRef.current.wireframe = false;
    }
    if (fatigueTextRef.current) {
      fatigueTextRef.current.innerText = "FATIGUE: 0%";
      fatigueTextRef.current.style.color = "#94a3b8";
    }
  }, [materialType]);

  const { visual: materialProps, fatigue: fatigueProps } = useMaterialProperties(materialType);

  const stressColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    if (isGenerating && meshRef.current) {
      meshRef.current.rotation.y += 0.05;
      return;
    }

    const { endurance, rate } = fatigueProps;

    // Calculate fatigue accumulation
    if (stressLevel > endurance) {
      fatigueRef.current += (stressLevel - endurance) * rate * delta;
    } else if (fatigueRef.current > 0 && stressLevel < 0.1) {
      // Slow recovery only if resting
      fatigueRef.current = Math.max(0, fatigueRef.current - delta * 0.05);
    }

    const fatigue = Math.min(1.2, fatigueRef.current);
    const isFailed = fatigue >= 1.0;

    if (isFailed && !isFailedState) {
      setIsFailedState(true);
      playFailureSound();
    } else if (!isFailed && isFailedState) {
      setIsFailedState(false);
    }

    // Update UI overlay
    if (fatigueTextRef.current) {
      const percentage = Math.min(100, Math.round(fatigue * 100));
      if (isFailed) {
        fatigueTextRef.current.innerText = "MATERIAL FAILURE";
        fatigueTextRef.current.style.color = "#ef4444";
      } else {
        fatigueTextRef.current.innerText = `FATIGUE: ${percentage}%`;
        if (fatigue > 0.7) {
          fatigueTextRef.current.style.color = "#eab308";
        } else {
          fatigueTextRef.current.style.color = "#94a3b8";
        }
      }
    }

    if (materialRef.current && meshRef.current) {
      if (isFailed) {
        // Failure state visualization - Disintegration
        const fallAmount = Math.min(1, (fatigue - 1.0) * 5); // 0 to 1 rapidly
        
        materialRef.current.wireframe = true;
        materialRef.current.transparent = true;
        materialRef.current.opacity = Math.max(0, 1 - fallAmount);
        materialRef.current.emissive.set("#ff0000");
        materialRef.current.emissiveIntensity = 2 + Math.sin(state.clock.elapsedTime * 20);
        
        // Collapse/fall effect
        meshRef.current.position.y = originalPosition.current.y - fallAmount * 0.8;
        meshRef.current.position.x = originalPosition.current.x + (Math.random() - 0.5) * 0.2 * fallAmount;
        meshRef.current.position.z = originalPosition.current.z + (Math.random() - 0.5) * 0.2 * fallAmount;
        
        // Flatten and expand (shatter)
        meshRef.current.scale.set(1 + fallAmount * 0.5, Math.max(0.01, 1 - fallAmount), 1 + fallAmount * 0.5);
        
        // Wild rotation
        meshRef.current.rotation.x += 0.1 * fallAmount;
        meshRef.current.rotation.z += 0.1 * fallAmount;
      } else {
        // Normal / Degrading state
        materialRef.current.wireframe = false;
        materialRef.current.transparent = materialProps.transparent || false;
        materialRef.current.opacity = materialProps.opacity || 1;
        meshRef.current.rotation.x = 0;
        meshRef.current.rotation.z = 0;
        
        // Calculate stress color (Green -> Yellow -> Red)
        if (stressLevel < 0.5) {
          stressColor.lerpColors(new THREE.Color("#22c55e"), new THREE.Color("#eab308"), stressLevel * 2);
        } else {
          stressColor.lerpColors(new THREE.Color("#eab308"), new THREE.Color("#ef4444"), (stressLevel - 0.5) * 2);
        }

        // Darken color based on fatigue
        if (fatigue > 0) {
          const fatigueDarkness = new THREE.Color("#000000");
          stressColor.lerp(fatigueDarkness, fatigue * 0.8);
        }

        materialRef.current.emissive.copy(stressColor);

        let baseIntensity = stressLevel < 0.2 ? stressLevel * 0.1 : stressLevel * 0.5;

        // High stress visual feedback
        if (stressLevel > 0.8) {
          const stressSeverity = (stressLevel - 0.8) / 0.2; // 0 to 1
          const pulseSpeed = 15 + stressSeverity * 25;
          const pulse = (Math.sin(state.clock.elapsedTime * pulseSpeed) + 1) / 2;
          
          // Force intense red for critical stress
          materialRef.current.emissive.lerpColors(stressColor, new THREE.Color("#ff0000"), stressSeverity);
          materialRef.current.emissiveIntensity = baseIntensity + 0.5 + (pulse * stressSeverity * 1.5);
          
          const scalePulse = 1 + (pulse * stressSeverity * 0.03);
          meshRef.current.scale.set(scalePulse, 1, scalePulse);
        } else if (stressLevel > 0.7) {
          const stressSeverity = (stressLevel - 0.7) / 0.3; // 0 to 1
          const pulseSpeed = 10 + stressSeverity * 20;
          const pulse = (Math.sin(state.clock.elapsedTime * pulseSpeed) + 1) / 2;
          
          materialRef.current.emissiveIntensity = baseIntensity + (pulse * stressSeverity * 0.8);
          
          const scalePulse = 1 + (pulse * stressSeverity * 0.02);
          meshRef.current.scale.set(scalePulse, 1, scalePulse);
        } else {
          materialRef.current.emissiveIntensity = baseIntensity;
          meshRef.current.scale.lerp(new THREE.Vector3(1, 1, 1), 0.1);
        }

        // Add jitter/shake if fatigue is high (pre-failure warning)
        if (fatigue > 0.5) {
          const jitter = (fatigue - 0.5) * 0.05;
          meshRef.current.position.x = originalPosition.current.x + (Math.random() - 0.5) * jitter;
          meshRef.current.position.z = originalPosition.current.z + (Math.random() - 0.5) * jitter;
        } else {
          meshRef.current.position.x = originalPosition.current.x;
          meshRef.current.position.z = originalPosition.current.z;
        }
        meshRef.current.position.y = originalPosition.current.y;
      }
    }
  });

  return (
    <group position={[0, 1.5, 0]}>
      {/* Residual Limb (Inner) */}
      <mesh position={[0, -0.5, 0]}>
        <capsuleGeometry args={[0.4, 1.5, 32, 32]} />
        <meshStandardMaterial color="#fca5a5" roughness={0.7} transparent opacity={0.8} />
      </mesh>

      {/* Prosthetic Socket (Outer) */}
      <mesh ref={meshRef} position={[0, -0.6, 0]}>
        <cylinderGeometry 
          args={[
            geometryParameters?.radiusTop || 0.45, 
            geometryParameters?.radiusBottom || 0.35, 
            geometryParameters?.height || 1.6, 
            32, 
            1, 
            true
          ]} 
        />
        <meshPhysicalMaterial
          ref={materialRef}
          {...materialProps}
          side={THREE.DoubleSide}
          thickness={geometryParameters?.thickness || materialProps.thickness || 0.1}
        />
        <Html position={[0.6, 0, 0]} center>
          <div 
            ref={fatigueTextRef}
            className="bg-slate-900/80 backdrop-blur-md px-2 py-1 rounded border border-slate-700 text-[10px] font-mono whitespace-nowrap"
            style={{ color: "#94a3b8" }}
          >
            FATIGUE: 0%
          </div>
        </Html>
      </mesh>
      
      {/* Debris / Sparkles on Failure */}
      {isFailedState && (
        <Sparkles 
          position={[0, -0.6, 0]} 
          count={150} 
          scale={2} 
          size={6} 
          speed={2} 
          opacity={1} 
          color="#ef4444" 
        />
      )}
    </group>
  );
}

export function DigitalTwin({ stressLevel, isGenerating, materialType, geometryParameters }: DigitalTwinProps) {
  const isCritical = stressLevel > 0.8;
  const { info } = useMaterialProperties(materialType);
  const [isSimulating, setIsSimulating] = useState(true);

  useEffect(() => {
    setIsSimulating(true);
    const timer = setTimeout(() => {
      setIsSimulating(false);
    }, 600); // 600ms settle time
    return () => clearTimeout(timer);
  }, [stressLevel]);

  return (
    <div className={cn(
      "w-full h-full bg-slate-900 rounded-xl overflow-hidden relative shadow-inner border transition-colors duration-300",
      isCritical ? "border-red-500/50 shadow-[inset_0_0_50px_rgba(239,68,68,0.2)]" : "border-slate-800"
    )}>
      <Canvas camera={{ position: [0, 2, 5], fov: 50 }}>
        <ambientLight intensity={0.5} />
        <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={1} />
        <pointLight position={[-10, -10, -10]} intensity={0.5} />
        
        <ProstheticSocket 
          stressLevel={stressLevel} 
          isGenerating={isGenerating} 
          materialType={materialType} 
          geometryParameters={geometryParameters}
        />
        
        <ContactShadows position={[0, -0.5, 0]} opacity={0.4} scale={10} blur={2} far={4} />
        <Environment preset="city" />
        <OrbitControls makeDefault minPolarAngle={0} maxPolarAngle={Math.PI / 2 + 0.1} />
      </Canvas>
      
      {/* Dynamic Stress Overlay */}
      <div 
        className={cn(
          "absolute inset-0 pointer-events-none transition-all duration-300 z-10",
          stressLevel > 0.8 ? "animate-pulse" : ""
        )}
        style={{
          background: `radial-gradient(circle at 50% 50%, transparent ${100 - stressLevel * 60}%, rgba(239, 68, 68, ${Math.max(0, (stressLevel - 0.5) * 1.5)}) 100%)`,
          opacity: stressLevel < 0.2 ? 0 : Math.max(0, (stressLevel - 0.3) * 1.5)
        }}
      />

      {/* Generating Overlay */}
      <div 
        className={cn(
          "absolute inset-0 pointer-events-none transition-opacity duration-500 z-10",
          isGenerating ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="absolute inset-0 bg-indigo-900/20 backdrop-blur-[2px]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(99,102,241,0.15)_1px,transparent_1px)] bg-[size:100%_4px] animate-pulse" />
      </div>
      
      {/* Overlay UI */}
      <div className="absolute top-4 left-4 flex flex-col gap-2 z-20">
        <div className="group relative">
          <div className="bg-slate-800/80 backdrop-blur-sm text-slate-200 px-3 py-1.5 rounded-md text-xs font-mono border border-slate-700 flex items-center gap-2 cursor-help">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            LIVE DIGITAL TWIN {materialType && materialType !== "Default" ? `| ${materialType}` : ""}
          </div>
          
          {info && (
            <div className="absolute top-full left-0 mt-2 w-64 bg-slate-800 border border-slate-700 rounded-lg p-3 shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
              <div className="text-sm font-bold text-slate-200 mb-1">{materialType} Properties</div>
              <div className="text-xs text-slate-400 mb-3 leading-relaxed">{info.description}</div>
              
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-mono">Strength</span>
                  <span className="text-slate-300 font-medium">{info.strength}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-mono">Flexibility</span>
                  <span className="text-slate-300 font-medium">{info.flexibility}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-mono">Cost Indicator</span>
                  <span className="text-emerald-400 font-mono font-bold">{info.cost}</span>
                </div>
              </div>
            </div>
          )}
        </div>
        
        {isGenerating && (
          <div className="bg-indigo-500/20 text-indigo-300 px-3 py-1.5 rounded-md text-xs font-mono border border-indigo-500/30 flex items-center gap-2">
            <div className="w-3 h-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
            GENERATING CAD...
          </div>
        )}
        {isCritical && !isGenerating && (
          <div className="bg-red-600 text-white px-4 py-2 rounded-md text-sm font-bold font-mono border border-red-400 shadow-[0_0_15px_rgba(239,68,68,0.8)] flex items-center gap-2 animate-pulse">
            <AlertTriangle className="w-5 h-5" />
            CRITICAL STRESS DETECTED
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 right-4 bg-slate-800/80 backdrop-blur-sm p-3 rounded-lg border border-slate-700 z-20">
        <div className="text-xs text-slate-400 font-mono mb-2 uppercase tracking-wider">Stress Heatmap</div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-500 font-mono">SAFE</span>
          <div className="w-24 h-2 rounded-full bg-gradient-to-r from-emerald-500 via-yellow-500 to-red-500" />
          <span className="text-[10px] text-slate-500 font-mono">CRITICAL</span>
        </div>
      </div>

      {/* Simulating Stress Overlay */}
      <div 
        className={cn(
          "absolute inset-0 pointer-events-none flex items-center justify-center transition-opacity duration-500 z-30",
          isSimulating && !isGenerating ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-[2px]" />
        <div className="flex flex-col items-center gap-3 relative">
          <div className="w-8 h-8 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
          <div className="text-sm font-mono text-indigo-300 tracking-widest uppercase bg-slate-900/60 px-4 py-1.5 rounded-md backdrop-blur-md border border-indigo-500/20 shadow-lg">
            Simulating Stress...
          </div>
        </div>
      </div>
    </div>
  );
}
