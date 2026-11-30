"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSaveKey, useToast, useUnsaved } from "./ui";
import { errorMessage } from "@/lib/store/api";

/* Local draft of a loaded document: tracks unsaved changes, saves with Ctrl+S, warns before leaving. */
export function useDraft<T extends object>(loaded: T | undefined, save: (draft: T) => Promise<{ data?: T; error?: any }>, okText = "Saved. The site is updated.") {
  const [draft, setDraft] = useState<T | undefined>(loaded);
  const [saving, setSaving] = useState(false);
  const base = useRef<string>("");
  const toast = useToast();

  useEffect(() => {
    if (loaded) { setDraft(loaded); base.current = JSON.stringify(loaded); }
  }, [loaded]);

  const dirty = useMemo(() => !!draft && JSON.stringify(draft) !== base.current, [draft]);
  useUnsaved(dirty);

  const doSave = async () => {
    if (!draft || !dirty || saving) return;
    setSaving(true);
    const res = await save(draft);
    setSaving(false);
    if (res.error) { toast(errorMessage(res.error), "err"); return; }
    if (res.data) { base.current = JSON.stringify(res.data); setDraft(res.data); }
    toast(okText);
  };
  useSaveKey(doSave, !!draft);

  return { draft, setDraft, dirty, saving, save: doSave, reset: () => loaded && setDraft(JSON.parse(base.current)) };
}
