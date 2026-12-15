import { useRef } from 'react';

export function useDocumentRequest() {
  const request = useRef<{ payload: string; id: string } | null>(null);

  function requestId(data: object) {
    const payload = JSON.stringify(data);
    if (request.current?.payload !== payload) {
      request.current = { payload, id: crypto.randomUUID() };
    }
    return request.current.id;
  }

  function resetRequest() {
    request.current = null;
  }

  return { requestId, resetRequest };
}

export function documentError(error: unknown, fallback: string) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = error.data;
    if (typeof data === 'object' && data && 'message' in data) {
      if (typeof data.message === 'string') return data.message;
      if (Array.isArray(data.message)) return data.message.join(', ');
    }
  }
  return fallback;
}
