import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePreference } from '../lib/theme';

interface ThemeToggleProps {
  theme: ThemePreference;
  onChange: (next: ThemePreference) => void;
  showLabels?: boolean;
}

const OPTIONS: {
  value: ThemePreference;
  label: string;
  ariaLabel: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: 'light', label: 'Light', ariaLabel: 'Use light theme', Icon: Sun },
  { value: 'dark', label: 'Dark', ariaLabel: 'Use dark theme', Icon: Moon },
  { value: 'system', label: 'System', ariaLabel: 'Use system theme', Icon: Monitor },
];

/**
 * Accessible Light / Dark / System theme switcher persisted in localStorage.
 */
export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  theme,
  onChange,
  showLabels = false,
}) => {
  return (
    <div
      role="group"
      aria-label="Theme mode"
      className="inline-flex items-center rounded-xl border border-[#e6def8] bg-[#f3edff]/80 p-1 dark:border-[#2e2a42] dark:bg-[#1D1B29]"
    >
      {OPTIONS.map(({ value, label, ariaLabel, Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            aria-label={ariaLabel}
            aria-pressed={active}
            title={label}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white text-[#5d3fd3] shadow-xs dark:bg-[#7657e8] dark:text-white'
                : 'text-[#5a5370] hover:text-[#1a1626] dark:text-[#A5A1B5] dark:hover:text-[#F5F3FF]'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {showLabels && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
};
