import React, { useMemo, useState } from 'react';
import { History, Search, Send, Monitor } from 'lucide-react';
import {
  ADMIN_ROLE_META,
  isOwnerOrSuperAdmin,
  type ActiveAdminProfile,
  type AdminAuditLogEntry,
  type AdminRole,
} from '../../types/adminRbac';

interface AdminAuditLogTabProps {
  currentAdmin: ActiveAdminProfile;
  logs: AdminAuditLogEntry[];
}

function formatAuditTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AdminAuditLogTab: React.FC<AdminAuditLogTabProps> = ({
  currentAdmin,
  logs,
}) => {
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'dashboard' | 'telegram'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | AdminRole>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (sourceFilter !== 'all' && log.source !== sourceFilter) return false;
      if (roleFilter !== 'all' && log.actorRole !== roleFilter) return false;
      if (!q) return true;
      return (
        log.actorEmail.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.targetId.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q)
      );
    });
  }, [logs, search, sourceFilter, roleFilter]);

  return (
    <div className="space-y-4 pb-24">
      <div className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-white/[0.12] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[#FACC15] font-display text-sm sm:text-base font-extrabold">
            <History className="w-4 h-4" />
            <span>Immutable Audit Log</span>
          </div>
          <p className="text-xs text-[#CBD5E1]">
            {isOwnerOrSuperAdmin(currentAdmin.role)
              ? 'Admin Dashboard နှင့် Telegram Bot ၄ ခုမှ လုပ်ဆောင်ချက်အားလုံးကို ပြင်ဆင်/ဖျက်ဆီး၍ မရဘဲ အချိန်နှင့်တစ်ပြေးညီ မှတ်တမ်းတင်ထားပါသည်။'
              : 'သင့်အကောင့်ဖြင့် လုပ်ဆောင်ခဲ့သော Audit မှတ်တမ်းများကိုသာ ကြည့်ရှုနိုင်ပါသည်။'}
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-2xl apple-glass-panel border border-white/[0.1] text-xs font-price font-bold tabular-nums text-[#F8FAFC] shrink-0">
          {filtered.length} Events
        </div>
      </div>

      {/* Filters */}
      <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.1] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Gmail, Order ID, Action ရှာရန်..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
          />
        </div>

        <select
          value={sourceFilter}
          aria-label="Filter by source"
          onChange={(e) => setSourceFilter(e.target.value as 'all' | 'dashboard' | 'telegram')}
          className="min-h-[42px] px-3 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
        >
          <option value="all" className="bg-[#0B0D12]">All Sources</option>
          <option value="dashboard" className="bg-[#0B0D12]">Admin Dashboard</option>
          <option value="telegram" className="bg-[#0B0D12]">Telegram Bot</option>
        </select>

        {isOwnerOrSuperAdmin(currentAdmin.role) && (
          <select
            value={roleFilter}
            aria-label="Filter by role"
            onChange={(e) => setRoleFilter(e.target.value as 'all' | AdminRole)}
            className="min-h-[42px] px-3 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
          >
            <option value="all" className="bg-[#0B0D12]">All Roles</option>
            <option value="super_admin" className="bg-[#0B0D12]">Super Admin</option>
            <option value="owner" className="bg-[#0B0D12]">Owner Admin</option>
            <option value="wallet_admin" className="bg-[#0B0D12]">Wallet Admin</option>
            <option value="order_staff" className="bg-[#0B0D12]">Order Staff</option>
            <option value="price_manager" className="bg-[#0B0D12]">Price Manager</option>
          </select>
        )}
      </div>

      {/* Log Stream */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-3xl apple-glass-panel border border-white/[0.08] text-center text-xs text-[#94A3B8]">
          Audit Log မှတ်တမ်း မရှိသေးပါ။
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((log) => {
            const meta = ADMIN_ROLE_META[log.actorRole];
            return (
              <div
                key={log.id}
                className="p-3.5 rounded-2xl apple-glass-surface border border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta.badgeColor}`}>
                      {meta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#94A3B8]">
                      {log.source === 'telegram' ? (
                        <Send className="w-3 h-3 text-sky-400" />
                      ) : (
                        <Monitor className="w-3 h-3 text-[#FACC15]" />
                      )}
                      {log.source === 'telegram' ? 'Telegram Bot' : 'Dashboard'}
                    </span>
                    <span className="font-mono text-[10px] text-[#FACC15]">{log.action}</span>
                  </div>
                  <div className="text-xs font-medium text-[#F8FAFC] leading-relaxed">
                    {log.summary}
                  </div>
                  <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                    {log.actorEmail} · {log.targetType}:{log.targetId}
                  </div>
                </div>
                <div className="text-[11px] font-mono text-[#94A3B8] tabular-nums whitespace-nowrap shrink-0">
                  {formatAuditTime(log.createdAt)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
