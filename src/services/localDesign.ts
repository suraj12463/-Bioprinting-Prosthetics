import type { AIRecommendation, PatientData } from "./gemini";

const MATERIALS = ["PLA", "PETG", "TPU", "Nylon", "CarbonFiber", "Titanium"] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function pickMaterial(data: PatientData): (typeof MATERIALS)[number] {
  const activity = data.activityLevel.toLowerCase();
  const density = data.boneDensity.toLowerCase();

  if (activity.includes("high") && data.weight >= 95) return "CarbonFiber";
  if (activity.includes("high")) return "Nylon";
  if (density.includes("low")) return "TPU";
  if (data.weight >= 110) return "PETG";
  return "PLA";
}

export function generateLocalProstheticDesign(data: PatientData): AIRecommendation {
  const weightFactor = clamp((data.weight - 30) / 120, 0, 1);
  const activityBoost =
    data.activityLevel.toLowerCase().includes("high")
      ? 0.18
      : data.activityLevel.toLowerCase().includes("low")
        ? 0
        : 0.08;

  const thickness = Number((0.28 + weightFactor * 0.35 + activityBoost).toFixed(3));
  const height = Number((1.35 + weightFactor * 0.4).toFixed(3));
  const radiusTop = Number((0.42 + weightFactor * 0.12).toFixed(3));
  const radiusBottom = Number((0.32 + weightFactor * 0.1).toFixed(3));
  const primaryMaterial = pickMaterial(data);

  const cadCode = `# Patient-specific prosthetic socket (CadQuery)
# Generated locally because Gemini was unavailable.
# Patient: ${data.weight} kg | ${data.activityLevel} | ${data.boneDensity} | ${data.region}

import cadquery as cq

wall_thickness = ${thickness}  # cm, scaled for body mass and activity
socket_height = ${height}
radius_top = ${radiusTop}
radius_bottom = ${radiusBottom}

socket = (
    cq.Workplane("XY")
    .circle(radius_top)
    .workplane(offset=socket_height)
    .circle(radius_bottom)
    .loft(combine=True)
    .shell(-wall_thickness)
)

# Distal flare for load transfer and donning clearance
socket = socket.faces("<Z").workplane().circle(radius_bottom * 1.08).cutBlind(-0.05)

show_object(socket)
`;

  const materialRecommendation = `## Local material plan (${data.region})

**Primary category:** ${primaryMaterial}

- Size the socket wall to **${thickness} cm** for a ${data.weight} kg ${data.activityLevel.toLowerCase()} user.
- Prefer biocompatible, locally sourced polymers or recycled PET/nylon blends near **${data.region}** before importing aerospace-grade stock.
- Bone density is **${data.boneDensity}**: ${
    data.boneDensity.toLowerCase().includes("low")
      ? "use a compliant inner liner (TPU or medical silicone) to reduce peak pressure."
      : "a semi-rigid outer shell is appropriate."
  }
- Print with 4–6 perimeters and 40–60% gyroid infill; add distal reinforcements if activity is high.

This is an engineering starting point. Validate with a certified prosthetist before clinical use.
`;

  return {
    cadCode,
    materialRecommendation,
    primaryMaterial,
    geometryParameters: {
      thickness,
      height,
      radiusTop,
      radiusBottom,
    },
    source: "local",
    warning:
      "Gemini was unavailable, so REGEN-MED used the onboard engineering fallback. Add a valid GEMINI_API_KEY to .env.local for live generative CAD.",
  };
}
