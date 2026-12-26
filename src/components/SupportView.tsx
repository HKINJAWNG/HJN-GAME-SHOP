import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  AlertCircle,
  Send,
  ExternalLink,
  Phone,
  MessageCircle,
  Globe,
  Share2,
  MessageSquareReply,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { getDefaultSupportChannels } from '../services/firestoreShopService';
import { SupportChannelConfig, SupportChannelIconType, SupportTicket } from '../types/shop';
import { playErrorSound, playNotificationSound } from '../utils/soundEffects';

interface SupportViewProps {
  prefillOrderId?: string;
  tickets: SupportTicket[];
  supportChannels?: SupportChannelConfig[];
  onBack: () => void;
  onCopySuccess?: (text: string) => void;
  onSubmitTicket: (
    orderId: string,
    category: string,
    contactInfo: string,
    message: string
  ) => Promise<SupportTicket | null> | SupportTicket | null;
}

export const SupportView: React.FC<SupportViewProps> = ({
  prefillOrderId,
  tickets,
  supportChannels,
  onBack,
  onCopySuccess,
  onSubmitTicket,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [orderId, setOrderId] = useState(prefillOrderId ?? '');
  const [category, setCategory] = useState('Item မရောက်ရှိသေးပါ');
  const [contactInfo, setContactInfo] = useState('');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicket | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (prefillOrderId) {
      setOrderId(prefillOrderId);
      setSubmittedTicket(null);
    }
  }, [prefillOrderId]);

  const handleCopyChannel = async (handle: string, id: string) => {
    try {
      await navigator.clipboard.writeText(handle);
      setCopiedId(id);
      onCopySuccess?.(`${handle} ကို Copy ယူပြီးပါပြီ`);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');
    setSubmittedTicket(null);

    if (contactInfo.trim().length < 4) {
      playErrorSound();
      setErrorMsg('ပြန်လည်ဆက်သွယ်ရန် ဖုန်းနံပါတ် သို့မဟုတ် Telegram Handle ကို ထည့်သွင်းပါ။');
      return;
    }

    if (message.trim().length < 6) {
      playErrorSound();
      setErrorMsg('အကူအညီလိုအပ်သည့် အကြောင်းအရာကို အနည်းငယ် ရေးသားပေးပါ။');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await onSubmitTicket(
        orderId.trim() || 'General Inquiry',
        category,
        contactInfo.trim(),
        message.trim()
      );
      if (created) {
        playNotificationSound();
        setSubmittedTicket(created);
        setMessage('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-5">
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="နောက်သို့"
          className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-[#06070A]" />
        </button>
        <div>
          <h1 className="font-display text-lg font-bold text-[#06070A]">
            24/7 Customer Support
          </h1>
          <p className="text-xs text-[#06070A]/80">
            Item မရောက်သေးပါက ၂၄ နာရီ ဆက်သွယ်မေးမြန်းနိုင်ပါသည်
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(supportChannels && supportChannels.length > 0
          ? supportChannels
          : getDefaultSupportChannels()
        )
          .filter((ch) => ch.visible !== false && ch.id !== 'telegram-bot')
          .map((channel) => {
            const iconType: SupportChannelIconType = channel.iconType || 'telegram';
            const icon =
              iconType === 'phone' ? (
                <Phone className="w-4 h-4 text-[#FACC15]" />
              ) : iconType === 'viber' || iconType === 'messenger' ? (
                <MessageCircle className="w-4 h-4 text-[#FACC15]" />
              ) : iconType === 'channel' || iconType === 'website' ? (
                <Globe className="w-4 h-4 text-[#FACC15]" />
              ) : iconType === 'facebook' ? (
                <Share2 className="w-4 h-4 text-[#FACC15]" />
              ) : (
                <Send className="w-4 h-4 text-[#FACC15]" />
              );

          return (
            <div
              key={channel.id}
              className="p-4 rounded-[22px] apple-glass-surface border border-white/[0.12] hover:border-[#FACC15]/55 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0">
                  {icon}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#F8FAFC] truncate">{channel.name}</div>
                  <div className="font-mono text-[11px] text-[#FACC15] truncate mt-0.5">
                    {channel.handle}
                  </div>
                  <div className="text-[10px] text-[#94A3B8] truncate mt-0.5">
                    {channel.availability}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {channel.url && (
                  <a
                    href={channel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${channel.name}`}
                    className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] flex items-center justify-center text-[#FACC15] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyChannel(channel.handle, channel.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full apple-glass-yellow text-[11px] font-extrabold text-[#06070A] shrink-0 cursor-pointer"
                >
                  {copiedId === channel.id ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>{channel.actionText || 'Copy'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleTicketSubmit}
        className="p-5 rounded-[22px] apple-glass-surface border border-white/[0.12] space-y-4"
      >
        <div>
          <h2 className="font-display text-base font-bold text-[#F8FAFC]">
            Order စစ်ဆေးရန်နှင့် အကူအညီတောင်းခံရန်
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Order ID နှင့် ဆက်သွယ်ရန်အချက်အလက် ပေးပို့ထားပါက Support Team မှ အမြန်ဆုံး ဖြေရှင်းပေးပါမည်။
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="sv-order-id" className="block text-xs text-[#CBD5E1] mb-1.5">
              Order ID (ရှိပါက)
            </label>
            <input
              id="sv-order-id"
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="ဥပမာ - #HJN-84921"
              className="w-full px-3.5 py-2.5 text-sm font-mono apple-glass-panel border border-white/[0.14] focus:border-[#FACC15] rounded-xl text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="sv-cat" className="block text-xs text-[#CBD5E1] mb-1.5">
              အကြောင်းအရာ
            </label>
            <select
              id="sv-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0D0F15] border border-white/[0.14] focus:border-[#FACC15] rounded-xl text-[#F8FAFC] focus:outline-none"
            >
              <option value="Item မရောက်ရှိသေးပါ">Item မရောက်ရှိသေးပါ</option>
              <option value="Wallet ငွေဖြည့်သွင်းမှု စစ်ဆေးလိုပါသည်">
                Wallet ငွေဖြည့်သွင်းမှု စစ်ဆေးလိုပါသည်
              </option>
              <option value="Game ID မှားယွင်းထည့်မိပါသည်">Game ID မှားယွင်းထည့်မိပါသည်</option>
              <option value="အခြား အကူအညီ">အခြား အကူအညီ</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="sv-contact" className="block text-xs text-[#CBD5E1] mb-1.5">
            ပြန်လည်ဆက်သွယ်ရန် (Telegram / Phone)
          </label>
          <input
            id="sv-contact"
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="ဥပမာ - @yourtelegram သို့မဟုတ် 09 766..."
            className="w-full px-3.5 py-2.5 text-sm apple-glass-panel border border-white/[0.14] focus:border-[#FACC15] rounded-xl text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="sv-msg" className="block text-xs text-[#CBD5E1] mb-1.5">
            အသေးစိတ် ရှင်းပြချက်
          </label>
          <textarea
            id="sv-msg"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="မိမိဝယ်ယူထားသော Game အမည်၊ Package နှင့် အခြေအနေကို ရေးသားပါ..."
            className="w-full px-3.5 py-2.5 text-sm apple-glass-panel border border-white/[0.14] focus:border-[#FACC15] rounded-xl text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
          />
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {submittedTicket && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-300 leading-relaxed">
            <Check className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
            <span>
              Ticket <strong className="font-mono">{submittedTicket.id}</strong> ကို
              လက်ခံရရှိပါပြီ။ HJN GAME SHOP Support Team မှ{' '}
              <strong>{submittedTicket.contactInfo}</strong> သို့ အမြန်ဆုံး ဆက်သွယ်ပေးပါမည်။
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#94A3B8]">
            {tickets.length > 0 ? `Ticket စုစုပေါင်း: ${tickets.length}` : '24/7 Support Team'}
          </span>
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#06070A] apple-glass-yellow hover:brightness-110 rounded-full transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            <span>{isSubmitting ? 'ပေးပို့နေသည်...' : 'Support သို့ ပေးပို့မည်'}</span>
          </button>
        </div>
      </form>

      {/* User Support Tickets & Official Admin Replies */}
      {tickets.length > 0 && (
        <section
          aria-label="My Support Tickets"
          className="rounded-[22px] apple-glass-surface border border-white/[0.12] overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#F8FAFC]">
              မိမိပေးပို့ထားသော Support Tickets ({tickets.length})
            </h2>
          </div>

          <div className="divide-y divide-white/[0.08]">
            {tickets.map((t) => {
              const status = t.status || (t.adminReply ? 'Replied' : 'Open');
              return (
                <div key={t.id} className="p-4 sm:p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-[#FACC15]">{t.id}</span>
                      {t.orderId && (
                        <span className="text-[11px] font-mono text-[#94A3B8]">
                          · {t.orderId}
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        status === 'Resolved'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                          : status === 'Replied'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-400/35'
                          : 'bg-yellow-500/15 text-[#FACC15] border-yellow-400/35'
                      }`}
                    >
                      {status === 'Resolved' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : status === 'Replied' ? (
                        <MessageSquareReply className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      <span>{status}</span>
                    </span>
                  </div>

                  <div className="text-xs font-semibold text-[#F8FAFC]">{t.category}</div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{t.message}</p>

                  {t.adminReply && (
                    <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-emerald-300">
                        <span className="inline-flex items-center gap-1">
                          <MessageSquareReply className="w-3 h-3" />
                          <span>Admin Official Reply</span>
                        </span>
                        {t.repliedAt && (
                          <span className="font-mono tabular-nums">
                            {new Date(t.repliedAt).toLocaleString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#F8FAFC] leading-relaxed">{t.adminReply}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
