import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

/* Button */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3157C8]/30 disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
        size === 'sm' && 'h-8 px-3 text-xs',
        size === 'md' && 'h-9.5 px-4 text-sm',
        size === 'lg' && 'h-11 px-5 text-sm',
        variant === 'primary' && 'bg-[#142B4A] text-white hover:bg-[#1D3B63] shadow-xs',
        variant === 'secondary' && 'bg-[#3157C8] text-white hover:bg-[#2748AD] shadow-xs',
        variant === 'outline' && 'border border-[#E2E8F0] bg-white text-[#182230] hover:bg-[#F3F5F8]',
        variant === 'ghost' && 'text-[#64748B] hover:text-[#182230] hover:bg-[#F3F5F8]',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* Card */
export function Card({
  className,
  children,
  hover = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#E5E9F0] bg-white shadow-[0_1px_2px_rgba(20,43,74,0.04)]',
        hover && 'transition-all duration-150 hover:border-[#CBD5E1] hover:shadow-[0_4px_12px_rgba(20,43,74,0.06)]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* Status & Category Badge */
type BadgeTone = 'paid' | 'pending' | 'overdue' | 'partial' | 'neutral' | 'navy';

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  const tones: Record<BadgeTone, string> = {
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-orange-50 text-orange-700 border-orange-200',
    overdue: 'bg-red-50 text-red-700 border-red-200',
    partial: 'bg-[#EEF3FF] text-[#3157C8] border-[#C7D7FE]',
    neutral: 'bg-[#F3F5F8] text-[#475569] border-[#E2E8F0]',
    navy: 'bg-[#142B4A] text-white border-[#142B4A]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function FeeStatusBadge({ status }: { status: string }) {
  const map: Record<string, { tone: BadgeTone; label: string }> = {
    PAID: { tone: 'paid', label: 'Paid' },
    PENDING: { tone: 'pending', label: 'Pending' },
    PARTIAL: { tone: 'partial', label: 'Partial Payment' },
    OVERDUE: { tone: 'overdue', label: 'Overdue' },
    VERIFIED: { tone: 'paid', label: 'Verified' },
    PENDING_VERIFICATION: { tone: 'pending', label: 'Processing' },
    FAILED: { tone: 'overdue', label: 'Failed' },
  };
  const cfg = map[status] || { tone: 'neutral', label: status };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

/* Form Controls */
export function FieldLabel({
  children,
  required,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
      {children}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-9.5 w-full rounded-lg border border-[#DCE2EC] bg-white px-3 text-sm text-[#182230] placeholder:text-[#94A3B8] transition-colors focus:border-[#3157C8] focus:outline-none focus:ring-3 focus:ring-[#3157C8]/12 disabled:bg-[#F3F5F8] disabled:text-[#64748B]',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'h-9.5 w-full rounded-lg border border-[#DCE2EC] bg-white px-3 text-sm text-[#182230] transition-colors focus:border-[#3157C8] focus:outline-none focus:ring-3 focus:ring-[#3157C8]/12 disabled:bg-[#F3F5F8]',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-lg border border-[#DCE2EC] bg-white px-3 py-2 text-sm text-[#182230] placeholder:text-[#94A3B8] transition-colors focus:border-[#3157C8] focus:outline-none focus:ring-3 focus:ring-[#3157C8]/12',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

/* Modal */
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}) {
  const maxWidth = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }[size];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#142B4A]/40 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className={cn(
              'relative z-10 w-full rounded-2xl border border-[#E5E9F0] bg-white shadow-2xl overflow-hidden my-auto',
              maxWidth
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E9F0] px-6 py-4 bg-[#FAFBFD]">
              <div>
                <h3 className="font-display text-base font-bold text-[#142B4A]">{title}</h3>
                {description && <p className="text-xs text-[#64748B] mt-0.5">{description}</p>}
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F3F5F8] hover:text-[#182230] transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* Tabs */
export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E5E9F0]">
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={cn(
              'relative px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer',
              isActive ? 'text-[#142B4A]' : 'text-[#64748B] hover:text-[#182230]'
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              {t.label}
              {t.count !== undefined && (
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                    isActive ? 'bg-[#EEF3FF] text-[#3157C8]' : 'bg-[#F3F5F8] text-[#64748B]'
                  )}
                >
                  {t.count}
                </span>
              )}
            </span>
            {isActive && (
              <motion.span
                layoutId="tab-underline"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[#3157C8]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/* Skeleton */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-[#E9EEF5]', className)} />;
}

/* KPI Card */
export function KpiCard({
  label,
  value,
  sublabel,
  icon,
  accent = 'blue',
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'navy' | 'green' | 'orange';
}) {
  const iconWrap = {
    blue: 'bg-[#EEF3FF] text-[#3157C8]',
    navy: 'bg-[#142B4A]/8 text-[#142B4A]',
    green: 'bg-emerald-50 text-emerald-700',
    orange: 'bg-orange-50 text-orange-600',
  }[accent];

  return (
    <Card hover className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748B] truncate">{label}</p>
          <p className="font-display text-2xl font-bold text-[#142B4A] mt-1.5 tabular-nums tracking-tight">
            {value}
          </p>
          {sublabel && <p className="text-xs text-[#64748B] mt-1 truncate">{sublabel}</p>}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', iconWrap)}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

/* Empty State */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#3157C8] mb-3">
        {icon}
      </div>
      <h4 className="font-display text-sm font-semibold text-[#142B4A]">{title}</h4>
      <p className="text-xs text-[#64748B] max-w-sm mt-1 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
