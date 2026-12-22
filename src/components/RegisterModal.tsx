import React, { useEffect, useState } from 'react';
import {
  X,
  AlertCircle,
  UserPlus,
  Loader2,
  Gift,
  KeyRound,
  Mail,
  Lock,
  CheckCircle2,
  RefreshCw,
  Copy,
  ShieldCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  auth,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithGoogle,
  signOutFirebase,
} from '../firebase';
import {
  fetchUserProfileFromFirestore,
  linkReferralCodeInFirestore,
  registerOrUpdateUserProfileInFirestore,
} from '../services/firestoreShopService';
import { setPurchasePin } from '../services/authResetService';
import { PinPad } from './PinPad';
import { UserAccount } from '../types/shop';
import { playErrorSound, playNotificationSound, playTopUpSuccessSound } from '../utils/soundEffects';

interface RegisterModalProps {
  isOpen: boolean;
  firebaseUser: User | null;
  initialInviteCode?: string;
  onClose: () => void;
  onOpenForgotPassword?: () => void;
  onRegisterSuccess: (account: UserAccount, walletBalance: number) => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : '';
  if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
    return 'ဤ Gmail ဖြင့် Account ဖွင့်ပြီးသား ဖြစ်ပါသည်။ "အကောင့်ဝင်မည်" မှ ဝင်ရောက်ပါ။';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    msg.includes('invalid-credential')
  ) {
    return 'Gmail သို့မဟုတ် Password မှားယွင်းနေပါသည်။';
  }
  if (code === 'auth/weak-password' || msg.includes('weak-password')) {
    return 'Password သည် အနည်းဆုံး ၆ လုံး ရှိရပါမည်။';
  }
  if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
    return 'Gmail လိပ်စာ ပုံစံ မမှန်ကန်ပါ။';
  }
  if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
    return 'ကြိုးစားမှု များလွန်းသဖြင့် ခေတ္တစောင့်ပြီးမှ ထပ်မံကြိုးစားပါ။';
  }
  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'Email/Password အကောင့်ဖွင့်ခွင့်ကို Firebase Console → Authentication → Sign-in method တွင် ဖွင့်ပေးရန် လိုအပ်ပါသည်။ လက်ရှိတွင် အောက်ရှိ "Continue with Google" ဖြင့် တိုက်ရိုက် ဝင်ရောက်နိုင်ပါသည်။';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'အင်တာနက်ချိတ်ဆက်မှု အခက်အခဲရှိနေပါသည်။ Network/VPN စစ်ဆေးပြီး ထပ်မံကြိုးစားပါ။';
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    msg.includes('popup-closed-by-user') ||
    msg.includes('cancelled-popup-request')
  ) {
    return 'Google Login ဝင်းဒိုး ပိတ်သွားပါသည်။ ထပ်မံကြိုးစားပါ သို့မဟုတ် Gmail & Password ဖြင့် ဝင်ရောက်ပါ။';
  }
  if (
    code === 'auth/missing-initial-state' ||
    code === 'auth/unauthorized-domain' ||
    msg.includes('missing-initial-state') ||
    msg.includes('unauthorized-domain')
  ) {
    return 'Android App (WebView) တွင် Google Redirect Login ဖြင့် ပြန်လည်ဝင်ရောက်နေပါသည်။ ခေတ္တစောင့်ပါ သို့မဟုတ် Browser မှ ဖွင့်သုံးပါ။';
  }
  return 'Account ချိတ်ဆက်ရာတွင် အဆင်မပြေပါ။ ထပ်မံကြိုးစားပါ။';
}

function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function isInAppVerified(user: User | null): boolean {
  if (!user) return false;
  if (user.emailVerified) return true;
  if (user.providerData.some((p) => p.providerId === 'google.com')) return true;
  try {
    return window.localStorage.getItem(`hjn_inapp_verified_${user.uid}`) === '1';
  } catch {
    return false;
  }
}

function markInAppVerified(uid: string): void {
  try {
    window.localStorage.setItem(`hjn_inapp_verified_${uid}`, '1');
  } catch {
    // Ignore storage errors
  }
}

