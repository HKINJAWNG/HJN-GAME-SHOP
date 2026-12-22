import React from 'react';
import { ItemArtType } from '../types/shop';
import { SmartImage } from './SmartImage';
import { isMediaAssetRef } from '../utils/mediaResolver';

const MLBB_DIAMOND_ICON = '/assets/aistudio/IMG_20261209_064525_237_5185ed7d.png';
const PUBG_UC_ICON = '/assets/aistudio/IMG_20261209_064525_235_8b1d7420.png';

interface ItemArtProps {
  artType: ItemArtType;
  iconUrl?: string;
  sizeClass?: string;
}

function isSafeIconUrl(url?: string): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    isMediaAssetRef(trimmed) ||
    trimmed.startsWith('/api/catalog-icons/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/')
  );
}

const SafeCustomItemImg: React.FC<{
  src: string;
  sizeClass: string;
  fallback: React.ReactNode;
}> = ({ src, sizeClass, fallback }) => {
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) return <>{fallback}</>;
  return (
    <div className={`${sizeClass} mx-auto flex items-center justify-center relative`}>
      <SmartImage
        src={src}
        alt="Game Item"
        onAllFailed={() => setFailed(true)}
        className="w-11 h-11 rounded-lg object-contain drop-shadow-[0_4px_10px_rgba(250,204,21,0.35)]"
      />
    </div>
  );
};

