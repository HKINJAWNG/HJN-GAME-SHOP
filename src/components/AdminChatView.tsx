import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ImagePlus,
  Send,
  Loader2,
  X,
  Bot,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ADMIN_CHAT_AVATAR_PATH } from '../data/shopData';
import type {
  AdminChatPresence,
  ChatMessageRecord,
  ChatThreadRecord,
  UserAccount,
} from '../types/shop';
import {
  markChatThreadRead,
  requestOfflineAiReply,
  sendChatMessage,
  subscribeUserChatMessages,
  subscribeUserChatThread,
  uploadChatImageToServer,
} from '../services/guideAndChatService';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import type { AppView } from './TopBar';

interface AdminChatViewProps {
  uid: string | null;
  account: UserAccount | null;
  presence: AdminChatPresence;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
}

const QUICK_CHIPS = [
  'Wallet ငွေဖြည့်နည်း သိချင်ပါတယ်',
  'Order မရောက်သေးလို့ စစ်ပေးပါဦး',
  'MLBB / PUBG ဈေးနှုန်းမေးချင်ပါတယ်',
] as const;

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const AdminChatView: React.FC<AdminChatViewProps> = ({
  uid,
  account,
  presence,
  onBack,
  onNavigate,
}) => {
  const [thread, setThread] = useState<ChatThreadRecord | null>(null);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sending, setSending] = useState(false);
  const [aiTyping, setAiTyping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const hasShownOfflineNoticeRef = useRef(false);

  const displayName = account?.name?.trim() || 'Customer';
  const accountId = account?.accountId?.trim() || (uid ? uid.slice(0, 8) : 'Guest');
  const isOnline = Boolean(presence.online);

  useEffect(() => {
    if (!uid) {
      setThread(null);
      setMessages([]);
      return;
    }

    const unsubThread = subscribeUserChatThread(uid, (t) => {
      setThread(t);
      if (t && t.unreadForUser > 0) {
        void markChatThreadRead(uid, 'user');
      }
    });
    const unsubMessages = subscribeUserChatMessages(uid, setMessages);

    return () => {
      unsubThread();
      unsubMessages();
    };
  }, [uid]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, aiTyping]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uid) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('ပုံဖိုင် (PNG / JPG / WEBP) ကိုသာ ရွေးချယ်ပေးပါ။');
      return;
    }
    setErrorMsg(null);
    setUploadingImage(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 1080,
        maxHeight: 1080,
        quality: 0.82,
      });
      const uploadedUrl = await uploadChatImageToServer(compressed);
      setSelectedImageUrl(uploadedUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ပုံ Upload တင်၍ မရပါ။');
    } finally {
      setUploadingImage(false);
    }
  };

  const submitMessage = async (rawText: string, overrideImageUrl?: string | null) => {
    if (!uid) return;
    const text = rawText.trim();
    const imgUrl = overrideImageUrl ?? selectedImageUrl ?? '';
    if (!text && !imgUrl) return;
    if (sending) return;

    setErrorMsg(null);
    setSending(true);
    setDraft('');
    setSelectedImageUrl(null);

    const threadExists = Boolean(thread);
    try {
      await sendChatMessage({
        threadUid: uid,
        accountId,
        userName: displayName,
        senderRole: 'user',
        senderName: displayName,
        text,
        imageUrl: imgUrl || undefined,
        threadExists,
      });

      if (!isOnline) {
        if (!hasShownOfflineNoticeRef.current) {
          hasShownOfflineNoticeRef.current = true;
          await sendChatMessage({
            threadUid: uid,
            accountId,
            userName: displayName,
            senderRole: 'system',
            senderName: 'HJN GAME SHOP',
            text: 'Admin ခေတ္တ Offline ဖြစ်နေပါတယ် — စာချန်ထားခဲ့လို့ရပါတယ်။ Admin Online ပြန်တက်သည်နှင့် တိုက်ရိုက်ပြန်ဖြေပေးပါမည်။',
            threadExists: true,
          }).catch(() => undefined);
        }

        setAiTyping(true);
        try {
          const replyText = await requestOfflineAiReply({
            message: text,
            userName: displayName,
            hasImage: Boolean(imgUrl),
            history: messages.slice(-6).map((m) => ({
              role: m.senderRole,
              text: m.text,
            })),
          });
          await sendChatMessage({
            threadUid: uid,
            accountId,
            userName: displayName,
            senderRole: 'ai',
            senderName: 'HJN AI Assistant',
            text: replyText,
            threadExists: true,
          });
        } catch (aiErr) {
          setErrorMsg(
            aiErr instanceof Error
              ? aiErr.message
              : 'AI အကူ ခေတ္တအဆင်မပြေပါ။ Admin မှ ပြန်လည်ဖြေကြားပေးပါမည်။'
          );
        } finally {
          setAiTyping(false);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'စာပို့၍ မရပါ။ ထပ်စမ်းပေးပါ။');
      setDraft(text);
      if (imgUrl) setSelectedImageUrl(imgUrl);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 pt-3 sm:pt-4 pb-28 lg:pb-10 flex flex-col min-h-[calc(100dvh-72px)]">
      {/* Chat Card Container */}
      <div className="flex-1 flex flex-col rounded-[26px] apple-glass-surface border border-white/[0.14] overflow-hidden shadow-2xl">
        {/* Sticky Chat Header with Admin Avatar + Live Online/Offline Badge */}
        <div className="px-4 py-3 border-b border-white/[0.1] bg-[#0B0C12]/90 backdrop-blur-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="နောက်သို့"
              className="w-8 h-8 rounded-full apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] flex items-center justify-center text-[#CBD5E1] hover:text-[#FACC15] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="relative w-10 h-10 rounded-full overflow-hidden border border-yellow-400/50 bg-black shrink-0">
              <img
                src={ADMIN_CHAT_AVATAR_PATH}
                alt="HJN GAME SHOP ADMIN"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-[#0B0C12] ${
                  isOnline ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="font-brand text-xs sm:text-sm font-extrabold text-[#F8FAFC] truncate">
                  HJN GAME SHOP ADMIN
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                    isOnline
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  <span>{isOnline ? 'Online - Admin' : 'Offline - AI'}</span>
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8] truncate">
                {isOnline
                  ? 'Admin Online ရှိနေပါသည် · တိုက်ရိုက်စကားပြောနိုင်ပါသည်'
                  : 'Offline · စာချန်ထားခဲ့လို့ရပါတယ် (AI အကူဖြေပေးမည်)'}
              </p>
            </div>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-4 space-y-3.5 bg-[#07080C]/65 max-h-[62dvh] sm:max-h-[58dvh]">
          {/* Personalized Welcome Bubble */}
          <div className="flex items-start gap-2.5 max-w-[90%]">
            <img
              src={ADMIN_CHAT_AVATAR_PATH}
              alt="Admin"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border border-yellow-400/40 shrink-0 mt-0.5"
            />
            <div className="rounded-2xl rounded-tl-sm px-3.5 py-2.5 apple-glass-panel border border-white/[0.1] space-y-2">
              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#FACC15]">
                <ShieldCheck className="w-3 h-3" />
                <span>HJN GAME SHOP ADMIN</span>
              </div>
              <p className="text-xs sm:text-sm text-[#F8FAFC] leading-relaxed">
                မင်္ဂလာပါ <strong className="text-[#FACC15]">{displayName}</strong> ရေ။ HJN
                GAME SHOP Admin Chat မှ ကြိုဆိုပါတယ်။ သိလိုတာရှိရင် အောက်က မေးခွန်းလေးတွေ
                နှိပ်မေးနိုင်သလို စာနဲ့ပုံ ပို့ပြီးလည်း တိုက်ရိုက်မေးမြန်းနိုင်ပါတယ်။
              </p>

              {/* 3 Quick Question Chips */}
              {uid && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={sending}
                      onClick={() => void submitMessage(chip, null)}
                      className="apple-press px-2.5 py-1.5 rounded-full bg-yellow-400/12 hover:bg-yellow-400/22 border border-yellow-400/35 text-[11px] font-medium text-[#FEF08A] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {!uid && (
            <div className="p-4 rounded-2xl apple-glass-panel border border-yellow-400/35 text-center space-y-3 my-4">
              <UserCheck className="w-7 h-7 text-[#FACC15] mx-auto" />
              <p className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
                Admin နှင့် Real-Time စကားပြောရန်နှင့် ပုံပို့နိုင်ရန် Account Register / Sign-In
                အရင်ဝင်ရောက်ပေးပါ။
              </p>
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="apple-press px-5 py-2.5 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
              >
                Account Sign-In / Register သွားမည်
              </button>
            </div>
          )}

          {/* Thread Messages */}
          {messages.map((msg) => {
            if (msg.senderRole === 'system') {
              return (
                <div key={msg.id} className="flex justify-center">
                  <div className="px-3 py-1.5 rounded-full bg-amber-500/12 border border-amber-400/30 text-[11px] text-amber-200 text-center max-w-[92%]">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const isUser = msg.senderRole === 'user';
            const isAi = msg.senderRole === 'ai';

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <img
                    src={ADMIN_CHAT_AVATAR_PATH}
                    alt={isAi ? 'AI' : 'Admin'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-yellow-400/40 shrink-0"
                  />
                )}

                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 space-y-1.5 ${
                    isUser
                      ? 'apple-glass-yellow text-[#06070A] rounded-br-sm'
                      : isAi
                      ? 'bg-[#12141E] border border-yellow-400/30 text-[#F8FAFC] rounded-bl-sm'
                      : 'apple-glass-panel border border-emerald-400/30 text-[#F8FAFC] rounded-bl-sm'
                  }`}
                >
                  {!isUser && (
                    <div
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                        isAi ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {isAi ? (
                        <>
                          <Bot className="w-3 h-3" />
                          <span>AI အကူ · အလိုအလျောက် ဖြေထားတာပါ</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3 h-3" />
                          <span>{msg.senderName || 'HJN Admin'}</span>
                        </>
                      )}
                    </div>
                  )}

                  {msg.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(msg.imageUrl || null)}
                      className="block overflow-hidden rounded-xl border border-black/15 cursor-zoom-in"
                    >
                      <img
                        src={msg.imageUrl}
                        alt="Chat attachment"
                        referrerPolicy="no-referrer"
                        className="max-h-56 w-auto object-cover"
                      />
                    </button>
                  )}

                  {msg.text && (
                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>
                  )}

                  <div
                    className={`text-[10px] tabular-nums ${
                      isUser ? 'text-[#06070A]/65 text-right' : 'text-[#94A3B8]'
                    }`}
                  >
                    {formatTime(msg.createdAt)}
                  </div>
                </div>
              </div>
            );
          })}

          {aiTyping && (
            <div className="flex items-center gap-2 text-xs text-amber-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>AI အကူ ပြန်စာရေးနေပါသည်...</span>
            </div>
          )}

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-200 flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Selected Image Preview Strip */}
        {selectedImageUrl && (
          <div className="px-4 py-2 border-t border-white/[0.08] bg-[#0B0C12] flex items-center gap-3">
            <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-yellow-400/40 shrink-0">
              <img
                src={selectedImageUrl}
                alt="Selected upload"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedImageUrl(null)}
                aria-label="ပုံဖယ်မည်"
                className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <span className="text-xs text-[#CBD5E1]">ပို့ရန် ပုံရွေးချယ်ထားပါသည်</span>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitMessage(draft);
          }}
          className="px-3 py-3 border-t border-white/[0.1] bg-[#0B0C12]/95 flex items-center gap-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleImagePick}
            className="hidden"
          />
          <button
            type="button"
            disabled={!uid || uploadingImage || sending}
            onClick={() => fileInputRef.current?.click()}
            aria-label="ပုံထည့်မည်"
            className="apple-press w-10 h-10 rounded-full apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] flex items-center justify-center text-[#CBD5E1] hover:text-[#FACC15] shrink-0 cursor-pointer disabled:opacity-45"
          >
            {uploadingImage ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#FACC15]" />
            ) : (
              <ImagePlus className="w-4 h-4" />
            )}
          </button>

          <input
            type="text"
            value={draft}
            disabled={!uid || sending}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              uid
                ? isOnline
                  ? 'Admin ကို စာရိုက်ပို့ပါ...'
                  : 'စာချန်ထားခဲ့ပါ...'
                : 'Account ဝင်ပြီးမှ စာပို့နိုင်ပါသည်'
            }
            className="flex-1 min-w-0 h-10 px-4 rounded-full bg-white/[0.06] border border-white/[0.14] focus:border-[#FACC15] focus:outline-none text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B] disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={!uid || sending || uploadingImage || (!draft.trim() && !selectedImageUrl)}
            aria-label="ပို့မည်"
            className="apple-press w-10 h-10 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
      </div>

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/92 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="ပိတ်မည်"
            className="fixed top-4 right-4 w-10 h-10 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Zoomed attachment"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] object-contain rounded-2xl"
          />
        </div>
      )}
    </div>
  );
};
