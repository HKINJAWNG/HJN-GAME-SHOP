import React, { useEffect, useRef, useState } from 'react';
import {
  MessageCircle,
  X,
  ImagePlus,
  Send,
  Loader2,
  Power,
  ArrowLeft,
  Bot,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { ADMIN_CHAT_AVATAR_PATH } from '../../data/shopData';
import type {
  AdminChatPresence,
  ChatMessageRecord,
  ChatThreadRecord,
} from '../../types/shop';
import {
  markChatThreadRead,
  sendChatMessage,
  setAdminChatPresence,
  subscribeAdminChatPresence,
  subscribeAllChatThreads,
  subscribeUserChatMessages,
  uploadChatImageToServer,
} from '../../services/guideAndChatService';
import { compressImageFileToDataUrl } from '../../utils/imageCompress';

interface AdminChatDrawerProps {
  adminEmail: string;
  adminDisplayName: string;
}

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const AdminChatDrawer: React.FC<AdminChatDrawerProps> = ({
  adminEmail,
  adminDisplayName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [presence, setPresence] = useState<AdminChatPresence>({ online: false });
  const [togglingPresence, setTogglingPresence] = useState(false);
  const [threads, setThreads] = useState<ChatThreadRecord[]>([]);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubPresence = subscribeAdminChatPresence(setPresence);
    const unsubThreads = subscribeAllChatThreads(setThreads);
    return () => {
      unsubPresence();
      unsubThreads();
    };
  }, []);

  useEffect(() => {
    if (!selectedUid) {
      setMessages([]);
      return;
    }
    const unsubMessages = subscribeUserChatMessages(selectedUid, setMessages);
    void markChatThreadRead(selectedUid, 'admin');
    return () => unsubMessages();
  }, [selectedUid]);

  useEffect(() => {
    if (isOpen && selectedUid) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, selectedUid, messages.length]);

  const totalUnread = threads.reduce((acc, t) => acc + (t.unreadForAdmin || 0), 0);
  const activeThread = threads.find((t) => t.uid === selectedUid) || null;

  const filteredThreads = threads.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.userName.toLowerCase().includes(q) ||
      t.accountId.toLowerCase().includes(q) ||
      t.uid.toLowerCase().includes(q) ||
      t.lastMessageText.toLowerCase().includes(q)
    );
  });

  const handleTogglePresence = async () => {
    setTogglingPresence(true);
    setErrorMsg(null);
    try {
      await setAdminChatPresence(!presence.online, adminEmail);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status ပြောင်း၍ မရပါ။');
    } finally {
      setTogglingPresence(false);
    }
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('PNG / JPG / WEBP ပုံဖိုင်ကိုသာ ရွေးပါ။');
      return;
    }
    setUploadingImage(true);
    setErrorMsg(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 1080,
        maxHeight: 1080,
        quality: 0.82,
      });
      const url = await uploadChatImageToServer(compressed);
      setSelectedImageUrl(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ပုံတင်၍ မရပါ။');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || sending) return;
    const text = draft.trim();
    const imgUrl = selectedImageUrl || '';
    if (!text && !imgUrl) return;

    setSending(true);
    setErrorMsg(null);
    setDraft('');
    setSelectedImageUrl(null);
    try {
      await sendChatMessage({
        threadUid: activeThread.uid,
        accountId: activeThread.accountId,
        userName: activeThread.userName,
        senderRole: 'admin',
        senderName: adminDisplayName || 'HJN Admin',
        text,
        imageUrl: imgUrl || undefined,
        threadExists: true,
      });
      await markChatThreadRead(activeThread.uid, 'admin');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'စာပို့၍ မရပါ။');
      setDraft(text);
      if (imgUrl) setSelectedImageUrl(imgUrl);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Floating Rounded Admin Chat Button (Mounted on every /admin screen, NOT a module tab) */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Admin Chat ဖွင့်မည်"
        className="apple-press fixed bottom-5 right-4 sm:right-6 z-40 inline-flex items-center gap-2 pl-2.5 pr-4 py-2 rounded-full apple-glass-yellow text-[#06070A] font-extrabold text-xs sm:text-sm shadow-[0_10px_32px_rgba(250,204,21,0.35)] border border-yellow-200/60 hover:brightness-105 cursor-pointer"
      >
        <span className="relative w-7 h-7 rounded-full overflow-hidden border border-black/25 bg-black shrink-0">
          <img
            src={ADMIN_CHAT_AVATAR_PATH}
            alt="Admin Chat"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <span
            className={`absolute bottom-0 right-0 w-2 h-2 rounded-full ring-1 ring-black ${
              presence.online ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
        </span>
        <MessageCircle className="w-4 h-4 shrink-0" />
        <span>Admin Chat</span>
        {totalUnread > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-[#06070A] text-[#FACC15] font-mono text-[10px] font-bold tabular-nums">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </button>

      {/* Full Real-Time Admin Chat Console Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Admin Live Chat Console"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="w-full max-w-5xl h-[90dvh] sm:h-[82dvh] rounded-[26px] apple-glass-surface border border-white/[0.16] shadow-2xl overflow-hidden flex flex-col">
            {/* Top Bar: Profile + Online/Offline Presence Toggle */}
            <div className="px-4 py-3 border-b border-white/[0.1] bg-[#0B0C12] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-10 h-10 rounded-full overflow-hidden border border-yellow-400/50 bg-black shrink-0">
                  <img
                    src={ADMIN_CHAT_AVATAR_PATH}
                    alt="HJN Admin"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span
                    className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-[#0B0C12] ${
                      presence.online ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="font-brand text-sm font-extrabold text-[#F8FAFC] truncate">
                    HJN GAME SHOP ADMIN CHAT
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    Customer Conversations · {threads.length} Threads · {totalUnread} Unread
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={togglingPresence}
                  onClick={() => void handleTogglePresence()}
                  className={`apple-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                    presence.online
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-amber-500/20 border-amber-400/50 text-amber-200 hover:bg-amber-500/30'
                  }`}
                >
                  {togglingPresence ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Power className="w-3.5 h-3.5" />
                  )}
                  <span>{presence.online ? 'Online - Admin' : 'Offline - AI'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="ပိတ်မည်"
                  className="w-9 h-9 rounded-full apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] flex items-center justify-center text-[#CBD5E1] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="px-4 py-2 bg-rose-500/15 border-b border-rose-400/30 text-xs text-rose-200 flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Split Workspace: Conversation List + Thread */}
            <div className="flex-1 min-h-0 flex">
              {/* Left Thread List */}
              <div
                className={`${
                  selectedUid ? 'hidden md:flex' : 'flex'
                } w-full md:w-80 flex-col border-r border-white/[0.1] bg-[#090A0F]/80 min-h-0`}
              >
                <div className="p-3 border-b border-white/[0.08]">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Name သို့မဟုတ် User ID ရှာရန်..."
                      className="w-full h-9 pl-8 pr-3 rounded-xl bg-white/[0.05] border border-white/[0.1] focus:border-[#FACC15] focus:outline-none text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
                  {filteredThreads.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#94A3B8]">
                      Customer Chat မရှိသေးပါ။
                    </div>
                  ) : (
                    filteredThreads.map((t) => {
                      const active = t.uid === selectedUid;
                      return (
                        <button
                          key={t.uid}
                          type="button"
                          onClick={() => {
                            setSelectedUid(t.uid);
                            if (t.unreadForAdmin > 0) {
                              void markChatThreadRead(t.uid, 'admin');
                            }
                          }}
                          className={`w-full px-3.5 py-3 text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                            active
                              ? 'bg-yellow-400/12 border-l-2 border-[#FACC15]'
                              : 'hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="w-9 h-9 rounded-full apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center text-xs font-bold text-[#FACC15] shrink-0">
                            {t.userName.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#F8FAFC] truncate">
                                {t.userName}
                              </span>
                              <span className="text-[10px] text-[#64748B] shrink-0 tabular-nums">
                                {formatShortTime(t.updatedAt)}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-[#FACC15]/85 truncate">
                              ID: {t.accountId}
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <span className="text-[11px] text-[#94A3B8] truncate">
                                {t.lastMessageText || '—'}
                              </span>
                              {t.unreadForAdmin > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full apple-glass-yellow text-[#06070A] font-mono text-[10px] font-bold shrink-0">
                                  {t.unreadForAdmin}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Active Thread */}
              <div
                className={`${
                  selectedUid ? 'flex' : 'hidden md:flex'
                } flex-1 flex-col min-w-0 min-h-0 bg-[#07080C]/70`}
              >
                {activeThread ? (
                  <>
                    {/* Thread Header */}
                    <div className="px-4 py-3 border-b border-white/[0.08] bg-[#0B0C12]/70 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedUid(null)}
                        aria-label="Conversations"
                        className="md:hidden w-8 h-8 rounded-full apple-glass-panel border border-white/[0.14] flex items-center justify-center text-[#CBD5E1] cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#F8FAFC] truncate">
                          {activeThread.userName}
                        </div>
                        <div className="text-[11px] font-mono text-[#FACC15]/90 truncate">
                          User ID: {activeThread.accountId} · UID: {activeThread.uid.slice(0, 10)}...
                        </div>
                      </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                      {messages.map((msg) => {
                        if (msg.senderRole === 'system') {
                          return (
                            <div key={msg.id} className="flex justify-center">
                              <div className="px-3 py-1 rounded-full bg-amber-500/12 border border-amber-400/25 text-[11px] text-amber-200 text-center max-w-[90%]">
                                {msg.text}
                              </div>
                            </div>
                          );
                        }

                        const isFromCustomer = msg.senderRole === 'user';
                        const isAi = msg.senderRole === 'ai';

                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isFromCustomer ? 'justify-start' : 'justify-end'}`}
                          >
                            <div
                              className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 space-y-1.5 ${
                                isFromCustomer
                                  ? 'apple-glass-panel border border-white/[0.14] text-[#F8FAFC] rounded-bl-sm'
                                  : isAi
                                  ? 'bg-[#171925] border border-amber-400/35 text-[#F8FAFC] rounded-br-sm'
                                  : 'apple-glass-yellow text-[#06070A] rounded-br-sm'
                              }`}
                            >
                              <div
                                className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                                  isFromCustomer
                                    ? 'text-[#FACC15]'
                                    : isAi
                                    ? 'text-amber-300'
                                    : 'text-[#06070A]/75'
                                }`}
                              >
                                {isAi ? (
                                  <>
                                    <Bot className="w-3 h-3" />
                                    <span>AI Auto Reply</span>
                                  </>
                                ) : isFromCustomer ? (
                                  <span>{msg.senderName}</span>
                                ) : (
                                  <>
                                    <ShieldCheck className="w-3 h-3" />
                                    <span>{msg.senderName || 'Admin'}</span>
                                  </>
                                )}
                              </div>

                              {msg.imageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setLightboxUrl(msg.imageUrl || null)}
                                  className="block overflow-hidden rounded-xl border border-black/15 cursor-zoom-in"
                                >
                                  <img
                                    src={msg.imageUrl}
                                    alt="Attachment"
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
                                  isFromCustomer || isAi ? 'text-[#94A3B8]' : 'text-[#06070A]/65 text-right'
                                }`}
                              >
                                {formatShortTime(msg.createdAt)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={scrollEndRef} />
                    </div>

                    {selectedImageUrl && (
                      <div className="px-4 py-2 border-t border-white/[0.08] bg-[#0B0C12] flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-yellow-400/40 shrink-0">
                          <img
                            src={selectedImageUrl}
                            alt="Selected"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setSelectedImageUrl(null)}
                            className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                        <span className="text-xs text-[#CBD5E1]">ပို့ရန် ပုံရွေးထားပါသည်</span>
                      </div>
                    )}

                    {/* Admin Composer */}
                    <form
                      onSubmit={handleSend}
                      className="px-3 py-3 border-t border-white/[0.1] bg-[#0B0C12] flex items-center gap-2"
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
                        disabled={uploadingImage || sending}
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="ပုံထည့်မည်"
                        className="w-10 h-10 rounded-full apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] flex items-center justify-center text-[#CBD5E1] cursor-pointer shrink-0 disabled:opacity-45"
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
                        disabled={sending}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="Customer သို့ ပြန်စာရိုက်ပါ..."
                        className="flex-1 min-w-0 h-10 px-4 rounded-full bg-white/[0.06] border border-white/[0.14] focus:border-[#FACC15] focus:outline-none text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B]"
                      />

                      <button
                        type="submit"
                        disabled={sending || uploadingImage || (!draft.trim() && !selectedImageUrl)}
                        aria-label="ပို့မည်"
                        className="w-10 h-10 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-40"
                      >
                        {sending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-[#94A3B8] space-y-2">
                    <MessageCircle className="w-10 h-10 text-[#FACC15]/50" />
                    <div className="text-sm font-semibold text-[#F8FAFC]">
                      Conversation တစ်ခုကို ရွေးချယ်ပါ
                    </div>
                    <p className="text-xs max-w-xs">
                      Customer များ ပို့ထားသော စာနှင့် ပုံများကို ဤနေရာမှ Real-Time ပြန်ဖြေနိုင်ပါသည်။
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/92 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="fixed top-4 right-4 w-10 h-10 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Zoomed"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] object-contain rounded-2xl"
          />
        </div>
      )}
    </>
  );
};
