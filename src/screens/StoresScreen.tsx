import { type Dispatch, type SetStateAction, useState } from 'react';
import type { Store } from '@/types';
import { Modal } from '@/components/ui/Modal';
import { Button, Badge, Input, Toggle } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { extrairMensagemErro } from '@/utils/apiError';
import { Store as StoreIcon, Pencil, Clock } from 'lucide-react';
import { lojasService } from '@/services/api';
import { mapStoreFromApi, mapStoreToApi } from '@/services/mappers';

interface StoresScreenProps {
  stores: Store[];
  setStores: Dispatch<SetStateAction<Store[]>>;
}

const emptyStore: Omit<Store, 'id'> = {
  name: '',
  code: '',
  openTime: '08:00',
  closeTime: '22:00',
  active: true,
};

export function StoresScreen({ stores, setStores }: StoresScreenProps) {
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Store, 'id'>>(emptyStore);

  const openEdit = (s: Store) => {
    const { id, ...rest } = s;
    void id;
    setForm(rest);
    setEditingId(s.id);
    setShowModal(true);
  };

  const save = async () => {
    try {
      if (editingId) {
        const res = await lojasService.atualizar(editingId, mapStoreToApi(form));
        const updated = mapStoreFromApi(res.data);
        setStores((prev) => prev.map((s) => (s.id === editingId ? updated : s)));
      } else {
        const res = await lojasService.criar(mapStoreToApi(form));
        const created = mapStoreFromApi(res.data);
        setStores((prev) => [...prev, created]);
      }
      setShowModal(false);
      showToast(editingId ? 'Loja atualizada' : 'Loja criada', 'success');
    } catch (err) {
      console.error('Erro ao salvar loja:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível salvar a loja.'), 'error');
    }
  };

  const toggleActive = async (id: string) => {
    const store = stores.find((s) => s.id === id);
    if (!store) return;
    try {
      const res = await lojasService.atualizar(id, mapStoreToApi({ ...store, active: !store.active }));
      const updated = mapStoreFromApi(res.data);
      setStores((prev) => prev.map((s) => (s.id === id ? updated : s)));
    } catch (err) {
      console.error('Erro ao atualizar loja:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível atualizar a loja.'), 'error');
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-800 bg-gray-900/50">
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">{stores.length} lojas cadastradas</span>
        </div>
        <span className="text-xs text-gray-500">Lojas vêm do cadastro central. Aqui você ajusta horário e ativação.</span>
      </div>

      <div className="flex-1 overflow-auto px-6 py-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {stores.map((s) => (
            <div
              key={s.id}
              className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-colors group"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-800 border border-gray-700 flex items-center justify-center">
                    <StoreIcon size={18} className="text-gray-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{s.name}</h3>
                    <p className="text-xs text-gray-500 font-mono">{s.code}</p>
                  </div>
                </div>
                {s.active ? <Badge color="green">Ativo</Badge> : <Badge color="gray">Inativo</Badge>}
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400 mb-4">
                <Clock size={13} className="text-gray-500" />
                <span>{s.openTime} — {s.closeTime}</span>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-gray-800">
                <button
                  onClick={() => openEdit(s)}
                  className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <Pencil size={13} /> Editar
                </button>
                <button
                  onClick={() => toggleActive(s.id)}
                  className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-gray-800 transition-colors ml-auto"
                >
                  {s.active ? 'Inativar' : 'Ativar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? 'Editar Loja' : 'Nova Loja'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancelar</Button>
            <Button onClick={save}>{editingId ? 'Salvar' : 'Cadastrar'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm font-semibold text-white">{form.name}</p>
            <p className="text-xs text-gray-500 font-mono">Código {form.code}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Horário de abertura" type="time" value={form.openTime} onChange={(v) => setForm({ ...form, openTime: v })} />
            <Input label="Horário de fechamento" type="time" value={form.closeTime} onChange={(v) => setForm({ ...form, closeTime: v })} />
          </div>
          <div className="pt-2">
            <Toggle label="Loja ativa" checked={form.active} onChange={(c) => setForm({ ...form, active: c })} />
          </div>
        </div>
      </Modal>
    </div>
  );
}

export type { Dispatch, SetStateAction };
