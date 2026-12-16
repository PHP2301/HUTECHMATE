"use client";

import { useCallback, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

// Keep the current list visible while Next fetches the updated server components.
export function useLiveFilters() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const timer = useRef<number | undefined>(undefined);
  const cancel = useCallback(() => window.clearTimeout(timer.current), []);

  useEffect(() => {
    window.addEventListener("popstate", cancel);
    return () => {
      window.removeEventListener("popstate", cancel);
      cancel();
    };
  }, [cancel]);

  function apply(url: string, typing = false) {
    cancel();
    const navigate = () => startTransition(() => {
      if (typing) router.replace(url, { scroll: false });
      else router.push(url, { scroll: false });
    });
    if (typing) timer.current = window.setTimeout(navigate, 300);
    else navigate();
  }

  return { pending, apply };
}
