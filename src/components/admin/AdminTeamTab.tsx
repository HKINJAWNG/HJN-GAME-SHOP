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
  KeyRound,
  Eye,
  EyeOff,
  Gamepad2,
} from 'lucide-react';
import {
  ADMIN_ROLE_META,
  ALL_ADMIN_ROLES,
  BOOTSTRAP_OWNER_EMAILS,
  BOOTSTRAP_SUPER_ADMIN_EMAILS,
  isSuperAdminRole,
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
import {
  changeAdminPasscode,
  clearGameCheckerAdminConfig,
  fetchGameCheckerAdminConfig,
  saveGameCheckerAdminConfig,
  syncAdminAllowlistToServer,
  type GameCheckerAdminConfig,
} from '../../services/authResetService';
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
  const isSuperAdmin = isSuperAdminRole(currentAdmin.role);
  const assignableRoles = useMemo(
    () => (isSuperAdmin ? ALL_ADMIN_ROLES : ALL_ADMIN_ROLES.filter((r) => r !== 'super_admin')),
    [isSuperAdmin]
  );

  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('order_staff');
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState('');
  const [confirmRemove, setConfirmRemove] = useState<AdminAllowlistEntry | null>(null);
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscodes, setShowPasscodes] = useState(false);
  const [changingPasscode, setChangingPasscode] = useState(false);

  const [checkerCfg, setCheckerCfg] = useState<GameCheckerAdminConfig | null>(null);
  const [checkerKeyInput, setCheckerKeyInput] = useState('');
  const [checkerHostInput, setCheckerHostInput] = useState('game-id-checker-api.p.rapidapi.com');
  const [showCheckerKey, setShowCheckerKey] = useState(false);
  const [checkerSaving, setCheckerSaving] = useState(false);
  const [checkerLoading, setCheckerLoading] = useState(true);
  const [checkerError, setCheckerError] = useState('');
  const [checkerSuccess, setCheckerSuccess] = useState('');

  React.useEffect(() => {
    let active = true;
    setCheckerLoading(true);
    fetchGameCheckerAdminConfig()
      .then((cfg) => {
        if (!active) return;
        setCheckerCfg(cfg);
        if (cfg.host) setCheckerHostInput(cfg.host);
      })
      .catch(() => {
        if (active) setCheckerCfg(null);
      })
      .finally(() => {
        if (active) setCheckerLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const sanitizeRapidApiKeyClient = (raw: string): string => {
    let val = raw.trim();
    val = val.replace(/^["'\s,]+|["'\s,]+$/g, '');
    val = val.replace(/^(?:x-rapidapi-key|x-api-key|authorization)\s*:\s*/i, '');
    val = val.replace(/^bearer\s+/i, '');
    val = val.replace(/^["'\s,]+|["'\s,]+$/g, '');
    return val.replace(/\s+/g, '');
  };

  const handleSaveCheckerKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckerError('');
    setCheckerSuccess('');
    const sanitizedKey = sanitizeRapidApiKeyClient(checkerKeyInput);
    const sanitizedHost = checkerHostInput
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/.*$/, '')
      .replace(/^x-api-host\s*:\s*/i, '')
      .trim();
    if (sanitizedKey.length < 16 || !/^[A-Za-z0-9_-]+$/.test(sanitizedKey)) {
      const msg = 'မှန်ကန်သော RapidAPI Key (x-api-key တန်ဖိုးသာ) ကို ထည့်သွင်းပါ။';
      setCheckerError(msg);
      playErrorSound();
      onToast('error', msg);
      return;
    }
    setCheckerSaving(true);
    try {
      const saved = await saveGameCheckerAdminConfig({
        apiKey: sanitizedKey,
        host: sanitizedHost || 'game-id-checker-api.p.rapidapi.com',
      });
      setCheckerCfg(saved);
      setCheckerKeyInput('');
      setCheckerSuccess(saved.testMessage || `${saved.host} ချိတ်ဆက်ပြီးပါပြီ။`);
      await writeAdminAuditLog({
        actor: currentAdmin,
        action: 'game_checker_api_updated',
        targetType: 'system',
        targetId: 'rapidapi_checker',
        summary: `Updated RapidAPI Game ID Checker config (${saved.host})`,
      });
      playTopUpSuccessSound();
      onToast(
        'success',
        'Game ID Checker API ချိတ်ဆက်ပြီးပါပြီ',
        saved.testMessage || `${saved.host} Active`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'RapidAPI Key စစ်ဆေးရာတွင် အမှားရှိနေပါသည်။';
      setCheckerError(msg);
      playErrorSound();
      onToast('error', msg);
    } finally {
      setCheckerSaving(false);
    }
  };

  const handleClearCheckerKey = async () => {
    setCheckerError('');
    setCheckerSuccess('');
    setCheckerSaving(true);
    try {
      const res = await clearGameCheckerAdminConfig();
      setCheckerCfg(res);
      playTopUpSuccessSound();
      onToast('info', 'သိမ်းဆည်းထားသော RapidAPI Key ကို ဖယ်ရှားပြီးပါပြီ။');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ဖယ်ရှား၍မရပါ။';
      setCheckerError(msg);
      playErrorSound();
      onToast('error', msg);
    } finally {
      setCheckerSaving(false);
    }
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      playErrorSound();
      onToast('error', 'Admin Passcode ကို Super Admin အကောင့်ဖြင့်သာ ပြောင်းလဲနိုင်ပါသည်။');
      return;
    }
    if (currentPasscode.trim().length < 4) {
      playErrorSound();
      onToast('error', 'လက်ရှိ Admin Passcode ကို ထည့်သွင်းပါ။');
      return;
    }
    if (newPasscode.trim().length < 4) {
      playErrorSound();
      onToast('error', 'Passcode အသစ်သည် အနည်းဆုံး ၄ လုံး ရှိရပါမည်။');
      return;
    }
    if (newPasscode.trim() !== confirmPasscode.trim()) {
      playErrorSound();
      onToast('error', 'Passcode အသစ်နှင့် Confirm Passcode တူညီမှု မရှိပါ။');
      return;
    }
    setChangingPasscode(true);
    try {
      const res = await changeAdminPasscode({
        currentPasscode: currentPasscode.trim(),
        newPasscode: newPasscode.trim(),
        confirmPasscode: confirmPasscode.trim(),
      });
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmPasscode('');
      await writeAdminAuditLog({
        actor: currentAdmin,
        action: 'admin_passcode_changed',
        targetType: 'system',
        targetId: 'admin_passcode',
        summary: 'Super Admin changed the Admin Dashboard passcode',
      });
      playTopUpSuccessSound();
      onToast('success', res.message || 'Admin Passcode အသစ် ပြောင်းလဲပြီးပါပြီ။');
    } catch (err) {
      playErrorSound();
      onToast(
        'error',
        err instanceof Error ? err.message : 'Admin Passcode ပြောင်းလဲရာတွင် အမှားရှိနေပါသည်။'
      );
    } finally {
      setChangingPasscode(false);
    }
  };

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
              {assignableRoles.map((r) => (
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
          Primary Super Admin Accounts (Permanent)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {BOOTSTRAP_SUPER_ADMIN_EMAILS.map((superEmail) => (
            <div
              key={superEmail}
              className="p-3.5 rounded-2xl apple-glass-panel border border-amber-300/45 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F8FAFC] truncate">{superEmail}</div>
                <div className="text-[11px] text-amber-300 font-semibold mt-0.5 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Super Admin (Passcode Control)</span>
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>
          ))}
          {BOOTSTRAP_OWNER_EMAILS.map((ownerEmail) => (
            <div
              key={ownerEmail}
              className="p-3.5 rounded-2xl apple-glass-panel border border-[#FACC15]/30 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F8FAFC] truncate">{ownerEmail}</div>
                <div className="text-[11px] text-[#FACC15] font-semibold mt-0.5 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Owner Admin (Full Store Access)</span>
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

                  {(() => {
                    const rowLockedForOwner = !isSuperAdmin && entry.role === 'super_admin';
                    return (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={entry.role}
                          disabled={isBusy || rowLockedForOwner}
                          aria-label={`Change role for ${entry.email}`}
                          onChange={(e) => void handleChangeRole(entry, e.target.value as AdminRole)}
                          className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold bg-black/50 focus:outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${meta.badgeColor}`}
                        >
                          {(rowLockedForOwner ? ALL_ADMIN_ROLES : assignableRoles).map((r) => (
                            <option key={r} value={r} className="bg-[#0B0D12] text-[#F8FAFC]">
                              {ADMIN_ROLE_META[r].label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={isBusy || rowLockedForOwner}
                          onClick={() => void handleToggleActive(entry)}
                          className="min-h-[38px] px-3 rounded-xl apple-glass-panel border border-white/[0.12] hover:border-[#FACC15]/50 text-xs font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                          disabled={isBusy || rowLockedForOwner}
                          onClick={() => setConfirmRemove(entry)}
                          aria-label={`Remove ${entry.email}`}
                          className="min-h-[38px] px-2.5 rounded-xl apple-glass-panel border border-red-500/25 hover:border-red-400/60 text-red-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })()}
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

      {/* Super Admin-Only Change Admin Passcode */}
      {isSuperAdmin ? (
        <div className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-amber-300/35 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>Admin Passcode ပြောင်းရန် (Super Admin Only)</span>
            </div>
            <button
              type="button"
              onClick={() => setShowPasscodes((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.12] text-[11px] font-semibold text-[#CBD5E1] hover:text-[#FACC15] cursor-pointer"
            >
              {showPasscodes ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPasscodes ? 'ဝှက်မည်' : 'ကြည့်မည်'}</span>
            </button>
          </div>

          <p className="text-[11px] text-[#94A3B8] leading-relaxed">
            Super Admin အကောင့်ဖြင့်သာ Admin Passcode ပြောင်းလဲနိုင်ပါသည်။ ပြောင်းပြီးသည်နှင့် Admin Dashboard ဝင်ပေါက်နှင့် Lock Screen နှစ်ခုလုံးတွင် ချက်ချင်း အကျုံးဝင်ပါမည်။
          </p>

          <form onSubmit={(e) => void handleChangePasscode(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type={showPasscodes ? 'text' : 'password'}
              value={currentPasscode}
              onChange={(e) => setCurrentPasscode(e.target.value)}
              placeholder="လက်ရှိ Passcode"
              autoComplete="current-password"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono text-[#F8FAFC] focus:outline-none"
            />
            <input
              type={showPasscodes ? 'text' : 'password'}
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              placeholder="Passcode အသစ် (၄+ လုံး)"
              autoComplete="new-password"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono text-[#F8FAFC] focus:outline-none"
            />
            <input
              type={showPasscodes ? 'text' : 'password'}
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              placeholder="Passcode အသစ် ထပ်ရိုက်ပါ"
              autoComplete="new-password"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono text-[#F8FAFC] focus:outline-none"
            />
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={changingPasscode}
                className="min-h-[44px] px-5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-xs font-extrabold text-[#06070A] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {changingPasscode ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#06070A]" />
                ) : (
                  <KeyRound className="w-4 h-4 text-[#06070A]" />
                )}
                <span>{changingPasscode ? 'ပြောင်းလဲနေသည်...' : 'Passcode အသစ် သိမ်းမည်'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-white/[0.12] flex items-start gap-3">
          <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#F8FAFC]">
              Admin Passcode ပြောင်းရန် (Super Admin Only)
            </div>
            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              Admin Passcode ကို <strong className="text-amber-300">Super Admin</strong> အကောင့်ဖြင့်သာ ပြောင်းလဲနိုင်ပါသည်။ ကျန်သည့် စနစ်အားလုံးကို Owner Admin မှ ပုံမှန်အတိုင်း စီမံခန့်ခွဲနိုင်ပါသည်။
            </p>
          </div>
        </div>
      )}

      {/* Game ID Checker Live RapidAPI Key Configuration (Owner & Super Admin) */}
      <div className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-yellow-400/25 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
            <Gamepad2 className="w-4 h-4 shrink-0" />
            <span>Game ID Checker · Live RapidAPI Key</span>
          </div>
          {checkerLoading ? (
            <span className="text-[11px] text-[#94A3B8]">စစ်ဆေးနေသည်...</span>
          ) : checkerCfg?.configured ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border border-emerald-400/40 bg-emerald-500/12 text-emerald-300">
              <CheckCircle2 className="w-3 h-3" />
              <span>
                Active ({checkerCfg.source === 'env' ? 'Env Secret' : 'Server Config'} · {checkerCfg.keyPreview})
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border border-amber-400/40 bg-amber-500/12 text-amber-300">
              <AlertCircle className="w-3 h-3" />
              <span>Not Connected</span>
            </span>
          )}
        </div>

        <p className="text-[11px] text-[#94A3B8] leading-relaxed">
          MLBB သည် Mobapay ဖြင့် တိုက်ရိုက်စစ်ဆေးပေးပြီး PUBG, HOK, Free Fire, CODM စသည့် ဂိမ်းများအတွက် Live IGN ပြသနိုင်ရန် RapidAPI Key (game-id-checker-api) ကို ဤနေရာတွင် တစ်ကြိမ်သာ ထည့်သွင်းပြီး စမ်းသပ်သိမ်းဆည်းနိုင်ပါသည်။ Key ကို Server ဘက်တွင်သာ လုံခြုံစွာ သိမ်းဆည်းပါသည်။
        </p>

        <form onSubmit={(e) => void handleSaveCheckerKey(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="sm:col-span-2 relative">
            <input
              type={showCheckerKey ? 'text' : 'password'}
              value={checkerKeyInput}
              onChange={(e) => setCheckerKeyInput(e.target.value)}
              placeholder="RapidAPI Key ထည့်သွင်းပါ (x-api-key)"
              autoComplete="off"
              className="w-full min-h-[44px] pl-3.5 pr-10 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowCheckerKey((p) => !p)}
              aria-label={showCheckerKey ? 'Hide key' : 'Show key'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#FACC15] cursor-pointer"
            >
              {showCheckerKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <input
            type="text"
            value={checkerHostInput}
            onChange={(e) => setCheckerHostInput(e.target.value)}
            placeholder="game-id-checker-api.p.rapidapi.com"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
          />
          <div className="sm:col-span-3 flex items-center justify-end gap-2 flex-wrap">
            {checkerCfg?.source === 'db' && (
              <button
                type="button"
                disabled={checkerSaving}
                onClick={() => void handleClearCheckerKey()}
                className="min-h-[42px] px-4 rounded-xl bg-white/[0.06] border border-red-500/30 text-xs font-semibold text-red-300 hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
              >
                Key ဖယ်ရှားမည်
              </button>
            )}
            <button
              type="submit"
              disabled={checkerSaving}
              className="min-h-[42px] px-5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-xs font-extrabold text-[#06070A] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {checkerSaving ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#06070A]" />
              ) : (
                <Gamepad2 className="w-4 h-4 text-[#06070A]" />
              )}
              <span>{checkerSaving ? 'စစ်ဆေးနေသည်...' : 'စစ်ဆေးပြီး သိမ်းမည်'}</span>
            </button>
          </div>
        </form>

        {checkerError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-2xl bg-red-500/12 border border-red-400/35 text-[11px] text-red-200 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <span>{checkerError}</span>
          </div>
        )}
        {checkerSuccess && !checkerError && (
          <div className="flex items-start gap-2 p-3 rounded-2xl bg-emerald-500/12 border border-emerald-400/35 text-[11px] text-emerald-200 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <span>{checkerSuccess}</span>
          </div>
        )}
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
