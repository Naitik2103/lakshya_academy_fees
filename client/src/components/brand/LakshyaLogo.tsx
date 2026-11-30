import { cn } from '../../lib/utils';

interface LakshyaLogoProps {
  compact?: boolean;
  tone?: 'dark' | 'light';
  className?: string;
}

export function LakshyaLogo({ compact = false, tone = 'dark', className }: LakshyaLogoProps) {
  const isLight = tone === 'light';
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border shadow-xs',
          isLight
            ? 'bg-white/10 border-white/15'
            : 'bg-[#142B4A] border-[#142B4A]'
        )}
      >
        <svg viewBox="0 0 32 32" width="20" height="20" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M7 24L16 7L25 24H20.4L16 15.6L11.6 24H7Z"
            fill="#FFFFFF"
          />
          <circle cx="16" cy="9.2" r="2.2" fill={isLight ? '#93B4FF' : '#6C94FF'} />
          <path
            d="M11 26.5H21"
            stroke={isLight ? '#93B4FF' : '#6C94FF'}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'font-display text-[15px] font-bold tracking-tight',
              isLight ? 'text-white' : 'text-[#142B4A]'
            )}
          >
            LAKSHYA
          </span>
          <span
            className={cn(
              'text-[10px] font-semibold uppercase tracking-[0.16em] mt-0.5',
              isLight ? 'text-blue-200/80' : 'text-[#64748B]'
            )}
          >
            Academy
          </span>
        </div>
      )}
    </div>
  );
}
