const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const HOSTED_TARGETS = 20;
export type TargetRule = { distinct: string; accepts: (ids: readonly string[]) => boolean };

/** Every write that takes several IDs checks its list here. A hosted run keeps the earlier limit, elsewhere the vendor decides. */
export function targetRule(hosted: boolean): TargetRule {
  const maximum = hosted ? HOSTED_TARGETS : Infinity;
  return {
    distinct: hosted ? `1 to ${maximum} distinct` : "distinct",
    accepts: (ids) => ids.length <= maximum && new Set(ids).size === ids.length && ids.every((id) => uuid.test(id)),
  };
}
