"use client";

import { useVimsir } from "./VimsirProvider";

export function ToastBar() {
  const { toastMessage } = useVimsir();
  if (!toastMessage) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 sm:max-w-sm z-50 bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)] rounded-xl px-4 py-2.5 text-[13px] shadow-xl"
    >
      {toastMessage}
    </div>
  );
}
