import React, { useEffect, useState } from 'react';
import {
  getCachedMediaAssetUrl,
  isMediaAssetRef,
  subscribeMediaAssetUrl,
} from '../utils/mediaResolver';

interface SmartImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string;
  fallbackSrc?: string;
  onAllFailed?: () => void;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  fallbackSrc,
  onAllFailed,
  onError,
  alt = '',
  className = '',
  referrerPolicy = 'no-referrer',
  ...rest
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(() => {
    if (!src) return fallbackSrc;
    if (isMediaAssetRef(src)) return getCachedMediaAssetUrl(src) ?? fallbackSrc;
    return src;
  });
  const [failedPrimary, setFailedPrimary] = useState(false);

  useEffect(() => {
    setFailedPrimary(false);
    if (!src) {
      setResolvedSrc(fallbackSrc);
      return;
    }
    if (!isMediaAssetRef(src)) {
      setResolvedSrc(src);
      return;
    }
    const cached = getCachedMediaAssetUrl(src);
    if (cached) {
      setResolvedSrc(cached);
    } else if (fallbackSrc) {
      setResolvedSrc(fallbackSrc);
    } else {
      setResolvedSrc(undefined);
    }

    const unsub = subscribeMediaAssetUrl(src, (nextUrl) => {
      if (nextUrl) {
        setResolvedSrc(nextUrl);
        setFailedPrimary(false);
      } else if (fallbackSrc) {
        setResolvedSrc(fallbackSrc);
      }
    });
    return () => unsub();
  }, [src, fallbackSrc]);

  if (!resolvedSrc) {
    return null;
  }

  return (
    <img
      {...rest}
      src={failedPrimary && fallbackSrc ? fallbackSrc : resolvedSrc}
      alt={alt}
      referrerPolicy={referrerPolicy}
      className={className}
      onError={(e) => {
        if (!failedPrimary && fallbackSrc && resolvedSrc !== fallbackSrc) {
          setFailedPrimary(true);
          return;
        }
        onError?.(e);
        onAllFailed?.();
      }}
    />
  );
};
