import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { SprintContactForm } from './SprintContactForm';

// Global event bus so any button on the sprint page can open the intake modal cleanly
export const openSprintModal = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('open-sprint-modal'));
  }
};

export const closeSprintModal = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('close-sprint-modal'));
  }
};

interface SprintContactModalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function SprintContactModal({ isOpen: controlledIsOpen, onClose: controlledOnClose }: SprintContactModalProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const handleClose = () => {
    setInternalIsOpen(false);
    if (controlledOnClose) {
      controlledOnClose();
    }
  };

  useEffect(() => {
    const handleOpenEvent = () => setInternalIsOpen(true);
    const handleCloseEvent = () => setInternalIsOpen(false);

    window.addEventListener('open-sprint-modal', handleOpenEvent);
    window.addEventListener('close-sprint-modal', handleCloseEvent);

    return () => {
      window.removeEventListener('open-sprint-modal', handleOpenEvent);
      window.removeEventListener('close-sprint-modal', handleCloseEvent);
    };
  }, []);

  // Close on Escape key & freeze body scroll when modal is open
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sprint-modal-title"
      className="fixed inset-0 z-[999999] flex items-center justify-center p-3 sm:p-5 md:p-8 bg-black/85 backdrop-blur-md transition-opacity duration-150"
      onClick={handleClose}
    >
      {/* High-end Obsidian & Gold Sprint Modal Dialog */}
      <div
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-[#0a090d] border border-white/15 shadow-[0_20px_70px_rgba(0,0,0,0.95),0_0_40px_rgba(255,200,55,0.12)] text-white overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Top Golden Glow Highlight */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[520px] h-[240px] bg-[radial-gradient(ellipse_at_top,rgba(255,215,0,0.15)_0%,rgba(16,42,86,0.3)_50%,transparent_75%)] pointer-events-none" />

        {/* Top Gold Accent Line */}
        <div className="w-full h-px bg-[linear-gradient(90deg,transparent_0%,rgba(255,215,0,0.8)_50%,transparent_100%)] relative z-10" />

        {/* Modal Header */}
        <div className="flex items-start justify-between p-5 sm:p-6 border-b border-white/10 shrink-0 relative z-10">
          <div className="space-y-1.5 pr-2">
            
            <h2 id="sprint-modal-title" className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Sprint Intake &amp; Track Routing
            </h2>
            <p className="text-xs sm:text-sm text-[#afafaf] leading-relaxed">
              Select your primary track and provide your contact information to receive your direct cohort routing and curriculum access.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="p-2 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 border border-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 relative z-10 custom-scrollbar">
          <SprintContactForm isModal onSuccess={() => {}} onCancel={handleClose} />
        </div>
      </div>
    </div>,
    document.body
  );
}
