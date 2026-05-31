import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, leftIcon, ...props }, ref) => (
    <div className="flex flex-col gap-1 w-full">
      {label && <label className="text-xs font-medium text-[#374151]">{label}</label>}
      <div className="relative">
        {leftIcon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          className={cn(
            'w-full h-9 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8]',
            'focus:outline-none focus:ring-2 focus:ring-[#0F172A] focus:border-transparent',
            'disabled:bg-[#F8FAFC] disabled:cursor-not-allowed',
            leftIcon && 'pl-9',
            error && 'border-red-400 focus:ring-red-400',
            className
          )}
          {...props}
        />
      </div>
      {error && <span className="text-xs text-red-500">{error}</span>}
    </div>
  )
);
Input.displayName = 'Input';

export interface SelectInputProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
}

export const SelectInput = forwardRef<HTMLSelectElement, SelectInputProps>(
  ({ className, label, error, options, placeholder, ...props }, ref) => (
    <div className="flex flex-col gap-1 w-full">
      {label && <label className="text-xs font-medium text-[#374151]">{label}</label>}
      <select
        ref={ref}
        className={cn(
          'w-full h-9 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]',
          'focus:outline-none focus:ring-2 focus:ring-[#0F172A] focus:border-transparent',
          error && 'border-red-400',
          className
        )}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <span className="text-xs text-red-500">{error}</span>}
    </div>
  )
);
SelectInput.displayName = 'SelectInput';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, ...props }, ref) => (
    <div className="flex flex-col gap-1 w-full">
      {label && <label className="text-xs font-medium text-[#374151]">{label}</label>}
      <textarea
        ref={ref}
        className={cn(
          'w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] min-h-[80px] resize-y',
          'focus:outline-none focus:ring-2 focus:ring-[#0F172A] focus:border-transparent',
          error && 'border-red-400',
          className
        )}
        {...props}
      />
      {error && <span className="text-xs text-red-500">{error}</span>}
    </div>
  )
);
Textarea.displayName = 'Textarea';
