import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { SmartImage } from './SmartImage';

interface SocialAppArtworkProps {
  id: string;
  title: string;
  imageUrl?: string;
  className?: string;
}

interface SocialVisualMeta {
  bgClass: string;
  glowColor: string;
  badgeText?: string;
  renderMark: () => React.ReactNode;
}

const SOCIAL_ART_MAP: Record<string, SocialVisualMeta> = {
  'social-facebook': {
    bgClass: 'from-[#0D1A33] via-[#090D18] to-[#06070B]',
    glowColor: 'rgba(59, 130, 246, 0.34)',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[54%] h-[54%]" aria-hidden="true">
        <path
          d="M36.5 54V34.8h6.4l1-7.5h-7.4v-4.8c0-2.2.6-3.6 3.7-3.6h4V12.2c-.7-.1-3.1-.3-5.9-.3-5.8 0-9.8 3.6-9.8 10.1v5.3h-6.6v7.5h6.6V54h8Z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  'social-tiktok': {
    bgClass: 'from-[#161722] via-[#0A0B12] to-[#06070B]',
    glowColor: 'rgba(250, 204, 21, 0.24)',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[56%] h-[56%]" aria-hidden="true">
        <path
          d="M42.8 12c.9 4.5 3.6 7.8 8.2 8.7v6.6c-3 0-5.8-.9-8.2-2.5v13.8c0 7.7-5.8 13.4-13.5 13.4-7.1 0-12.8-5.4-12.8-12.6 0-7.5 6.2-13.1 13.8-12.5v6.8c-3.8-.5-7 2.2-7 5.8 0 3.3 2.7 5.9 6.1 5.9 3.6 0 6.5-2.6 6.5-6.7V12h6.9Z"
          fill="#22D3EE"
          transform="translate(-1.8 -1.2)"
        />
        <path
          d="M42.8 12c.9 4.5 3.6 7.8 8.2 8.7v6.6c-3 0-5.8-.9-8.2-2.5v13.8c0 7.7-5.8 13.4-13.5 13.4-7.1 0-12.8-5.4-12.8-12.6 0-7.5 6.2-13.1 13.8-12.5v6.8c-3.8-.5-7 2.2-7 5.8 0 3.3 2.7 5.9 6.1 5.9 3.6 0 6.5-2.6 6.5-6.7V12h6.9Z"
          fill="#FB7185"
          transform="translate(1.8 1.2)"
        />
        <path
          d="M42.8 12c.9 4.5 3.6 7.8 8.2 8.7v6.6c-3 0-5.8-.9-8.2-2.5v13.8c0 7.7-5.8 13.4-13.5 13.4-7.1 0-12.8-5.4-12.8-12.6 0-7.5 6.2-13.1 13.8-12.5v6.8c-3.8-.5-7 2.2-7 5.8 0 3.3 2.7 5.9 6.1 5.9 3.6 0 6.5-2.6 6.5-6.7V12h6.9Z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  'social-telegram': {
    bgClass: 'from-[#0D2234] via-[#080E16] to-[#06070B]',
    glowColor: 'rgba(56, 189, 248, 0.34)',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[58%] h-[58%]" aria-hidden="true">
        <circle cx="32" cy="32" r="24" fill="#229ED9" />
        <path
          d="M43.8 20.6 17.6 30.7c-1.8.7-1.8 1.7-.3 2.1l6.7 2.1 2.6 8c.3.9.2 1.3 1.2 1.3.8 0 1.1-.4 1.6-.8l3.2-3.1 6.7 4.9c1.2.7 2.1.3 2.4-1.1l4.3-20.5c.5-1.8-.7-2.6-2.6-2ZM25.8 34l14.7-9.3c.7-.4 1.3-.2.8.3L28.7 36.4l-.5 5.4-2.4-7.8Z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  'social-youtube': {
    bgClass: 'from-[#2A0E12] via-[#10090C] to-[#06070B]',
    glowColor: 'rgba(239, 68, 68, 0.3)',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[62%] h-[62%]" aria-hidden="true">
        <rect x="8" y="16" width="48" height="32" rx="10" fill="#EF4444" />
        <polygon points="27,24 42,32 27,40" fill="#FFFFFF" />
      </svg>
    ),
  },
  'social-instagram': {
    bgClass: 'from-[#2D1229] via-[#130C18] to-[#06070B]',
    glowColor: 'rgba(236, 72, 153, 0.3)',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[56%] h-[56%]" aria-hidden="true">
        <defs>
          <linearGradient id="ig-hjn-grad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FACC15" />
            <stop offset="48%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <rect x="10" y="10" width="44" height="44" rx="13" fill="url(#ig-hjn-grad)" />
        <rect x="16.5" y="16.5" width="31" height="31" rx="8.5" fill="none" stroke="#FFFFFF" strokeWidth="3.2" />
        <circle cx="32" cy="32" r="7.5" fill="none" stroke="#FFFFFF" strokeWidth="3.2" />
        <circle cx="41.5" cy="22.5" r="2.2" fill="#FFFFFF" />
      </svg>
    ),
  },
  'social-bigo-live': {
    bgClass: 'from-[#0C2629] via-[#091216] to-[#06070B]',
    glowColor: 'rgba(45, 212, 191, 0.3)',
    badgeText: 'LIVE',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[58%] h-[58%]" aria-hidden="true">
        <circle cx="32" cy="32" r="22" fill="#0EA5A4" fillOpacity="0.18" stroke="#2DD4BF" strokeWidth="2.5" />
        <polygon points="32,14 45,27 32,48 19,27" fill="#FEF08A" />
        <polygon points="32,14 45,27 32,30" fill="#FACC15" />
        <polygon points="32,14 19,27 32,30" fill="#FFFFFF" fillOpacity="0.88" />
        <polygon points="32,30 45,27 32,48" fill="#14B8A6" />
        <polygon points="32,30 19,27 32,48" fill="#2DD4BF" />
      </svg>
    ),
  },
  'social-outline-vpn': {
    bgClass: 'from-[#0E2620] via-[#091210] to-[#06070B]',
    glowColor: 'rgba(16, 185, 129, 0.32)',
    badgeText: 'VPN',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[56%] h-[56%]" aria-hidden="true">
        <rect x="10" y="10" width="44" height="44" rx="12" fill="#0F4C3A" />
        <path d="M32 18a14 14 0 0 0 0 28V18Z" fill="#34D399" />
        <path d="M32 18a14 14 0 0 1 0 28v-6.5a7.5 7.5 0 0 0 0-15V18Z" fill="#FFFFFF" />
      </svg>
    ),
  },
  'social-jump-jump-vpn': {
    bgClass: 'from-[#102038] via-[#0A101B] to-[#06070B]',
    glowColor: 'rgba(56, 189, 248, 0.32)',
    badgeText: 'VPN',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[56%] h-[56%]" aria-hidden="true">
        <defs>
          <linearGradient id="jj-hjn-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <rect x="10" y="10" width="44" height="44" rx="12" fill="#F8FAFC" />
        <path
          d="M36 18v18.5c0 4.8-3.8 8.5-9.2 8.5-3.4 0-5.8-1.4-6.8-3.5l5.4-3.3c.6.8 1.3 1.2 2.4 1.2 1.8 0 2.7-1.1 2.7-3.1V18h5.5Z"
          fill="url(#jj-hjn-grad)"
        />
        <circle cx="40.5" cy="21.5" r="3.5" fill="#FACC15" />
      </svg>
    ),
  },
  'social-capcut': {
    bgClass: 'from-[#1C1D24] via-[#0C0D12] to-[#06070B]',
    glowColor: 'rgba(250, 204, 21, 0.25)',
    badgeText: 'PRO',
    renderMark: () => (
      <svg viewBox="0 0 64 64" className="w-[58%] h-[58%]" aria-hidden="true">
        <path
          d="M14 21.5h28c2.6 0 4.6 1.5 5.4 3.7L18 39.5c-1.5.7-4 .1-4-1.8V21.5Z"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        <path
          d="M14 42.5h28c2.6 0 4.6-1.5 5.4-3.7L18 24.5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="m47 20 7 4.2m-7 19.6 7-4.2" stroke="#FACC15" strokeWidth="4" strokeLinecap="round" />
      </svg>
    ),
  },
};

