import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { signInWithGoogle } from '../firebase';
import { deleteOwnAccountInFirestore } from '../services/firestoreShopService';
import { UserAccount } from '../types/shop';
import { playErrorSound, playNotificationSound } from '../utils/soundEffects';

interface LegalViewProps {
  onBack: () => void;
}

const PRIVACY_SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'We collect information you provide directly when using HJN GAME SHOP: Google account email, gamer display name, phone number or Telegram handle, and game account IDs (e.g., User ID, Zone ID, Player OpenID) needed to deliver digital game top-ups.',
  },
  {
    title: '2. How We Use Information',
    body: 'Your information is used strictly to process wallet top-ups, verify payment receipts, deliver digital game currency orders, show your order/wallet history, prevent fraud, and provide 24/7 customer support.',
  },
  {
    title: '3. Payment & Receipt Data',
    body: 'Payment screenshots uploaded for KBZ Pay, Wave Pay, AYA PAY, or UAB PAY transfers are stored securely and reviewed solely by authorized HJN GAME SHOP administrators for wallet balance verification.',
  },
  {
    title: '4. Sharing & Third Parties',
    body: 'We do not sell or rent your personal data. Only the required Game Player ID/Zone ID is used to fulfill top-ups, and data is stored on Google Cloud / Firebase infrastructure under strict access controls.',
  },
  {
    title: '5. Security & Price Integrity',
    body: 'All wallet deductions and order creations run with server-side catalog price checks and strict database access rules isolating private contact details from public gamer profiles.',
  },
  {
    title: '6. Cookies & Local Preferences',
    body: 'We use local browser storage solely to remember non-sensitive UI preferences (saved Game IDs, sound preference, and daily notice dismissal).',
  },
  {
    title: '7. Data Retention & Account Deletion',
    body: 'You may request or execute permanent account deletion anytime from Account -> Security -> Delete Account or via our Account Deletion page. Personal profile and private contact details are permanently removed.',
  },
  {
    title: '8. Policy Updates',
    body: 'We may update this Privacy Policy periodically as new games or security safeguards are added. Continued use of the platform constitutes acceptance of the latest revision.',
  },
  {
    title: '9. Contact Information',
    body: 'For privacy inquiries or data removal support, contact the HJN GAME SHOP Support Team via the official Support page or call 09 766 854 791.',
  },
];

const TERMS_SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body: 'By registering or purchasing digital game items on HJN GAME SHOP (hjngameshop.com), you agree to comply with these Terms & Conditions and all applicable store rules.',
  },
  {
    title: '2. Digital Goods & Delivery',
    body: 'All Diamonds, UC, Tokens, Bonds, Wild Cores, and Robux packages are digital goods delivered directly to the Game ID/Server provided during checkout.',
  },
  {
    title: '3. Account & Accurate Game ID',
    body: 'Customers are responsible for entering the correct Player ID, Zone ID, or Riot ID before confirming purchase. Orders delivered to an incorrect user-submitted ID cannot be reversed.',
  },
  {
    title: '4. Wallet Top-Ups & Verification',
    body: 'Wallet top-ups via KBZ Pay, Wave Pay, AYA PAY, and UAB PAY require genuine transfer screenshots. Requests submitted between 9:00 AM and 9:00 PM are verified within 15 minutes.',
  },
  {
    title: '5. Pricing & Anti-Tampering',
    body: 'All package prices are listed in Myanmar Kyat (MMK) and verified against authoritative server pricing before wallet deduction. Any attempt to tamper with client prices will be automatically rejected.',
  },
  {
    title: '6. Refund Policy',
    body: 'Because digital game top-ups are irreversible once credited to the game server, completed deliveries are non-refundable unless a verified technical fulfillment error occurred on our side.',
  },
  {
    title: '7. Invite & Earn Rewards',
    body: 'Referral rewards require genuine invited friends completing qualifying orders. Abuse, self-referrals, or automated account farming will void reward eligibility.',
  },
  {
    title: '8. Prohibited Conduct',
    body: 'Fraudulent receipts, unauthorized payment reversals, or attempts to exploit platform endpoints will result in immediate account suspension.',
  },
  {
    title: '9. Limitation of Liability',
    body: 'HJN GAME SHOP operates 24/7 self-service delivery and shall not be held liable for temporary third-party game publisher maintenance or publisher account bans unrelated to recharge.',
  },
  {
    title: '10. Governing Law & Support',
    body: 'These Terms are governed by the laws of Myanmar. Support inquiries can be submitted via the official Support page or 09 766 854 791.',
  },
];

