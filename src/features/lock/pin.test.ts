import { describe, expect, it } from "vitest";
import {
  changePin,
  checkPin,
  formatRecovery,
  hasPin,
  isPinShaped,
  lockOnReturn,
  LOCK_AFTER_MS,
  openWithRecovery,
  PIN_KEY,
  removePin,
  setPin,
  waitAfter,
  waitLeft,
  type KeyValue,
} from "./pin";

function memory(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: (k) => data.get(k) ?? null,
    set: (k, v) => void data.set(k, v),
    remove: (k) => void data.delete(k),
  };
}

const T0 = 1_000_000;

describe("PIN", () => {
  it("is four digits", () => {
    expect(isPinShaped("1234")).toBe(true);
    for (const bad of ["123", "12345", "12a4", " 1234", ""]) expect(isPinShaped(bad)).toBe(false);
  });

  it("opens with the right PIN only, and keeps no PIN in plain text", async () => {
    const store = memory();
    expect(hasPin(store)).toBe(false);
    expect(await checkPin("0000", store)).toEqual({ ok: true }); // no PIN: always open
    const code = await setPin("4821", store);
    expect(code).toMatch(/^\d{8}$/);
    expect(hasPin(store)).toBe(true);
    expect(store.data.get(PIN_KEY)).not.toContain("4821");
    expect(store.data.get(PIN_KEY)).not.toContain(code);
    expect(await checkPin("4821", store, T0)).toEqual({ ok: true });
    expect(await checkPin("4820", store, T0)).toEqual({ ok: false, waitMs: 0 });
  });

  it("waits after five wrong tries, doubling, and a reload does not reset it", async () => {
    const store = memory();
    await setPin("4821", store);
    for (let i = 0; i < 4; i++)
      expect(await checkPin("1111", store, T0)).toEqual({ ok: false, waitMs: 0 });
    expect(await checkPin("1111", store, T0)).toEqual({ ok: false, waitMs: 30_000 });
    // Even the right PIN is not checked while waiting.
    expect(await checkPin("4821", store, T0 + 10_000)).toEqual({ ok: false, waitMs: 20_000 });
    // The wait is in the store, so a fresh page sees it too.
    const reloaded: KeyValue = { get: store.get, set: store.set, remove: store.remove };
    expect(waitLeft(reloaded, T0 + 10_000)).toBe(20_000);
    expect(await checkPin("1111", store, T0 + 30_000)).toEqual({ ok: false, waitMs: 60_000 });
    expect(await checkPin("4821", store, T0 + 90_000)).toEqual({ ok: true });
    expect(waitLeft(store, T0 + 90_000)).toBe(0);
    expect(await checkPin("1111", store, T0 + 90_000)).toEqual({ ok: false, waitMs: 0 }); // count starts again
  });

  it("never waits longer than 15 minutes", () => {
    expect(waitAfter(4)).toBe(0);
    expect(waitAfter(5)).toBe(30_000);
    expect(waitAfter(6)).toBe(60_000);
    expect(waitAfter(30)).toBe(15 * 60_000);
  });

  it("the recovery code opens the app and removes the PIN", async () => {
    const store = memory();
    const code = await setPin("4821", store);
    expect(await openWithRecovery("00000000", store, T0)).toMatchObject({ ok: false });
    expect(hasPin(store)).toBe(true);
    expect(await openWithRecovery(formatRecovery(code), store, T0)).toEqual({ ok: true });
    expect(hasPin(store)).toBe(false);
  });

  it("changes the PIN only with the current one, keeping the recovery code", async () => {
    const store = memory();
    const code = await setPin("4821", store);
    expect(await changePin("0000", "7777", store, T0)).toMatchObject({ ok: false });
    expect(await checkPin("4821", store, T0)).toEqual({ ok: true });
    expect(await changePin("4821", "7777", store, T0)).toEqual({ ok: true });
    expect(await checkPin("4821", store, T0)).toMatchObject({ ok: false });
    expect(await checkPin("7777", store, T0)).toEqual({ ok: true });
    await expect(changePin("7777", "77", store, T0)).rejects.toThrow();
    expect(await openWithRecovery(code, store, T0)).toEqual({ ok: true });
  });

  it("removes the PIN only with the current one", async () => {
    const store = memory();
    await setPin("4821", store);
    expect(await removePin("1234", store, T0)).toMatchObject({ ok: false });
    expect(hasPin(store)).toBe(true);
    expect(await removePin("4821", store, T0)).toEqual({ ok: true });
    expect(hasPin(store)).toBe(false);
  });

  it("a broken stored value counts as no PIN", () => {
    const store = memory();
    store.set(PIN_KEY, "{not json");
    expect(hasPin(store)).toBe(false);
  });

  it("locks again after five minutes away", () => {
    expect(lockOnReturn(null, T0)).toBe(false);
    expect(lockOnReturn(T0, T0 + LOCK_AFTER_MS - 1)).toBe(false);
    expect(lockOnReturn(T0, T0 + LOCK_AFTER_MS)).toBe(true);
  });
});
