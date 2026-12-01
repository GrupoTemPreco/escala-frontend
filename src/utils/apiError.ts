export function extrairMensagemErro(err: unknown, fallback: string): string {
  if (!err || typeof err !== 'object') return fallback;

  const anyErr = err as {
    response?: { data?: unknown };
    message?: string;
  };

  const data = anyErr.response?.data;

  if (data && typeof data === 'object') {
    const obj = data as { error?: unknown; message?: unknown };
    if (typeof obj.error === 'string' && obj.error.trim()) return obj.error;
    if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
  }

  if (typeof data === 'string' && data.trim()) return data;

  if (typeof anyErr.message === 'string' && anyErr.message.trim() && anyErr.message !== 'Network Error') {
    return anyErr.message;
  }

  return fallback;
}
