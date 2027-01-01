/**
 * A plan nobody has edited takes the current defaults, so it moves when the live rates arrive.
 * An edited plan keeps every figure the person was looking at.
 */
export function followDefaults<P, S extends { readonly plan: P; readonly planEdited: boolean }>(
  slice: S,
  defaults: P,
): S {
  return slice.planEdited || slice.plan === defaults ? slice : { ...slice, plan: defaults };
}
