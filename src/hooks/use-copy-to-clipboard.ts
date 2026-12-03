"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const COPIED_RESET_MS = 2000;

// Copies text with a toast, and flags `copied` for 2s so the button can show a check mark
export function useCopyToClipboard() {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Don't leave the "copied" timer running after unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copied to clipboard");
      // Restart the timer on repeat clicks so the check mark stays for the full duration
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  return { copied, copy };
}
