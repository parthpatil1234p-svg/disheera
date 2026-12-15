import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Command, Layers, Search, Sparkles, X } from 'lucide-react';

export interface SearchRouteEntry {
  id: string;
  label: string;
  route: string;
  group: string;
  meta: string;
  popups?: string[];
}

export interface SearchQuickModalAction {
  id: string;
  label: string;
  group: string;
  onTrigger: () => void;
}

interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  routes: SearchRouteEntry[];
  quickPopups: SearchQuickModalAction[];
  onNavigate: (route: string) => void;
}

export function SearchModal({
  open,
  onOpenChange,
  routes,
  quickPopups,
  onNavigate,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('All');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    } else {
      setQuery('');
    }
  }, [open]);

  const groups = useMemo(() => ['All', ...Array.from(new Set(routes.map((r) => r.group)))], [routes]);

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return routes.filter((r) => {
      if (groupFilter !== 'All' && r.group !== groupFilter) return false;
      if (!q) return true;
      return `${r.label} ${r.route} ${r.meta} ${r.group} ${(r.popups || []).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, groupFilter, routes]);

  const filteredPopups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return quickPopups.filter((p) => !q || `${p.label} ${p.group}`.toLowerCase().includes(q));
  }, [query, quickPopups]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1050] flex items-start justify-center p-3 sm:p-6 pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Search"
    >
      <div
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 bg-[#0F172A]/25 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_20px_45px_-12px_rgba(15,23,42,0.16)] overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[#E2E8F0]">
          <Search className="w-4 h-4 text-[#475569] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any of 24 pages, subpages, or popup dialogs..."
            aria-label="Search pages and modals"
            className="flex-1 min-w-0 bg-transparent text-sm text-[#0F172A] placeholder:text-[#64748B] outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] text-[#475569]">
            <Command className="w-3 h-3" />K
          </kbd>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close command search"
            className="w-9 h-9 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                groupFilter === g
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-white text-[#475569] border border-[#E2E8F0] hover:bg-[#F1F5F9]'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-[#E2E8F0]">
          <div className="p-2">
            <div className="px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
              Pages &amp; Subpages ({filteredRoutes.length})
            </div>
            {filteredRoutes.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.route);
                  onOpenChange(false);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-[#EFF6FF] transition-colors cursor-pointer group"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <div className="text-xs text-[#475569] truncate">
                    <span className="font-mono text-[#2563EB]">{item.route}</span> — {item.meta}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#64748B] group-hover:text-[#2563EB] shrink-0" />
              </button>
            ))}
          </div>

          {filteredPopups.length > 0 && (
            <div className="p-2 bg-[#F8FAFC]/60">
              <div className="px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                Trigger Live Popups &amp; Modals ({filteredPopups.length})
              </div>
              {filteredPopups.slice(0, 8).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    p.onTrigger();
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-white transition-colors cursor-pointer"
                >
                  <span className="text-sm font-medium text-[#0F172A] flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#059669]" />
                    {p.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#475569]">{p.group}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SearchModal;
