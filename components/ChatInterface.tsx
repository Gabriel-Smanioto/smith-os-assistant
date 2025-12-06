import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Message, SpeechRecognitionEvent } from '../types';
import TypingIndicator from './TypingIndicator';
import { sendMessageToLLM } from '../services/lmStudioService';
import { SYSTEM_PROMPT } from '../constants';

interface ChatInterfaceProps {
  onBack: () => void;
}

type VoiceStatus = 'idle' | 'listening' | 'heard_wake' | 'speaking';

const ChatInterface: React.FC<ChatInterfaceProps> = ({ onBack }) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'assistant', content: 'Sistema Smith OS inicializado. Como posso ajudar você hoje?' }
  ]);
  const [loading, setLoading] = useState(false);
  
  // Voice State - Always On by default
  const [isVoiceMode, setIsVoiceMode] = useState(true);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [waitingForCommand, setWaitingForCommand] = useState(false);

  // Refs for checking state inside event listeners (avoids stale closures)
  const isVoiceModeRef = useRef(isVoiceMode);
  const loadingRef = useRef(loading);
  const voiceStatusRef = useRef(voiceStatus);
  const waitingForCommandRef = useRef(waitingForCommand);
  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis>(window.speechSynthesis);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Sync refs with state
  useEffect(() => { isVoiceModeRef.current = isVoiceMode; }, [isVoiceMode]);
  useEffect(() => { loadingRef.current = loading; }, [loading]);
  useEffect(() => { voiceStatusRef.current = voiceStatus; }, [voiceStatus]);
  useEffect(() => { waitingForCommandRef.current = waitingForCommand; }, [waitingForCommand]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading, voiceStatus, waitingForCommand]);

  // --- Text to Speech ---
  const speak = useCallback((text: string, onComplete?: () => void) => {
    if (!synthRef.current) return;
    
    // Stop recognition while speaking to avoid hearing itself
    if (recognitionRef.current) {
      recognitionRef.current.abort(); 
    }
    setVoiceStatus('speaking');

    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    utterance.rate = 1.2; 
    utterance.pitch = 1.0;

    utterance.onend = () => {
      // Resume listening after speaking if mode is active
      if (isVoiceModeRef.current) {
        setVoiceStatus('listening');
        setTimeout(() => {
            try {
              recognitionRef.current?.start();
            } catch (e) {
              console.log("Recognition start suppressed (already active?)", e);
            }
        }, 100);
      } else {
        setVoiceStatus('idle');
      }
      if (onComplete) onComplete();
    };

    utterance.onerror = (e) => {
      console.error("TTS Error", e);
      // Ensure we reset even on error
      if (isVoiceModeRef.current) {
         setVoiceStatus('listening');
         try { recognitionRef.current?.start(); } catch {}
      }
    };

    synthRef.current.speak(utterance);
  }, []);

  // --- Core Message Handling ---
  const handleSend = async (textOverride?: string) => {
    const textToSend = textOverride || input;
    if (!textToSend.trim() || loadingRef.current) return;

    const userMessage: Message = { role: 'user', content: textToSend };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const conversationHistory = [...messages, userMessage];
      const aiResponseContent = await sendMessageToLLM(conversationHistory);
      
      const aiMessage: Message = { role: 'assistant', content: aiResponseContent };
      setMessages(prev => [...prev, aiMessage]);
      
      if (isVoiceModeRef.current) {
        speak(aiResponseContent);
      }
    } catch (error) {
      const errorMessage: Message = { 
        role: 'assistant', 
        content: 'Erro de conexão com o Núcleo Neural.' 
      };
      setMessages(prev => [...prev, errorMessage]);
      if (isVoiceModeRef.current) speak("Erro de conexão.");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  // --- Voice Recognition Setup ---
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (isVoiceMode && SpeechRecognition) {
      // Create new instance
      const recognition = new SpeechRecognition();
      recognition.continuous = true; // Continuous listening for "Always On" feel
      recognition.interimResults = true;
      recognition.lang = 'pt-BR';

      recognition.onstart = () => {
        if (voiceStatusRef.current !== 'speaking') {
          setVoiceStatus('listening');
        }
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const results = event.results;
        const lastResultIndex = results.length - 1;
        const lastResult = results[lastResultIndex];
        const transcript = lastResult[0].transcript.trim();
        const isFinal = lastResult.isFinal;
        
        console.log("Transcript:", transcript, "IsFinal:", isFinal, "WaitingCmd:", waitingForCommandRef.current);

        // Logic split: Are we waiting for wake word OR command?
        if (waitingForCommandRef.current) {
           if (isFinal && transcript.length > 0) {
             setWaitingForCommand(false);
             recognition.abort();
             handleSend(transcript);
           }
        } else {
           // Normal Wake Word Detection
           const wakeWordRegex = /(hey|ei|oi|ola)?\s*smith/i;
           const match = transcript.match(wakeWordRegex);

           if (match) {
             if (!isFinal) {
               setVoiceStatus('heard_wake');
             } else {
               // Determine if command was spoken immediately
               const command = transcript.replace(wakeWordRegex, '').trim();
               const cleanCommand = command.replace(/^[,.\s]+/, '');

               recognition.abort(); // Stop temporally to process

               if (cleanCommand.length > 2) {
                 // Command found immediately
                 handleSend(cleanCommand);
               } else {
                 // Just wake word found -> Ask for command
                 setWaitingForCommand(true); 
                 speak("Pois não?", () => {
                    // This callback runs after "Pois não?" finishes
                 }); 
               }
             }
           }
        }
      };

      recognition.onerror = (event: any) => {
        console.log("Speech error", event.error);
        if (event.error === 'not-allowed') {
          setIsVoiceMode(false);
          setVoiceStatus('idle');
          alert("Acesso ao microfone negado.");
        }
        // 'no-speech' and 'aborted' are common and handled by onend restart
      };

      recognition.onend = () => {
        // Auto-restart loop
        // Uses refs to ensure we have latest state even if effect is old
        if (isVoiceModeRef.current && !loadingRef.current && voiceStatusRef.current !== 'speaking') {
          setTimeout(() => {
             try {
               recognition.start();
             } catch (e) {
               console.log("Restart failed (harmless)", e);
             }
          }, 200);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (e) {
        console.error("Initial start failed", e);
      }
    } else {
      // Cleanup if toggled off
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
      setVoiceStatus('idle');
      setWaitingForCommand(false);
      window.speechSynthesis.cancel();
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [isVoiceMode]); // Re-init when toggled

  const displayMessages = messages.filter(m => m.role !== 'system');

  return (
    <div className="flex flex-col h-screen w-full bg-noise overflow-hidden">
      {/* Header */}
      <header className="flex-none h-16 border-b border-white/10 flex items-center justify-between px-4 bg-black/40 backdrop-blur-sm z-10">
        <button 
          onClick={onBack}
          className="p-2 text-smith-textDim hover:text-white transition-colors"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="flex flex-col items-center">
          <span className="font-bold tracking-widest text-white text-sm uppercase">Smith OS</span>
          <div className="flex items-center space-x-1">
            <span className={`w-1.5 h-1.5 rounded-full ${isVoiceMode ? 'bg-smith-cyan shadow-[0_0_8px_#00d2ff]' : 'bg-green-500'} animate-pulse`}></span>
            <span className="text-[10px] text-smith-textDim uppercase">
              {isVoiceMode ? (waitingForCommand ? 'Aguardando Comando' : 'Monitoramento Ativo') : 'Online'}
            </span>
          </div>
        </div>
        
        {/* Empty div to balance the header since we removed the button */}
        <div className="w-10"></div>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 scroll-smooth">
        {displayMessages.map((msg, idx) => (
          <div 
            key={idx} 
            className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-slide-up`}
          >
            <div 
              className={`max-w-[85%] rounded-2xl p-4 shadow-lg ${
                msg.role === 'user' 
                  ? 'bg-smith-cyan/20 border border-smith-cyan/50 text-white rounded-br-sm' 
                  : 'bg-smith-panel border border-white/10 text-gray-200 rounded-bl-sm'
              }`}
            >
              <p className="text-base leading-relaxed whitespace-pre-wrap">{msg.content}</p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start w-full">
            <TypingIndicator />
          </div>
        )}
        
        {/* Voice Visualization Overlay */}
        {isVoiceMode && voiceStatus !== 'idle' && (
          <div className="fixed bottom-24 left-1/2 transform -translate-x-1/2 flex flex-col items-center justify-center pointer-events-none z-20 transition-opacity duration-300">
             <div className={`relative flex items-center justify-center w-24 h-24 rounded-full border border-smith-cyan/30 ${voiceStatus === 'speaking' ? 'animate-pulse-slow' : 'animate-pulse'}`}>
                <div className={`absolute inset-0 bg-smith-cyan blur-xl rounded-full transition-opacity duration-300 ${voiceStatus === 'heard_wake' || waitingForCommand ? 'opacity-40' : 'opacity-10'}`}></div>
                <div className={`w-20 h-20 rounded-full border border-smith-cyan/50 flex items-center justify-center bg-black/80 transition-all duration-300 ${voiceStatus === 'heard_wake' || waitingForCommand ? 'scale-110 border-smith-cyan' : ''}`}>
                  {voiceStatus === 'speaking' ? (
                     // Speaking Waveform simulation
                     <div className="flex space-x-1 h-8 items-center">
                       <div className="w-1 bg-smith-cyan h-4 animate-[bounce_1s_infinite]"></div>
                       <div className="w-1 bg-smith-cyan h-8 animate-[bounce_1.2s_infinite]"></div>
                       <div className="w-1 bg-smith-cyan h-6 animate-[bounce_0.8s_infinite]"></div>
                       <div className="w-1 bg-smith-cyan h-3 animate-[bounce_1.1s_infinite]"></div>
                     </div>
                  ) : (
                     // Listening Icon
                     <div className={`w-3 h-3 bg-smith-cyan rounded-full ${(voiceStatus === 'heard_wake' || waitingForCommand) ? 'animate-ping' : ''}`}></div>
                  )}
                </div>
             </div>
             <p className="mt-4 text-xs font-mono text-smith-cyan tracking-widest uppercase">
               {voiceStatus === 'speaking' ? 'Processando voz...' :
                waitingForCommand ? 'Aguardando Comando...' : 
                voiceStatus === 'heard_wake' ? 'Ativando...' : 'Aguardando "Hey Smith"'}
             </p>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="flex-none p-4 bg-black/60 border-t border-white/10 backdrop-blur-md z-30">
        <div className="flex items-center space-x-3 max-w-4xl mx-auto">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isVoiceMode ? "Monitoramento de voz ativo..." : "Digite um comando..."}
            className="flex-1 bg-white/5 border border-white/10 rounded-full h-14 px-6 text-lg text-white placeholder-gray-500 focus:outline-none focus:border-smith-cyan focus:ring-1 focus:ring-smith-cyan transition-all appearance-none"
            style={{ fontSize: '16px' }}
          />
          <button 
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
            className={`h-14 w-14 rounded-full flex items-center justify-center transition-all duration-300 ${
              input.trim() 
                ? 'bg-smith-cyan text-black hover:bg-white hover:scale-105 shadow-[0_0_15px_rgba(0,210,255,0.4)]' 
                : 'bg-white/10 text-gray-500 cursor-not-allowed'
            }`}
          >
            <svg className="w-6 h-6 transform rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;