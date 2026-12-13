import React from 'react';
import { Github, Mail } from 'lucide-react';
import { AppIcon } from '../components/AppIcon';

/**
 * Quiet semantic footer with creator credit, GitHub/contact links, and copyright.
 */
export const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#e8e1f8] bg-white/75 py-10 dark:border-[#242136] dark:bg-[#151320]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <div className="flex flex-col items-center gap-2 sm:items-start">
          <a
            href="#"
            className="flex items-center gap-2 text-sm font-bold text-[#1a1626] dark:text-[#F5F3FF]"
          >
            <AppIcon className="h-6 w-6 shrink-0" />
            <span>Deadline Buddy</span>
          </a>
          <p className="text-xs text-[#605878] dark:text-[#A5A1B5]">
            Made by [Your Name], AITR Indore
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-[#554e6b] dark:text-[#A5A1B5]">
          <a
            href="https://github.com/your-username/deadline-buddy"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-[#7657e8] dark:hover:text-[#F5F3FF]"
          >
            <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>GitHub</span>
          </a>
          <a
            href="mailto:contact@deadlinebuddy.app"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-[#7657e8] dark:hover:text-[#F5F3FF]"
          >
            <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Contact</span>
          </a>
          <span aria-hidden="true" className="hidden text-[#d7cef0] sm:inline dark:text-[#35304c]">
            ·
          </span>
          <span className="text-[#6d6584] dark:text-[#8E89A3]">
            © {year} Deadline Buddy. All rights reserved.
          </span>
        </div>
      </div>
    </footer>
  );
};
