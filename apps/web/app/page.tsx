// apps/web/app/page.tsx
'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, UploadCloud, ShieldAlert, CheckCircle, Shield, ArrowRight, Loader2, Square } from 'lucide-react';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<'live'|'upload'>('live');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [result, setResult] = useState<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await uploadToAnalyze(audioBlob, 'live_audio.webm');
      };

      mediaRecorder.start();
      setIsRecording(true);
      
      // Auto stop after 5 seconds to analyze
      setTimeout(() => {
        if (mediaRecorder.state === 'recording') {
          stopRecording();
        }
      }, 5000);

    } catch (err) {
      console.error("Microphone access denied:", err);
      alert("Microphone access is required to use the Live Call Analyzer.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      streamRef.current?.getTracks().forEach(track => track.stop());
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await uploadToAnalyze(file, file.name);
  };

  const uploadToAnalyze = async (file: Blob | File, filename: string) => {
    setIsAnalyzing(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('media', file, filename);
      formData.append('source', 'Web App Media Drop');

      const res = await fetch('/api/analyze', {
        method: 'POST',
        body: formData
      });
      
      const data = await res.json();
      
      if (!res.ok) {
         throw new Error(data.error || `Server HTTP Error: ${res.status}`);
      }
      
      setResult(data);
    } catch (e: unknown) {
      console.error("Analysis Failed:", e);
      const errorMessage = e instanceof Error ? e.message : "Network failed or backend is down.";
      setResult({
        risk_level: errorMessage.includes('Rate Limit Exceeded') ? "Rate Limited" : "Error",
        classification: "System Default",
        fake_probability: 0,
        explanation: errorMessage,
        recommended_action: "Wait 60 seconds and try again.",
        transcript_used: "unknown"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const ResultCard = () => (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel p-6 mt-8 w-full max-w-2xl mx-auto border-t border-t-white/10"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-semibold text-white tracking-tight">Forensic Analysis Report</h3>
        <div className={`px-4 py-1.5 rounded-full text-sm font-bold tracking-widest uppercase border ${
          result.classification?.toLowerCase().includes('ai') || result.classification?.toLowerCase().includes('edited') ? 'bg-red-500/20 text-red-400 border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.2)]' :
          result.classification?.toLowerCase().includes('suspicious') ? 'bg-amber-500/20 text-amber-400 border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.2)]' :
          'bg-emerald-500/20 text-emerald-400 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
        }`}>
          {result.classification || result.risk_level}
        </div>
      </div>
      
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700/50 text-center">
          <p className="text-slate-400 text-xs uppercase font-bold tracking-wider mb-1">Confidence</p>
          <p className="text-2xl font-bold text-white">{result.confidence ?? (result.fake_probability * 100).toFixed(0)}%</p>
        </div>
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700/50 text-center">
          <p className="text-slate-400 text-xs uppercase font-bold tracking-wider mb-1">Anomaly Score</p>
          <p className="text-2xl font-bold text-white">{result.forensic_score ?? '--'}%</p>
        </div>
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700/50 flex flex-col justify-center text-center">
          <p className="text-slate-400 text-xs uppercase font-bold tracking-wider mb-1">Media Target</p>
          <p className="text-sm font-medium text-white truncate px-2">{result.transcript_used || "Direct Upload"}</p>
        </div>
      </div>

      <div className="bg-slate-900/40 p-5 rounded-xl border border-slate-700/50 mb-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 rounded-l-xl"></div>
        <div className="flex items-start gap-4">
          <ShieldAlert className="text-blue-400 flex-shrink-0 mt-1" size={24} />
          <div>
            <p className="font-semibold text-white mb-2">Detailed Findings</p>
            <p className="text-slate-300 leading-relaxed text-sm mb-4">{result.analysis || result.explanation}</p>
            
            {result.key_indicators && result.key_indicators.length > 0 && (
              <div className="mt-4 border-t border-slate-700/50 pt-4">
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-2">Key Indicators Detected:</p>
                <ul className="list-disc list-inside space-y-1">
                  {result.key_indicators.map((indicator: string, idx: number) => (
                    <li key={idx} className="text-sm text-amber-200/90 leading-snug">{indicator}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-3 mt-4">
        <button className="flex-1 bg-red-500/10 hover:bg-red-500/20 text-red-500 text-sm font-semibold py-3 rounded-xl transition border border-red-500/20">
          Report Content
        </button>
        <button onClick={() => setResult(null)} className="flex-[2] gradient-bg hover:opacity-90 text-white font-semibold py-3 rounded-xl transition shadow-lg shadow-emerald-500/20">
          {result.recommended_action || "Acknowledge"}
        </button>
      </div>
    </motion.div>
  );

  return (
    <main className="min-h-screen relative pb-20">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[20%] right-[-10%] w-[30%] h-[40%] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />

      <nav className="w-full relative z-10 glass-panel border-x-0 border-t-0 rounded-none px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center">
            <Shield className="text-white" size={24} />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">TruthShield Web</h1>
        </div>
        <div className="text-sm font-medium px-4 py-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></div>
          Gemini Multimodal Active
        </div>
      </nav>

      <div className="relative z-10 max-w-4xl mx-auto mt-16 px-6">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h2 className="text-5xl font-extrabold text-white mb-6">
            Detect the Fake. <span className="gradient-text">Protect the Truth.</span>
          </h2>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto">
            Real-time deepfake analysis powered by Google Gemini. Provide raw audio, images, or video for comprehensive multimodal intelligence.
          </p>
        </motion.div>

        <div className="flex justify-center mb-8">
          <div className="glass-panel p-1 rounded-full flex gap-1">
            <button 
              onClick={() => setActiveTab('live')}
              className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'live' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-400 hover:text-white'
              }`}
            >
              Live Call Analyzer
            </button>
            <button 
              onClick={() => setActiveTab('upload')}
              className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'upload' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-400 hover:text-white'
              }`}
            >
              Media Scanner
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'live' ? (
            <motion.div 
              key="live"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-panel p-10 text-center max-w-2xl mx-auto flex flex-col items-center justify-center min-h-[300px]"
            >
              {!isAnalyzing && !result ? (
                <>
                  <div className={`w-20 h-20 rounded-full border flex items-center justify-center mb-6 transition-colors ${isRecording ? 'bg-red-500/20 border-red-500/50 text-red-400 animate-pulse' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'}`} aria-hidden="true">
                    {isRecording ? <Square size={32} /> : <Mic size={40} />}
                    <span className="sr-only">{isRecording ? "Stop Recording Indicator" : "Microphone Ready Indicator"}</span>
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-3">{isRecording ? "Recording Audio..." : "Live Audio Capture"}</h3>
                  <p className="text-slate-400 mb-8 max-w-md">Capture 5 seconds of real audio directly from your microphone and send it to Gemini for spoof detection.</p>
                  
                  {isRecording ? (
                     <button 
                      onClick={stopRecording}
                      className="bg-red-500 hover:bg-red-600 text-white px-8 py-4 rounded-xl font-bold shadow-lg shadow-red-500/25 transition-colors"
                     >
                       Stop Recording Now
                     </button>
                  ) : (
                    <button 
                      onClick={startRecording}
                      className="gradient-bg flex items-center gap-2 text-white px-8 py-4 rounded-xl font-bold shadow-lg shadow-emerald-500/25 hover:scale-105 transition-transform"
                    >
                      Start Microphone Capture <ArrowRight size={20} />
                    </button>
                  )}
                </>
              ) : isAnalyzing ? (
                <div className="flex flex-col items-center" aria-live="assertive" aria-busy="true">
                  <Loader2 size={48} className="text-emerald-400 animate-spin mb-4" aria-hidden="true" />
                  <p className="text-xl font-medium text-white">Gemini is listening...</p>
                  <p className="text-slate-400 mt-2">Processing real binary audio payload against multimodal reasoning models...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <CheckCircle size={48} className="text-emerald-400 mb-4" />
                  <p className="text-xl font-medium text-white mb-6">Analysis Complete</p>
                  <button onClick={() => setResult(null)} className="text-emerald-400 hover:text-emerald-300 font-medium">Capture New Audio</button>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div 
              key="upload"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-panel p-10 max-w-2xl mx-auto flex flex-col items-center justify-center min-h-[300px] border-dashed border-2 border-slate-700/50 hover:border-blue-500/50 transition-colors relative"
            >
              {!isAnalyzing && !result ? (
                <>
                  <UploadCloud size={48} className="text-slate-400 mb-4" />
                  <h3 className="text-xl font-bold text-white mb-2">Select Media File</h3>
                  <p className="text-slate-400 mb-6 text-center">Upload any actual audio, video, or image file for Gemini AI Multimodal inspection.</p>
                  
                  <label className="bg-slate-800 text-slate-200 px-6 py-3 rounded-xl font-bold border border-slate-600 cursor-pointer shadow-lg hover:bg-slate-700 transition-colors" aria-label="Upload Media File">
                    Browse Files
                    <input 
                      type="file" 
                      className="hidden" 
                      accept="audio/*,video/*,image/*" 
                      onChange={handleFileUpload}
                    />
                  </label>
                </>
              ) : isAnalyzing ? (
                 <div className="flex flex-col items-center">
                  <Loader2 size={48} className="text-blue-400 animate-spin mb-4" />
                  <p className="text-xl font-medium text-white">Streaming Media to Gemini</p>
                  <p className="text-slate-400 mt-2">Performing deep multimodal forensic analysis...</p>
                </div>
              ) : (
                 <div className="flex flex-col items-center">
                  <CheckCircle size={48} className="text-blue-400 mb-4" />
                  <p className="text-xl font-medium text-white mb-6">Media Scan Complete</p>
                  <button onClick={() => setResult(null)} className="text-emerald-400 hover:text-emerald-300 font-medium">Upload New Media</button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {result && !isAnalyzing && (
            <ResultCard />
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
