import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Megaphone,
  TrendingDown,
  TrendingUp,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { AppNotificationMessage, UpdateAnnouncement } from '../types/shop';
import { UPDATE_ANNOUNCEMENTS } from '../data/shopData';

interface NotificationsViewProps {
  messages: AppNotificationMessage[];
  pendingTxIds: string[];
  announcements?: UpdateAnnouncement[];
  onBack: () => void;
}

const PAGE_SIZE = 8;

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hours ago`;
  const days = Math.floor(hrs / 24);
  return `${days} days ago`;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  messages,
  pendingTxIds,
  announcements = UPDATE_ANNOUNCEMENTS,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'messages' | 'update'>('messages');
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(messages.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedMessages = messages.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const renderUpdateIcon = (type: UpdateAnnouncement['type']) => {
    if (type === 'promotion') return <Sparkles className="w-4 h-4 text-[#06070A]" />;
    if (type === 'price_down') return <TrendingDown className="w-4 h-4 text-[#06070A]" />;
    if (type === 'price_up') return <TrendingUp className="w-4 h-4 text-[#06070A]" />;
    return <Megaphone className="w-4 h-4 text-[#06070A]" />;
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16">
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.14] p-4 space-y-4">
        {/* Top Row: Back circle + Messages | Update Apple Segmented Pill */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="နောက်သို့"
            className="w-9 h-9 rounded-full apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] flex items-center justify-center text-[#FACC15] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 grid grid-cols-2 p-1 rounded-full apple-glass-panel border border-white/[0.14]">
            <button
              type="button"
              onClick={() => setActiveTab('messages')}
              className={`py-2 px-3 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'messages'
                  ? 'apple-glass-yellow text-[#06070A]'
                  : 'text-[#CBD5E1] hover:text-[#FACC15]'
              }`}
            >
              Messages
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('update')}
              className={`py-2 px-3 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'update'
                  ? 'apple-glass-yellow text-[#06070A]'
                  : 'text-[#CBD5E1] hover:text-[#FACC15]'
              }`}
            >
              Update
            </button>
          </div>
        </div>

        {/* Subtitle */}
        <div className="text-center text-xs font-semibold text-[#FACC15]">
          {activeTab === 'messages' ? 'Latest messages' : 'Latest updates and notifications'}
        </div>

        {/* Messages Tab */}
        {activeTab === 'messages' && (
          <>
            {pagedMessages.length === 0 ? (
              <div className="p-6 rounded-2xl apple-glass-panel border border-white/[0.1] text-center text-xs text-[#94A3B8]">
                Wallet ငွေဖြည့်မှတ်တမ်း နှင့် Game Order မှတ်တမ်း မရှိသေးပါ။
              </div>
            ) : (
              <div className="space-y-2.5">
                {pagedMessages.map((msg) => {
                  const isPending =
                    msg.kind === 'wallet_pending' &&
                    msg.relatedTxId &&
                    pendingTxIds.includes(msg.relatedTxId);

                  return (
                    <div
                      key={msg.id}
                      className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] flex items-start gap-3"
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          msg.kind === 'wallet_pending'
                            ? 'apple-glass-yellow-tint border border-yellow-400/40 text-[#FACC15]'
                            : 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400'
                        }`}
                      >
                        {msg.kind === 'wallet_pending' ? (
                          <Clock className="w-4 h-4" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <p className="text-xs sm:text-[13px] text-[#F8FAFC] leading-relaxed">
                          {msg.text}
                        </p>
                        {msg.metaText && (
                          <div className="font-mono text-[11px] font-semibold text-[#FACC15]">
                            {msg.metaText}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                          <span className="text-[11px] text-[#94A3B8]">
                            {formatRelativeTime(msg.createdAt)}
                          </span>

                          {isPending && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full apple-glass-yellow-tint border border-yellow-400/35 text-[10px] font-semibold text-[#FACC15]">
                              <ShieldCheck className="w-3 h-3 shrink-0" />
                              <span>Admin စစ်ဆေးနေဆဲ (≤ 15 Mins)</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="pt-2 flex items-center justify-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg apple-glass-panel border border-white/[0.12] text-xs text-[#CBD5E1] disabled:opacity-40 cursor-pointer"
                >
                  ‹
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                      p === safePage
                        ? 'apple-glass-yellow text-[#06070A]'
                        : 'apple-glass-panel border border-white/[0.12] text-[#CBD5E1]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg apple-glass-panel border border-white/[0.12] text-xs text-[#CBD5E1] disabled:opacity-40 cursor-pointer"
                >
                  ›
                </button>
              </div>
            )}
          </>
        )}

        {/* Update Tab */}
        {activeTab === 'update' && (
          <div className="space-y-2.5">
            {announcements.length === 0 ? (
              <div className="p-6 rounded-2xl apple-glass-panel border border-white/[0.1] text-center text-xs text-[#94A3B8]">
                Update notification မရှိသေးပါ
              </div>
            ) : (
              announcements.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-xl apple-glass-yellow flex items-center justify-center shrink-0 mt-0.5">
                    {renderUpdateIcon(item.type)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#FACC15]">
                        {item.typeLabel}
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">{item.dateLabel}</span>
                    </div>
                    <h3 className="font-display text-xs sm:text-sm font-bold text-[#F8FAFC]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{item.body}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
