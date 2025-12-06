import React, { useState } from 'react';
import IntroScreen from './components/IntroScreen';
import ChatInterface from './components/ChatInterface';

type Screen = 'intro' | 'chat';

const App: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<Screen>('intro');

  return (
    <div className="antialiased min-h-screen bg-smith-dark text-smith-text selection:bg-smith-cyan selection:text-black">
      {currentScreen === 'intro' ? (
        <IntroScreen onStart={() => setCurrentScreen('chat')} />
      ) : (
        <ChatInterface onBack={() => setCurrentScreen('intro')} />
      )}
    </div>
  );
};

export default App;