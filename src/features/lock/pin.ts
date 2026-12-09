/**
 * An optional PIN on a shared phone (docs/02-mobile-pilot.md, "PIN on a shared phone").
 *
 * The PIN and its recovery code are kept on this phone only, as salted
 * PBKDF2 hashes, apart from the shop's data: never in a backup, never synced.
 * It keeps out casual use; it is not encryption.
 */

export const PIN_KEY = "dukaft-pin";
export const TRIES_KEY = "dukaft-pin-tries";
export const PIN_LENGTH = 4;
export const RECOVERY_LENGTH = 8;
/** The app locks again when it comes back after this long away. */
export const LOCK_AFTER_MS = 5 * 60 * 1000;
/** Wrong tries allowed before the lock screen starts to wait. */
export const FREE_TRIES = 5;
const FIRST_WAIT_MS = 30 * 1000;
const LONGEST_WAIT_MS = 15 * 60 * 1000;
const ITERATIONS = 100_000;

/** Where the PIN is kept: localStorage on the phone, a map in tests. */
export type KeyValue = {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
};

type Hashed = { salt: string; hash: string };
type Stored = { pin: Hashed; recovery: Hashed; iterations: number };
type Tries = { wrong: number; waitUntil: number };

export type Check = { ok: true } | { ok: false; waitMs: number };

export const browserStore: KeyValue = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => localStorage.setItem(key, value),
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Nothing stored to remove.
    }
  },
};

export function isPinShaped(value: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(value);
}

/** The recovery code without spaces or dashes, as typed. */
export function cleanRecovery(value: string): string {
  return value.replace(/[\s-]/g, "");
}

/** "12345678" as "1234 5678", easier to write down. */
export function formatRecovery(code: string): string {
  return `${code.slice(0, 4)} ${code.slice(4)}`;
}

export function hasPin(store: KeyValue = browserStore): boolean {
  return read(store) !== null;
}

/** Sets a new PIN and returns a new recovery code, shown once. */
export async function setPin(pin: string, store: KeyValue = browserStore): Promise<string> {
  if (!isPinShaped(pin)) throw new Error("A PIN is four digits.");
  const recovery = randomDigits(RECOVERY_LENGTH);
  const stored: Stored = {
    pin: await hash(pin, ITERATIONS),
    recovery: await hash(recovery, ITERATIONS),
    iterations: ITERATIONS,
  };
  store.set(PIN_KEY, JSON.stringify(stored));
  store.remove(TRIES_KEY);
  return recovery;
}

/** Checks the PIN, counting wrong tries; while the lock screen waits, nothing is checked. */
export async function checkPin(
  pin: string,
  store: KeyValue = browserStore,
  now: number = Date.now(),
): Promise<Check> {
  return attempt(store, now, (stored) => matches(pin, stored.pin, stored.iterations));
}

/** The recovery code opens the app and removes the PIN. Wrong codes count as wrong tries. */
export async function openWithRecovery(
  code: string,
  store: KeyValue = browserStore,
  now: number = Date.now(),
): Promise<Check> {
  const result = await attempt(store, now, (stored) =>
    matches(cleanRecovery(code), stored.recovery, stored.iterations),
  );
  if (result.ok) clearPin(store);
  return result;
}

/** A new PIN in place of the current one; the recovery code stays the same. */
export async function changePin(
  current: string,
  next: string,
  store: KeyValue = browserStore,
  now: number = Date.now(),
): Promise<Check> {
  if (!isPinShaped(next)) throw new Error("A PIN is four digits.");
  const result = await checkPin(current, store, now);
  const stored = read(store);
  if (result.ok && stored) {
    stored.pin = await hash(next, stored.iterations);
    store.set(PIN_KEY, JSON.stringify(stored));
  }
  return result;
}

/** Removes the PIN after checking the current one. */
export async function removePin(
  current: string,
  store: KeyValue = browserStore,
  now: number = Date.now(),
): Promise<Check> {
  const result = await checkPin(current, store, now);
  if (result.ok) clearPin(store);
  return result;
}

/** How long the lock screen still waits before the next try (0: no wait). */
export function waitLeft(store: KeyValue = browserStore, now: number = Date.now()): number {
  return Math.max(0, readTries(store).waitUntil - now);
}

/** The wait after this many wrong tries in a row. */
export function waitAfter(wrong: number): number {
  if (wrong < FREE_TRIES) return 0;
  return Math.min(FIRST_WAIT_MS * 2 ** (wrong - FREE_TRIES), LONGEST_WAIT_MS);
}

/** Whether the app locks again on coming back, given when it was hidden. */
export function lockOnReturn(hiddenAt: number | null, now: number = Date.now()): boolean {
  return hiddenAt !== null && now - hiddenAt >= LOCK_AFTER_MS;
}

async function attempt(
  store: KeyValue,
  now: number,
  test: (stored: Stored) => Promise<boolean>,
): Promise<Check> {
  const stored = read(store);
  if (!stored) return { ok: true };
  const wait = waitLeft(store, now);
  if (wait > 0) return { ok: false, waitMs: wait };
  if (await test(stored)) {
    store.remove(TRIES_KEY);
    return { ok: true };
  }
  const wrong = readTries(store).wrong + 1;
  const waitMs = waitAfter(wrong);
  store.set(TRIES_KEY, JSON.stringify({ wrong, waitUntil: now + waitMs } satisfies Tries));
  return { ok: false, waitMs };
}

function clearPin(store: KeyValue) {
  store.remove(PIN_KEY);
  store.remove(TRIES_KEY);
}

function read(store: KeyValue): Stored | null {
  try {
    const value = JSON.parse(store.get(PIN_KEY) ?? "null") as Stored | null;
    return value?.pin?.hash && value.recovery?.hash ? value : null;
  } catch {
    return null;
  }
}

function readTries(store: KeyValue): Tries {
  try {
    const value = JSON.parse(store.get(TRIES_KEY) ?? "null") as Tries | null;
    return { wrong: Number(value?.wrong) || 0, waitUntil: Number(value?.waitUntil) || 0 };
  } catch {
    return { wrong: 0, waitUntil: 0 };
  }
}

async function matches(value: string, stored: Hashed, iterations: number): Promise<boolean> {
  const { hash: got } = await hash(value, iterations, stored.salt);
  // Same length always; compare every character so the time does not depend on where they differ.
  let diff = got.length ^ stored.hash.length;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ stored.hash.charCodeAt(i);
  return diff === 0;
}

async function hash(value: string, iterations: number, salt?: string): Promise<Hashed> {
  const saltHex = salt ?? toHex(crypto.getRandomValues(new Uint8Array(16)));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(value),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations },
    key,
    256,
  );
  return { salt: saltHex, hash: toHex(new Uint8Array(bits)) };
}

function randomDigits(length: number): string {
  const out: string[] = [];
  const bytes = new Uint8Array(1);
  while (out.length < length) {
    const [byte = 255] = crypto.getRandomValues(bytes);
    if (byte < 250) out.push(String(byte % 10)); // 250 = 25 × 10: no digit more likely
  }
  return out.join("");
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}
