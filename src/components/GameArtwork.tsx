import React, { useEffect, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { GameSvgMotif } from '../types/shop';
import { SmartImage } from './SmartImage';

interface GameArtworkProps {
  title: string;
  imageUrl?: string;
  svgMotif?: GameSvgMotif;
  className?: string;
}

const MOTIF_STYLES: Record<
  GameSvgMotif,
  { code: string; subtitle: string; shape: 'diamond' | 'crown' | 'crosshair' | 'crest' }
> = {
  ff: { code: 'FF · SURVIVAL', subtitle: 'Diamonds & Booyah Pass', shape: 'diamond' },
  hok: { code: 'HOK · ARENA', subtitle: 'Mythic Tokens & Passes', shape: 'crown' },
  efootball: { code: 'EF · PITCH', subtitle: 'eFootball Coins & Epic', shape: 'crest' },
  roblox: { code: 'RBX · CODE', subtitle: 'Robux Digital Vouchers', shape: 'diamond' },
  steam: { code: 'STEAM · USD', subtitle: 'Global Wallet Codes', shape: 'crosshair' },
  arena: { code: 'AB · TACTICAL', subtitle: 'Bonds & Elite Cases', shape: 'crown' },
};

export const GameArtwork: React.FC<GameArtworkProps> = ({
  title,
  imageUrl,
  svgMotif,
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

  if (svgMotif) {
    const meta = MOTIF_STYLES[svgMotif];
    return (
      <div
        className={`relative w-full h-full overflow-hidden bg-gradient-to-br from-[#14161D] via-[#0B0C10] to-[#1D1807] flex items-center justify-center ${className}`}
        aria-label={title}
      >
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label={title}>
          <defs>
            <radialGradient id={`glow-${svgMotif}`} cx="50%" cy="46%" r="55%">
              <stop offset="0%" stopColor="#FACC15" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#06070A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`gold-${svgMotif}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="52%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#A16207" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill={`url(#glow-${svgMotif})`} />
          <g stroke="#FACC15" strokeOpacity="0.14" strokeWidth="1" fill="none">
            <path d="M40 260 L120 40 M360 40 L280 260" />
            <circle cx="200" cy="136" r="84" />
            <circle cx="200" cy="136" r="58" strokeDasharray="5 5" />
          </g>

          {meta.shape === 'diamond' && (
            <g>
              <polygon
                points="200,56 244,136 200,216 156,136"
                fill={`url(#gold-${svgMotif})`}
                opacity="0.92"
              />
              <polygon points="200,78 226,136 200,194 174,136" fill="#090A0E" opacity="0.65" />
              <circle cx="200" cy="136" r="8" fill="#FEF9C3" />
            </g>
          )}

          {meta.shape === 'crown' && (
            <g>
              <path
                d="M142 178 L156 100 L200 132 L244 100 L258 178 Z"
                fill={`url(#gold-${svgMotif})`}
                opacity="0.92"
              />
              <rect x="144" y="186" width="112" height="10" rx="2" fill="#FACC15" />
              <circle cx="200" cy="86" r="9" fill="#FEF08A" />
            </g>
          )}

          {meta.shape === 'crosshair' && (
            <g stroke={`url(#gold-${svgMotif})`} strokeWidth="4" fill="none">
              <circle cx="200" cy="136" r="46" />
              <circle cx="200" cy="136" r="18" />
              <line x1="200" y1="70" x2="200" y2="104" />
              <line x1="200" y1="168" x2="200" y2="202" />
              <line x1="134" y1="136" x2="168" y2="136" />
              <line x1="232" y1="136" x2="266" y2="136" />
              <circle cx="200" cy="136" r="4" fill="#FACC15" />
            </g>
          )}

          {meta.shape === 'crest' && (
            <g>
              <polygon
                points="200,58 258,92 258,162 200,208 142,162 142,92"
                fill="none"
                stroke={`url(#gold-${svgMotif})`}
                strokeWidth="4"
              />
              <polygon
                points="200,82 238,104 238,150 200,180 162,150 162,104"
                fill={`url(#gold-${svgMotif})`}
                opacity="0.22"
              />
              <polygon points="200,98 220,136 200,166 180,136" fill="#FACC15" />
            </g>
          )}

          <text
            x="200"
            y="258"
            textAnchor="middle"
            fill="#FACC15"
            fontFamily="JetBrains Mono, monospace"
            fontSize="12"
            fontWeight="600"
            letterSpacing="2"
          >
            {meta.code}
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`w-full h-full bg-gradient-to-br from-[#16181F] to-[#08090D] flex flex-col items-center justify-center gap-2 p-6 text-center ${className}`}
    >
      <Gamepad2 className="w-8 h-8 text-[#FACC15]" />
      <span className="text-sm font-medium text-[#CBD5E1]">{title}</span>
    </div>
  );
};
