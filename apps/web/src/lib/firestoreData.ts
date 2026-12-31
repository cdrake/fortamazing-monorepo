import { deleteField } from "firebase/firestore";

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && Object.getPrototypeOf(v) === Object.prototype;

/**
 * Firestore rejects `undefined`, so drop those keys at every level.
 * Class instances (serverTimestamp(), Timestamp, Date) must pass through untouched.
 */
export function omitUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => (v === undefined ? null : omitUndefined(v))) as T;
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, omitUndefined(v)]),
  ) as T;
}

/** For updateDoc: a top-level `undefined` means the user cleared the field, so delete it. */
export function toUpdate(data: object): Record<string, any> {
  return Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, v === undefined ? deleteField() : omitUndefined(v)]),
  );
}
