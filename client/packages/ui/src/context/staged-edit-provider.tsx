"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface StagedEditContextValue {
  readonly snapshotValue: <T>(key: string, currentValue: T) => void;
  readonly registerChange: <T>(
    key: string,
    originalValue: T,
    newValue: T,
  ) => void;
  readonly changes: ReadonlyMap<
    string,
    { original: unknown; current: unknown }
  >;
  readonly hasChanges: boolean;
  readonly resetAll: () => void;
  readonly acceptAll: () => void;
}

const StagedEditContext = createContext<StagedEditContextValue | null>(null);

export interface StagedEditProviderProps {
  readonly children: ReactNode;
  readonly onAccept?: (
    changes: Record<string, unknown>,
  ) => void | Promise<void>;
  readonly onRevert?: () => void;
}

export function StagedEditProvider({
  children,
  onAccept,
  onRevert,
}: StagedEditProviderProps) {
  const changesRef = useRef<
    Map<string, { original: unknown; current: unknown }>
  >(new Map());
  const [version, setVersion] = useState(0);

  const snapshotValue = useCallback(<T,>(key: string, currentValue: T) => {
    const existing = changesRef.current.get(key);
    if (existing) return;
    changesRef.current.set(key, {
      original: currentValue,
      current: currentValue,
    });
  }, []);

  const registerChange = useCallback(
    <T,>(key: string, originalValue: T, newValue: T) => {
      changesRef.current.set(key, {
        original: originalValue,
        current: newValue,
      });
      setVersion((v) => v + 1);
    },
    [],
  );

  const resetAll = useCallback(() => {
    changesRef.current.clear();
    setVersion((v) => v + 1);
    onRevert?.();
  }, [onRevert]);

  const acceptAll = useCallback(() => {
    const payload: Record<string, unknown> = {};
    changesRef.current.forEach((entry, key) => {
      payload[key] = entry.current;
    });
    changesRef.current.clear();
    setVersion((v) => v + 1);
    onAccept?.(payload);
  }, [onAccept]);

  const hasChanges = changesRef.current.size > 0;

  // Force re-render via version bump
  void version;

  return (
    <StagedEditContext.Provider
      value={{
        snapshotValue,
        registerChange,
        changes: changesRef.current,
        hasChanges,
        resetAll,
        acceptAll,
      }}
    >
      {children}
    </StagedEditContext.Provider>
  );
}

export function useStagedEdit(): StagedEditContextValue {
  const ctx = useContext(StagedEditContext);
  if (!ctx) {
    throw new Error("useStagedEdit must be used within a StagedEditProvider");
  }
  return ctx;
}
