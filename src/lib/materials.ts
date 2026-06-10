import { useMemo } from "react";

export interface MaterialVisualProps {
  color: string;
  roughness: number;
  metalness: number;
  clearcoat?: number;
  transmission?: number;
  thickness?: number;
  ior?: number;
  clearcoatRoughness?: number;
  transparent?: boolean;
  opacity?: number;
}

export interface MaterialFatigueProps {
  endurance: number;
  rate: number;
}

export interface MaterialInfo {
  strength: string;
  flexibility: string;
  cost: string;
  description: string;
}

export interface MaterialDefinition {
  visual: MaterialVisualProps;
  fatigue: MaterialFatigueProps;
  info?: MaterialInfo;
}

export const MATERIALS: Record<string, MaterialDefinition> = {
  PLA: {
    visual: { color: "#3b82f6", roughness: 0.3, metalness: 0.0, clearcoat: 0.1 },
    fatigue: { endurance: 0.3, rate: 0.4 },
    info: { strength: "Moderate", flexibility: "Low", cost: "$", description: "Standard prototyping plastic. Easy to print but brittle." }
  },
  PETG: {
    visual: { color: "#e0f2fe", roughness: 0.05, metalness: 0.0, transmission: 0.95, thickness: 1.0, ior: 1.5, clearcoat: 1.0 },
    fatigue: { endurance: 0.5, rate: 0.25 },
    info: { strength: "High", flexibility: "Moderate", cost: "$$", description: "Durable and slightly flexible. Good for functional parts." }
  },
  TPU: {
    visual: { color: "#f97316", roughness: 0.8, metalness: 0.0, clearcoat: 0.0 },
    fatigue: { endurance: 0.6, rate: 0.1 },
    info: { strength: "Moderate", flexibility: "Very High", cost: "$$", description: "Flexible, rubber-like material. Excellent for impact absorption." }
  },
  Nylon: {
    visual: { color: "#fefce8", roughness: 0.7, metalness: 0.0, clearcoat: 0.0, transmission: 0.2, thickness: 2.0 },
    fatigue: { endurance: 0.7, rate: 0.15 },
    info: { strength: "Very High", flexibility: "High", cost: "$$$", description: "Tough, wear-resistant, and slightly flexible. Ideal for living hinges." }
  },
  CarbonFiber: {
    visual: { color: "#111827", roughness: 0.1, metalness: 0.9, clearcoat: 1.0, clearcoatRoughness: 0.05 },
    fatigue: { endurance: 0.85, rate: 0.3 },
    info: { strength: "Extreme", flexibility: "Very Low", cost: "$$$$", description: "Extremely rigid and lightweight. Best for high-stress structural components." }
  },
  Titanium: {
    visual: { color: "#a1a1aa", roughness: 0.1, metalness: 1.0, clearcoat: 0.8, clearcoatRoughness: 0.05 },
    fatigue: { endurance: 0.95, rate: 0.05 },
    info: { strength: "Extreme", flexibility: "Low", cost: "$$$$$", description: "Medical-grade metal. Unmatched strength-to-weight ratio and biocompatibility." }
  },
  Default: {
    visual: { color: "#e2e8f0", roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.7 },
    fatigue: { endurance: 0.4, rate: 0.2 }
  }
};

export function useMaterialProperties(materialType: string = "Default") {
  return useMemo(() => {
    return MATERIALS[materialType] || MATERIALS.Default;
  }, [materialType]);
}
