import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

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

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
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
              enum: ["PLA", "PETG", "TPU", "Nylon", "CarbonFiber", "Titanium", "Default"]
            },
            geometryParameters: {
              type: Type.OBJECT,
              description: "Optimized dimensions for the prosthetic socket 3D mesh.",
              properties: {
                thickness: { type: Type.NUMBER, description: "Wall thickness in cm (e.g., 0.2 to 0.8)" },
                height: { type: Type.NUMBER, description: "Socket height in cm (e.g., 1.2 to 2.0)" },
                radiusTop: { type: Type.NUMBER, description: "Top radius in cm (e.g., 0.4 to 0.6)" },
                radiusBottom: { type: Type.NUMBER, description: "Bottom radius in cm (e.g., 0.3 to 0.5)" }
              },
              required: ["thickness", "height", "radiusTop", "radiusBottom"]
            }
          },
          required: ["cadCode", "materialRecommendation", "primaryMaterial", "geometryParameters"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    return JSON.parse(text) as AIRecommendation;
  } catch (error) {
    console.error("Error generating design:", error);
    throw error;
  }
}
