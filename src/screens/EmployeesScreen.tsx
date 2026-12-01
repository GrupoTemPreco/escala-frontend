import { type Dispatch, type SetStateAction, useState } from 'react';
import type { Employee, Store, WorkRegime } from '@/types';
import { roleOptions, shiftOptions, weekDays } from '@/data/mock';
import { funcionariosService, perfisVendaService } from '@/services/api';
import { mapEmployeeFromApi, mapEmployeeToApi } from '@/services/mappers';
import { Modal } from '@/components/ui/Modal';
import { Button, Badge, Input, Select, Checkbox } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { extrairMensagemErro } from '@/utils/apiError';
import { VacationSection } from '@/components/employees/VacationSection';
import { ordenarLojas, rotuloLoja } from '@/utils/loja';
import { UserPlus, Pencil, UserX, UserCheck, Search, Tags } from 'lucide-react';

type SalesProfileItem = { id: string; name: string; weight: number };

interface EmployeesScreenProps {
  employees: Employee[];
  setEmployees: Dispatch<SetStateAction<Employee[]>>;
  stores: Store[];
  salesProfiles: SalesProfileItem[];
  setSalesProfiles: Dispatch<SetStateAction<SalesProfileItem[]>>;
}

const emptyEmployee: Omit<Employee, 'id'> = {
  name: '',
  registration: '',
  role: 'Balconista',
  storeId: '',
  salesProfileId: '',
  shift: 'manha',
  weeklyHours: 44,
  fixedDayOff: 'Domingo',
  canCoverOtherStores: false,
  status: 'ativo',
  phone: '',
  horarioPadrao: null,
  regime: '6x1',
};

const REGIME_OPTIONS = [
  { value: '6x1', label: '6x1 (6 dias trabalhados, 1 folga)' },
  { value: '5x2', label: '5x2 (5 dias trabalhados, 2 folgas)' },
];
// Carga padrão sugerida ao trocar o regime (pode ser editada depois)
const CARGA_PADRAO: Record<WorkRegime, number> = { '6x1': 44, '5x2': 40 };

