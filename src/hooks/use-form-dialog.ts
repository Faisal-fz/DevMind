"use client";

import { useState } from "react";

interface ControlledDialog {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface FormDialog {
  open: boolean;
  // Give the form this key, so it starts over with fresh values and no errors on every open
  formKey: number;
  // For the Dialog: ignores closing while the form is saving
  handleOpenChange: (open: boolean) => void;
  // For the form, once it's saved or cancelled
  close: () => void;
  onPendingChange: (isPending: boolean) => void;
}

// State for a dialog with a form in it. Pass `controlled` when the parent holds the open state.
export function useFormDialog(controlled?: ControlledDialog): FormDialog {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlled?.open ?? ownOpen;
  const setOpen = controlled?.onOpenChange ?? setOwnOpen;

  const [isPending, setIsPending] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setFormKey((key) => key + 1);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    setOpen(nextOpen);
  }

  return {
    open,
    formKey,
    handleOpenChange,
    close: () => setOpen(false),
    onPendingChange: setIsPending,
  };
}
