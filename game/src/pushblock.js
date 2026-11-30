// Ember Clash v6 — the Ember Shove (pushblock).
// A defender pinned in blockstun can spend meter to shove the attacker away
// and clear their guard gauge, instead of holding block until the guard
// shatters. It is a defensive resource, not a free escape: it costs 25
// meter, so a fighter who has banked nothing still breaks under pressure,
// and the shove only buys space — the attacker keeps their swing, it just
// lands on air. The defender's guard comes back up after the shove, but
// not freshly timed: the parry window does not reopen, so a shove is never
// a parry setup. The CPU spends the meter only when its guard is already
// strained (PUSHBLOCK_GUARD_MIN), so early-round pressure still breaks
// guards, and the shove is what stops the second and third breaks of a
// round — the blocks that v5 was losing to the guard crush.

export const PUSHBLOCK_COST = 25;
// Guard gauge cleared by one shove: about two blocked kicks' worth, so a
// shove resets a strained guard without erasing a whole round of pressure.
export const PUSHBLOCK_GUARD_RELIEF = 45;
// Pixels per frame the attacker is shoved: they slide back out of jab
// range, and a mid-swing attacker keeps sliding until the swing ends.
export const PUSHBLOCK_SHOVE = 7;
// The defender hops back a step too, so the two fighters separate cleanly.
export const PUSHBLOCK_SELF_PUSH = 2.5;
// The CPU only shoves once its guard is at least this strained: below it,
// holding block is still the right call, and the meter stays banked.
export const PUSHBLOCK_GUARD_MIN = 40;

// True when the fighter can afford a shove right now.
export function pushblockReady(fighter) {
  return fighter.meter >= PUSHBLOCK_COST;
}

// True when a shove is worth the meter: the guard is strained enough that
// another blocked swing could break it, and the attacker is close enough
// that the shove actually buys space. A far-away attacker is no threat to
// the guard, so the meter stays banked for a real press.
export function pushblockWorthIt(fighter, distance) {
  return fighter.guard.value >= PUSHBLOCK_GUARD_MIN
    && fighter.meter >= PUSHBLOCK_COST
    && distance < 170;
}
