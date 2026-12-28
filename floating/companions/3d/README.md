# Companions in 3D

In the quick note's bubble each companion is shown as a hand-built 3D model wherever WebGL works, in place of its
flat drawing. The model lives in the companion's own folder, `floating/companions/<id>/model.ts`, which exports
`model: ModelFactory`. `3d/models.ts` finds it by itself (no list to edit).

The runtime (`3d/runtime.ts`) does everything models share: the renderer, the lights (soft from the upper left, a cool
rim from behind), the camera, the shadow, the Zs and the music notes, the face's state, and the pace. Each frame it
reads the life's state classes off the bubble's svg (the same classes the flat drawing's CSS reads) into a
`LifeFrame`, eased and timed on the shared keyframes (`3d/motion.ts`). It lifts, squashes and turns your model's
`root` (jumps, hops, which way it faces, the dance's twirl) and calls your `apply(frame)` to pose the parts. When the
face should change, it calls your `drawFace(face)`.

The whole panda (`sitting-panda/model.ts`) is the reference: read it from top to bottom before building, then
`3d/kit.ts` (`LifeFrame`, `Model`, `ModelConfig`, `Face`) and `3d/runtime.ts`.

## Who edits what

A companion's helper edits only `floating/companions/<id>/model.ts` (and, if it helps, more `.ts` files in the same
folder). Everything in `3d/` is shared: don't edit it, and say what you need. Also off limits: other companions'
folders, the flat drawing's files (`art.tsx`, `life.css`), anything outside `floating/companions/`, git, npm installs,
builds, servers of your own, and `~/Library/Application Support/Mewby`.

## Building it

- **The same figure as the flat drawing.** Seen from the front at rest, the model must look like `art.tsx`: the same
  parts at the same sizes and places, and the same colours. Units are the flat drawing's grid: world
  `x = gx - 32`, `y = 61.6 - gy` (up from the ground under it), `z` toward the viewer. Read the flat drawing's
  coordinates and build from them.
- **Rounded shapes in code, no files.** Scaled spheres (share one `SphereGeometry`), capsules, lathes, tubes, and
  shapes bent vertex by vertex where needed (the panda's head is widened low for its cheeks).
  `MeshPhysicalMaterial` with `sheen` for fur and cloth, `MeshStandardMaterial` for the rest; colours taken from
  the flat drawing's gradients (a mid tone, since the lights add the shading). Keep it modest: a few dozen meshes, no
  shadow maps, no geometry rebuilt every frame unless it must bend (a snake).
- **A whole figure, from every side.** The twirl spins it all the way round and walking turns it, so model the back
  and the sides: a tail, the back of the hair, wings, a jacket's back.
- **Its face is the flat face.** Draw the flat drawing's own face paths (eyes, happy eyes, shut eyes, glare, blush,
  nose, smile, grin, frown) into a canvas texture and press it onto the head with `DecalGeometry`, as the panda does.
  `drawFace(face)` redraws it for `face.eyes` (open, happy, shut, glare), `face.lid` (a blink), `face.px`/`py` (the
  pupils following the pointer), `face.mouth` (smile, grin, frown), `face.blush` and `face.swell`. A muzzle, nose or
  beak may stand out in 3D where the flat drawing shows one.
- **`config`.** Where its Zs rise and notes pop (`zs`, `notes`; at its head, as in the flat drawing), its shadow's size
  (`shadow`), how far it turns to walk, to nap and to stand still on a stroll, and how far its head follows the pointer
  (`turn`); how far the dance's notes drop (`notes.danceLow`, 7 if left out). The panda's
  numbers are a good start.

## Posing it (`apply(frame)`)

The frame carries the life as numbers; map each onto your parts as the panda does:

| Frame | Pose |
| --- | --- |
| `stand`, `rise`, `up` | getting up from its rest pose: the torso rises (`rise` 1 = stood up), legs go under it |
| `bob` | for one that rests standing (people, the robot, the penguin): the walk's and the dance's bob about its standing height (panda units, scale to yours) |
| `lie` | its nap pose (lying, curled), eased 0…1; `facing` already turns it by `config.turn.nap` |
| `crossed` | its cross pose (arms folded …) |
| `raiseL`, `raiseR` (degrees) | an arm raised: waving, cheering in the jump, the dance's paws, the wake-up stretch |
| `swing`, `stride`, `step`, `gait` | the walk: arm swing, each leg's stride and lift (biped); `gait` is the cycle 0…1 for other gaits |
| `kickL`, `kickR`, `tuck`, `stomp` | dance kicks, legs tucked in the jump, a foot stamped when cross |
| `sway`, `forward`, `shake`, `bx`, `by` | the torso swaying (hum, dance, walk), leaning into the walk, shuddering when cross; breathing |
| `yaw`, `pitch`, `roll`, `headRoll` | the head: toward the pointer, a curious tilt or a doze nod, the dance's bob |
| `perk`, `flickL`, `flickR` | ears (or brows, antennae, a crown, fins): perked or drooping, a flick |
| `rustle`, `dream` | something it carries or wears stirring; a foot or tail tip twitching in a dream |
| `on(c)`, `once(c, s)`, `t`, `motion` | anything else of its own (a tail swish, a tongue flick, smoke puffs), on the same classes as its flat life |

`bubble` (a group whose first child is a sprite made with `bubbleTexture()`) is shown, grown and faded for you;
put it at its nose.

## Gaits in 3D

- **biped**: as the panda: legs swing from the hips on `stride`/`step`, the arms swing on `swing`.
- **quadruped**: it rests sitting facing us; standing (`stand`, `up`) it gets onto all four legs, and walking it turns
  nearly side on (`config.turn.walk` about 1.2–1.4) and trots from `gait`: the near front and far back legs together,
  the other pair half a cycle behind, the body bobbing, the head nodding, the tail swaying.
- **hop**: from `gait`: crouch, spring up and forward with the hind legs stretched behind, land on the front feet.
- **waddle**: facing us (`config.turn.walk` small): the body rolls from foot to foot about the feet, each foot
  lifting in turn, the wings out a little.
- **slither**: side on; a wave travels down the body from `gait`, the head held steady.

A gait drawn side on (quadruped, hop, slither) stays side on in the flat drawing while it stands still out on a stroll
(looking about before it walks on or heads home). Set `config.turn.stand` (about `turn.walk`, or a little less for a
three-quarter view) and the runtime keeps it turned the way it was going there; left out, it turns back to face us.

Keep the 3D gait in step with the flat one (same cycle, same feel), so the bubble moving across the screen matches.

## Checking your work

The lab server runs at `http://localhost:5391` (started by the lead; if it does not answer, stop and say so). It
may not notice a `model.ts` in a folder that had none: if the sheet still shows the old model, run
`touch /private/tmp/claude-501/s/468637093044/scratchpad/lab/sheet3d-main.ts` (that only changes its time) and render
again.

```sh
node /private/tmp/claude-501/s/468637093044/scratchpad/pw/sheet3d.mjs <id> <out.png> 150          # every state
node …/sheet3d.mjs <id> <out.png> 150 1                    # on a dark desktop
node …/sheet3d.mjs <id> <out.png> 200 0 orbit              # turned round: front, sides, back
node …/sheet3d.mjs <id> <out.png> 200 0 'only=rest,nap'    # a closer look at some cells
node …/sheet.mjs <id> <out.png> 150                         # the flat drawing's sheet, to compare against
```

Read each PNG with the Read tool and compare it closely with the flat drawing. Type-check with
`npx tsc --noEmit -p tsconfig.json 2>&1 | grep companions/<id>`.
