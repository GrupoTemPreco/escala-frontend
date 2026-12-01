import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

// ---- Lojas ----
export const lojasService = {
  listar: () => api.get('/lojas'),
  buscar: (id: string) => api.get(`/lojas/${id}`),
  criar: (dados: unknown) => api.post('/lojas', dados),
  atualizar: (id: string, dados: unknown) => api.put(`/lojas/${id}`, dados),
  remover: (id: string) => api.delete(`/lojas/${id}`),
};

// ---- Funcionários ----
export const funcionariosService = {
  listar: (lojaId?: string) => api.get('/funcionarios', { params: lojaId ? { loja_id: lojaId } : {} }),
  buscar: (id: string) => api.get(`/funcionarios/${id}`),
  criar: (dados: unknown) => api.post('/funcionarios', dados),
  atualizar: (id: string, dados: unknown) => api.put(`/funcionarios/${id}`, dados),
  remover: (id: string) => api.delete(`/funcionarios/${id}`),
};

// ---- Feriados ----
export const feriadosService = {
  listar: (ano?: number) => api.get('/feriados', { params: ano ? { ano } : {} }),
  criar: (dados: unknown) => api.post('/feriados', dados),
  atualizar: (id: string, dados: unknown) => api.put(`/feriados/${id}`, dados),
  remover: (id: string) => api.delete(`/feriados/${id}`),
  configurarPorLoja: (feriadoId: string, lojaId: string, dados: unknown) =>
    api.put(`/feriados/${feriadoId}/configuracao/${lojaId}`, dados),
};

// ---- Regras ----
export const regrasService = {
  listar: (lojaId?: string) => api.get('/regras', { params: lojaId ? { loja_id: lojaId } : {} }),
  criar: (dados: unknown) => api.post('/regras', dados),
  atualizar: (id: string, dados: unknown) => api.put(`/regras/${id}`, dados),
  remover: (id: string) => api.delete(`/regras/${id}`),
  listarConflitos: (status?: string) => api.get('/regras/conflitos/listar', { params: status ? { status } : {} }),
  verificarConflitos: (lojaId: string) => api.post(`/regras/verificar-conflitos?loja_id=${encodeURIComponent(lojaId)}`),
  resolverConflito: (id: string, dados: unknown) => api.put(`/regras/conflitos/${id}/resolver`, dados),
};

// ---- Escalas ----
export const escalasService = {
  listar: (lojaId: string, mes: number, ano: number) =>
    api.get('/escalas', { params: { loja_id: lojaId, mes, ano } }),
  marcar: (dados: unknown) => api.post('/escalas', dados),
  atualizar: (id: string, dados: unknown) => api.patch(`/escalas/${id}`, dados),
  remover: (id: string) => api.delete(`/escalas/${id}`),
  confirmar: (id: string) => api.post(`/escalas/${id}/confirmar`),
  gerar: (dados: unknown) => api.post('/escalas/gerar', dados),
  confirmarPeriodo: (dados: unknown) => api.post('/escalas/confirmar-periodo', dados),
  descartarRascunho: (dados: unknown) => api.post('/escalas/descartar-rascunho', dados),
  limparMes: (lojaId: string, mes: number, ano: number) =>
    api.delete('/escalas/limpar', { params: { loja_id: lojaId, mes, ano } }),
  pdf: (lojaId: string, mes: number, ano: number) =>
    api.get('/escalas/pdf', {
      params: { loja_id: lojaId, mes, ano },
      responseType: 'blob',
    }),
};

// ---- Férias ----
export const feriasService = {
  listar: (funcionarioId: string) => api.get('/ferias', { params: { funcionario_id: funcionarioId } }),
  criar: (dados: unknown) => api.post('/ferias', dados),
  atualizar: (id: string, dados: unknown) => api.put(`/ferias/${id}`, dados),
  remover: (id: string) => api.delete(`/ferias/${id}`),
};

// ---- Perfis de Venda ----
export const perfisVendaService = {
  listar: () => api.get('/perfis-venda'),
  criar: (dados: unknown) => api.post('/perfis-venda', dados),
  atualizar: (id: string, dados: unknown) => api.put(`/perfis-venda/${id}`, dados),
  remover: (id: string) => api.delete(`/perfis-venda/${id}`),
};