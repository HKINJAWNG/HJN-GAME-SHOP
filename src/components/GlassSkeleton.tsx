import React from 'react';

interface GlassSkeletonProps {
  className?: string;
}

export const GlassSkeleton: React.FC<GlassSkeletonProps> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`glass-skeleton rounded-xl ${className}`}
  />
);

export const OrderListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-2.5" aria-busy="true" aria-label="Loading records">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="p-4 rounded-2xl apple-glass-panel border border-white/[0.09] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <GlassSkeleton className="h-3.5 w-32" />
          <GlassSkeleton className="h-5 w-20 rounded-full" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <GlassSkeleton className="h-4 w-48 max-w-[65%]" />
          <GlassSkeleton className="h-4 w-20" />
        </div>
        <div className="flex items-center gap-2 pt-0.5">
          <GlassSkeleton className="h-1.5 flex-1 rounded-full" />
          <GlassSkeleton className="h-1.5 flex-1 rounded-full" />
        </div>
        <div className="flex items-center justify-between gap-2 pt-1">
          <GlassSkeleton className="h-3 w-36" />
          <div className="flex gap-1.5">
            <GlassSkeleton className="h-7 w-14 rounded-lg" />
            <GlassSkeleton className="h-7 w-12 rounded-lg" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const GameGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div
    className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5"
    aria-busy="true"
    aria-label="Loading games"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="p-2.5 rounded-[20px] apple-glass-surface border border-white/[0.1] space-y-2"
      >
        <GlassSkeleton className="aspect-square w-full rounded-[14px]" />
        <GlassSkeleton className="h-3.5 w-3/4 mx-auto" />
        <GlassSkeleton className="h-3 w-1/2 mx-auto" />
        <GlassSkeleton className="h-9 w-full rounded-xl" />
      </div>
    ))}
  </div>
);

export const AdminDashboardSkeleton: React.FC = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Loading admin dashboard">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="p-4 rounded-2xl apple-glass-surface border border-white/[0.1] space-y-2"
        >
          <GlassSkeleton className="h-3 w-24" />
          <GlassSkeleton className="h-7 w-28" />
          <GlassSkeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
    <div className="rounded-[24px] apple-glass-surface border border-white/[0.1] p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <GlassSkeleton className="h-4 w-44" />
        <GlassSkeleton className="h-8 w-40 rounded-xl" />
      </div>
      <GlassSkeleton className="h-44 w-full rounded-2xl" />
    </div>
    <div className="space-y-2.5">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="p-4 rounded-2xl apple-glass-panel border border-white/[0.08] flex items-center justify-between gap-3"
        >
          <div className="space-y-2 flex-1">
            <GlassSkeleton className="h-3.5 w-40" />
            <GlassSkeleton className="h-3 w-64 max-w-[80%]" />
          </div>
          <GlassSkeleton className="h-8 w-24 rounded-xl" />
        </div>
      ))}
    </div>
  </div>
);
