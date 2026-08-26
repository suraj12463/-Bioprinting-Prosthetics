import { GoogleGenAI, Type } from "@google/genai";

export interface PatientData {
  weight: number;
  activityLevel: string;
  boneDensity: string;
  region: string;
}

export interface GeometryParameters {
  thickness: number;
  height: number;
  radiusTop: number;
  radiusBottom: number;
}

export type GenerationSource = "gemini" | "local";

export interface AIRecommendation {
  cadCode: string;
  materialRecommendation: string;
  primaryMaterial: string;
  geometryParameters: GeometryParameters;
  source: GenerationSource;
  warning?: string;
}

const MATERIAL_CATEGORIES = ["PLA", "PETG", "TPU", "Nylon", "CarbonFiber", "Titanium", "Default"] as const;

function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === "MY_GEMINI_API_KEY") return undefined;
  return key;
}

const GEMINI_MODELS = [
  "gemini-3.1-pro-preview",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
] as const;

let aiClient: GoogleGenAI | null | undefined;
let selectedModel: (typeof GEMINI_MODELS)[number] | null = null;

function getAiClient(): GoogleGenAI | null {
  if (aiClient !== undefined) return aiClient;
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    aiClient = null;
    return null;
  }
  aiClient = new GoogleGenAI({ apiKey });
  return aiClient;
}

function isModelUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();
  return (
    lower.includes("not found") ||
    lower.includes("not supported") ||
    lower.includes("unknown model") ||
    lower.includes("invalid model") ||
    lower.includes("404")
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function selectPrimaryMaterial(data: PatientData): string {
  const highActivity = data.activityLevel === "High";
  const lowActivity = data.activityLevel === "Low";
  const lowBone = data.boneDensity === "Low";
  const highBone = data.boneDensity === "High";

  if (highActivity && data.weight >= 100) return "CarbonFiber";
  if (highActivity && data.weight >= 85) return "Nylon";
  if (highActivity) return "PETG";
  if (lowBone) return "TPU";
  if (data.weight >= 110) return "Nylon";
  if (lowActivity && highBone) return "PLA";
  if (lowActivity) return "PETG";
  return "PETG";
}

function computeGeometry(data: PatientData): GeometryParameters {
  const weightNorm = clamp((data.weight - 30) / 120, 0, 1);
  const activityBoost = data.activityLevel === "High" ? 0.12 : data.activityLevel === "Low" ? -0.04 : 0.04;
  const boneBoost = data.boneDensity === "Low" ? 0.08 : data.boneDensity === "High" ? -0.02 : 0;

  return {
    thickness: round2(clamp(0.28 + weightNorm * 0.35 + activityBoost + boneBoost, 0.2, 0.8)),
    height: round2(clamp(1.35 + weightNorm * 0.5, 1.2, 2.0)),
    radiusTop: round2(clamp(0.42 + weightNorm * 0.14, 0.4, 0.6)),
    radiusBottom: round2(clamp(0.32 + weightNorm * 0.14, 0.3, 0.5)),
  };
}

export function generateLocalProstheticDesign(data: PatientData): AIRecommendation {
  const geometryParameters = computeGeometry(data);
  const primaryMaterial = selectPrimaryMaterial(data);
  const { thickness, height, radiusTop, radiusBottom } = geometryParameters;

  const cadCode = `# Patient-specific prosthetic socket (CadQuery)
# Source: local deterministic generator (Gemini unavailable)
# Profile: ${data.weight} kg | ${data.activityLevel} activity | ${data.boneDensity} bone density
# Region: ${data.region}

import cadquery as cq

WALL_THICKNESS = ${thickness}  # cm — sized for ${data.weight} kg and ${data.activityLevel.toLowerCase()} activity
SOCKET_HEIGHT = ${height}      # cm
RADIUS_TOP = ${radiusTop}      # cm
RADIUS_BOTTOM = ${radiusBottom}  # cm
PRIMARY_MATERIAL = "${primaryMaterial}"

def build_socket():
    """Lofted socket with a distal flare and proximal trim line."""
    outer = (
        cq.Workplane("XY")
        .circle(RADIUS_BOTTOM)
        .workplane(offset=SOCKET_HEIGHT)
        .circle(RADIUS_TOP)
        .loft()
    )
    inner = (
        cq.Workplane("XY")
        .circle(max(0.12, RADIUS_BOTTOM - WALL_THICKNESS))
        .workplane(offset=SOCKET_HEIGHT)
        .circle(max(0.16, RADIUS_TOP - WALL_THICKNESS))
        .loft()
    )
    socket = outer.cut(inner)

    # Distal closed end for load transfer
    cap = cq.Workplane("XY").circle(RADIUS_BOTTOM).extrude(WALL_THICKNESS)
    return socket.union(cap)

result = build_socket()
`;

  const materialRecommendation = `## Local material plan (${data.region})

**Primary category:** \`${primaryMaterial}\`

This design was produced by the onboard generator because Gemini was not available. Dimensions and material choice are deterministic for the current patient profile.

### Why this stack
- **Load:** ${data.weight} kg patient with **${data.activityLevel.toLowerCase()}** activity.
- **Interface:** **${data.boneDensity}** residual-limb bone density — wall thickness is ${thickness} cm to balance comfort and safety factor.
- **Geometry:** height ${height} cm, proximal radius ${radiusTop} cm, distal radius ${radiusBottom} cm.

### Regional sourcing notes
Look for biocompatible, sterilizable polymers near **${data.region}**:
- Recycled PET / PETG filament from bottle-flake suppliers for structural shells.
- Medical-grade TPU liners for pressure relief when bone density is low.
- Nylon (PA12) or carbon-fiber-filled PA for high-activity or high-mass patients.
- Avoid uncertified recycled PLA for load-bearing sockets.

### Print & safety
- Infill ≥ 40% gyroid for the outer shell; 100% for the distal cap.
- Target safety factor ≥ 2.0 under standing load (~300 N) before clinical use.
- This is an engineering preview, not a certified medical device.
`;

  return {
    cadCode,
    materialRecommendation,
    primaryMaterial,
    geometryParameters,
    source: "local",
    warning: "Gemini is unavailable. Generated a local CAD, material, and geometry plan instead.",
  };
}

function normalizeRecommendation(raw: Partial<AIRecommendation>, fallback: AIRecommendation): AIRecommendation {
  const geometry = raw.geometryParameters ?? fallback.geometryParameters;
  const primary = MATERIAL_CATEGORIES.includes(raw.primaryMaterial as (typeof MATERIAL_CATEGORIES)[number])
    ? raw.primaryMaterial!
    : fallback.primaryMaterial;

  return {
    cadCode: raw.cadCode || fallback.cadCode,
    materialRecommendation: raw.materialRecommendation || fallback.materialRecommendation,
    primaryMaterial: primary,
    geometryParameters: {
      thickness: clamp(Number(geometry.thickness) || fallback.geometryParameters.thickness, 0.2, 0.8),
      height: clamp(Number(geometry.height) || fallback.geometryParameters.height, 1.2, 2.0),
      radiusTop: clamp(Number(geometry.radiusTop) || fallback.geometryParameters.radiusTop, 0.4, 0.6),
      radiusBottom: clamp(Number(geometry.radiusBottom) || fallback.geometryParameters.radiusBottom, 0.3, 0.5),
    },
    source: "gemini",
  };
}

export async function generateProstheticDesign(data: PatientData): Promise<AIRecommendation> {
  const local = generateLocalProstheticDesign(data);
  const ai = getAiClient();

  if (!ai) {
    return local;
  }

  const prompt = `You are an expert Biomedical Engineer specializing in patient-specific prosthetics and tissue bioprinting.
Based on the following patient data:
- Weight: ${data.weight} kg
- Activity Level: ${data.activityLevel}
- Bone Density: ${data.boneDensity}
- Region/Location: ${data.region}

Perform the following tasks:
1. Generative CAD: Generate Python/CadQuery code to design a 3D-printable prosthetic socket that optimizes stress distribution for this specific patient profile. Include comments explaining the design choices (e.g., wall thickness, reinforcements).
2. Material Science: Recommend local, biocompatible polymers or recycled materials available in or near ${data.region} to reduce costs, while maintaining the required safety factor for their activity level.
3. Primary Material: Select the closest matching material category from this list: PLA, PETG, TPU, Nylon, CarbonFiber, Titanium, Default.
4. Geometry Parameters: Provide optimized dimensions for the 3D mesh based on the patient's weight and activity level.

Return the response in JSON format with four keys: 'cadCode' (containing the Python code), 'materialRecommendation' (containing the markdown-formatted material advice), 'primaryMaterial', and 'geometryParameters'.`;

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      cadCode: {
        type: Type.STRING,
        description: "Python/CadQuery code for the prosthetic socket.",
      },
      materialRecommendation: {
        type: Type.STRING,
        description: "Markdown formatted material recommendations.",
      },
      primaryMaterial: {
        type: Type.STRING,
        description: "The primary material category recommended.",
        enum: [...MATERIAL_CATEGORIES],
      },
      geometryParameters: {
        type: Type.OBJECT,
        description: "Optimized dimensions for the prosthetic socket 3D mesh.",
        properties: {
          thickness: { type: Type.NUMBER, description: "Wall thickness in cm (e.g., 0.2 to 0.8)" },
          height: { type: Type.NUMBER, description: "Socket height in cm (e.g., 1.2 to 2.0)" },
          radiusTop: { type: Type.NUMBER, description: "Top radius in cm (e.g., 0.4 to 0.6)" },
          radiusBottom: { type: Type.NUMBER, description: "Bottom radius in cm (e.g., 0.3 to 0.5)" },
        },
        required: ["thickness", "height", "radiusTop", "radiusBottom"],
      },
    },
    required: ["cadCode", "materialRecommendation", "primaryMaterial", "geometryParameters"],
  };

  const modelsToTry = selectedModel
    ? [selectedModel, ...GEMINI_MODELS.filter((model) => model !== selectedModel)]
    : [...GEMINI_MODELS];

  let lastError: unknown;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema,
        },
      });

      const text = response.text;
      if (!text) throw new Error("No response from AI");

      selectedModel = model;
      return normalizeRecommendation(JSON.parse(text) as Partial<AIRecommendation>, local);
    } catch (error) {
      lastError = error;
      if (isModelUnavailableError(error)) {
        console.warn(`Gemini model ${model} unavailable, trying next model.`);
        continue;
      }
      console.error("Error generating design:", error);
      const message = error instanceof Error ? error.message : "Unknown Gemini error";
      return {
        ...local,
        warning: `Gemini request failed (${message}). Using the local CAD generator instead.`,
      };
    }
  }

  console.error("Error generating design:", lastError);
  const message = lastError instanceof Error ? lastError.message : "Unknown Gemini error";
  return {
    ...local,
    warning: `Gemini request failed (${message}). Using the local CAD generator instead.`,
  };
}
