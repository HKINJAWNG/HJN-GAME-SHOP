import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Mail,
  ShieldCheck,
  KeyRound,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  Loader2,
  Copy,
  Check,
} from 'lucide-react';
import { auth, sendPasswordResetEmail, updatePassword } from '../firebase';
import {
  confirmPasswordReset,
  requestPasswordResetCode,
  verifyPasswordResetCode,
  verifyPersonalPasswordResetCode,
} from '../services/authResetService';
import { playErrorSound, playNotificationSound, playTopUpSuccessSound } from '../utils/soundEffects';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  initialEmail?: string;
  onClose: () => void;
  onSuccess?: (email: string) => void;
}

type ResetStep = 'email' | 'code' | 'reset' | 'firebase_sent' | 'done';
type ResetMethod = 'personal_code' | 'email_reset';

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  isOpen,
  initialEmail = '',
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState<ResetStep>('email');
  const [resetMethod, setResetMethod] = useState<ResetMethod>('email_reset');
  const [personalCode, setPersonalCode] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [interfaceResetCode, setInterfaceResetCode] = useState('');
  const [copiedInterfaceCode, setCopiedInterfaceCode] = useState(false);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (isOpen) {
      setStep('email');
      setResetMethod('email_reset');
      setPersonalCode('');
      setEmail(initialEmail || '');
      setMaskedEmail('');
      setInterfaceResetCode('');
      setCopiedInterfaceCode(false);
      setDigits(['', '', '', '', '', '']);
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPw(false);
      setShowConfirmPw(false);
      setResendSeconds(0);
      setErrorMsg('');
    }
  }, [isOpen, initialEmail]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(() => setResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendSeconds]);

  if (!isOpen) return null;

  const handleRequestCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      playErrorSound();
      setErrorMsg('မှန်ကန်သော Email လိပ်စာ ထည့်သွင်းပေးပါ။');
      return;
    }

    if (resetMethod === 'personal_code') {
      const cleanPersonal = personalCode.trim().toUpperCase();
      if (cleanPersonal.length < 6) {
        playErrorSound();
        setErrorMsg('Admin ထံမှ ရရှိထားသော Password Reset Code ကို ထည့်သွင်းပေးပါ။');
        return;
      }
      setIsLoading(true);
      try {
        const res = await verifyPersonalPasswordResetCode(cleanEmail, cleanPersonal);
        setResetToken(res.resetToken);
        setStep('reset');
        playNotificationSound();
      } catch (err) {
        playErrorSound();
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Password Reset Code မမှန်ကန်ပါ။ Admin ထံမှ Code အမှန်ကို စစ်ဆေးပါ။'
        );
      } finally {
        setIsLoading(false);
      }
      return;
    }

    setIsLoading(true);
    try {
      const res = await requestPasswordResetCode(cleanEmail);
      setMaskedEmail(res.maskedEmail);
      setResendSeconds(20);

      if (res.deliveryChannel === 'interface' && res.resetCode) {
        setInterfaceResetCode(res.resetCode);
        setDigits(['', '', '', '', '', '']);
        setStep('code');
        playNotificationSound();
        window.setTimeout(() => {
          inputRefs.current[0]?.focus();
        }, 120);
      } else if (res.deliveryChannel === 'firebase_reset') {
        await sendPasswordResetEmail(auth, cleanEmail);
        setStep('firebase_sent');
        playTopUpSuccessSound();
      } else {
        setInterfaceResetCode('');
        setDigits(['', '', '', '', '', '']);
        setStep('code');
        playNotificationSound();
        window.setTimeout(() => {
          inputRefs.current[0]?.focus();
        }, 120);
      }
    } catch (error) {
      playErrorSound();
      const errCode = (error as { code?: string } | null)?.code || '';
      const rawMsg = error instanceof Error ? error.message : '';
      if (errCode === 'auth/user-not-found' || rawMsg.includes('auth/user-not-found')) {
        setErrorMsg('ဤ Email ဖြင့် ဖွင့်ထားသော Account မတွေ့ရှိပါ။');
      } else if (errCode === 'auth/invalid-email' || rawMsg.includes('auth/invalid-email')) {
        setErrorMsg('မှန်ကန်သော Email လိပ်စာ ထည့်သွင်းပေးပါ။');
      } else if (
        errCode === 'auth/too-many-requests' ||
        rawMsg.includes('auth/too-many-requests')
      ) {
        setErrorMsg('တောင်းဆိုမှု များနေပါသဖြင့် ခေတ္တစောင့်ပြီးမှ ပြန်လည်ကြိုးစားပါ။');
      } else if (
        errCode === 'auth/unauthorized-domain' ||
        rawMsg.includes('auth/unauthorized-domain')
      ) {
        setErrorMsg('လက်ရှိ Domain ကို Firebase တွင် ခွင့်ပြုထားခြင်း မရှိသေးပါ။');
      } else {
        setErrorMsg(rawMsg || 'Email ပေးပို့ရာတွင် အမှားရှိနေပါသည်။');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDigitChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[idx] = '';
      setDigits(next);
      return;
    }
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setDigits(next);
      inputRefs.current[Math.min(5, chars.length)]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const code = digits.join('');
    if (code.length !== 6) {
      playErrorSound();
      setErrorMsg('Email Inbox ထဲသို့ ကျလာသော Verification Code ဂဏန်း ၆ လုံး ထည့်သွင်းပါ။');
      return;
    }

    setIsLoading(true);
    try {
      const res = await verifyPasswordResetCode(email.trim().toLowerCase(), code);
      setResetToken(res.resetToken);
      setStep('reset');
      playNotificationSound();
    } catch (error) {
      playErrorSound();
      setErrorMsg(error instanceof Error ? error.message : 'Verification Code မှားယွင်းနေပါသည်။');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (newPassword.length < 6) {
      playErrorSound();
      setErrorMsg('Password အသစ်သည် အနည်းဆုံး ၆ လုံး ရှိရပါမည်။');
      return;
    }
    if (newPassword !== confirmPassword) {
      playErrorSound();
      setErrorMsg('Password နှင့် Confirm Password တူညီမှု မရှိပါ။');
      return;
    }

    setIsLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      await confirmPasswordReset({
        email: cleanEmail,
        resetToken,
        newPassword,
        confirmPassword,
      });

      if (auth.currentUser && auth.currentUser.email?.toLowerCase() === cleanEmail) {
        try {
          await updatePassword(auth.currentUser, newPassword);
        } catch {
          // Ignore requires-recent-login when Firebase user signed in via Google OAuth
        }
      }

      playTopUpSuccessSound();
      setStep('done');
      onSuccess?.(cleanEmail);
    } catch (error) {
      playErrorSound();
      setErrorMsg(error instanceof Error ? error.message : 'Password ပြောင်းလဲရာတွင် အမှားရှိနေပါသည်။');
    } finally {
      setIsLoading(false);
    }
  };

  const stepIndex = step === 'email' ? 1 : step === 'code' ? 2 : step === 'reset' ? 3 : 4;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forgot-pw-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[420px] rounded-[28px] apple-glass-surface border border-white/[0.18] shadow-[0_30px_90px_rgba(0,0,0,0.7)] overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {step !== 'email' && step !== 'done' && step !== 'firebase_sent' ? (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setStep(step === 'reset' && resetMethod === 'email_reset' ? 'code' : 'email');
                }}
                aria-label="Back"
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-[#CBD5E1] cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <span className="w-8 h-8 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </span>
            )}
            <div>
              <h2 id="forgot-pw-title" className="font-display text-sm font-bold text-[#F8FAFC]">
                {step === 'email' && 'Forget Password'}
                {step === 'code' && (interfaceResetCode ? 'Reset Verification Code' : 'Email Verification')}
                {step === 'reset' && 'Reset Password'}
                {step === 'firebase_sent' && 'Email Sent via Firebase'}
                {step === 'done' && 'Password Updated'}
              </h2>
              <p className="font-brand text-[11px] text-[#94A3B8] tracking-wide">HJN GAME SHOP Security</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Minimal Progress Bar */}
        {step !== 'done' && step !== 'firebase_sent' && (
          <div className="px-6 pt-4">
            <div className="grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-1 rounded-full transition-all duration-300 ${
                    idx <= stepIndex ? 'bg-[#FACC15]' : 'bg-white/[0.1]'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        <div className="p-6">
          {/* STEP 1: Enter Registered Email + Personal Reset Code OR Email Link */}
          {step === 'email' && (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/40 border border-white/[0.1]">
                <button
                  type="button"
                  onClick={() => {
                    setResetMethod('email_reset');
                    setErrorMsg('');
                  }}
                  className={`py-2 px-2 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                    resetMethod === 'email_reset'
                      ? 'apple-glass-yellow text-[#06070A]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Instant Code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetMethod('personal_code');
                    setErrorMsg('');
                  }}
                  className={`py-2 px-2 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                    resetMethod === 'personal_code'
                      ? 'apple-glass-yellow text-[#06070A]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Admin Emergency Code
                </button>
              </div>

              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[#F8FAFC] tracking-tight">
                  Account Password ပြန်လည်ရယူရန်
                </h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  {resetMethod === 'personal_code'
                    ? 'Admin ထံမှ ရရှိထားသော အရေးပေါ် Password Reset Code (HJN-XXXX-XXXX) ဖြင့် Password အသစ် ပြောင်းလဲနိုင်ပါသည်။'
                    : 'သင်အကောင့်ဖွင့်ထားသော Gmail ထည့်သွင်းပြီးနောက် ဤ Interface ပေါ်တွင်ပင် ဂဏန်း ၆ လုံး Verification Code ထုတ်ယူ၍ Password ပြောင်းလဲနိုင်ပါသည်။'}
                </p>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="reset-email-input" className="block text-[11px] font-medium text-[#CBD5E1]">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-email-input"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.12] focus:border-[#FACC15] focus:bg-white/[0.06] text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none transition-all"
                    />
                  </div>
                </div>

                {resetMethod === 'personal_code' && (
                  <div className="space-y-1.5">
                    <label htmlFor="reset-personal-code" className="block text-[11px] font-medium text-[#CBD5E1]">
                      Personal Password Reset Code
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reset-personal-code"
                        type="text"
                        value={personalCode}
                        onChange={(e) => setPersonalCode(e.target.value.toUpperCase())}
                        placeholder="HJN-XXXX-XXXX"
                        className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.12] focus:border-[#FACC15] focus:bg-white/[0.06] text-sm font-mono uppercase tracking-wider text-[#FACC15] placeholder:text-[#64748B] focus:outline-none transition-all"
                      />
                    </div>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-xs text-red-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {resetMethod === 'personal_code' ? 'စစ်ဆေးနေပါသည်...' : 'Email ပို့နေပါသည်...'}
                    </span>
                  </>
                ) : (
                  <span>
                    {resetMethod === 'personal_code'
                      ? 'Emergency Code ဖြင့် ဆက်လုပ်မည်'
                      : 'Get 6-Digit Reset Code'}
                  </span>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: Enter 6-Digit Email Verification Code (sent via SMTP directly to user's Gmail) */}
          {step === 'code' && (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-bold text-[#F8FAFC] tracking-tight">
                  {interfaceResetCode ? '6-Digit Code ရရှိပါပြီ' : 'Gmail Inbox မှ Code ထည့်သွင်းပါ'}
                </h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  {interfaceResetCode ? (
                    <>
                      <span className="text-[#F8FAFC] font-medium">{maskedEmail || email}</span> အတွက် အောက်ပါ Code ကို ၁၀ မိနစ်အတွင်း ရိုက်ထည့်အတည်ပြုပါ။
                    </>
                  ) : (
                    <>
                      <span className="text-[#FACC15] font-semibold">HJN GAME SHOP</span> Sender Name ဖြင့်{' '}
                      <span className="text-[#F8FAFC] font-medium">{maskedEmail || email}</span> ထံသို့ ပေးပို့ထားသော ဂဏန်း ၆ လုံးကို ရိုက်ထည့်ပါ။
                    </>
                  )}
                </p>
              </div>

              {interfaceResetCode && (
                <div className="p-3.5 rounded-2xl bg-[#FACC15]/10 border border-[#FACC15]/40 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FACC15]/80">
                      Your Reset Code
                    </div>
                    <div className="font-mono text-2xl font-extrabold tracking-[0.22em] text-[#FACC15] tabular-nums">
                      {interfaceResetCode}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDigits(interfaceResetCode.split('').slice(0, 6));
                        setErrorMsg('');
                      }}
                      className="px-3 py-1.5 rounded-xl apple-glass-yellow text-[11px] font-extrabold text-[#06070A] cursor-pointer"
                    >
                      Fill Code
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(interfaceResetCode).catch(() => undefined);
                        setCopiedInterfaceCode(true);
                        window.setTimeout(() => setCopiedInterfaceCode(false), 1600);
                      }}
                      className="px-3 py-1 rounded-xl bg-white/[0.08] border border-white/[0.14] text-[10px] font-semibold text-[#F8FAFC] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedInterfaceCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedInterfaceCode ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-6 gap-2 py-1">
                {digits.map((d, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={d}
                    aria-label={`Verification digit ${idx + 1}`}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    className="h-12 text-center font-mono text-lg font-bold rounded-2xl bg-white/[0.04] border border-white/[0.14] focus:border-[#FACC15] focus:bg-white/[0.08] text-[#F8FAFC] focus:outline-none transition-all"
                  />
                ))}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-xs text-red-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>စစ်ဆေးနေပါသည်...</span>
                  </>
                ) : (
                  <span>Verify Code</span>
                )}
              </button>

              <div className="text-center">
                {resendSeconds > 0 ? (
                  <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
                    Resend available in {resendSeconds}s
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleRequestCode()}
                    className="text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer"
                  >
                    Code မရောက်သေးပါက ထပ်မံပို့ရန် (Resend)
                  </button>
                )}
              </div>
            </form>
          )}

          {/* STEP 2B: Firebase Auth Direct Email Delivery Confirmation */}
          {step === 'firebase_sent' && (
            <div className="py-2 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center">
                <Mail className="w-7 h-7 text-emerald-400" />
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-lg font-bold text-[#F8FAFC]">
                  Gmail Inbox သို့ ပို့ပြီးပါပြီ
                </h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  <span className="text-[#FACC15] font-semibold">HJN GAME SHOP</span> (Firebase Authentication) မှ Password Reset Email ကို{' '}
                  <span className="text-[#F8FAFC] font-medium">{maskedEmail || email}</span> ထံသို့ တိုက်ရိုက် ပေးပို့လိုက်ပါပြီ။ Gmail Inbox နှင့် Spam Folder ကို စစ်ဆေး၍ Link မှတစ်ဆင့် Password အသစ်ပြောင်းလဲနိုင်ပါသည်။
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3 rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
                >
                  နားလည်ပါပြီ (Done)
                </button>
                {resendSeconds > 0 ? (
                  <span className="text-[11px] text-[#64748B] font-mono tabular-nums pt-1">
                    Resend available in {resendSeconds}s
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleRequestCode()}
                    className="text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer py-1"
                  >
                    Email ထပ်မံပို့ရန် (Resend)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Password Reset Interface */}
          {step === 'reset' && (
            <form onSubmit={handleConfirmChange} className="space-y-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Code မှန်ကန်ကြောင်း အတည်ပြုပြီးပါပြီ</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F8FAFC] tracking-tight">
                  Password အသစ် သတ်မှတ်ပါ
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  အနည်းဆုံး စာလုံး ၆ လုံးပါဝင်သော Password အသစ်ကို ရိုက်ထည့်ပါ။
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="new-pw-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="new-pw-input"
                      type={showNewPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Password အသစ် ထည့်ပါ"
                      className="w-full pl-4 pr-11 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.12] focus:border-[#FACC15] text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#CBD5E1] cursor-pointer"
                    >
                      {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirm-pw-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirm-pw-input"
                      type={showConfirmPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Password အသစ် ထပ်မံထည့်ပါ"
                      className="w-full pl-4 pr-11 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.12] focus:border-[#FACC15] text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#CBD5E1] cursor-pointer"
                    >
                      {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-xs text-red-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>သိမ်းဆည်းနေပါသည်...</span>
                  </>
                ) : (
                  <span>Confirm Change</span>
                )}
              </button>
            </form>
          )}

          {/* STEP 4: Confirmation Screen */}
          {step === 'done' && (
            <div className="py-3 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-bold text-[#F8FAFC]">
                  Password ပြောင်းလဲမှု အောင်မြင်ပါသည်
                </h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  <span className="text-[#F8FAFC] font-medium">{email}</span> အတွက် Password အသစ်ကို လုံခြုံစွာ ပြောင်းလဲသိမ်းဆည်းပြီးပါပြီ။
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
