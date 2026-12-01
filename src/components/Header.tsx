import React from 'react';
import { Download, Upload } from 'lucide-react';
import { motion } from 'motion/react';
import { WorkspaceTab } from '../types/audio';
import { BangkeyTitle } from './BangkeyTitle';

interface HeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  hasStems: boolean;
  onPrimaryAction: () => void;
  isExporting: boolean;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; requiresStems?: boolean }> = [
  { id: 'upload', label: 'Unggah Lagu' },
  { id: 'editor', label: 'Editor Batang', requiresStems: true },
  { id: 'audit', label: 'Audit Mastering', requiresStems: true },
  { id: 'certificate', label: 'Sertifikat Resmi', requiresStems: true },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  hasStems,
  onPrimaryAction,
  isExporting,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#222936] bg-[#080A0F]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
        {/* Zone 1: Single-element animated brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('upload');
          }}
          className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E59A2E]"
        >
          <BangkeyTitle variant="navbar" />
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navigasi ruang kerja"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const disabled = item.requiresStems && !hasStems;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#E59A2E] ${
                  disabled
                    ? 'cursor-not-allowed text-[#4B5563]'
                    : isActive
                      ? 'text-[#FBBF24]'
                      : 'text-[#9CA3AF] hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#E59A2E]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={isExporting}
            onClick={onPrimaryAction}
            className="inline-flex items-center gap-2 rounded-md bg-gradient-to-b from-[#F59E0B] to-[#D97706] px-4 py-2 text-xs font-semibold text-[#080A0F] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-150 hover:brightness-105 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E59A2E]"
          >
            {hasStems ? (
              <>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isExporting ? 'Merender Master...' : 'Unduh Master WAV'}</span>
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pilih File Audio</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Navigasi seluler"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-[#1D232E] px-6 py-2 text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const disabled = item.requiresStems && !hasStems;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectTab(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 ${
                disabled
                  ? 'text-[#4B5563]'
                  : isActive
                    ? 'text-[#F59E0B] font-semibold'
                    : 'text-[#9CA3AF]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
