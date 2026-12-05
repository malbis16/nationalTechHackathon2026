"use client";

import { useCallback, useEffect, useState, type DependencyList } from "react";
import { useCurrentUser, useWorkspace } from "./use-workspace";

export type AsyncState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; error: unknown };

/**
 * Loads client-side data (services read localStorage, which only exists in the browser).
 * Re-runs automatically when the data workspace (own ↔ simulated) or the active household changes;
 * `reload()` re-runs it on demand, e.g. after a mutation.
 */
export function useAsyncData<T>(load: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const { mode } = useWorkspace();
  const { userId } = useCurrentUser();

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setState({ status: "ready", data }),
      (error: unknown) => active && setState({ status: "error", error }),
    );
    return () => {
      active = false;
    };
    // `load` is recreated every render; callers declare its real inputs in `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version, mode, userId]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { state, reload };
}
