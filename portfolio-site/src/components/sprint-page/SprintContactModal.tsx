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
      className="fixed inset-0 z-[999999] flex items-center justify-center p-3 sm:p-5 md:p-8 bg-black/75 backdrop-blur-sm transition-opacity duration-150"
      onClick={handleClose}
    >
      {/* Industry Standard Modal Dialog Card */}
      <div
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl bg-neutral-900 border border-neutral-800 shadow-2xl text-neutral-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between p-5 sm:p-6 border-b border-neutral-800 shrink-0">
          <div>
            <h2 id="sprint-modal-title" className="text-lg sm:text-xl font-semibold text-white tracking-tight">
              Sprint Intake &amp; Track Routing
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1">
              Select your primary track and provide your contact information to receive cohort routing and dashboard access.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer shrink-0 ml-4"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          <SprintContactForm isModal onSuccess={() => {}} onCancel={handleClose} />
        </div>
      </div>
    </div>,
    document.body
  );
}
