import React from 'react';
import { cn } from '../../utils/utils';

const variantClasses = {
  success: 'bg-green-100 text-green-700 border-green-200',
  error: 'bg-red-100 text-red-700 border-red-200',
  warning: 'bg-amber-100 text-amber-700 border-amber-200',
  info: 'bg-blue-100 text-blue-700 border-blue-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  violet: 'bg-violet-100 text-violet-700 border-violet-200',
};

export function Badge({ children, variant = 'neutral', className }) {
  return (
    <span className={cn(
      "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border",
      variantClasses[variant] || variantClasses.neutral,
      className
    )}>
      {children}
    </span>
  );
}
