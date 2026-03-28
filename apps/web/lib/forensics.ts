// apps/web/lib/forensics.ts

export function getForensicPrompt(isAudio: boolean, mimeType: string, fileName: string): string {
  if (isAudio) {
    return `
You are an advanced audio forensics and deepfake voice detection AI.

Analyze the provided audio file and determine whether it is:
1. Real, natural human speech
2. AI-generated (Voice Cloning / Text-to-Speech)
3. Edited, sliced, or synthesized

Instructions:
Perform a detailed forensic analysis using the following criteria:
1. Auditory Artifacts: Check for robotic cadence or unnatural clipping.
2. Semantic Context: Detect scam-like urgency ("send money").
3. Background Consistency: Check if noise abruptly cuts out.
4. Emotional Range: Note flat or inappropriately paced delivery.

Output format (STRICT JSON):
{
  "classification": "Real / AI-Generated / Edited / Suspicious",
  "confidence": 0-100,
  "forensic_score": 0-100,
  "analysis": "Detailed explanation of why this classification was made",
  "key_indicators": [ "List specific detected anomalies" ]
}

Rules: Output strictly raw JSON. Do not guess randomly. Be highly skeptical.
Input context: mimeType: ${mimeType}, fileName: ${fileName}
    `.trim();
  }

  return `
You are an advanced image forensics and deepfake detection AI.

Analyze the provided image and determine whether it is:
1. A real, unmodified photograph
2. AI-generated (GAN / diffusion model)
3. Edited or manipulated image

Instructions:
Perform a detailed forensic analysis using the following criteria:
1. Visual Artifacts: Unnatural textures, distorted objects (hands, teeth).
2. Lighting & Shadows: Unrealistic or missing shadows.
3. Geometry: Warped proportions.
4. Background Consistency: Mismatched blending artifacts.

Output format (STRICT JSON):
{
  "classification": "Real / AI-Generated / Edited / Suspicious",
  "confidence": 0-100,
  "forensic_score": 0-100,
  "analysis": "Detailed explanation of why this classification was made",
  "key_indicators": [ "List specific detected visual anomalies" ]
}

Rules: Output strictly raw JSON. Do not guess randomly. Be highly skeptical.
Input context: mimeType: ${mimeType}, fileName: ${fileName}
  `.trim();
}

export function calculateRiskAssessment(metrics: { classification: string, confidence: number }) {
  const norm = metrics.classification.toLowerCase();
  
  if (norm.includes('ai')) {
    return {
      fake_probability: Math.max(metrics.confidence / 100, 0.7), // Minimum 70% risk for AI
      risk_level: metrics.confidence >= 80 ? 'High Risk' : 'Suspicious',
      recommended_action: 'Do not trust this media without independent verification.',
    };
  } 
  
  if (norm.includes('edited')) {
    return {
      fake_probability: Math.max(metrics.confidence / 100, 0.6),
      risk_level: metrics.confidence >= 85 ? 'High Risk' : 'Suspicious',
      recommended_action: 'Treat as manipulated content and verify source files.',
    };
  } 
  
  if (norm.includes('real')) {
    return {
      fake_probability: Math.max(0, (100 - metrics.confidence) / 100),
      risk_level: metrics.confidence >= 60 ? 'Safe' : 'Suspicious',
      recommended_action: metrics.confidence >= 60
        ? 'No strong forensic manipulation signals detected.'
        : 'Result is inconclusive; request a higher-quality original.',
    };
  }

  // Fallback state
  return {
    fake_probability: 0.5,
    risk_level: 'Suspicious',
    recommended_action: 'Inconclusive forensic result; obtain additional evidence.',
  };
}
