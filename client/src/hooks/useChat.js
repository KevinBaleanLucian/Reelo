import { useContext } from 'react';
import { ChatContext } from '../context/ChatContext.js';

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) throw new Error('useChat must be used inside ChatProvider');
  return context;
}