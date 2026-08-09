"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { consumeLastListUrl, isListBrowsePath } from "@/lib/auth/last-list-url";

/**
 * When landing on catalog/search after auth, restore prior list URL once.
 */
export function LastListRestore() {
  const pathname = usePathname();
  const router = useRouter();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    if (!isListBrowsePath(pathname)) return;
    const stashed = consumeLastListUrl();
    if (!stashed) return;
    done.current = true;
    // stashed may be pathname+query without locale (from usePathname) or with
    const match = stashed.match(/^\/(zh-CN|ja|en)(\/.*)$/);
    if (match) {
      window.location.assign(stashed);
      return;
    }
    if (stashed !== pathname && stashed.startsWith("/")) {
      router.replace(stashed as "/catalog");
    }
  }, [pathname, router]);

  return null;
}
