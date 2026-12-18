"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  STORAGE_KEY,
  URL_PARAM,
  type WorkloadFormLine,
  createSeedWorkload,
  decodeWorkloadFromParam,
  encodeWorkloadToParam,
  readStoredWorkload,
  writeStoredWorkload,
} from "@/lib/workload-form";

const PERSIST_DEBOUNCE_MS = 200;

export interface UseWorkloadPersistenceResult {
  lines: WorkloadFormLine[];
  setLines: Dispatch<SetStateAction<WorkloadFormLine[]>>;
  isHydrated: boolean;
  resetToDefaults: () => void;
}

function replaceUrlParam(encoded: string | null): void {
  if (typeof window === "undefined") return;

  try {
    const url = new URL(window.location.href);
    if (encoded !== null) {
      url.searchParams.set(URL_PARAM, encoded);
    } else {
      url.searchParams.delete(URL_PARAM);
    }
    const query = url.searchParams.toString();
    const nextUrl = `${url.pathname}${query ? `?${query}` : ""}${url.hash}`;
    window.history.replaceState(null, "", nextUrl);
  } catch {
    // Ignore History API errors in restricted environments.
  }
}

/**
 * Client-only hook that hydrates workload lines from the `?w=` URL parameter,
 * `localStorage`, or deterministic seed lines, and debounces persistence back
 * to `localStorage` and the URL query string.
 */
export function useWorkloadPersistence(): UseWorkloadPersistenceResult {
  const [lines, setLinesState] = useState<WorkloadFormLine[]>(() =>
    createSeedWorkload(),
  );
  const [isHydrated, setIsHydrated] = useState(false);

  const shouldPersistRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingPersist = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const rawParam = new URLSearchParams(window.location.search).get(
      URL_PARAM,
    );
    const decodedFromUrl = decodeWorkloadFromParam(rawParam);

    let hydratedLines: WorkloadFormLine[];
    if (decodedFromUrl) {
      hydratedLines = decodedFromUrl;
      writeStoredWorkload(decodedFromUrl);
    } else {
      if (rawParam !== null) {
        replaceUrlParam(null);
      }
      hydratedLines = readStoredWorkload() ?? createSeedWorkload();
    }

    shouldPersistRef.current = false;
    // Intentional post-mount hydration from URL/localStorage to prevent SSR mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLinesState(hydratedLines);
    setIsHydrated(true);

    return () => {
      clearPendingPersist();
    };
  }, [clearPendingPersist]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !isHydrated ||
      !shouldPersistRef.current
    ) {
      return;
    }

    clearPendingPersist();
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      shouldPersistRef.current = false;
      writeStoredWorkload(lines);
      const encoded = encodeWorkloadToParam(lines);
      replaceUrlParam(encoded);
    }, PERSIST_DEBOUNCE_MS);

    return clearPendingPersist;
  }, [lines, isHydrated, clearPendingPersist]);

  const setLines: Dispatch<SetStateAction<WorkloadFormLine[]>> = useCallback(
    (next) => {
      shouldPersistRef.current = true;
      setLinesState(next);
    },
    [],
  );

  const resetToDefaults = useCallback(() => {
    clearPendingPersist();
    shouldPersistRef.current = false;

    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors in restricted or privacy-mode browsers.
      }
      replaceUrlParam(null);
    }

    setLinesState(createSeedWorkload());
  }, [clearPendingPersist]);

  return { lines, setLines, isHydrated, resetToDefaults };
}
