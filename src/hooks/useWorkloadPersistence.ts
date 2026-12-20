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
  isWorkloadStorageAvailable,
  readStoredWorkload,
  writeStoredWorkload,
} from "@/lib/workload-form";

const PERSIST_DEBOUNCE_MS = 200;

export interface UseWorkloadPersistenceResult {
  lines: WorkloadFormLine[];
  setLines: Dispatch<SetStateAction<WorkloadFormLine[]>>;
  isHydrated: boolean;
  persistenceStatus: {
    localStorageAvailable: boolean;
    urlAvailable: boolean;
  };
  resetToDefaults: () => void;
}

function replaceUrlParam(encoded: string | null): boolean {
  if (typeof window === "undefined") return false;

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
    return true;
  } catch {
    return false;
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
  const [persistenceStatus, setPersistenceStatus] = useState({
    localStorageAvailable: true,
    urlAvailable: true,
  });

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
    let urlAvailable: boolean;
    let localStorageAvailable = isWorkloadStorageAvailable();
    if (decodedFromUrl) {
      hydratedLines = decodedFromUrl;
      localStorageAvailable =
        writeStoredWorkload(decodedFromUrl) && localStorageAvailable;
      urlAvailable = replaceUrlParam(rawParam);
    } else {
      urlAvailable = replaceUrlParam(null);
      hydratedLines = readStoredWorkload() ?? createSeedWorkload();
    }

    shouldPersistRef.current = false;
    // Intentional post-mount hydration from URL/localStorage to prevent SSR mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLinesState(hydratedLines);
    setIsHydrated(true);
    setPersistenceStatus({ localStorageAvailable, urlAvailable });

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
      const localStorageAvailable = writeStoredWorkload(lines);
      const encoded = encodeWorkloadToParam(lines);
      let urlAvailable: boolean;
      if (encoded === null && lines.length > 0) {
        replaceUrlParam(null);
        urlAvailable = false;
      } else {
        urlAvailable = replaceUrlParam(encoded);
      }
      setPersistenceStatus({ localStorageAvailable, urlAvailable });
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

    let localStorageAvailable = false;
    let urlAvailable = false;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
        localStorageAvailable = true;
      } catch {
        localStorageAvailable = false;
      }
      urlAvailable = replaceUrlParam(null);
    }

    setPersistenceStatus({ localStorageAvailable, urlAvailable });
    setLinesState(createSeedWorkload());
  }, [clearPendingPersist]);

  return {
    lines,
    setLines,
    isHydrated,
    persistenceStatus,
    resetToDefaults,
  };
}
