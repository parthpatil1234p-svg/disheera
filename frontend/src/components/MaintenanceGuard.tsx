import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { api } from '@/services/api';

interface MaintenanceConfig {
  enabled: boolean;
  title?: string;
  message?: string;
  startTime?: string;
  endTime?: string;
  expectedDuration?: string;
}

/**
 * Ported from legacy client/js/maintenance-guard.js.
 * Checks /api/system/maintenance and blocks access cleanly when admin enables downtime mode,
 * unless ?bypass_maintenance=true is present.
 */
export const MaintenanceGuard: React.FC = () => {
  const [config, setConfig] = useState<MaintenanceConfig | null>(null);
  const [countdown, setCountdown] = useState(20);

  const isBypassed =
    typeof window !== 'undefined' &&
    (window.location.hostname.startsWith('admin.') ||
      window.location.search.includes('bypass_maintenance=true'));

  const checkStatus = async () => {
    if (isBypassed) return;
    try {
      const data = await api.get('/system/maintenance');
      const maint = data?.maintenance || data?.config || {};
      if (maint?.enabled === true) {
        setConfig(maint);
      } else {
        setConfig(null);
      }
    } catch {
      // Quietly tolerate transient offline checks
    }
  };

  useEffect(() => {
    checkStatus();
    const poll = setInterval(checkStatus, 30000);
    return () => clearInterval(poll);
  }, []);

  useEffect(() => {
    if (!config?.enabled) return;
    const t = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          checkStatus();
          return 20;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [config]);

  if (!config?.enabled || isBypassed) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Platform Maintenance"
      className="fixed inset-0 z-[9999] bg-[#F8FAFC] flex items-center justify-center p-6 overflow-y-auto"
    >
      <div className="max-w-xl w-full bg-white border border-[#E2E8F0] rounded-2xl shadow-[0_20px_45px_-12px_rgba(15,23,42,0.12)] p-8 text-center space-y-5">
        <div className="flex items-center justify-center gap-2">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] p-1" />
          <span className="px-3 py-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] font-mono text-xs font-bold text-[#92400E] inline-flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" /> Scheduled Upgrade
          </span>
        </div>
        <h1 className="font-heading text-2xl font-bold text-[#0F172A] m-0">
          {config.title || 'Platform Scheduled Maintenance'}
        </h1>
        <p className="text-sm text-[#475569] leading-relaxed m-0">
          {config.message ||
            'We are performing database upgrades and integrity calibration. Service resumes automatically shortly.'}
        </p>
        {(config.startTime || config.endTime || config.expectedDuration) && (
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-mono text-[#334155] space-y-1">
            {config.startTime && <div>Start: {config.startTime}</div>}
            {config.endTime && <div>Estimated Resume: {config.endTime}</div>}
            {config.expectedDuration && <div>Window: {config.expectedDuration}</div>}
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setCountdown(20);
            checkStatus();
          }}
          className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Retry Status ({countdown}s)
        </button>
      </div>
    </div>
  );
};

export default MaintenanceGuard;