export const PrivacyPolicyView: React.FC<LegalViewProps> = ({ onBack }) => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="နောက်သို့"
            className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#06070A]" />
          </button>
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#06070A]">Privacy Policy</h1>
            <p className="text-[11px] text-[#06070A]/80">HJN GAME SHOP · Effective December 2026</p>
          </div>
        </div>
        <ShieldCheck className="w-5 h-5 shrink-0" />
      </div>

      <div className="space-y-3">
        {PRIVACY_SECTIONS.map((sec) => (
          <section
            key={sec.title}
            className="p-4 rounded-[20px] apple-glass-surface border border-white/[0.12] space-y-1.5"
          >
            <h2 className="font-display text-xs sm:text-sm font-bold text-[#FACC15]">
              {sec.title}
            </h2>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
};

export const TermsView: React.FC<LegalViewProps> = ({ onBack }) => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="နောက်သို့"
            className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#06070A]" />
          </button>
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#06070A]">
              Terms &amp; Conditions
            </h1>
            <p className="text-[11px] text-[#06070A]/80">HJN GAME SHOP · Service Agreement</p>
          </div>
        </div>
        <FileText className="w-5 h-5 shrink-0" />
      </div>

      <div className="space-y-3">
        {TERMS_SECTIONS.map((sec) => (
          <section
            key={sec.title}
            className="p-4 rounded-[20px] apple-glass-surface border border-white/[0.12] space-y-1.5"
          >
            <h2 className="font-display text-xs sm:text-sm font-bold text-[#FACC15]">
              {sec.title}
            </h2>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
};

interface AccountDeletionViewProps {
  firebaseUser: User | null;
  account: UserAccount | null;
  onBack: () => void;
  onDeleted: () => void;
  onOpenRegister: () => void;
}

export const AccountDeletionView: React.FC<AccountDeletionViewProps> = ({
  firebaseUser,
  account,
  onBack,
  onDeleted,
  onOpenRegister,
}) => {
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [deletedDone, setDeletedDone] = useState(false);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!firebaseUser) {
      onOpenRegister();
      return;
    }

    if (confirmText.trim().toUpperCase() !== 'DELETE') {
      playErrorSound();
      setErrorMsg('အတည်ပြုရန် DELETE ဟု စာလုံးအကြီးဖြင့် ရိုက်ထည့်ပေးပါ။');
      return;
    }

    setIsDeleting(true);
    try {
      await deleteOwnAccountInFirestore(firebaseUser);
      playNotificationSound();
      setDeletedDone(true);
      onDeleted();
    } catch (err) {
      playErrorSound();
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('requires-recent-login')) {
        try {
          const freshUser = await signInWithGoogle();
          await deleteOwnAccountInFirestore(freshUser);
          playNotificationSound();
          setDeletedDone(true);
          onDeleted();
          return;
        } catch {
          setErrorMsg('Google Account ထပ်မံအတည်ပြုပြီးမှ ဖျက်သိမ်းနိုင်ပါမည်။');
        }
      } else {
        setErrorMsg('Account ဖျက်သိမ်းရာတွင် အမှားအယွင်း ရှိနေပါသည်။ ထပ်မံကြိုးစားပါ။');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
      <div className="rounded-[24px] p-4 sm:p-5 bg-red-500/15 border border-red-400/35 text-[#F8FAFC] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="နောက်သို့"
            className="w-8 h-8 rounded-full bg-white/[0.1] hover:bg-white/[0.2] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#F8FAFC]" />
          </button>
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#F8FAFC]">
              Account Deletion
            </h1>
            <p className="text-[11px] text-[#CBD5E1]">
              User Data Privacy · Self-Service Account Removal
            </p>
          </div>
        </div>
        <Trash2 className="w-5 h-5 text-red-400 shrink-0" />
      </div>

      {deletedDone ? (
        <div className="p-6 rounded-[24px] apple-glass-surface border border-emerald-400/35 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#F8FAFC]">
              Account ကို အပြီးတိုင် ဖျက်သိမ်းပြီးပါပြီ
            </h2>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              သင့် Profile အချက်အလက်များနှင့် ကိုယ်ရေးအချက်အလက်များကို HJN GAME SHOP မှ ဖယ်ရှားပြီးပါပြီ။
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-2.5 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
          >
            Home သို့ ပြန်သွားမည်
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-[22px] apple-glass-surface border border-white/[0.12] space-y-2.5 text-xs text-[#CBD5E1] leading-relaxed">
            <div className="flex items-center gap-2 text-red-300 font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Account ဖျက်သိမ်းခြင်းဆိုင်ရာ အချက်အလက်များ</span>
            </div>
            <ul className="space-y-1.5 list-disc pl-5 text-[#94A3B8]">
              <li>သင်၏ Profile (`users`), Private PII Email/Phone (`private/info`), Leaderboard နှင့် Referral မှတ်တမ်းများကို ချက်ချင်း ဖျက်သိမ်းပါမည်။</li>
              <li>ကျန်ရှိနေသော Wallet Balance နှင့် Reward Points များကို ပြန်လည်ရယူနိုင်မည် မဟုတ်ပါ။</li>
              <li>ငွေကြေးစာရင်းစစ်ဆေးမှုအတွက် လိုအပ်ပါက Support Page သို့မဟုတ် (`09 766 854 791`) သို့ ဆက်သွယ်နိုင်ပါသည်။</li>
            </ul>
          </div>

          {!firebaseUser ? (
            <div className="p-5 rounded-[22px] apple-glass-surface border border-white/[0.12] text-center space-y-3">
              <p className="text-xs text-[#CBD5E1]">
                သင့် Account ကို ကိုယ်တိုင်ဖျက်သိမ်းရန် ဦးစွာ Google Account ဖြင့် ဝင်ရောက်ပေးပါ။
              </p>
              <button
                type="button"
                onClick={onOpenRegister}
                className="px-5 py-2.5 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
              >
                Sign In to Delete Account
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleDeleteAccount}
              className="p-5 rounded-[22px] apple-glass-surface border border-red-400/30 space-y-4"
            >
              <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.1] text-xs flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">ဖျက်သိမ်းမည့် Account</span>
                <span className="font-semibold text-[#F8FAFC] truncate">
                  {account?.name || firebaseUser.displayName || 'Member'} ({firebaseUser.email})
                </span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="delete-confirm-input" className="block text-xs font-medium text-[#CBD5E1]">
                  အတည်ပြုရန် <span className="font-mono font-bold text-red-400">DELETE</span> ဟု ရိုက်ထည့်ပါ
                </label>
                <input
                  id="delete-confirm-input"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-red-400/35 focus:border-red-400 text-sm font-mono text-[#F8FAFC] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isDeleting}
                className="w-full py-3 rounded-2xl bg-red-500 hover:bg-red-600 text-sm font-extrabold text-white transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Account ဖျက်သိမ်းနေပါသည်...</span>
                  </>
                ) : (
                  <span>Delete My Account Permanently</span>
                )}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
