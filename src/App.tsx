/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Trash2, 
  ChevronRight, 
  CheckCircle2, 
  Upload, 
  Zap,
  ArrowRight,
  TrendingUp,
  RotateCcw,
  Download,
  X,
  Heart,
  Eye,
  Settings2,
  Share2
} from 'lucide-react';
import { generateAdVariant, extractAdInfo, generateDiversePersonas, AdVariant, AdDetails, Persona } from './services/geminiService';
import { AdCard } from './components/AdCard';

type AppState = 'setup' | 'processing' | 'swiping' | 'summary';

export default function App() {
  const [state, setState] = useState<AppState>('setup');
  const [originalAd, setOriginalAd] = useState<AdDetails & { image: string | null }>({
    product: '',
    headline: '',
    copy: '',
    cta: 'Learn More',
    sourceDemographic: '',
    image: null
  });
  
  const [chosenAds, setChosenAds] = useState<AdVariant[]>([]);
  const [currentVariant, setCurrentVariant] = useState<AdVariant | null>(null);
  const [nextVariant, setNextVariant] = useState<AdVariant | null>(null);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [variantIndex, setVariantIndex] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [totalSwiped, setTotalSwiped] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [swipingDirection, setSwipingDirection] = useState<'right' | 'left' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Robustly handle the variant queue
  useEffect(() => {
    if (state === 'swiping' && !currentVariant && nextVariant) {
      setCurrentVariant(nextVariant);
      setNextVariant(null);
    }
  }, [currentVariant, nextVariant, state]);

  const startSwiping = async (details: AdDetails & { image: string | null }, generatedPersonas: Persona[]) => {
    setIsGenerating(true);
    setStatusMessage('Morphing first variant...');
    
    try {
      const first = await generateAdVariant(
        details, 
        generatedPersonas[0].audience, 
        generatedPersonas[0].hobby
      );
      setCurrentVariant(first);
      setVariantIndex(1);
      setState('swiping');
      
      // Pre-generate the next one
      prefetchNext(1, details, generatedPersonas);
    } catch (err) {
      console.error(err);
      setStatusMessage('Error morphing. Let\'s try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const prefetchNext = async (index: number, details: AdDetails & { image: string | null }, currentPersonas: Persona[]) => {
    if (index >= currentPersonas.length) return;
    try {
      const next = await generateAdVariant(
        details,
        currentPersonas[index].audience,
        currentPersonas[index].hobby
      );
      setNextVariant(next);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSwipe = async (direction: 'right' | 'left') => {
    if (!currentVariant) return;

    if (direction === 'right') {
      setChosenAds(prev => [...prev, currentVariant]);
    }

    setTotalSwiped(prev => prev + 1);

    if (totalSwiped + 1 >= 10) {
      setState('summary');
      return;
    }

    // Move next to current
    const indexToFetch = variantIndex + 1;
    setCurrentVariant(nextVariant);
    setNextVariant(null);
    setVariantIndex(indexToFetch);

    // Fetch the one after the new current
    if (indexToFetch < personas.length) {
      prefetchNext(indexToFetch, originalAd, personas);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        setOriginalAd(prev => ({ ...prev, image: base64 }));
        
        // Auto-extract and start
        setState('processing');
        setStatusMessage('AI is reading your ad...');
        try {
          const extracted = await extractAdInfo(base64);
          setOriginalAd(prev => ({ ...prev, ...extracted }));
          setStatusMessage('Generating 10 diverse personas...');
          const diversePersonas = await generateDiversePersonas(extracted);
          setPersonas(diversePersonas);
          setStatusMessage('Ad details captured. Initiating morph sequence...');
          setTimeout(() => {
            startSwiping({ ...extracted, image: base64 }, diversePersonas);
          }, 1000);
        } catch (err) {
          console.error(err);
          setStatusMessage('Failed to read image. Please enter details manually.');
          setState('setup');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const reset = () => {
    setState('setup');
    setChosenAds([]);
    setTotalSwiped(0);
    setVariantIndex(0);
    setCurrentVariant(null);
    setNextVariant(null);
    setOriginalAd({
      product: '',
      headline: '',
      copy: '',
      cta: 'Learn More',
      sourceDemographic: '',
      image: null
    });
  };

  return (
    <div className="h-screen bg-bg-dark text-gray-100 font-sans selection:bg-indigo-500 selection:text-white flex flex-col overflow-hidden">
      {/* Header */}
      <nav className="border-b border-border-dark bg-black/50 backdrop-blur-xl shrink-0">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div 
            onClick={reset}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-600/20 group-hover:scale-110 transition-all">
              <Zap size={22} fill="currentColor" />
            </div>
            <span className="font-display font-bold text-2xl tracking-tighter">AdMorph<span className="text-indigo-500">.ai</span></span>
          </div>
          
          <div className="flex items-center gap-8">
            <div className="hidden md:flex items-center gap-5 text-[10px] font-black tracking-[0.2em] text-gray-500 uppercase">
              <span className={state === 'setup' || state === 'processing' ? 'text-white' : ''}>01 Source</span>
              <ChevronRight size={14} className="opacity-20" />
              <span className={state === 'swiping' ? 'text-white' : ''}>02 Morph</span>
              <ChevronRight size={14} className="opacity-20" />
              <span className={state === 'summary' ? 'text-white' : ''}>03 Results</span>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-4 flex-1 flex flex-col justify-center overflow-hidden">
        <AnimatePresence mode="wait">
          {(state === 'setup' || state === 'processing') && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-4xl mx-auto"
            >
              <div className="text-center mb-8">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 text-indigo-400 text-[10px] font-bold border border-indigo-500/20 mb-4"
                >
                  <Sparkles size={12} />
                  Multimodal Morphing Active
                </motion.div>
                <h1 className="text-5xl md:text-6xl font-display font-bold leading-[0.9] tracking-tighter mb-4">
                  One ad. <br />
                  <span className="text-indigo-500">Ten Audiences.</span>
                </h1>
                <p className="text-lg text-gray-500 max-w-xl mx-auto font-medium">
                  Upload your ad. Our AI generates 10 hyper-targeted variations instantly.
                </p>
              </div>

              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-[3rem] blur opacity-25 group-hover:opacity-40 transition duration-1000"></div>
                <div className="relative bg-card-dark rounded-[2.8rem] p-4 border border-white/5 shadow-2xl">
                   <div 
                     onClick={() => state === 'setup' && fileInputRef.current?.click()}
                     className={`w-full aspect-[16/9] md:aspect-[21/9] rounded-[2rem] border-2 border-dashed ${state === 'processing' ? 'border-indigo-500/50 bg-indigo-500/5' : 'border-white/10 hover:border-indigo-500/30 hover:bg-white/5'} flex flex-col items-center justify-center gap-6 cursor-pointer transition-all overflow-hidden relative`}
                   >
                     {originalAd.image ? (
                       <>
                         <img src={originalAd.image} className="w-full h-full object-cover opacity-40 blur-[2px]" alt="Original" />
                         <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm">
                            {state === 'processing' ? (
                              <div className="flex flex-col items-center gap-6">
                                <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                                <div className="text-center">
                                  <p className="text-2xl font-display font-bold text-white mb-2">{statusMessage}</p>
                                  <p className="text-indigo-400 text-xs font-black uppercase tracking-widest animate-pulse">Processing Vector Data</p>
                                </div>
                              </div>
                            ) : (
                              <div className="text-center">
                                <CheckCircle2 size={48} className="text-indigo-500 mx-auto mb-4" />
                                <p className="text-2xl font-display font-bold text-white">Ad Uploaded</p>
                              </div>
                            )}
                         </div>
                       </>
                     ) : (
                       <>
                          <div className="w-20 h-20 bg-white/5 rounded-2xl flex items-center justify-center text-gray-500 group-hover:text-white transition-all shadow-xl">
                            <Upload size={32} />
                          </div>
                          <div className="text-center">
                            <p className="text-2xl font-display font-bold text-white mb-1">Click to Upload Ad</p>
                            <p className="text-gray-500 font-medium tracking-tight">Drop your PNG, JPG or WebP here</p>
                          </div>
                       </>
                     )}
                   </div>
                </div>
              </div>

              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*"
                onChange={handleImageUpload} 
              />

              <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { icon: <Target size={16} />, label: "Audience Tuning", desc: "Psychographic mapping" },
                  { icon: <Zap size={16} />, label: "Instant Generation", desc: "No manual input needed" },
                  { icon: <TrendingUp size={16} />, label: "Conversion Focused", desc: "Optimized for clicks" },
                  { icon: <Eye size={16} />, label: "Multimodal AI", desc: "Reads images like humans" },
                ].map((feature, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/5">
                    <div className="text-indigo-400">{feature.icon}</div>
                    <div>
                      <h4 className="text-[10px] font-bold text-white uppercase tracking-wider">{feature.label}</h4>
                      <p className="text-[8px] text-gray-500">{feature.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {state === 'swiping' && (
            <motion.div
              key="swiping"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="max-w-4xl mx-auto w-full flex flex-col items-center h-full pt-4"
            >
              <div className="relative w-full flex-1 max-h-[700px] max-w-[525px] aspect-[3/4] mx-auto flex flex-col mb-12">
                {currentVariant ? (
                  <AdCard 
                    key={currentVariant.id}
                    variant={currentVariant} 
                    onSwipe={handleSwipe} 
                    isFront={true}
                    baseImage={originalAd.image || undefined}
                  />
                ) : (
                  <div className="w-full h-full bg-[#0A0A0A] rounded-[3rem] border border-white/10 shadow-2xl flex items-center justify-center flex-col gap-8 p-12 text-center">
                    <div className="relative">
                      <div className="w-20 h-20 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                      <Sparkles className="absolute inset-0 m-auto text-indigo-400 animate-pulse" size={24} />
                    </div>
                    <div className="space-y-2">
                      <p className="text-2xl font-display font-bold text-white tracking-tight">Morphing Variant {totalSwiped + 1}</p>
                      <p className="text-indigo-400 text-xs font-black uppercase tracking-[0.2em] opacity-60">Synthesizing Creative Layers</p>
                    </div>
                  </div>
                )}
                
                {/* Visual Stack Effect - only show if we have currentVariant */}
                {currentVariant && (
                  <>
                    <div className="absolute inset-x-4 -bottom-4 -z-10 h-full bg-white/5 rounded-[3rem] border border-white/5 shadow-lg"></div>
                    <div className="absolute inset-x-8 -bottom-8 -z-20 h-full bg-white/5 rounded-[3rem] border border-white/5 shadow-sm opacity-50"></div>
                  </>
                )}
              </div>

              <div className="flex gap-16 items-center mt-auto pb-12 shrink-0">
                <button 
                  onClick={() => handleSwipe('left')}
                  className="w-20 h-20 bg-white/5 rounded-full border border-white/10 text-gray-500 hover:text-red-400 hover:bg-white/10 hover:border-red-400/30 transition-all flex items-center justify-center flex-col gap-1 active:scale-90 group shadow-xl"
                >
                  <X size={32} className="group-hover:rotate-12 transition-transform" />
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40">Skip</span>
                </button>
                
                <button 
                  onClick={() => handleSwipe('right')}
                  className="w-28 h-28 bg-white rounded-full shadow-2xl shadow-indigo-500/20 text-black hover:bg-gray-100 transition-all flex items-center justify-center flex-col gap-1 active:scale-95 group"
                >
                  <Heart size={44} fill="currentColor" className="group-hover:scale-110 transition-transform text-indigo-600" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Keep</span>
                </button>
              </div>
            </motion.div>
          )}

          {state === 'summary' && (
            <motion.div
              key="summary"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-16"
            >
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-10">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-3 text-indigo-400 font-bold mb-4 uppercase text-xs tracking-[0.2em]">
                    <CheckCircle2 size={18} />
                    Campaign Generated
                  </div>
                  <h2 className="text-6xl font-display font-bold tracking-tighter leading-[0.9]">
                    The Morph <br />
                    Complete.
                  </h2>
                </div>
                <div className="flex w-full lg:w-auto gap-4">
                  <button 
                    onClick={reset}
                    className="flex-1 lg:flex-none px-8 py-5 bg-white/5 border border-white/10 rounded-2xl font-bold text-sm tracking-widest uppercase hover:bg-white/10 transition-all flex items-center justify-center gap-3"
                  >
                    <RotateCcw size={18} />
                    Reset
                  </button>
                  <button 
                    className="flex-1 lg:flex-none px-12 py-5 bg-indigo-600 text-white rounded-2xl font-bold text-sm tracking-widest uppercase hover:bg-indigo-700 transition-all flex items-center justify-center gap-3 shadow-xl shadow-indigo-600/30"
                  >
                    <Download size={18} />
                    Export
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-10">
                 {chosenAds.map((ad, idx) => (
                   <motion.div 
                     key={ad.id}
                     initial={{ opacity: 0, y: 30 }}
                     animate={{ opacity: 1, y: 0 }}
                     transition={{ delay: idx * 0.1, duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
                     className="bg-card-dark rounded-3xl border border-white/5 shadow-xl overflow-hidden flex flex-col group hover:border-indigo-500/50 transition-all"
                   >
                     <div className="h-56 bg-white/5 relative overflow-hidden">
                        {(ad.variantImage || originalAd.image) ? (
                          <img src={ad.variantImage || originalAd.image} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt="variant" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-indigo-900 to-black flex items-center justify-center">
                             <Sparkles size={40} className="text-indigo-500 opacity-20" />
                          </div>
                        )}
                        <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-xl border border-white/10 rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-indigo-400">
                          {ad.audience}
                        </div>
                     </div>
                     <div className="p-8 flex-1 flex flex-col justify-between gap-8">
                       <div>
                         <h4 className="font-display font-medium text-2xl leading-[1.1] text-white mb-3 group-hover:text-indigo-400 transition-colors uppercase tracking-tight">{ad.headline}</h4>
                         <p className="text-gray-500 text-sm leading-relaxed line-clamp-4">{ad.adCopy}</p>
                       </div>
                       <div className="pt-6 border-t border-white/5 flex items-center justify-between">
                          <div className="flex flex-col gap-1">
                            <span className="text-[9px] font-black uppercase text-gray-600 tracking-widest">Call to Action</span>
                            <span className="text-xs font-bold text-gray-300">{ad.cta}</span>
                          </div>
                          <button className="p-3 bg-white/5 hover:bg-indigo-500/10 rounded-xl transition-colors text-gray-400 hover:text-indigo-400 border border-white/5">
                            <Share2 size={16} />
                          </button>
                       </div>
                     </div>
                   </motion.div>
                 ))}
                 
                 {chosenAds.length === 0 && (
                   <div className="col-span-full py-32 text-center bg-white/5 border-2 border-dashed border-white/10 rounded-[3rem]">
                      <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center text-gray-700 mx-auto mb-8">
                        <TrendingUp size={40} />
                      </div>
                      <p className="text-xl text-gray-400 font-display font-medium mb-8">No variants were selected for the campaign.</p>
                      <button 
                        onClick={reset}
                        className="px-8 py-4 bg-white text-black rounded-2xl font-bold uppercase tracking-widest hover:bg-indigo-50 transition-all text-xs"
                      >
                        Try New Campaign
                      </button>
                   </div>
                 )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      {state === 'setup' && (
        <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-white/5 mt-12 bg-black/20 backdrop-blur-sm">
           <div className="flex flex-col md:flex-row justify-between items-center gap-12">
              <div className="flex items-center gap-3 opacity-30 grayscale hover:grayscale-0 hover:opacity-100 transition-all cursor-pointer">
                <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                  <Zap size={14} fill="currentColor" />
                </div>
                <span className="text-xs font-black uppercase tracking-[0.3em]">AdMorph Platform</span>
              </div>
              
              <div className="flex gap-12 text-[10px] font-black uppercase text-gray-600 tracking-[0.2em] items-center">
                 <a href="#" className="hover:text-indigo-400 transition-colors">Infrastructure</a>
                 <a href="#" className="hover:text-indigo-400 transition-colors">Privacy Safe</a>
                 <a href="#" className="hover:text-indigo-400 transition-colors">API Keys</a>
                 <div className="w-1 h-1 bg-gray-800 rounded-full" />
                 <div className="flex items-center gap-2 text-indigo-500/50">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
                    Systems Online
                 </div>
              </div>
           </div>
        </footer>
      )}
    </div>
  );
}

const Target = ({ size, className }: { size: number, className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" />
  </svg>
);
