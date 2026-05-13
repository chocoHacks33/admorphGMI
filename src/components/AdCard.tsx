/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'motion/react';
import { Heart, X, Sparkles, User, Target } from 'lucide-react';
import { AdVariant } from '../services/geminiService';

interface AdCardProps {
  variant: AdVariant;
  onSwipe: (direction: 'right' | 'left') => void;
  isFront: boolean;
  baseImage?: string;
}

export const AdCard: React.FC<AdCardProps> = ({ variant, onSwipe, isFront, baseImage }) => {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-25, 25]);
  const opacity = useTransform(x, [-200, -150, 0, 150, 200], [0, 1, 1, 1, 0]);
  const likeOpacity = useTransform(x, [50, 150], [0, 1]);
  const nopeOpacity = useTransform(x, [-50, -150], [0, 1]);

  const handleDragEnd = (_: any, info: any) => {
    const threshold = 50;
    const velocityThreshold = 500;
    if (info.offset.x > threshold || info.velocity.x > velocityThreshold) {
      onSwipe('right');
    } else if (info.offset.x < -threshold || info.velocity.x < -velocityThreshold) {
      onSwipe('left');
    }
  };

  return (
    <motion.div
      style={{
        x,
        rotate,
        opacity: isFront ? 1 : 0.8,
        zIndex: isFront ? 10 : 0,
        scale: isFront ? 1 : 0.95,
      }}
      drag={isFront ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={handleDragEnd}
      className="absolute inset-0 w-full h-full bg-black rounded-[3rem] shadow-2xl border border-white/10 overflow-hidden cursor-grab active:cursor-grabbing flex flex-col"
    >
      {/* Visual Indicator Overlay */}
      <motion.div 
        style={{ opacity: likeOpacity }}
        className="absolute top-10 right-10 z-20 border-4 border-green-500 rounded-lg px-4 py-2 rotate-12 pointer-events-none"
      >
        <span className="text-green-500 font-black text-4xl uppercase">KEEP</span>
      </motion.div>
      <motion.div 
        style={{ opacity: nopeOpacity }}
        className="absolute top-10 left-10 z-20 border-4 border-red-500 rounded-lg px-4 py-2 -rotate-12 pointer-events-none"
      >
        <span className="text-red-500 font-black text-4xl uppercase">NOPE</span>
      </motion.div>

      {/* Full-size Ad Image / Content Area */}
      <div className="relative flex-1 bg-black flex items-center justify-center group/image overflow-hidden min-h-0">
        {(variant.variantImage || baseImage) ? (
           <img 
             src={variant.variantImage || baseImage} 
             alt="Ad Visual" 
             className="w-full h-full object-contain transition-transform duration-1000 group-hover/image:scale-[1.02]" 
             referrerPolicy="no-referrer" 
           />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-indigo-900 via-black to-black flex items-center justify-center p-12 text-center text-white/50">
            <h3 className="text-4xl font-display font-medium leading-tight">{variant.headline}</h3>
          </div>
        )}

        {/* Subtle vignette for edge definition */}
        <div className="absolute inset-0 bg-black/10 pointer-events-none" />
        
        {/* Minimal Hover Overlay: Demographic ONLY */}
        <div className="absolute top-6 left-6 opacity-0 translate-y-[-10px] group-hover/image:opacity-100 group-hover/image:translate-y-0 transition-all duration-300 pointer-events-none">
           <div className="bg-black/60 backdrop-blur-3xl px-4 py-2 rounded-full border border-white/10 shadow-2xl flex items-center gap-2">
             <Target size={12} className="text-indigo-400" />
             <p className="text-white text-[10px] font-black uppercase tracking-[0.2em] whitespace-nowrap">
               {variant.audience} {variant.hobby && `• ${variant.hobby}`}
             </p>
           </div>
        </div>
      </div>
    </motion.div>
  );
};
