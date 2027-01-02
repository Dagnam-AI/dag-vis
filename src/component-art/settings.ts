/**
 * Reads the settings of a component. They may come from a form that is being typed in, so a
 * value that makes no sense is the default, never an error.
 */
import { clamp } from "./numbers.js";

/** The settings of a component, under the names it has them. */
export type SettingValues = Readonly<Record<string, unknown>>;

/** How a window treats the edge of what it slides over. */
export type Padding = "same" | "valid" | readonly number[];

export class Settings {
  constructor(private readonly values: SettingValues) {}

  /** The same settings with these in place of their own. */
  with(values: SettingValues): Settings {
    return new Settings({ ...this.values, ...values });
  }

  has(key: string): boolean {
    return this.values[key] !== undefined;
  }

  /** Whether a setting is exactly this. */
  is(key: string, value: string): boolean {
    return this.values[key] === value;
  }

  number(key: string, fallback: number, low: number, high: number): number {
    const raw = this.values[key];
    const v = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
    return typeof v === "number" && Number.isFinite(v)
      ? clamp(v, low, high)
      : fallback;
  }

  whole(key: string, fallback: number, low = 1, high = 1e12): number {
    return Math.round(this.number(key, fallback, low, high));
  }

  flag(key: string, fallback: boolean): boolean {
    const v = this.values[key];
    return typeof v === "boolean" ? v : fallback;
  }

  /** One of the choices; the first is the default. */
  choice<T extends string>(key: string, ...choices: readonly [T, ...T[]]): T {
    return choices.find((c) => c === this.values[key]) ?? choices[0];
  }

  /** "224,224,3" or [224, 224, 3]; `undefined` in it is not known. */
  list(key: string): (number | undefined)[] {
    const raw = this.values[key];
    const entries: unknown[] = Array.isArray(raw)
      ? raw
      : typeof raw === "string"
        ? raw.split(",").filter((v) => v.trim() !== "")
        : [];
    return entries.slice(0, 8).map((v) => {
      const n = Number(v);
      return Number.isInteger(n) ? n : undefined;
    });
  }

  /** "same", "valid", a number for every side, or `{ mode, value }`. */
  padding(fallback: "same" | "valid"): Padding {
    const raw = this.values.padding;
    const { mode, value } = (
      typeof raw === "object" && raw !== null && !Array.isArray(raw)
        ? raw
        : typeof raw === "string"
          ? { mode: raw }
          : { mode: "explicit", value: raw }
    ) as { mode?: unknown; value?: unknown };
    if (mode === "same" || mode === "valid") return mode;
    const sides: unknown[] = Array.isArray(value) ? value : [value];
    return sides.length > 0 &&
      sides.every((v) => typeof v === "number" && Number.isInteger(v) && v >= 0)
      ? (sides as number[])
      : fallback;
  }
}
