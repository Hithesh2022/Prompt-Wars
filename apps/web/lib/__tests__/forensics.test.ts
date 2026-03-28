// apps/web/lib/__tests__/forensics.test.ts
import { describe, it, expect } from 'vitest';
import { calculateRiskAssessment, getForensicPrompt } from '../forensics';

describe('TruthShield Forensics Math Engines', () => {
    describe('calculateRiskAssessment', () => {

        it('properly identifies high-confidence AI content', () => {
            const result = calculateRiskAssessment({ classification: "AI-Generated", confidence: 95 });
            expect(result.fake_probability).toBe(0.95);
            expect(result.risk_level).toBe('High Risk');
            expect(result.recommended_action).toContain('independent verification');
        });

        it('enforces a 70% minimum bound on anything flagged as AI-Generated', () => {
            const result = calculateRiskAssessment({ classification: "AI-Generated", confidence: 40 });
            expect(result.fake_probability).toBe(0.70); // Mathematically enforced baseline
            expect(result.risk_level).toBe('Suspicious'); // Down-grades from High Risk if confidence is low
        });

        it('properly identifies heavily edited content', () => {
             const result = calculateRiskAssessment({ classification: "Edited", confidence: 88 });
             expect(result.fake_probability).toBe(0.88);
             expect(result.risk_level).toBe('High Risk');
             expect(result.recommended_action).toContain('manipulated content');
        });

        it('recognizes 100% confidence "Real" media as completely safe (0 probability fake)', () => {
             const result = calculateRiskAssessment({ classification: "Real", confidence: 100 });
             expect(result.fake_probability).toBe(0.0);
             expect(result.risk_level).toBe('Safe');
        });

        it('warns when "Real" classification has poor confidence', () => {
             const result = calculateRiskAssessment({ classification: "Real", confidence: 40 });
             expect(result.fake_probability).toBe(0.60); // Inverted confidence baseline
             expect(result.risk_level).toBe('Suspicious');
             expect(result.recommended_action).toContain('inconclusive');
        });

        it('applies the mathematically safe fallback for unpredictable models', () => {
             const result = calculateRiskAssessment({ classification: "Unintelligible / Broken AI System", confidence: 0 });
             expect(result.fake_probability).toBe(0.5);
             expect(result.risk_level).toBe('Suspicious');
        });
    });

    describe('getForensicPrompt', () => {
        it('injects audio terminology if isAudio is true', () => {
             const prompt = getForensicPrompt(true, "audio/mp3", "test.mp3");
             expect(prompt).toContain('audio forensics');
             expect(prompt).toContain('test.mp3');
        });

        it('injects image terminology and GAN specifics if isAudio is false', () => {
             const prompt = getForensicPrompt(false, "image/jpeg", "deepfake.jpg");
             expect(prompt).toContain('image forensics');
             expect(prompt).toContain('diffusion model');
             expect(prompt).toContain('deepfake.jpg');
        });
    });
});
