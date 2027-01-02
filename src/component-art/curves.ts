/** The activation functions, one number at a time. */
import { gelu, sigmoid } from "./numbers.js";

export type Curve = (v: number) => number;

/** The function of a name; a name that is not known changes nothing. */
export function curveOf(name: string, alpha = 0.3, clip = 6): Curve {
  const curves: Record<string, Curve> = {
    relu: (v) => Math.max(0, v),
    relu6: (v) => Math.min(6, Math.max(0, v)),
    clipped_relu: (v) => Math.min(clip, Math.max(0, v)),
    leaky_relu: (v) => (v < 0 ? alpha * v : v),
    elu: (v) => (v < 0 ? alpha * (Math.exp(v) - 1) : v),
    gelu,
    swish: (v) => v * sigmoid(v),
    sigmoid,
    tanh: Math.tanh,
    // One value against two others that are 0.
    softmax: (v) => Math.exp(v) / (Math.exp(v) + 2),
  };
  return (Object.hasOwn(curves, name) ? curves[name] : undefined) ?? ((v) => v);
}