export const RegisterModal: React.FC<RegisterModalProps> = ({
  isOpen,
  firebaseUser,
  initialInviteCode = '',
  onClose,
  onOpenForgotPassword,
  onRegisterSuccess,
}) => {
  const [activeUser, setActiveUser] = useState<User | null>(firebaseUser);
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [pinStep, setPinStep] = useState<'create' | 'confirm'>('create');
  const [purchasePin, setPurchasePinVal] = useState('');
  const [confirmPurchasePin, setConfirmPurchasePinVal] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isCheckingVerify, setIsCheckingVerify] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [generatedCode, setGeneratedCode] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [inAppVerifiedUid, setInAppVerifiedUid] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActiveUser(firebaseUser);
      setName(firebaseUser?.displayName || '');
      if (initialInviteCode) {
        setInviteCode(initialInviteCode);
      }
      setPinStep('create');
      setPurchasePinVal('');
      setConfirmPurchasePinVal('');
      setErrorMsg('');
      setInfoMsg('');
    }
  }, [isOpen, firebaseUser, initialInviteCode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  const needsEmailVerification = Boolean(
    activeUser && inAppVerifiedUid !== activeUser.uid && !isInAppVerified(activeUser)
  );

  useEffect(() => {
    if (isOpen && needsEmailVerification && !generatedCode) {
      setGeneratedCode(generateSixDigitCode());
    }
  }, [isOpen, needsEmailVerification, generatedCode]);

  if (!isOpen) return null;

  const completeAfterVerifiedAuth = async (user: User) => {
    try {
      const existing = await fetchUserProfileFromFirestore(user.uid);
      if (existing) {
        playTopUpSuccessSound();
        onRegisterSuccess(existing.account, existing.walletBalance);
        return;
      }
      if (!name.trim() && user.displayName) {
        setName(user.displayName);
      }
    } catch {
      // Allow completing profile form if profile doc does not exist yet
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setIsLoadingAuth(true);
    try {
      const user = await signInWithGoogle();
      setActiveUser(user);
      await completeAfterVerifiedAuth(user);
    } catch (error) {
      if (error instanceof Error && error.message === 'REDIRECTING_TO_GOOGLE') {
        setInfoMsg('Google Account ရွေးချယ်ရန် Redirect လုပ်နေပါသည်။ ခေတ္တစောင့်ပါ...');
        return;
      }
      playErrorSound();
      setErrorMsg(mapFirebaseAuthError(error));
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      playErrorSound();
      setErrorMsg('Gmail လိပ်စာ မှန်ကန်စွာ ထည့်သွင်းပါ။');
      return;
    }
    if (passwordInput.length < 6) {
      playErrorSound();
      setErrorMsg('Password အနည်းဆုံး ၆ လုံး ထည့်သွင်းပါ။');
      return;
    }
    if (authTab === 'signup' && passwordInput !== confirmPasswordInput) {
      playErrorSound();
      setErrorMsg('Password နှင့် Confirm Password တူညီမှု မရှိပါ။');
      return;
    }

    setIsLoadingAuth(true);
    try {
      if (authTab === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, passwordInput);
        setActiveUser(cred.user);
        const code = generateSixDigitCode();
        setGeneratedCode(code);
        setCodeInput('');
        setResendCooldown(20);
        setInfoMsg(
          'In-App Verification Code ထုတ်ပေးပြီးပါပြီ။ အောက်ပါ ဂဏန်း ၆ လုံးကို ရိုက်ထည့် (သို့မဟုတ် Copy & Fill) ၍ အတည်ပြုပါ။'
        );
        // Optional non-blocking Firebase email verification attempt
        void sendEmailVerification(cred.user).catch(() => undefined);
        playNotificationSound();
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, passwordInput);
        setActiveUser(cred.user);
        markInAppVerified(cred.user.uid);
        setInAppVerifiedUid(cred.user.uid);
        await cred.user.getIdToken(true);
        await completeAfterVerifiedAuth(cred.user);
      }
    } catch (error) {
      playErrorSound();
      setErrorMsg(mapFirebaseAuthError(error));
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleVerifyInAppCode = async () => {
    if (!activeUser) return;
    setErrorMsg('');
    const cleanInput = codeInput.replace(/\D/g, '').trim();
    if (!generatedCode || cleanInput !== generatedCode) {
      playErrorSound();
      setErrorMsg('In-App Verification Code ဂဏန်း ၆ လုံး မှန်ကန်စွာ ထည့်သွင်းပါ။');
      return;
    }
    setIsCheckingVerify(true);
    try {
      markInAppVerified(activeUser.uid);
      setInAppVerifiedUid(activeUser.uid);
      await activeUser.getIdToken(true).catch(() => undefined);
      setInfoMsg('');
      playTopUpSuccessSound();
      await completeAfterVerifiedAuth(activeUser);
    } finally {
      setIsCheckingVerify(false);
    }
  };

  const handleRegenerateInAppCode = () => {
    if (!activeUser || resendCooldown > 0) return;
    setErrorMsg('');
    const nextCode = generateSixDigitCode();
    setGeneratedCode(nextCode);
    setCodeInput('');
    setResendCooldown(20);
    playNotificationSound();
    setInfoMsg('In-App Verification Code အသစ် ထုတ်ပေးပြီးပါပြီ။');
  };

  const handleSwitchEmailAccount = async () => {
    await signOutFirebase().catch(() => undefined);
    setActiveUser(null);
    setGeneratedCode('');
    setCodeInput('');
    setInAppVerifiedUid('');
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!activeUser) {
      playErrorSound();
      setErrorMsg('ပထမဦးစွာ Account ဖြင့် ဝင်ရောက်ပေးပါ။');
      return;
    }

    const verifiedNow = Boolean(inAppVerifiedUid === activeUser.uid || isInAppVerified(activeUser));
    if (!verifiedNow) {
      playErrorSound();
      setErrorMsg('In-App Verification Code အရင်အတည်ပြုပေးပါ။');
      return;
    }

    if (name.trim().length < 2) {
      playErrorSound();
      setErrorMsg('အမည် (Gamer Name) ကို ထည့်သွင်းပေးပါ။');
      return;
    }
    if (phone.trim().length < 5) {
      playErrorSound();
      setErrorMsg('ဖုန်းနံပါတ် သို့မဟုတ် Telegram Handle ကို မှန်ကန်စွာ ထည့်သွင်းပါ။');
      return;
    }
    if (!/^\d{6}$/.test(purchasePin) || purchasePin !== confirmPurchasePin) {
      playErrorSound();
      setPinShakeKey((k) => k + 1);
      setErrorMsg('ပစ္စည်းဝယ်ယူရန် ဂဏန်း ၆ လုံး Purchase PIN ကို နှစ်ကြိမ် တူညီအောင် သတ်မှတ်ပေးပါ။');
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await registerOrUpdateUserProfileInFirestore(
        activeUser,
        name.trim(),
        phone.trim()
      );
      if (inviteCode.trim().length >= 4) {
        await linkReferralCodeInFirestore(activeUser.uid, name.trim(), inviteCode.trim());
      }
      await setPurchasePin({
        pin: purchasePin,
        confirmPin: confirmPurchasePin,
      });
      playTopUpSuccessSound();
      onRegisterSuccess(res.account, res.walletBalance);
    } catch (err) {
      playErrorSound();
      const rawMsg = err instanceof Error ? err.message : '';
      if (/Missing or insufficient permissions|permission-denied/i.test(rawMsg)) {
        setErrorMsg(
          'Account သိမ်းဆည်းခွင့် မရရှိသေးပါ။ ခေတ္တစောင့်ပြီး ပြန်လည်နှိပ်ကြည့်ပါ (သို့မဟုတ် Google ဖြင့် ဝင်ရောက်ကြည့်ပါ)။'
        );
      } else {
        setErrorMsg(
          rawMsg && !rawMsg.trim().startsWith('{')
            ? rawMsg
            : 'Account အချက်အလက် သိမ်းဆည်းရာတွင် အမှားအယွင်းရှိနေပါသည်။'
        );
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050609]/65 backdrop-blur-xl overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[400px] my-auto space-y-3.5">
        {/* Main Transparent Frosted Glass Card */}
        <div className="relative rounded-[28px] apple-glass-surface border border-white/[0.18] p-6 sm:p-7 shadow-[0_28px_72px_rgba(0,0,0,0.65)] max-h-[82vh] overflow-y-auto">
          <button
            type="button"
            onClick={onClose}
            aria-label="ပိတ်မည်"
            className="absolute top-4 right-4 w-8 h-8 rounded-full apple-glass-panel border border-white/[0.16] hover:border-[#FACC15]/70 flex items-center justify-center text-[#CBD5E1] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {!activeUser ? (
            <div className="space-y-5">
              <div className="text-center space-y-2 pt-1">
                <h2
                  id="register-modal-title"
                  className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#F8FAFC]"
                >
                  {authTab === 'signin' ? 'Login Account' : 'Create Account'}
                </h2>
                <p className="font-sans text-[12.5px] text-[#CBD5E1] leading-relaxed px-1">
                  {authTab === 'signin'
                    ? 'အကောင့်ဝင်ပြီးမှသာ ဝယ်ယူမှုများ ပြုလုပ်နိုင်မှာ ဖြစ်ပါတယ် အကောင့်မရှိသေးပါက Register ကိုနှိပ်ပြီး အကောင့်သစ်ဖွင့်ပါ'
                    : 'HJN GAME SHOP အကောင့်သစ် ဖွင့်လှစ်ပြီး ၂၄ နာရီ Self-Service စနစ်ဖြင့် အမြန်ဝယ်ယူလိုက်ပါ'}
                </p>
              </div>

              <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block font-sans text-xs font-bold text-[#F8FAFC]"
                  >
                    Gmail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="Enter your Gmail"
                      className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/[0.08] border border-white/[0.15] focus:border-[#FACC15] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none backdrop-blur-md transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block font-sans text-xs font-bold text-[#F8FAFC]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Enter password"
                      className="w-full pl-10 pr-11 py-3 rounded-2xl bg-white/[0.08] border border-white/[0.15] focus:border-[#FACC15] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none backdrop-blur-md transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-[#FACC15] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authTab === 'signup' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-confirm-password"
                      className="block font-sans text-xs font-bold text-[#F8FAFC]"
                    >
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        placeholder="Confirm password"
                        className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/[0.08] border border-white/[0.15] focus:border-[#FACC15] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none backdrop-blur-md transition-colors"
                      />
                    </div>
                  </div>
                )}

                {authTab === 'signin' && onOpenForgotPassword && (
                  <div className="flex justify-end pt-0.5">
                    <button
                      type="button"
                      onClick={onOpenForgotPassword}
                      className="font-sans text-xs font-bold text-[#FACC15] hover:underline cursor-pointer"
                    >
                      Password မေ့နေပါသလား
                    </button>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-2xl bg-red-500/14 border border-red-400/35 text-xs text-red-200 leading-relaxed"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="flex items-start gap-2 p-3 rounded-2xl bg-emerald-500/14 border border-emerald-400/35 text-xs text-emerald-200 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <div className="space-y-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={isLoadingAuth}
                    className="apple-press w-full py-3.5 px-4 rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {isLoadingAuth ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>ချိတ်ဆက်နေပါသည်...</span>
                      </>
                    ) : (
                      <span>{authTab === 'signup' ? 'Create Account' : 'Login'}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isLoadingAuth}
                    onClick={() => {
                      setAuthTab((prev) => (prev === 'signin' ? 'signup' : 'signin'));
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="apple-press w-full py-3.5 px-4 rounded-2xl apple-glass-panel border border-white/[0.18] hover:border-[#FACC15]/60 text-sm font-bold text-[#F8FAFC] transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>{authTab === 'signin' ? 'Register' : 'Back to Login'}</span>
                  </button>
                </div>
              </form>
            </div>
          ) : needsEmailVerification ? (
            <div className="space-y-4">
              <div className="text-center pt-1 pb-1 space-y-1">
                <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl apple-glass-yellow-tint border border-[#FACC15]/35 text-[#FACC15] mx-auto mb-1">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h2 id="register-modal-title" className="font-display text-xl font-extrabold text-[#F8FAFC]">
                  In-App Verification
                </h2>
                <p className="text-xs text-[#CBD5E1]">
                  Email စောင့်စရာမလိုဘဲ ဂဏန်း ၆ လုံးကုဒ်ဖြင့် အမြန်အတည်ပြုပါ
                </p>
              </div>
              <div className="p-4 rounded-2xl apple-glass-panel border border-[#FACC15]/35 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>In-App Verification Code (Email စောင့်စရာမလိုပါ)</span>
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  အကောင့် (<strong className="text-white">{activeUser.email}</strong>) ကို အမြန်အတည်ပြုရန် အောက်ပါ ဂဏန်း ၆ လုံးကုဒ်ကို ထည့်သွင်းပါ။
                </p>

                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-black/50 border border-yellow-400/35">
                  <span className="font-mono text-2xl font-extrabold tracking-[0.28em] text-[#FACC15] tabular-nums">
                    {generatedCode || '------'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!generatedCode) return;
                      setCodeInput(generatedCode);
                      void navigator.clipboard?.writeText(generatedCode).catch(() => undefined);
                      playNotificationSound();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg apple-glass-yellow text-[11px] font-extrabold text-[#06070A] cursor-pointer shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy &amp; Fill</span>
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="inapp-verify-code"
                    className="block text-[11px] font-semibold text-[#CBD5E1] mb-1"
                  >
                    Verification Code ၆ လုံး ထည့်ပါ
                  </label>
                  <input
                    id="inapp-verify-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setErrorMsg('');
                    }}
                    placeholder="000000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/[0.16] focus:border-[#FACC15] text-center font-mono text-lg font-bold tracking-[0.3em] text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              {infoMsg && (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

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
                type="button"
                disabled={isCheckingVerify || codeInput.length !== 6}
                onClick={() => void handleVerifyInAppCode()}
                className="w-full py-3 rounded-full apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isCheckingVerify ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>အတည်ပြုနေပါသည်...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Code အတည်ပြုပြီး ဆက်လုပ်မည်</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  disabled={resendCooldown > 0}
                  onClick={handleRegenerateInAppCode}
                  className="inline-flex items-center gap-1.5 text-[#FACC15] font-semibold hover:underline cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {resendCooldown > 0
                      ? `ကုဒ်အသစ် (${resendCooldown}s)`
                      : 'ကုဒ်အသစ် ထုတ်မည်'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSwitchEmailAccount()}
                  className="text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  Email ပြောင်းမည်
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleProfileSubmit} className="space-y-3.5">
              <div className="text-center pt-1 pb-1 space-y-1">
                <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl apple-glass-yellow-tint border border-[#FACC15]/35 text-[#FACC15] mx-auto mb-1">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h2 id="register-modal-title" className="font-display text-xl font-extrabold text-[#F8FAFC]">
                  Gamer Profile
                </h2>
              </div>
              <div className="p-3 rounded-2xl apple-glass-panel border border-emerald-400/30 text-xs flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">Verified Email</span>
                <span className="font-semibold text-emerald-400 truncate">
                  ✓ {activeUser.email}
                </span>
              </div>

              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  အမည် (Gamer Name)
                </label>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ဥပမာ - KR HJN"
                  className="w-full px-3.5 py-2.5 rounded-xl apple-glass-panel border border-white/[0.14] focus:border-[#FACC15] text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  ဖုန်းနံပါတ် သို့မဟုတ် Telegram
                </label>
                <input
                  id="reg-phone"
                  type="text"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="ဥပမာ - 09 766 000 000"
                  className="w-full px-3.5 py-2.5 rounded-xl apple-glass-panel border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-invite-code" className="flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1] mb-1">
                  <Gift className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Invite Code (Optional)</span>
                </label>
                <input
                  id="reg-invite-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="ဥပမာ - HJN-123456"
                  className="w-full px-3.5 py-2.5 rounded-xl apple-glass-panel border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono uppercase text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                />
              </div>

              {/* 6-Digit Purchase PIN Setup */}
              <div className="p-3.5 rounded-2xl bg-black/35 border border-[#FACC15]/25 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#FACC15]">
                    6-Digit Purchase PIN {pinStep === 'confirm' ? '(Confirm)' : '(Set New)'}
                  </span>
                  {pinStep === 'confirm' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPinStep('create');
                        setConfirmPurchasePinVal('');
                        setErrorMsg('');
                      }}
                      className="text-[11px] text-[#94A3B8] hover:text-white underline cursor-pointer"
                    >
                      ပြန်သတ်မှတ်မည်
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#CBD5E1] leading-snug">
                  ပစ္စည်းဝယ်တိုင်း နှိပ်ရမည့် လုံခြုံရေးဂဏန်း ၆ လုံး — <strong>Account Password နှင့် မတူပါ</strong>။
                  {pinStep === 'create'
                    ? ' ဂဏန်း ၆ လုံး ရွေးချယ်နှိပ်ပါ။'
                    : ' အတည်ပြုရန် တူညီသော ဂဏန်း ၆ လုံး ထပ်နှိပ်ပါ။'}
                </p>
                {pinStep === 'create' ? (
                  <PinPad
                    compact
                    showDigits
                    length={6}
                    value={purchasePin}
                    onChange={(val) => {
                      setPurchasePinVal(val);
                      setErrorMsg('');
                    }}
                    autoSubmit
                    onComplete={() => {
                      setPinStep('confirm');
                      setConfirmPurchasePinVal('');
                    }}
                    shakeKey={pinShakeKey}
                  />
                ) : (
                  <PinPad
                    compact
                    length={6}
                    value={confirmPurchasePin}
                    onChange={(val) => {
                      setConfirmPurchasePinVal(val);
                      setErrorMsg('');
                    }}
                    autoSubmit
                    onComplete={(val) => {
                      if (val !== purchasePin) {
                        playErrorSound();
                        setPinShakeKey((k) => k + 1);
                        setConfirmPurchasePinVal('');
                        setErrorMsg('Confirm PIN နှင့် မတူညီပါ။ ထပ်မံနှိပ်ပါ။');
                      }
                    }}
                    shakeKey={pinShakeKey}
                  />
                )}
                {purchasePin.length === 6 && confirmPurchasePin === purchasePin && (
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>6-Digit Purchase PIN အတည်ပြုပြီးပါပြီ</span>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-xs text-red-300 overflow-hidden"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <span className="min-w-0 break-words leading-relaxed">{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSavingProfile || purchasePin.length !== 6 || confirmPurchasePin !== purchasePin}
                className="w-full py-3 rounded-full apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
              >
                {isSavingProfile ? 'သိမ်းဆည်းနေပါသည်...' : 'Account အတည်ပြုမည်'}
              </button>
            </form>
          )}

          {activeUser && onOpenForgotPassword && (
            <div className="pt-3 mt-3 border-t border-white/[0.08] text-center">
              <button
                type="button"
                onClick={onOpenForgotPassword}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Password မေ့နေပါသလား?</span>
              </button>
            </div>
          )}
        </div>

        {/* Separate Crisp Google Sign-In Card (matching attached reference layout) */}
        {!activeUser && (
          <div className="rounded-[24px] bg-white/95 backdrop-blur-xl border border-white/60 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)] text-center space-y-3">
            <p className="font-sans text-[13px] font-bold text-[#0F172A]">
              Google အကောင့်ဖြင့် အကောင့်ဝင်ရန်
            </p>
            <button
              type="button"
              disabled={isLoadingAuth}
              onClick={() => void handleGoogleLogin()}
              className="apple-press w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F8FAFC] border border-slate-200 text-sm font-semibold text-[#1E293B] shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2.5 disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99-3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
