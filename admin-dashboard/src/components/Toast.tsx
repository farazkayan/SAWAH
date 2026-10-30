import { useToasts } from '../lib/toast';
import { 
  CheckCircle2, 
  XCircle, 
  Info, 
  X 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function ToastContainer() {
  const { toasts, remove } = useToasts();

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.95 }}
            className="pointer-events-auto w-80 bg-sawah-card border border-sawah-border rounded-lg shadow-2xl p-4 flex gap-3 relative overflow-hidden group"
          >
            {/* Status Indicator Bar */}
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${
              toast.type === 'success' ? 'bg-sawah-success' : 
              toast.type === 'error' ? 'bg-sawah-danger' : 'bg-sawah-cream'
            }`} />

            <div className={`mt-0.5 flex-shrink-0 ${
              toast.type === 'success' ? 'text-sawah-success' : 
              toast.type === 'error' ? 'text-sawah-danger' : 'text-sawah-cream'
            }`}>
              {toast.type === 'success' && <CheckCircle2 size={20} />}
              {toast.type === 'error' && <XCircle size={20} />}
              {toast.type === 'info' && <Info size={20} />}
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="font-serif text-sawah-cream leading-tight">{toast.title}</h4>
              {toast.description && (
                <p className="text-xs text-sawah-muted mt-1 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>

            <button 
              onClick={() => remove(toast.id)}
              className="text-sawah-muted hover:text-sawah-cream transition-colors p-1"
            >
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
