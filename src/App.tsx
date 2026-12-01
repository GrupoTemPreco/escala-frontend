import { useState, useEffect, useRef, useCallback } from 'react';
import type { Employee, Holiday, Rule, Screen, Store } from '@/types';
import { lojasService, funcionariosService, feriadosService, regrasService, escalasService, perfisVendaService } from '@/services/api';
import { mapStoreFromApi, mapEmployeeFromApi, mapHolidayFromApi, mapRuleFromApi } from '@/services/mappers';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { CalendarScreen, type ScheduleMap } from '@/screens/CalendarScreen';
import { EmployeesScreen } from '@/screens/EmployeesScreen';
import { StoresScreen } from '@/screens/StoresScreen';
import { HolidaysScreen } from '@/screens/HolidaysScreen';
import { RulesScreen } from '@/screens/RulesScreen';

const screenMeta: Record<Screen, { title: string; subtitle: string }> = {
  calendario: { title: 'Calendário de Escala', subtitle: 'Monte e confirme a escala do mês' },
  funcionarios: { title: 'Funcionários', subtitle: 'Cadastre e gerencie a equipe' },
  lojas: { title: 'Lojas', subtitle: 'Unidades da rede' },
  feriados: { title: 'Feriados', subtitle: 'Configuração por loja' },
  regras: { title: 'Regras de Escala', subtitle: 'Regras fixas e variáveis' },
};

function App() {
  const [screen, setScreen] = useState<Screen>('calendario');
  const [collapsed, setCollapsed] = useState(false);

  const [stores, setStores] = useState<Store[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [salesProfiles, setSalesProfiles] = useState<{ id: string; name: string; weight: number }[]>([]);

  const [selectedStore, setSelectedStore] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(2026);

  const [schedule, setSchedule] = useState<ScheduleMap>({});
  const scheduleFetchIdRef = useRef(0);

  const invalidateScheduleFetches = useCallback(() => {
    scheduleFetchIdRef.current += 1;
  }, []);

  // Busca as lojas reais do backend assim que o app carrega
  useEffect(() => {
    lojasService
      .listar()
      .then((res) => {
        const mapped = res.data.map(mapStoreFromApi);
        setStores(mapped);
        if (mapped.length > 0) setSelectedStore(mapped[0].id);
      })
      .catch((err) => {
        console.error('Erro ao buscar lojas:', err);
      });
  }, []);

  useEffect(() => {
    funcionariosService
      .listar()
      .then((res) => setEmployees(res.data.map(mapEmployeeFromApi)))
      .catch((err) => console.error('Erro ao buscar funcionários:', err));
  }, []);

  useEffect(() => {
    if (stores.length === 0) return;
    feriadosService
      .listar(selectedYear)
      .then((res) => {
        const storeIds = stores.map((s) => s.id);
        setHolidays(res.data.map((row: any) => mapHolidayFromApi(row, storeIds)));
      })
      .catch((err) => console.error('Erro ao buscar feriados:', err));
  }, [stores, selectedYear]);

  useEffect(() => {
    regrasService
      .listar()
      .then((res) => setRules(res.data.map(mapRuleFromApi)))
      .catch((err) => console.error('Erro ao buscar regras:', err));
  }, []);

  useEffect(() => {
    perfisVendaService
      .listar()
      .then((res) => setSalesProfiles(res.data.map((p: any) => ({ id: String(p.id), name: p.nome, weight: p.peso }))))
      .catch((err) => console.error('Erro ao buscar perfis de venda:', err));
  }, []);

  useEffect(() => {
    if (!selectedStore) return;
    const fetchId = ++scheduleFetchIdRef.current;
    let cancelled = false;
    escalasService
      .listar(selectedStore, selectedMonth + 1, selectedYear)
      .then((res) => {
        if (cancelled || fetchId !== scheduleFetchIdRef.current) return;
        const novoSchedule: ScheduleMap = {};
        res.data.forEach((row: any) => {
          const dia = Number(row.data.slice(8, 10));
          const funcId = String(row.funcionario_id);
          if (!novoSchedule[funcId]) novoSchedule[funcId] = {};
          novoSchedule[funcId][dia] = {
            tipo: row.tipo,
            escalaId: String(row.id),
            horario: row.horario ?? null,
          };
        });
        setSchedule(novoSchedule);
      })
      .catch((err) => {
        if (!cancelled && fetchId === scheduleFetchIdRef.current) {
          console.error('Erro ao buscar escalas:', err);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStore, selectedMonth, selectedYear]);

  const meta = screenMeta[screen];

  return (
    <div className="h-screen flex bg-gray-950 text-white overflow-hidden">
      <Sidebar
        current={screen}
        onNavigate={setScreen}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          stores={stores}
          selectedStore={selectedStore}
          onSelectStore={setSelectedStore}
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          selectedYear={selectedYear}
          onSelectYear={setSelectedYear}
          title={meta.title}
          subtitle={meta.subtitle}
        />
        <main className="flex-1 min-h-0 overflow-hidden">
          {screen === 'calendario' && (
            <CalendarScreen
              employees={employees}
              holidays={holidays}
              stores={stores}
              selectedStore={selectedStore}
              selectedMonth={selectedMonth}
              selectedYear={selectedYear}
              schedule={schedule}
              setSchedule={setSchedule}
              invalidateScheduleFetches={invalidateScheduleFetches}
              onNavigateToRegras={() => setScreen('regras')}
            />
          )}
          {screen === 'funcionarios' && (
            <EmployeesScreen
              employees={employees}
              setEmployees={setEmployees}
              stores={stores}
              salesProfiles={salesProfiles}
              setSalesProfiles={setSalesProfiles}
            />
          )}
          {screen === 'lojas' && <StoresScreen stores={stores} setStores={setStores} />}
          {screen === 'feriados' && (
            <HolidaysScreen holidays={holidays} setHolidays={setHolidays} stores={stores} selectedYear={selectedYear} />
          )}
          {screen === 'regras' && (
            <RulesScreen
              rules={rules}
              setRules={setRules}
              stores={stores}
              employees={employees}
              selectedStore={selectedStore}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;