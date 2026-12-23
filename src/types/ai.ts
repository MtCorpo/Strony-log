export type AiProvider = 'gemini' | 'openai';

export interface AiStatus {
  loading: boolean;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  openaiModel: string;
}

export function buildChatGptWebUrl(prompt: string): string {
  const safePrompt = prompt.trim().slice(0, 1800);
  return `https://chatgpt.com/?q=${encodeURIComponent(safePrompt)}`;
}
