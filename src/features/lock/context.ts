import { createContext, useContext } from "react";

export type LockApi = { lock: () => void };

export const LockContext = createContext<LockApi>({ lock: () => {} });

/** "Lock now", for Settings. */
export function useLock(): LockApi {
  return useContext(LockContext);
}
