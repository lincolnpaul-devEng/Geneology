import { useState, useEffect, useCallback, createContext, useContext } from 'react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  timestamp: number;
}

interface ToastContextType {
  toasts: Toast[];
  showToast: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType>({
  toasts: [],
  showToast: () => {},
  dismissToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2);
    const toast: Toast = { id, message, type, timestamp: Date.now() };
    setToasts(prev => [...prev, toast]);

    // Auto-dismiss after 4 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast, dismissToast }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

function ToastContainer({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  if (toasts.length === 0) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 16,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column-reverse',
      gap: 8,
      pointerEvents: 'none',
    }}>
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Trigger enter animation
    requestAnimationFrame(() => setVisible(true));
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    setTimeout(() => onDismiss(toast.id), 300);
  };

  const config = {
    success: { color: '#34d399', bg: 'rgba(52,211,153,0.08)', border: 'rgba(52,211,153,0.25)', icon: '✓' },
    error: { color: '#f87171', bg: 'rgba(248,113,113,0.08)', border: 'rgba(248,113,113,0.25)', icon: '✗' },
    info: { color: '#818cf8', bg: 'rgba(129,140,248,0.08)', border: 'rgba(129,140,248,0.25)', icon: 'ℹ' },
    warning: { color: '#fbbf24', bg: 'rgba(251,191,36,0.08)', border: 'rgba(251,191,36,0.25)', icon: '⚠' },
  }[toast.type];

  return (
    <div
      onClick={handleDismiss}
      style={{
        pointerEvents: 'auto',
        cursor: 'pointer',
        minWidth: 280,
        maxWidth: 420,
        padding: '10px 16px',
        background: config.bg,
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: `1px solid ${config.border}`,
        borderRadius: 8,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        transform: visible ? 'translateY(0) scale(1)' : 'translateY(-12px) scale(0.95)',
        opacity: visible ? 1 : 0,
        transition: 'all 0.3s cubic-bezier(0.32, 0.72, 0, 1)',
        boxShadow: `0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px ${config.border}`,
      }}
    >
      <span style={{
        width: 20, height: 20, borderRadius: 6,
        background: config.bg, border: `1px solid ${config.border}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 11, fontWeight: 800, color: config.color,
        flexShrink: 0,
      }}>
        {config.icon}
      </span>
      <span style={{
        fontFamily: "'Instrument Sans', sans-serif",
        fontSize: 12, fontWeight: 600, color: '#f0f0f2',
        lineHeight: 1.4, flex: 1,
      }}>
        {toast.message}
      </span>
      <span style={{
        fontSize: 9, color: 'rgba(255,255,255,0.25)', fontWeight: 600,
        fontFamily: 'monospace', flexShrink: 0,
      }}>
        {new Date(toast.timestamp).toLocaleTimeString('en-US', { hour12: false })}
      </span>
    </div>
  );
}
