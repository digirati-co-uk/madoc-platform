import type { ButtonHTMLAttributes } from 'react';

interface SettingsButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm';
  variant?: 'primary' | 'link' | 'soft' | 'ghost';
}

const variants = {
  primary: 'border-transparent bg-[var(--madoc-accent)] text-[var(--madoc-accent-text)] hover:opacity-90',
  link: 'border-transparent bg-transparent text-[var(--madoc-accent-link)] underline',
  soft: 'border-transparent bg-slate-100 text-slate-900',
  ghost: 'border-transparent bg-transparent text-slate-700 hover:bg-slate-100',
};

export function SettingsButton({ size, variant = 'ghost', className = '', ...props }: SettingsButtonProps) {
  return (
    <button
      {...props}
      className={`rounded border font-medium disabled:opacity-50 ${size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm'} ${variants[variant]} ${className}`}
    />
  );
}
