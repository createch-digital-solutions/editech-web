'use client';

import { cn } from '@/lib/utils';

export type SignUpRole = 'LEARNER' | 'INSTRUCTOR';

interface RoleToggleProps {
  value: SignUpRole;
  onChange: (role: SignUpRole) => void;
}

/** Desktop: two outlined cards, as designed. Phones and tablets: one segmented switch. */
export function RoleToggle({ value, onChange }: RoleToggleProps) {
  return (
    <div
      className="grid grid-cols-2 gap-[10px] max-lg:gap-1 max-lg:rounded-xl max-lg:bg-[#f3e6d4] max-lg:p-1"
      role="radiogroup"
      aria-label="I am signing up as a"
    >
      {(
        [
          { value: 'LEARNER', label: 'I am a Learner' },
          { value: 'INSTRUCTOR', label: 'I am an Instructor' },
        ] as const
      ).map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex h-[53px] cursor-pointer items-center justify-center rounded-xl px-2 font-body text-base transition-colors max-lg:h-11 max-lg:rounded-[10px] max-lg:border-0 max-lg:text-[15px]',
              selected
                ? 'border-2 border-brand bg-[#fdeee6] font-semibold text-brand max-lg:bg-white max-lg:shadow-[0_1px_3px_rgba(28,14,4,0.12)]'
                : 'border border-[#e8d5bb] bg-[#fffdf9] font-medium text-[#7a6655] hover:bg-white max-lg:bg-transparent max-lg:hover:bg-white/50'
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
