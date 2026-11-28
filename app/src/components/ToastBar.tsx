"use client";

import { useVimsir } from "./VimsirProvider";

export function ToastBar() {
  const { toastMessage } = useVimsir();
  if (!toastMessage) return null;

  return (
    <div
      role="status"
      className="fixed bottom-6 right-6 z-50 bg-[#18181b] text-[#fafafa] border border-[#3f3f46] rounded-xl px-4 py-2.5 text-[13px] shadow-xl"
    >
      {toastMessage}
    </div>
  );
}