export const SocialAppArtwork: React.FC<SocialAppArtworkProps> = ({
  id,
  title,
  imageUrl,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <SmartImage
        src={imageUrl}
        alt={title}
        onAllFailed={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  const meta = SOCIAL_ART_MAP[id];

  if (!meta) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#16181F] to-[#08090D] flex flex-col items-center justify-center gap-1.5 p-3 text-center ${className}`}
      >
        <Sparkles className="w-7 h-7 text-[#FACC15]" />
        <span className="text-[11px] font-semibold text-[#E2E8F0] truncate max-w-full">
          {title}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-gradient-to-br ${meta.bgClass} flex items-center justify-center ${className}`}
      aria-label={title}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${meta.glowColor} 0%, transparent 66%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(135deg, rgba(250,204,21,0.5) 0%, transparent 38%, transparent 62%, rgba(255,255,255,0.35) 100%)',
        }}
      />

      <div className="relative z-10 w-full h-full flex items-center justify-center">
        {meta.renderMark()}
      </div>

      {meta.badgeText && (
        <span className="absolute bottom-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-md bg-black/70 border border-yellow-400/40 font-mono text-[8px] font-extrabold tracking-wider text-[#FACC15]">
          {meta.badgeText}
        </span>
      )}
    </div>
  );
};
