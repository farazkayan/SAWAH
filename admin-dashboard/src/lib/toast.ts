import { useState, useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

type ToastListener = (toasts: ToastMessage[]) => void;
let listeners: ToastListener[] = [];
let toasts: ToastMessage[] = [];

export const toast = {
  success: (title: string, description?: string, duration = 4000) => {
    addToast('success', title, description, duration);
  },
  error: (title: string, description?: string, duration = 5000) => {
    addToast('error', title, description, duration);
  },
  info: (title: string, description?: string, duration = 4000) => {
    addToast('info', title, description, duration);
  },
  subscribe: (listener: ToastListener) => {
    listeners.push(listener);
    listener(toasts);
    return () => {
      listeners = listeners.filter(l => l !== listener);
    };
  },
  remove: (id: string) => {
    toasts = toasts.filter(t => t.id !== id);
    notify();
  }
};

function addToast(type: ToastType, title: string, description?: string, duration: number = 4000) {
  const id = Math.random().toString(36).substring(2, 9);
  const newToast: ToastMessage = { id, type, title, description, duration };
  toasts = [newToast, ...toasts].slice(0, 3);
  notify();

  setTimeout(() => {
    toast.remove(id);
  }, duration);
}

function notify() {
  listeners.forEach(l => l(toasts));
}

export function useToasts() {
  const [currentToasts, setCurrentToasts] = useState<ToastMessage[]>(toasts);

  useEffect(() => {
    return toast.subscribe(setCurrentToasts);
  }, []);

  return { toasts: currentToasts, remove: toast.remove };
}

export function showToast(message: string, type: ToastType = 'info') {
  if (type === 'success') {
    toast.success(message);
  } else if (type === 'error') {
    toast.error(message);
  } else {
    toast.info(message);
  }
}
