import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import type { Store } from '@/types';
import { numeroLoja, ordenarLojas } from '@/utils/loja';

interface StoreSelectProps {
  stores: Store[];
  selectedStore: string;
  onSelectStore: (id: string) => void;
}

/** Seletor de loja: número grande ("Loja 13") e nome pequeno embaixo. Só lojas ativas. */
export function StoreSelect({ stores, selectedStore, onSelectStore }: StoreSelectProps) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const ativas = ordenarLojas(stores.filter((s) => s.active || s.id === selectedStore));
  const atual = stores.find((s) => s.id === selectedStore);

  useEffect(() => {
    if (!aberto) return;
    const fechar = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    document.addEventListener('mousedown', fechar);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fechar);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        className="flex items-center gap-2 bg-gray-800 border border-gray-700 hover:border-gray-600 rounded-lg pl-3 pr-2 py-1 text-left w-[200px] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
      >
        <span className="flex-1 min-w-0 leading-tight">
          <span className="block text-sm font-semibold text-white">{atual ? numeroLoja(atual) : 'Selecione a loja'}</span>
          {atual && <span className="block text-[10px] text-gray-400 truncate">{atual.name}</span>}
        </span>
        <ChevronDown size={14} className="text-gray-500 shrink-0" />
      </button>

      {aberto && (
        <div className="absolute right-0 mt-1 w-[260px] max-h-[70vh] overflow-y-auto bg-gray-900 border border-gray-700 rounded-lg shadow-2xl z-50 py-1">
          {ativas.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onSelectStore(s.id);
                setAberto(false);
              }}
              className={`w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-gray-800 ${
                s.id === selectedStore ? 'bg-blue-500/10' : ''
              }`}
            >
              <span className="flex-1 min-w-0 leading-tight">
                <span className="block text-sm font-semibold text-white">{numeroLoja(s)}</span>
                <span className="block text-[11px] text-gray-400 truncate">{s.name}</span>
              </span>
              {s.id === selectedStore && <Check size={14} className="text-blue-400 shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
