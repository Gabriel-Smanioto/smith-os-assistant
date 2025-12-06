import { API_BASE_URL, MODEL_ID } from '../constants';
import { Message, LMStudioResponse } from '../types';

export const sendMessageToLLM = async (messages: Message[]): Promise<string> => {
  try {
    const response = await fetch(`${API_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Some tunnels might require ngrok-skip-browser-warning to bypass the landing page
        'ngrok-skip-browser-warning': 'true' 
      },
      body: JSON.stringify({
        model: MODEL_ID,
        messages: messages,
        temperature: 0.7,
        max_tokens: -1, // -1 often means infinite/context limit in local servers
        stream: false
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Erro na conexão com Smith OS: ${response.status} - ${errorText}`);
    }

    const data: LMStudioResponse = await response.json();
    
    if (data.choices && data.choices.length > 0) {
      return data.choices[0].message.content;
    } else {
      throw new Error('O sistema não retornou uma resposta válida.');
    }

  } catch (error) {
    console.error("Erro na comunicação com LLM:", error);
    throw error;
  }
};