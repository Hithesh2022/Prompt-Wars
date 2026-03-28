// apps/web/app/api/analyze/route.ts
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { calculateRiskAssessment, getForensicPrompt } from '../../../lib/forensics';

// ==========================================
// 1. CONFIGURATION & CONSTANTS
// ==========================================
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB Limit
const DEFAULT_FALLBACK_SCORE = 50;
const RATE_LIMIT_WND_MS = 60 * 1000; // 1 minute
const MAX_REQS_PER_MIN = 10;

// ==========================================
// 2. IN-MEMORY RATE LIMITER (OWASP)
// ==========================================
class IPRateLimiter {
  private strikes = new Map<string, number[]>();

  public check(ip: string): boolean {
    const now = Date.now();
    const timestamps = this.strikes.get(ip) || [];
    // Keep only timestamps within the rolling window
    const recent = timestamps.filter(ts => now - ts < RATE_LIMIT_WND_MS);
    
    if (recent.length >= MAX_REQS_PER_MIN) {
      return false; // Limit Exceeded
    }
    
    recent.push(now);
    this.strikes.set(ip, recent);
    return true; // Allowed
  }
}

const limiter = new IPRateLimiter();

// Initialize Google GenAI Client with Stable API
const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { apiVersion: 'v1' },
    })
  : null;

// ==========================================
// 3. MAIN API HANDLER (Efficiency & Security)
// ==========================================
export async function POST(req: Request) {
  try {
    // Security 0: Rate Limiting
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(/, /)[0] : "unknown-ip";

    if (!limiter.check(ip)) {
      return NextResponse.json({ 
          error: "Rate Limit Exceeded: You have hit the 10 request / min cap. Please afford the model time to cool down." 
      }, { status: 429 });
    }

    const formData = await req.formData();
    const mediaFile = formData.get('media') as File | null;
    
    // Security 1: Input Validation
    if (!mediaFile) {
       return NextResponse.json({ error: "Bad Request: No media file provided." }, { status: 400 });
    }
    
    // Security 2: Size Constraints
    if (mediaFile.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json({ 
            error: `Payload Too Large: File exceeds the ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB limit.` 
        }, { status: 413 });
    }

    // Efficiency: Direct Buffer Execution
    const buffer = Buffer.from(await mediaFile.arrayBuffer());
    const base64Data = buffer.toString('base64');
    const mimeType = mediaFile.type || "application/octet-stream";
    const isAudio = mimeType.startsWith('audio/') || mimeType.startsWith('video/');

    // Fallback scaffolding
    const responseMetadata = {
      classification: "Suspicious",
      confidence: 0,
      forensic_score: 0,
      key_indicators: [] as string[],
      explanation: "Fallback result – Server could not process request natively.",
      riskAssigned: "Unknown (Fallback)",
      probability: 0,
      action: "Check server configuration."
    };

    if (ai) {
      const prompt = getForensicPrompt(isAudio, mimeType, mediaFile.name);
      
      const candidateModels = [
        process.env.GEMINI_MODEL?.trim(),
        'gemini-1.5-pro',
        'gemini-1.5-flash',
        'gemini-2.5-flash',
        'gemini-2.0-flash',
      ].filter((value, index, arr): value is string => Boolean(value) && arr.indexOf(value) === index);

      let rawText = "{}";
      let modelSucceeded = false;

      // Fail-over logic prioritizing stable endpoints
      for (const model of candidateModels) {
        try {
          const result = await ai.models.generateContent({
            model,
            contents: [ prompt, { inlineData: { mimeType, data: base64Data } } ],
          });
          
          if (result.text) {
              rawText = result.text;
              modelSucceeded = true;
              break;
          }
        } catch (modelErr: any) {
          const errText = `${modelErr?.message || ''}`;
          // Retry on intermittent 500s or mismatched endpoints
          const retryableError = /NOT_FOUND|not found|models\/|INTERNAL|500/i.test(errText);
          if (!retryableError) throw modelErr; 
        }
      }

      if (!modelSucceeded) {
        throw new Error("No available Gemini model succeeded in responding.");
      }

      // Safe JSON Parsing from Markdown wrapper
      const blockMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      const parsed = JSON.parse(blockMatch ? blockMatch[1] : rawText);

      responseMetadata.classification = parsed.classification || 'Suspicious';
      responseMetadata.confidence = Number(parsed.confidence) || DEFAULT_FALLBACK_SCORE;
      responseMetadata.forensic_score = Number(parsed.forensic_score) || responseMetadata.confidence;
      responseMetadata.explanation = parsed.analysis || 'No analysis provided.';
      responseMetadata.key_indicators = Array.isArray(parsed.key_indicators) 
        ? parsed.key_indicators.map((v: unknown) => String(v).trim()) 
        : [];
        
      const risk = calculateRiskAssessment({ 
          classification: responseMetadata.classification, 
          confidence: responseMetadata.confidence 
      });
      
      responseMetadata.probability = risk.fake_probability;
      responseMetadata.riskAssigned = risk.risk_level;
      responseMetadata.action = risk.recommended_action;
      
    } else {
       responseMetadata.explanation = "Fallback result – limited accuracy. The Gemini API key remains unconfigured.";
    }

    return NextResponse.json({
      fake_probability: responseMetadata.probability,
      risk_level: responseMetadata.riskAssigned,
      explanation: responseMetadata.key_indicators.length > 0 ? `${responseMetadata.explanation} Key Indicators: ${responseMetadata.key_indicators.join('; ')}` : responseMetadata.explanation,
      recommended_action: responseMetadata.action,
      transcript_used: mediaFile.name || "Raw Media Stream",
      classification: responseMetadata.classification,
      confidence: Math.min(100, Math.max(0, responseMetadata.confidence)),
      forensic_score: Math.min(100, Math.max(0, responseMetadata.forensic_score)),
      analysis: responseMetadata.explanation,
      key_indicators: responseMetadata.key_indicators,
    });

  } catch (err: any) {
    console.error("[TruthShield] Internal Server Exception:", err);
    return NextResponse.json({ 
        error: err.message,
        fake_probability: 0,
        risk_level: 'Critical Error',
        explanation: 'Fallback result – Server encountered an absolute fault. Check terminal logs.',
        recommended_action: 'Review Server Config',
        transcript_used: 'N/A'
    }, { status: 500 });
  }
}
