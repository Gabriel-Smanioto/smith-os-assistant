import React from 'react';

interface IntroScreenProps {
  onStart: () => void;
}

const IntroScreen: React.FC<IntroScreenProps> = ({ onStart }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen w-full bg-noise p-6 text-center">
      {/* Logo Container with Glow */}
      <div className="relative mb-8 animate-fade-in">
        <div className="absolute inset-0 bg-smith-cyan blur-2xl opacity-20 rounded-full"></div>
        <div className="relative w-24 h-24 rounded-full border-2 border-smith-cyan flex items-center justify-center bg-black/50 shadow-[0_0_30px_rgba(0,210,255,0.3)]">
          <span className="text-4xl font-light text-smith-cyan font-sans tracking-widest">S</span>
        </div>
      </div>

      {/* Title */}
      <h1 className="text-5xl md:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-500 mb-6 tracking-tighter uppercase drop-shadow-lg animate-slide-up">
        SMITH OS
      </h1>

      {/* Description Text */}
      <div className="max-w-xl text-smith-textDim text-base md:text-lg leading-relaxed mb-12 animate-slide-up" style={{ animationDelay: '0.2s' }}>
        <p>
          Uma arquitetura digital desenvolvida para o <strong className="text-white">SENAI</strong>.
          Este sistema operacional espacial foi projetado para o futuro da educação e gestão,
          permitindo controle total do ambiente através de gestos, voz e inteligência artificial.
        </p>
      </div>

      {/* Call to Action Button */}
      <button 
        onClick={onStart}
        className="group relative px-8 py-4 bg-transparent overflow-hidden rounded-full border border-white/20 hover:border-smith-cyan transition-all duration-300 w-full max-w-xs animate-slide-up touch-manipulation"
        style={{ animationDelay: '0.4s' }}
      >
        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:animate-[shimmer_2s_infinite]"></div>
        <span className="relative flex items-center justify-center font-bold tracking-wider text-white group-hover:text-smith-cyan transition-colors">
          INICIAR SISTEMA
          <svg className="w-5 h-5 ml-2 transform group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
        </span>
      </button>

      {/* Footer / Credits */}
      <div className="absolute bottom-6 flex space-x-4 text-[10px] tracking-widest text-smith-textDim uppercase opacity-50">
        <span>Senai Architecture</span>
        <span>•</span>
        <span>AI Powered</span>
        <span>•</span>
        <span>Spatial Computing</span>
      </div>
    </div>
  );
};

export default IntroScreen;