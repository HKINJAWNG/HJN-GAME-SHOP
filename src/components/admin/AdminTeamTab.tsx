import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  CheckCircle2,
  Ban,
  Trash2,
  Send,
  Lock,
  Loader2,
  AlertCircle,
  Users,
} from 'lucide-react';
import {
  ADMIN_ROLE_META,
  ALL_ADMIN_ROLES,
  BOOTSTRAP_OWNER_EMAILS,
  normalizeAdminEmail,
  type ActiveAdminProfile,
  type AdminAllowlistEntry,
  type AdminRole,
} from '../../types/adminRbac';
import {
  deleteAdminAllowlistEntry,
  saveAdminAllowlistEntry,
  syncAdminMemberRoleInFirestore,
  writeAdminAuditLog,
} from '../../services/adminRbacService';
import { syncAdminAllowlistToServer } from '../../services/authResetService';
import { ToastVariant } from '../DynamicToast';
import { playErrorSound, playTopUpSuccessSound } from '../../utils/soundEffects';

interface AdminTeamTabProps {
  currentAdmin: ActiveAdminProfile;
  allowlist: AdminAllowlistEntry[];
  activeAdmins: ActiveAdminProfile[];
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

const BOT_ROLE_MAP = [
  {
    bot: 'Bot 1 · HJN Wallet ငွေဖြည့်',
    role: 'Wallet Admin + Owner',
    purpose: 'Top-Up ပြေစာ Alert & 1-Tap Approve / Reject',
  },
  {
    bot: 'Bot 2 · HJN Order - Game',
    role: 'Order Staff + Owner',
    purpose: 'Game Item Order Alert & Processing / Complete',
  },
  {
    bot: 'Bot 3 · HJN Order - Social',
    role: 'Order Staff + Owner',
    purpose: 'Social App Order Alert & Processing / Complete',
  },
  {
    bot: 'Bot 4 · HJN Customer Support',
    role: 'Order Staff + Wallet Admin + Owner',
    purpose: 'Support Ticket Alert & Checking / Resolved',
  },
];

export const AdminTeamTab: React.FC<AdminTeamTabProps> = ({
  currentAdmin,
  allowlist,
  activeAdmins,
  onToast,
}) => {
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('order_staff');
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState('');
  const [confirmRemove, setConfirmRemove] = useState<AdminAllowlistEntry | null>(null);

  const activeByEmail = useMemo(() => {
    const map = new Map<string, ActiveAdminProfile>();
    for (const a of activeAdmins) {
      map.set(normalizeAdminEmail(a.email), a);
    }
    return map;
  }, [activeAdmins]);

  const syncServerAllowlist = async (nextList: AdminAllowlistEntry[]) => {
    try {
      await syncAdminAllowlistToServer(
        nextList.map((entry) => ({
          email: entry.email,
          displayName: entry.displayName,
          role: entry.role,
          active: entry.active,
        }))
      );
    } catch {
      // Server sync is best-effort; Firestore allowlist remains authoritative
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = normalizeAdminEmail(newEmail);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      playErrorSound();
      onToast('error', 'မှန်ကန်သော Gmail လိပ်စာကို ထည့်သွင်းပါ။');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveAdminAllowlistEntry({
        email: cleanEmail,
        displayName: newName,
        role: newRole,
        active: true,
        actor: currentAdmin,
      });
      const existing = activeByEmail.get(cleanEmail);
      if (existing) {
        await syncAdminMemberRoleInFirestore({
          uid: existing.uid,
          role: newRole,
          active: true,
        });
      }
      const nextList = [
        ...allowlist.filter((a) => a.emailKey !== saved.emailKey),
        saved,
      ];
      await syncServerAllowlist(nextList);
      await writeAdminAuditLog({
        actor: currentAdmin,
        action: 'allowlist_upsert',
        targetType: 'team',
        targetId: saved.emailKey,
        summary: `Added/updated ${saved.email} as ${ADMIN_ROLE_META[saved.role].label}`,
      });
      setNewEmail('');
      setNewName('');
      playTopUpSuccessSound();
      onToast(
        'success',
        'Staff Gmail Allowlist ထည့်ပြီးပါပြီ',
        `${saved.email} · ${ADMIN_ROLE_META[saved.role].label}`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Staff ထည့်၍မရပါ');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (entry: AdminAllowlistEntry) => {
    setBusyKey(entry.emailKey);
    try {
      const nextActive = !entry.active;
      await saveAdminAllowlistEntry({
        email: entry.email,
        displayName: entry.displayName,
        role: entry.role,
        active: nextActive,
        actor: currentAdmin,
      });
      const linked = activeByEmail.get(entry.email);
      if (linked) {
        await syncAdminMemberRoleInFirestore({
          uid: linked.uid,
          role: entry.role,
          active: nextActive,
        });
      }
      const nextList = allowlist.map((item) =>
        item.emailKey === entry.emailKey ? { ...item, active: nextActive } : item
      );
      await syncServerAllowlist(nextList);
      await writeAdminAuditLog({
        actor: currentAdmin,
        action: nextActive ? 'staff_enabled' : 'staff_revoked',
        targetType: 'team',
        targetId: entry.emailKey,
        summary: `${nextActive ? 'Enabled' : 'Disabled'} access for ${entry.email}`,
      });
      playTopUpSuccessSound();
      onToast(
        nextActive ? 'success' : 'info',
        nextActive ? `${entry.email} ကို ပြန်လည်ဖွင့်ပေးပြီးပါပြီ` : `${entry.email} ကို ချက်ချင်းပိတ်လိုက်ပါပြီ`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'ပြောင်းလဲ၍မရပါ');
    } finally {
      setBusyKey('');
    }
  };

  const handleChangeRole = async (entry: AdminAllowlistEntry, role: AdminRole) => {
    if (entry.role === role) return;
    setBusyKey(entry.emailKey);
    try {
      await saveAdminAllowlistEntry({
        email: entry.email,
        displayName: entry.displayName,
        role,
        active: entry.active,
        actor: currentAdmin,
      });
      const linked = activeByEmail.get(entry.email);
      if (linked) {
        await syncAdminMemberRoleInFirestore({
          uid: linked.uid,
          role,
          active: entry.active,
        });
      }
      const nextList = allowlist.map((item) =>
        item.emailKey === entry.emailKey ? { ...item, role } : item
      );
      await syncServerAllowlist(nextList);
      await writeAdminAuditLog({
        actor: currentAdmin,
        action: 'staff_role_changed',
        targetType: 'team',
        targetId: entry.emailKey,
        summary: `Changed ${entry.email} role: ${entry.role} -> ${role}`,
      });
      playTopUpSuccessSound();
      onToast(
        'success',
        'Role ပြောင်းလဲပြီးပါပြီ',
        `${entry.email} → ${ADMIN_ROLE_META[role].label}`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Role ပြောင်း၍မရပါ');
    } finally {
      setBusyKey('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmRemove) return;
    setBusyKey(confirmRemove.emailKey);
    try {
      const linked = activeByEmail.get(confirmRemove.email);
      await deleteAdminAllowlistEntry(confirmRemove.emailKey, linked?.uid);
      const nextList = allowlist.filter((item) => item.emailKey !== confirmRemove.emailKey);
      await syncServerAllowlist(nextList);
      await writeAdminAuditLog({
        actor: currentAdmin,
        action: 'staff_removed',
        targetType: 'team',
        targetId: confirmRemove.emailKey,
        summary: `Removed ${confirmRemove.email} from Admin Allowlist`,
      });
      playTopUpSuccessSound();
      onToast('success', `${confirmRemove.email} ကို Allowlist မှ ဖယ်ရှားပြီးပါပြီ`);
      setConfirmRemove(null);
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'ဖယ်ရှား၍မရပါ');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Header Summary */}
      <div className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-white/[0.12] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[#FACC15] font-display text-sm sm:text-base font-extrabold">
            <Users className="w-4 h-4" />
            <span>Team &amp; Multi-Admin RBAC</span>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            သီးသန့် Gmail Allowlist ဖြင့် Staff ခန့်ထား/ပိတ်သိမ်းနိုင်ပြီး Role အလိုက် လုပ်ပိုင်ခွင့်ကို Real-time ကန့်သတ်ပေးပါသည်။
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-2xl apple-glass-panel border border-white/[0.1] text-xs font-price font-bold tabular-nums text-[#F8FAFC] shrink-0">
          {allowlist.filter((a) => a.active).length} Active Staff
        </div>
      </div>

      {/* Add Staff Gmail Form */}
      <form
        onSubmit={handleAddStaff}
        className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-yellow-400/25 space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
          <UserPlus className="w-4 h-4" />
          <span>Admin / Staff Gmail အသစ် ခန့်ထားမည်</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="rbac-email" className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
              Staff Google Email
            </label>
            <input
              id="rbac-email"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="staff@gmail.com"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="rbac-name" className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
              အမည် / Shift Label
            </label>
            <input
              id="rbac-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="ဥပမာ - Ko Mg (Night Shift)"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="rbac-role" className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
              Role ရွေးချယ်ရန်
            </label>
            <select
              id="rbac-role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as AdminRole)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
            >
              {ALL_ADMIN_ROLES.map((r) => (
                <option key={r} value={r} className="bg-[#0B0D12] text-[#F8FAFC]">
                  {ADMIN_ROLE_META[r].labelMm}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <p className="text-[11px] text-[#94A3B8] leading-relaxed">
            {ADMIN_ROLE_META[newRole].descriptionMm}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            <span>Allowlist ထည့်မည်</span>
          </button>
        </div>
      </form>

      {/* Allowlisted Staff Cards */}
      <div className="space-y-2.5">
        <div className="text-xs font-bold text-[#F8FAFC] px-1">
          Primary Owner Accounts (Permanent)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {BOOTSTRAP_OWNER_EMAILS.map((ownerEmail) => (
            <div
              key={ownerEmail}
              className="p-3.5 rounded-2xl apple-glass-panel border border-[#FACC15]/30 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F8FAFC] truncate">{ownerEmail}</div>
                <div className="text-[11px] text-[#FACC15] font-semibold mt-0.5 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Owner / Super Admin</span>
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-xs font-bold text-[#F8FAFC] px-1">
          Individual Staff Gmail Allowlist ({allowlist.length})
        </div>

        {allowlist.length === 0 ? (
          <div className="p-6 rounded-2xl apple-glass-panel border border-white/[0.08] text-center text-xs text-[#94A3B8]">
            Staff Gmail မထည့်ရသေးပါ။ အထက်ပါ Form မှ Staff အသစ်များကို Role အလိုက် ခန့်ထားနိုင်ပါသည်။
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allowlist.map((entry) => {
              const linked = activeByEmail.get(entry.email);
              const meta = ADMIN_ROLE_META[entry.role];
              const isBusy = busyKey === entry.emailKey;
              return (
                <div
                  key={entry.emailKey}
                  className={`p-4 rounded-2xl apple-glass-surface border space-y-3 ${
                    entry.active ? 'border-white/[0.12]' : 'border-red-500/30 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#F8FAFC] truncate">
                        {entry.displayName}
                      </div>
                      <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                        {entry.email}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                        entry.active
                          ? linked
                            ? 'text-emerald-300 border-emerald-400/35 bg-emerald-500/12'
                            : 'text-amber-300 border-amber-400/35 bg-amber-500/12'
                          : 'text-red-300 border-red-400/35 bg-red-500/12'
                      }`}
                    >
                      {entry.active
                        ? linked
                          ? 'Active'
                          : 'Pending Login'
                        : 'Disabled'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={entry.role}
                      disabled={isBusy}
                      aria-label={`Change role for ${entry.email}`}
                      onChange={(e) => void handleChangeRole(entry, e.target.value as AdminRole)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold bg-black/50 focus:outline-none cursor-pointer ${meta.badgeColor}`}
                    >
                      {ALL_ADMIN_ROLES.map((r) => (
                        <option key={r} value={r} className="bg-[#0B0D12] text-[#F8FAFC]">
                          {ADMIN_ROLE_META[r].label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleActive(entry)}
                      className="min-h-[38px] px-3 rounded-xl apple-glass-panel border border-white/[0.12] hover:border-[#FACC15]/50 text-xs font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : entry.active ? (
                        <Ban className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      <span>{entry.active ? 'Disable' : 'Enable'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmRemove(entry)}
                      aria-label={`Remove ${entry.email}`}
                      className="min-h-[38px] px-2.5 rounded-xl apple-glass-panel border border-red-500/25 hover:border-red-400/60 text-red-300 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Role Policy Matrix */}
      <div className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-white/[0.1] space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
          <ShieldCheck className="w-4 h-4" />
          <span>Role-Based Access Policy Matrix</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ALL_ADMIN_ROLES.map((r) => {
            const meta = ADMIN_ROLE_META[r];
            return (
              <div
                key={r}
                className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.08] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#F8FAFC]">{meta.labelMm}</span>
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta.badgeColor}`}>
                    {meta.tabs.length} Modules
                  </span>
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">{meta.descriptionMm}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Telegram 4-Bot Mapping Guide */}
      <div className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-white/[0.1] space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
          <Send className="w-4 h-4" />
          <span>Telegram Bot ၄ ခု · Role ချိတ်ဆက်မှု (Alert + Quick Action)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {BOT_ROLE_MAP.map((item) => (
            <div
              key={item.bot}
              className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08] space-y-1"
            >
              <div className="text-xs font-bold text-[#F8FAFC]">{item.bot}</div>
              <div className="text-[11px] text-[#FACC15] font-semibold">{item.role}</div>
              <div className="text-[11px] text-[#94A3B8]">{item.purpose}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Remove Staff Confirmation Modal */}
      {confirmRemove && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm p-5 rounded-3xl apple-glass-surface border border-red-500/35 space-y-4">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[#F8FAFC]">Staff Access ဖယ်ရှားမည်လား?</h3>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  <strong>{confirmRemove.email}</strong> သည် Admin Dashboard သို့ ချက်ချင်း ဝင်ရောက်ခွင့် ပိတ်သွားပါမည်။
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemove(null)}
                className="min-h-[42px] px-4 rounded-xl apple-glass-panel border border-white/[0.12] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
              >
                မဖယ်တော့ပါ
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="min-h-[42px] px-4 rounded-xl bg-red-500 hover:bg-red-600 text-xs font-bold text-white cursor-pointer"
              >
                ဖယ်ရှားမည်
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