export const ItemArt: React.FC<ItemArtProps> = ({
  artType,
  iconUrl,
  sizeClass = 'w-14 h-12',
}) => {
  if (isSafeIconUrl(iconUrl)) {
    return (
      <SafeCustomItemImg
        src={iconUrl}
        sizeClass={sizeClass}
        fallback={<ItemArt artType={artType} sizeClass={sizeClass} />}
      />
    );
  }

  switch (artType) {
    case 'diamond-small':
      return (
        <div className={`${sizeClass} mx-auto flex items-center justify-center relative`}>
          <img
            src={MLBB_DIAMOND_ICON}
            alt="MLBB Diamond"
            className="w-11 h-11 object-contain drop-shadow-[0_4px_10px_rgba(56,189,248,0.45)]"
          />
        </div>
      );

    case 'diamond-bag':
      return (
        <div className={`${sizeClass} mx-auto flex items-center justify-center relative`}>
          <img
            src={MLBB_DIAMOND_ICON}
            alt="MLBB Diamond"
            className="w-7 h-7 object-contain -mr-3 opacity-85 -rotate-12 drop-shadow-[0_2px_6px_rgba(56,189,248,0.35)]"
          />
          <img
            src={MLBB_DIAMOND_ICON}
            alt="MLBB Diamond"
            className="w-11 h-11 object-contain z-10 drop-shadow-[0_4px_12px_rgba(56,189,248,0.5)]"
          />
          <img
            src={MLBB_DIAMOND_ICON}
            alt="MLBB Diamond"
            className="w-7 h-7 object-contain -ml-3 opacity-85 rotate-12 drop-shadow-[0_2px_6px_rgba(56,189,248,0.35)]"
          />
        </div>
      );

    case 'diamond-chest':
      return (
        <div className={`${sizeClass} mx-auto flex items-center justify-center relative`}>
          <img
            src={MLBB_DIAMOND_ICON}
            alt="MLBB Diamond"
            className="w-8 h-8 object-contain -mr-4 -mt-1 opacity-90 -rotate-12 drop-shadow-[0_2px_8px_rgba(56,189,248,0.4)]"
          />
          <img
            src={MLBB_DIAMOND_ICON}
            alt="MLBB Diamond"
            className="w-12 h-12 object-contain z-10 drop-shadow-[0_5px_14px_rgba(56,189,248,0.6)]"
          />
          <img
            src={MLBB_DIAMOND_ICON}
            alt="MLBB Diamond"
            className="w-8 h-8 object-contain -ml-4 -mt-1 opacity-90 rotate-12 drop-shadow-[0_2px_8px_rgba(56,189,248,0.4)]"
          />
        </div>
      );

    case 'uc-card':
      return (
        <div className={`${sizeClass} mx-auto flex items-center justify-center overflow-hidden`}>
          <img
            src={PUBG_UC_ICON}
            alt="PUBG UC"
            className="w-full h-full object-contain scale-[1.55] drop-shadow-[0_4px_10px_rgba(250,204,21,0.35)]"
          />
        </div>
      );

    case 'uc-stack':
    case 'uc-crate':
      return (
        <div className={`${sizeClass} mx-auto flex items-center justify-center overflow-hidden relative`}>
          <img
            src={PUBG_UC_ICON}
            alt="PUBG UC"
            className="w-full h-full object-contain scale-[1.45] -translate-x-1.5 -rotate-6 opacity-80"
          />
          <img
            src={PUBG_UC_ICON}
            alt="PUBG UC"
            className="absolute inset-0 w-full h-full object-contain scale-[1.58] translate-x-0.5 drop-shadow-[0_5px_12px_rgba(250,204,21,0.45)]"
          />
        </div>
      );

    case 'weekly-pass':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <defs>
            <linearGradient id="wp-card" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6366F1" />
              <stop offset="55%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <linearGradient id="wp-gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#EAB308" />
            </linearGradient>
          </defs>
          <path
            d="M12 18 L24 12 L56 12 L68 18 L64 46 L40 55 L16 46 Z"
            fill="url(#wp-card)"
            stroke="url(#wp-gold)"
            strokeWidth="2.2"
          />
          <polygon points="40,18 52,31 40,46 28,31" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.2" />
          <polygon points="40,22 47,31 40,41 33,31" fill="#BAE6FD" opacity="0.65" />
          <circle cx="40" cy="14" r="2.8" fill="#FEF08A" />
        </svg>
      );

    case 'twilight-pass':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <defs>
            <linearGradient id="tp-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#A855F7" />
              <stop offset="55%" stopColor="#6D28D9" />
              <stop offset="100%" stopColor="#31105E" />
            </linearGradient>
          </defs>
          <rect x="14" y="10" width="52" height="44" rx="10" fill="url(#tp-grad)" stroke="#FACC15" strokeWidth="2.2" />
          <path d="M26 42 L40 16 L54 42 L40 36 Z" fill="#FDE047" />
          <circle cx="40" cy="30" r="4" fill="#38BDF8" />
        </svg>
      );

    case 'royale-pass':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <defs>
            <linearGradient id="rp-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <polygon points="40,8 64,20 58,48 40,56 22,48 16,20" fill="#171923" stroke="url(#rp-grad)" strokeWidth="2.5" />
          <text
            x="40"
            y="38"
            textAnchor="middle"
            fill="url(#rp-grad)"
            fontFamily="Outfit, sans-serif"
            fontSize="18"
            fontWeight="900"
          >
            RP
          </text>
        </svg>
      );

    case 'ff-diamond':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <defs>
            <linearGradient id="ff-dia" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="55%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
          </defs>
          <polygon points="24,18 56,18 66,30 40,54 14,30" fill="url(#ff-dia)" stroke="#E0F2FE" strokeWidth="1.5" />
          <polyline points="14,30 66,30" stroke="#BAE6FD" strokeWidth="1.3" opacity="0.85" />
          <polyline points="24,18 32,30 40,54 48,30 56,18" fill="none" stroke="#E0F2FE" strokeWidth="1.1" opacity="0.7" />
        </svg>
      );

    case 'ff-membership':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <defs>
            <linearGradient id="ff-vip" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
          </defs>
          <rect x="12" y="13" width="56" height="38" rx="8" fill="url(#ff-vip)" stroke="#FACC15" strokeWidth="2.2" />
          <polygon points="40,20 49,32 40,44 31,32" fill="#38BDF8" stroke="#FEF08A" strokeWidth="1.2" />
        </svg>
      );

    case 'crystal':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <defs>
            <linearGradient id="gen-crys" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="45%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>
          </defs>
          <polygon points="40,7 55,26 51,48 40,57 29,48 25,26" fill="url(#gen-crys)" stroke="#C7D2FE" strokeWidth="1.5" />
          <polygon points="40,14 48,28 40,48 32,28" fill="#EFF6FF" opacity="0.55" />
          <circle cx="56" cy="14" r="2.2" fill="#FEF08A" />
        </svg>
      );

    case 'welkin':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <circle cx="40" cy="32" r="21" fill="#1E1B4B" stroke="#FACC15" strokeWidth="2" />
          <path d="M44 16 A15 15 0 1 0 54 42 A12 12 0 1 1 44 16 Z" fill="#FDE047" />
          <circle cx="48" cy="24" r="2.5" fill="#93C5FD" />
        </svg>
      );

    case 'vp-pack':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <circle cx="40" cy="32" r="21" fill="#18181B" stroke="#FF4655" strokeWidth="2.4" />
          <path d="M25 22 L38 42 L31 42 L25 32 Z M55 22 L43 42 L38 42 L48 22 Z" fill="#FF4655" />
        </svg>
      );

    case 'cp-pack':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <circle cx="40" cy="32" r="20" fill="#1E293B" stroke="#F59E0B" strokeWidth="2.5" />
          <circle cx="40" cy="32" r="14" fill="#F59E0B" opacity="0.2" />
          <text x="40" y="37" textAnchor="middle" fill="#FCD34D" fontFamily="JetBrains Mono, monospace" fontSize="13" fontWeight="900">
            CP
          </text>
        </svg>
      );

    case 'token-pack':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <polygon points="40,10 60,21 60,43 40,54 20,43 20,21" fill="#172554" stroke="#FACC15" strokeWidth="2.2" />
          <polygon points="40,19 50,32 40,45 30,32" fill="#FDE047" />
        </svg>
      );

    case 'wildcore-pack':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <polygon points="40,10 58,28 40,54 22,28" fill="#064E3B" stroke="#34D399" strokeWidth="2.2" />
          <polygon points="40,17 50,28 40,46 30,28" fill="#6EE7B7" opacity="0.8" />
        </svg>
      );

    case 'ef-coin':
    case 'coin-pack':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <circle cx="40" cy="32" r="20" fill="#78350F" stroke="#FACC15" strokeWidth="2.5" />
          <circle cx="40" cy="32" r="14" fill="#F59E0B" />
          <text
            x="40"
            y="36"
            textAnchor="middle"
            fill="#06070A"
            fontFamily="JetBrains Mono, monospace"
            fontSize="11"
            fontWeight="900"
          >
            {artType === 'ef-coin' ? 'eF' : 'WOW'}
          </text>
        </svg>
      );

    case 'robux-pack':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <polygon points="40,10 59,21 59,43 40,54 21,43 21,21" fill="#18181B" stroke="#FACC15" strokeWidth="2.8" />
          <rect x="33" y="25" width="14" height="14" rx="2" fill="#FACC15" />
        </svg>
      );

    case 'bond-pack':
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <rect x="14" y="15" width="52" height="34" rx="6" fill="#1C1917" stroke="#F59E0B" strokeWidth="2.2" />
          <text x="40" y="36" textAnchor="middle" fill="#FDE047" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="800">
            BOND
          </text>
        </svg>
      );

    case 'voucher-pack':
    default:
      return (
        <svg viewBox="0 0 80 64" className={`${sizeClass} mx-auto`} aria-hidden="true">
          <rect x="13" y="14" width="54" height="36" rx="8" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.2" />
          <circle cx="32" cy="34" r="6" fill="none" stroke="#FACC15" strokeWidth="2" />
          <line x1="37" y1="31" x2="52" y2="23" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="52" cy="23" r="3" fill="#FACC15" />
        </svg>
      );
  }
};
