import { apiRequest } from './api';
import { AssistantReply, RideComparisonResponse } from '../types';
import { TripContext } from './tripContext';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export function askQuickKartAssistant(
  question: string,
  comparison?: RideComparisonResponse | null,
  history: ChatTurn[] = [],
  trip: TripContext | null = null
): Promise<AssistantReply> {
  return apiRequest<AssistantReply>('/assistant/ask', {
    method: 'POST',
    timeoutMs: 60000, // allow for Render free-tier cold starts plus LLM time
    body: JSON.stringify({
      question,
      ...(comparison ? { comparison } : {}),
      ...(history.length ? { history } : {}),
      ...(trip ? { trip } : {})
    })
  });
}
