import { GoogleGenAI, Type } from "@google/genai";
import { generateLocalProstheticDesign } from "./localDesign";

const GEMINI_MODELS = [
  "gemini-3.6-flash",
  "gemini-flash-latest",
] as const;

let aiClient: GoogleGenAI | null = null;
let selectedModel: (typeof GEMINI_MODELS)[number] | null = null;

function getApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === "MY_GEMINI_API_KEY") return undefined;
  return key;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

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

export interface AIRecommendation {
  cadCode: string;
  materialRecommendation: string;
  primaryMaterial: string;
  geometryParameters: GeometryParameters;
  source?: "gemini" | "local";
  warning?: string;
}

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
      enum: ["PLA", "PETG", "TPU", "Nylon", "CarbonFiber", "Titanium", "Default"],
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

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isModelUnavailableError(error: unknown): boolean {
  const lower = errorText(error).toLowerCase();
  return (
    (lower.includes("not found") ||
      lower.includes("not supported") ||
      lower.includes("unknown model") ||
      lower.includes("invalid model") ||
      lower.includes("no longer available") ||
      lower.includes('"code":404')) &&
    !lower.includes("429") &&
    !lower.includes("resource_exhausted")
  );
}

function isTransientError(error: unknown): boolean {
  const lower = errorText(error).toLowerCase();
  return (
    lower.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("429") ||
    lower.includes("resource_exhausted")
  );
}

function retryDelayMs(error: unknown): number {
  const match = errorText(error).match(/retry in ([0-9.]+)s/i);
  if (match) {
    return Math.min(20_000, Math.max(1_000, Number(match[1]) * 1000));
  }
  return 2_000;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeRecommendation(parsed: AIRecommendation): AIRecommendation {
  const allowed = new Set(["PLA", "PETG", "TPU", "Nylon", "CarbonFiber", "Titanium", "Default"]);
  const primaryMaterial = allowed.has(parsed.primaryMaterial)
    ? parsed.primaryMaterial
    : "Default";

  return {
    cadCode: parsed.cadCode,
    materialRecommendation: parsed.materialRecommendation,
    primaryMaterial,
    geometryParameters: parsed.geometryParameters,
    source: "gemini",
  };
}

export async function generateProstheticDesign(data: PatientData): Promise<AIRecommendation> {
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

  const ai = getGeminiClient();
  if (!ai) {
    return generateLocalProstheticDesign(data);
  }

  const modelsToTry = selectedModel
    ? [selectedModel, ...GEMINI_MODELS.filter((model) => model !== selectedModel)]
    : [...GEMINI_MODELS];

  let lastError: unknown;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 3; attempt++) {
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
        return normalizeRecommendation(JSON.parse(text) as AIRecommendation);
      } catch (error) {
        lastError = error;
        if (isModelUnavailableError(error)) {
          console.warn(`Gemini model ${model} unavailable, trying next model.`);
          break;
        }
        if (isTransientError(error) && attempt < 2) {
          const delay = retryDelayMs(error);
          console.warn(`Gemini model ${model} busy, retrying in ${Math.round(delay / 1000)}s.`);
          await sleep(delay);
          continue;
        }
        break;
      }
    }
  }

  const fallback = generateLocalProstheticDesign(data);
  const detail = errorText(lastError || "Gemini request failed.");
  const shortDetail = detail.length > 180 ? `${detail.slice(0, 180)}…` : detail;
  return {
    ...fallback,
    warning: `Live Gemini generation is temporarily unavailable. Showing the onboard engineering fallback. ${shortDetail}`,
  };
}

