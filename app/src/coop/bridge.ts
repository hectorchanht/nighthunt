// Engine seam for co-op: the hosted prototype engine stays byte-identical, so the co-op client reads
// the engine's weapon fire through a runtime seam, never a source edit. fireWeapon is a top-level
// function declaration of the engine's classic script (a writable window property) and the engine's
// loop calls it by name every time a weapon comes off its own cooldown. The wrapper runs the engine's
// fireWeapon first and returns its result unchanged; only when the engine really fired (true) does the
// shell hear the weapon key. A shell failure never breaks the engine's fire.

type FireWeapon = ((w: { key?: string }) => unknown) & { __nhCoop?: true }

/** Wrap the engine's fireWeapon. Returns null on success, or the reason the seam is unavailable. */
export function hookFireWeapon (onFire: (key: string) => void, onFail: (e: unknown) => void, w: { fireWeapon?: FireWeapon } = window as never): string | null {
  const orig = w.fireWeapon
  if (typeof orig !== 'function') return 'engine fireWeapon not found'
  if (orig.__nhCoop) return null
  const wrapped: FireWeapon = function (this: unknown, weapon) {
    const fired = orig.call(this, weapon)
    if (fired) { try { onFire(String(weapon?.key ?? '')) } catch (e) { onFail(e) } }
    return fired
  }
  wrapped.__nhCoop = true
  w.fireWeapon = wrapped
  return null
}
