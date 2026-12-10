// Generated list of the vendored pixelfx effect modules (ids = catalog VENDORED). Static imports so Vite
// bundles exactly these 26 into the lazily loaded FX chunk.
/* eslint-disable */
import * as m0 from '../vendor/pixelfx/src/fx/melee/sword-slash.js'
import * as m1 from '../vendor/pixelfx/src/fx/melee/hammer-smash.js'
import * as m2 from '../vendor/pixelfx/src/fx/melee/spear-sweep.js'
import * as m3 from '../vendor/pixelfx/src/fx/melee/heavy-cleave.js'
import * as m4 from '../vendor/pixelfx/src/fx/nature/vine-whip.js'
import * as m5 from '../vendor/pixelfx/src/fx/lightning/thunderclap.js'
import * as m6 from '../vendor/pixelfx/src/fx/impacts/ground-slam.js'
import * as m7 from '../vendor/pixelfx/src/fx/impacts/hit-spark.js'
import * as m8 from '../vendor/pixelfx/src/fx/impacts/crit-hit.js'
import * as m9 from '../vendor/pixelfx/src/fx/impacts/blunt-hit.js'
import * as m10 from '../vendor/pixelfx/src/fx/water/splash.js'
import * as m11 from '../vendor/pixelfx/src/fx/explosions/small-explosion.js'
import * as m12 from '../vendor/pixelfx/src/fx/lightning/zap-hit.js'
import * as m13 from '../vendor/pixelfx/src/fx/pickups/collect-burst.js'
import * as m14 from '../vendor/pixelfx/src/fx/holy/feather-burst.js'
import * as m15 from '../vendor/pixelfx/src/fx/explosions/implosion.js'
import * as m16 from '../vendor/pixelfx/src/fx/nature/leaf-storm.js'
import * as m17 from '../vendor/pixelfx/src/fx/arcane/mana-burst.js'
import * as m18 from '../vendor/pixelfx/src/fx/holy/divine-shield.js'
import * as m19 from '../vendor/pixelfx/src/fx/holy/heal-aoe.js'
import * as m20 from '../vendor/pixelfx/src/fx/arcane/magic-circle-cast.js'
import * as m21 from '../vendor/pixelfx/src/fx/arcane/time-stop.js'
import * as m22 from '../vendor/pixelfx/src/fx/shadow/hex-sigil.js'
import * as m23 from '../vendor/pixelfx/src/fx/arcane/rune-circle.js'
import * as m24 from '../vendor/pixelfx/src/fx/impacts/parry.js'
import * as m25 from '../vendor/pixelfx/src/fx/fire/fire-ring.js'

export interface FxModule { meta: { size: [number, number]; origin?: [number, number]; duration?: number; loop?: boolean; options?: Record<string, unknown>; actor?: number }; create?: unknown }
export const MODULES: Record<string, FxModule> = {
  'melee/sword-slash': m0 as unknown as FxModule,
  'melee/hammer-smash': m1 as unknown as FxModule,
  'melee/spear-sweep': m2 as unknown as FxModule,
  'melee/heavy-cleave': m3 as unknown as FxModule,
  'nature/vine-whip': m4 as unknown as FxModule,
  'lightning/thunderclap': m5 as unknown as FxModule,
  'impacts/ground-slam': m6 as unknown as FxModule,
  'impacts/hit-spark': m7 as unknown as FxModule,
  'impacts/crit-hit': m8 as unknown as FxModule,
  'impacts/blunt-hit': m9 as unknown as FxModule,
  'water/splash': m10 as unknown as FxModule,
  'explosions/small-explosion': m11 as unknown as FxModule,
  'lightning/zap-hit': m12 as unknown as FxModule,
  'pickups/collect-burst': m13 as unknown as FxModule,
  'holy/feather-burst': m14 as unknown as FxModule,
  'explosions/implosion': m15 as unknown as FxModule,
  'nature/leaf-storm': m16 as unknown as FxModule,
  'arcane/mana-burst': m17 as unknown as FxModule,
  'holy/divine-shield': m18 as unknown as FxModule,
  'holy/heal-aoe': m19 as unknown as FxModule,
  'arcane/magic-circle-cast': m20 as unknown as FxModule,
  'arcane/time-stop': m21 as unknown as FxModule,
  'shadow/hex-sigil': m22 as unknown as FxModule,
  'arcane/rune-circle': m23 as unknown as FxModule,
  'impacts/parry': m24 as unknown as FxModule,
  'fire/fire-ring': m25 as unknown as FxModule,
}