const HORARIO_CHIPS = ['07:00', '09:00', '12:00', '13:40'];
const HORARIO_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function EmployeesScreen({
  employees,
  setEmployees,
  stores,
  salesProfiles,
  setSalesProfiles,
}: EmployeesScreenProps) {
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Employee, 'id'>>(emptyEmployee);
  const [search, setSearch] = useState('');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '' });

  const storeOptions = ordenarLojas(stores.filter((s) => s.active)).map((s) => ({ value: s.id, label: rotuloLoja(s) }));

  const filtered = employees.filter(
    (e) =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.registration.includes(search) ||
      e.role.toLowerCase().includes(search.toLowerCase())
  );

  const openNew = () => {
    setForm({ ...emptyEmployee, storeId: stores[0]?.id ?? '' });
    setEditingId(null);
    setShowModal(true);
  };

  const openEdit = (emp: Employee) => {
    const { id, ...rest } = emp;
    void id;
    setForm(rest);
    setEditingId(emp.id);
    setShowModal(true);
  };

  const save = async () => {
    const horario = form.horarioPadrao?.trim() || null;
    if (horario && !HORARIO_RE.test(horario)) {
      showToast('Horário inválido, use formato HH:MM', 'error');
      return;
    }
    try {
      const payload = { ...form, horarioPadrao: horario };
      if (editingId) {
        const res = await funcionariosService.atualizar(editingId, mapEmployeeToApi(payload));
        const updated = mapEmployeeFromApi(res.data);
        setEmployees((prev) => prev.map((e) => (e.id === editingId ? updated : e)));
      } else {
        const res = await funcionariosService.criar(mapEmployeeToApi(payload));
        const created = mapEmployeeFromApi(res.data);
        setEmployees((prev) => [...prev, created]);
      }
      setShowModal(false);
      showToast(editingId ? 'Funcionário atualizado' : 'Funcionário criado', 'success');
    } catch (err) {
      console.error('Erro ao salvar funcionário:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível salvar o funcionário.'), 'error');
    }
  };

  const toggleStatus = async (id: string) => {
    const emp = employees.find((e) => e.id === id);
    if (!emp) return;
    try {
      const novoStatus = emp.status === 'ativo' ? 'inativo' : 'ativo';
      const res = await funcionariosService.atualizar(id, mapEmployeeToApi({ ...emp, status: novoStatus }));
      const updated = mapEmployeeFromApi(res.data);
      setEmployees((prev) => prev.map((e) => (e.id === id ? updated : e)));
    } catch (err) {
      console.error('Erro ao atualizar funcionário:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível atualizar o funcionário.'), 'error');
    }
  };

  const storeName = (id: string) => rotuloLoja(stores.find((s) => s.id === id)) || '—';

  const saveProfile = async () => {
    try {
      const res = await perfisVendaService.criar({ nome: profileForm.name });
      setSalesProfiles((prev) => [
        ...prev,
        { id: String(res.data.id), name: res.data.nome, weight: res.data.peso ?? 1 },
      ]);
      setProfileForm({ name: '' });
      setShowProfileModal(false);
      showToast('Perfil de venda criado', 'success');
    } catch (err) {
      console.error('Erro ao criar perfil:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível criar o perfil de venda.'), 'error');
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-800 bg-gray-900/50">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, matrícula ou cargo..."
              className="bg-gray-800 border border-gray-700 text-white text-sm rounded-lg pl-9 pr-3 py-2 w-72 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
          <span className="text-xs text-gray-500">{filtered.length} funcionários</span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setShowProfileModal(true)}>
            <Tags size={14} /> Novo Perfil
          </Button>
          <Button size="sm" onClick={openNew}>
            <UserPlus size={14} /> Novo Funcionário
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto px-6 py-4">
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-900/80 border-b border-gray-800">
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Nome</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Matrícula</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Cargo</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Loja</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Turno</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp) => (
                <tr key={emp.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-[10px] font-medium text-gray-400">
                        {emp.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                      </div>
                      <span className="text-sm text-gray-200">{emp.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-400 font-mono">#{emp.registration}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{emp.role}</td>
                  <td className="px-4 py-3 text-sm text-gray-400">{storeName(emp.storeId)}</td>
                  <td className="px-4 py-3 text-sm text-gray-400 capitalize">{shiftOptions.find((s) => s.value === emp.shift)?.label}</td>
                  <td className="px-4 py-3">
                    {emp.status === 'ativo' ? (
                      <Badge color="green"><UserCheck size={11} /> Ativo</Badge>
                    ) : (
                      <Badge color="gray"><UserX size={11} /> Inativo</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEdit(emp)}
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                        title="Editar"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => toggleStatus(emp.id)}
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                        title={emp.status === 'ativo' ? 'Inativar' : 'Ativar'}
                      >
                        {emp.status === 'ativo' ? <UserX size={15} /> : <UserCheck size={15} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? 'Editar Funcionário' : 'Novo Funcionário'}
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancelar</Button>
            <Button onClick={save}>{editingId ? 'Salvar' : 'Cadastrar'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Input label="Nome" value={form.name} onChange={(v) => setForm({ ...form, name: v })} className="col-span-2" placeholder="Nome completo" />
          <Input label="Matrícula" value={form.registration} onChange={(v) => setForm({ ...form, registration: v })} placeholder="Ex: 10239" />
          <Select label="Loja" value={form.storeId} onChange={(v) => setForm({ ...form, storeId: v })} options={storeOptions} placeholder="Selecione..." />
          <Select label="Cargo" value={form.role} onChange={(v) => setForm({ ...form, role: v })} options={roleOptions.map((r) => ({ value: r, label: r }))} />
          <Select
            label="Perfil de venda"
            value={form.salesProfileId}
            onChange={(v) => setForm({ ...form, salesProfileId: v })}
            options={salesProfiles.map((p) => ({ value: p.id, label: p.name }))}
            placeholder="Selecione..."
          />
          <Select label="Turno principal" value={form.shift} onChange={(v) => setForm({ ...form, shift: v as Employee['shift'] })} options={shiftOptions} />
          <div>
            <Input
              label="Horário padrão"
              value={form.horarioPadrao ?? ''}
              onChange={(v) => setForm({ ...form, horarioPadrao: v || null })}
              placeholder="07:00"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {HORARIO_CHIPS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setForm({ ...form, horarioPadrao: h })}
                  className={`text-[11px] px-2 py-1 rounded-md border transition-colors ${
                    form.horarioPadrao === h
                      ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                      : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
          <Select
            label="Regime de jornada"
            value={form.regime}
            onChange={(v) => {
              const regime = v as WorkRegime;
              const cargaEraPadrao = form.weeklyHours === CARGA_PADRAO[form.regime];
              setForm({ ...form, regime, weeklyHours: cargaEraPadrao ? CARGA_PADRAO[regime] : form.weeklyHours });
            }}
            options={REGIME_OPTIONS}
          />
          <Input label="Carga horária semanal (h)" type="number" value={String(form.weeklyHours)} onChange={(v) => setForm({ ...form, weeklyHours: Number(v) })} />
          <Select label="Folga fixa da semana" value={form.fixedDayOff} onChange={(v) => setForm({ ...form, fixedDayOff: v })} options={weekDays.map((d) => ({ value: d, label: d }))} />
          <Input label="Telefone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} placeholder="(11) 99999-9999" />
          <Select label="Status" value={form.status} onChange={(v) => setForm({ ...form, status: v as Employee['status'] })} options={[{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }]} />
          <div className="col-span-2 pt-2">
            <Checkbox label="Pode cobrir outras lojas" checked={form.canCoverOtherStores} onChange={(c) => setForm({ ...form, canCoverOtherStores: c })} />
          </div>
          {editingId ? (
            <VacationSection employeeId={editingId} />
          ) : (
            <p className="col-span-2 text-xs text-gray-500 border-t border-gray-800 pt-3">Salve o funcionário para cadastrar férias.</p>
          )}
        </div>
      </Modal>

      <Modal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        title="Novo Perfil de Venda"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowProfileModal(false)}>Cancelar</Button>
            <Button onClick={saveProfile}>Cadastrar</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Nome do perfil" value={profileForm.name} onChange={(v) => setProfileForm({ name: v })} placeholder="Ex: Forte, Médio, Técnico..." />
        </div>
      </Modal>
    </div>
  );
}

export type { Dispatch, SetStateAction };
