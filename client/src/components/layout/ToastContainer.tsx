import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '../../store/toastStore';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      style={{ fontFamily: "'Archivo', system-ui, sans-serif" }}
    >
      {toasts.map((t) => {
        const isError = t.type === 'error';
        const isSuccess = t.type === 'success';
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 p-3.5 bg-white border-2 border-black shadow-[4px_4px_0_#000] text-black transition-all ${
              isError ? 'border-l-[6px] border-l-[#FF4126]' : isSuccess ? 'border-l-[6px] border-l-black' : ''
            }`}
          >
            {isError ? (
              <AlertCircle className="w-4 h-4 text-[#FF4126] shrink-0 mt-0.5" />
            ) : isSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-black shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-[#FF4126] shrink-0 mt-0.5" />
            )}
            <p className="text-xs font-bold leading-snug flex-1 break-words">{t.message}</p>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="p-0.5 text-black hover:text-[#FF4126] shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
