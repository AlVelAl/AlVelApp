"use client";
import { useEffect } from "react";
import { markAllNotificationsRead } from "@/lib/actions/settings";

/** Al abrir la página de avisos, se marcan como leídos (después de verlos). */
export function MarkRead({ unread }: { unread: number }) {
  useEffect(() => {
    if (!unread) return;
    const id = setTimeout(() => void markAllNotificationsRead(), 1500);
    return () => clearTimeout(id);
  }, [unread]);
  return null;
}
