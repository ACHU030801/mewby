# Companions

Each companion lives in its own folder here: `<id>/art.tsx` draws it and exports its `companion` entry, and
`<id>/life.css` holds its own looks and life. Every companion is drawn whole (head to feet, never a head or a bust) and
lives the same day in the quick note's bubble as the panda first did: it sits (or stands), breathes, blinks, watches
the pointer, grins, waves, tilts its head, hums, hops, jumps for a filed note, dances when asked, naps after a long
quiet spell, gets cross at a habit left waiting, and gets up and strolls a little way and back. It strolls in its own
way (`gait`): on two feet, on four legs, in hops, with a waddle, or slithering.

The whole panda (`sitting-panda/`) is the reference: read its `art.tsx` from top to bottom before drawing, and look at
its contact sheet (see "Checking your work") to see every state.

## Who edits what

| File | Owner |
| --- | --- |
| `kit.tsx` (palette `C`, `Eyes`, `EyeClips`, `round`, `mirror`, the `Avatar` type) | shared: don't edit; say what you need |
| `index.ts` (the list, aliases) | shared: don't edit |
| `life.css` (the life every companion shares) | shared: don't edit; override in your own `life.css` |
| `gaits/quadruped.css` | the cat's helper (Mewby is the pilot for four legs) |
| `gaits/hop.css` | the bunny's helper (pilot for hops) |
| `gaits/waddle.css` | the penguin's helper (pilot for waddles) |
| `gaits/slither.css` | the snake's helper |
| `<id>/art.tsx`, `<id>/life.css` | that companion's helper |

Everything outside this folder is out of bounds for a companion's helper: no edits to `floating/Cat.tsx`,
`floating/App.tsx`, `desktop/main.mjs`, `floating/floating.css`, `src/styles/avatars.css` or
`floating/Companion3D.tsx`; in this folder, `3d/` is shared too (see `3d/README.md`). Several people work in this tree at once: no git commands that change anything, no
`npm install`, no builds or app installs, no servers of your own, and never anything under
`~/Library/Application Support/Mewby` (the user's real notes).

## Drawing

- **The box.** `viewBox="0 0 64 64"`. The ground is `y = 61.6`: feet, paws, a tail tip or a coil rest on it. The first
  child is the soft shadow on the ground, `<ellipse className="av-shadow" cx="32" cy="61.6" …>` filled with a radial
  gradient of `C.deep` fading out (copy the panda's). At rest the figure fills the height about as the panda does:
  the top of its head or ears near `y = 3…8`, and it stays inside `x = 4…60`. A jump may rise to `y = -14` and a
  twirl or a wave may reach a little past the sides; nothing is cut off there.
- **Whole bodies.** Head, body, all four legs or both arms and legs, feet or paws, a tail where it has one. People
  stand whole at the Guy's scale (`guy/art.tsx`): a big head, about 28 to 32 units from the top of the hair to the chin,
  a neck, shoulders, arms with hands, legs and shoes, the whole figure from about `y = 4` to the ground.
- **Painted, not flat.** Like the panda and Ginger: each companion has its own gradients in `<defs>`, light from the
  upper left (radial gradients around `cx 0.35, cy 0.25`), a darker edge away from it, a paler muzzle, chest or belly,
  inner ears, rosy cheeks (`.av-blush`), warm glowing eyes with two glints (`Eyes` with an `EyeSpec` that has `glint`
  and `glint2`), and rounded strokes (`round`). No black outlines: Cat.tsx puts a faint rim around the whole figure, or
  a soft glow when `glow: true` (set it for painted companions, as the panda does).
- **Ids.** The same drawing appears several times on one page, so every gradient, clip and filter id starts with the
  `uid` prop: `const id = (n: string) => \`${uid}-<two letters>-${n}\``.
- **Its own self.** Keep each companion's colours and signature features (named in your brief). Original designs only:
  no copyrighted or trademarked characters, and no likeness of a real person unless the user gives photos and asks for
  one. People wear tasteful everyday clothes, and are never drawn sexualized.
- **Small sizes.** It must read at 44 px (the picker) and 56 px (the bubble) as well as at 128 px. Faces carry
  the character: big kind eyes, clear expressions.

## The parts

The shared life moves parts by class name. Give your drawing the same structure as the panda's (the classes are what
matter; add any groups of your own inside them). Parts only a state shows start hidden with `opacity="0"`. (*) A companion that rests standing leaves its
`av-stance` shown: the picker and the binder's sidebar mark show the drawing without its life (no `is-lively`), so
legs hidden by default would be missing there.

```
svg.cat.av.av-<id>.is-lively.gait-<kind>      (Cat.tsx adds these classes; you draw what goes inside)
  ellipse.av-shadow                     the shadow on the ground: shrinks in a jump, widens for a nap
  g.av-body                             the whole figure: jumps, hops and twirls (about the ground's middle, 32 61.6)
    g.av-stance        opacity 0 *      the legs it stands and walks on (shown while standing, walking, dancing)
      g.av-step.av-step-left            each leg swings from its hip (--life-step-left / -right)
      g.av-step.av-step-right
    g.av-torso                          everything above the legs: rises to stand, sways to hum, shakes when cross,
                                        breathes slowly asleep (turns about --life-torso-origin)
      g.av-breath                       breathes all the time, huffs when cross
        g.av-up                         the awake, upright body; goes while it naps lying down
          (body, belly, tail …)
          g.av-arms                     its arms or front legs at rest; goes when cross
            g.av-arm-left               waves, cheers in a jump, stretches on waking, swings as it walks, dances
              g.av-palm   opacity 0     the palm or paw pad shown while that arm is raised
            g.av-arm-right              the other arm (the panda's holds its bamboo); swings in the dance
          g.av-crossed     opacity 0    arms folded (or its own cross pose): shown when cross
          g.av-seat                     the sitting legs, haunches or base: hidden while standing
            g.av-stomp                  the foot that stamps when cross
        g.av-nap           opacity 0    its body lying down for a nap (behind the head)
          g.av-dream                    a foot, a paw or the tail tip that twitches in a dream
        g.av-head                       turns and tilts; settles onto its paws to nap (--life-nap-head)
          g.av-ear.av-ear-left / -right ears perk with --perk (or brows, antennae, a crown: their own rules)
          g.av-face
            g.av-calm                   face parts shown except when cross (the panda's eye patches)
            <Eyes …/>  (g.av-eyes)      the eyes that follow the pointer and blink (from kit.tsx)
            .av-happy                   happy closed eyes (^ ^): a grin, a hum, the dance, a jump
            .av-shut   opacity 0        closed sleeping eyes
            g.av-glare opacity 0        cross eyes: heavy brows slanting down to the nose, eyes cut flat beneath
            g.av-blush                  rosy cheeks (ellipses), rosier when happy, cross or asleep
            .av-smile                   its resting mouth
            g.av-grin  opacity 0        an open grin
            .av-frown  opacity 0        a small frown
            g.av-bubble opacity 0       a bubble at its nose while it naps (--life-bubble-origin)
        g.av-nap-front     opacity 0    what lies before the head while it naps: paws under the chin, a prop hugged
        g.av-zzz           opacity 0    three Z paths rising (asleep)
        g.av-notes         opacity 0    two music notes, each a g (hum, dance)
```

## The states

Cat.tsx (the life engine) and App.tsx put these classes on the svg. Each must show clearly on your companion:

| Class | When | Shows |
| --- | --- | --- |
| (none) | resting | its rest pose: sitting (animals) or standing (people, the robot); breathing (`life-idle`, 4.8 s) |
| `is-blink`, `is-twitch-left/right` | every few seconds | eyes blink; an ear (or brow, antenna, crown, tail) flicks |
| `is-open` | the note is open | ears perk (`--perk: 0.7`) |
| `is-sleepy` | the binder is closed | eyes half shut |
| `is-smile` | a grin now and then, the pointer over it (1.8 s) | happy eyes, an open grin, rosy |
| `is-hop` | a little hop (560 ms) | `av-body` hops |
| `is-wave` | waving hello (1.9 s) | the left arm swings beside the head, palm out, grinning |
| `is-tilt` | curious (2 s); `--life-tilt` is 1 or -1 | head tilted 9°, ears up |
| `is-hum` | humming (2.9 s) | happy eyes, swaying, notes rising, rosy |
| `is-dance` | the menu's Happy Dance (3.25 s) | up on its feet, bouncing on a 0.4 s beat, head bobbing, kicks, a paw up, notes; a twirl at 2.4 s; ta-da |
| `is-happy` | a note filed, a habit done (about 780 ms) | a jump: up with a paw in the air, legs tucked, shadow shrinking |
| `is-angry` | a habit left waiting (until done) | its cross pose: arms folded, glaring brows, frown, big pink cheeks; a stamp twice and a huff every 3.2 s |
| `is-standing` | it got up to stroll | standing on its feet (or side on, on four legs) |
| `is-walking` (+ `is-walk-left`, `is-hurry`) | strolling right (or left); carried fast | its gait: a 600 ms cycle, 340 ms when hurrying |
| `is-asleep` | a nap after 12 quiet minutes | lying down at its spot: eyes shut, Zs, rosy, a nose bubble, a dream twitch, slow breaths |
| `is-asleep` + `is-standing` | asleep while out strolling | dozing on its feet, head nodding, Zs |
| `is-waking` | just woken (1.1 s) | eyes shut, a yawn (grin), a stretch of the left arm |

Faces and poses (what shows and what hides) work with reduced motion too; everything that moves sits inside
`@media (prefers-reduced-motion: no-preference)`.

## Your life.css

The shared rules are written `.cat.is-lively …`. Set where your parts turn and how far they move with variables on
your svg, and override anything with one class more, `.cat.is-lively.av-<id> …`, so yours wins whatever the order
the sheets load in:

```css
.av-<id> {
  --life-torso-origin: 32px 60px;   /* where the torso turns and sways */
  --life-stand: 8.5px;              /* how far the torso rises to stand (0px for one that rests standing) */
  --life-step-left: 25.4px 47px;    /* each hip */
  --life-step-right: 38.6px 47px;
  --life-arm-left: 23px 32px;       /* each shoulder */
  --life-arm-right: 41px 32px;
  --life-head-origin: 32px 33px;    /* where the head tilts */
  --life-doze-head: rotate(7deg) translateY(1.2px);                  /* nodding off on its feet */
  --life-nap-head: translate(-8px, 20px) rotate(-11deg) scale(0.9);  /* the head settled for a nap */
  --life-nap-zzz: translate(-10px, 14px);
  --life-nap-shadow: scale(1.6, 1);
  --life-bubble-origin: 34.2px 28.2px;                               /* its nostril */
  --life-dream-origin: 48px 57px;
  --life-stomp-origin: 25px 51px;
  --life-tuck-origin: 32px 52px;
  --life-dance-notes: translate(-1px, 7px);
}
```

The values above are the panda's, and they are the fallbacks for any you leave out. A companion that rests standing
(people, the robot, the penguin) leaves its stance shown, sets `--life-stand: 0px` (the walk's and the dance's bobs
are measured from it, so it bobs about its own height), tucks its stance itself in the jump (the shared tuck moves
`av-seat`), and stamps a foot of its stance when cross. The shared walk swings only `av-arm-left` (the panda's right paw holds its bamboo): swing the right arm against it in
your own life.css (`animation: life-arm 600ms ease-in-out -300ms infinite`, 340 ms and -170 ms hurrying).
`src/styles/avatars.css` gives some parts `transform-box: fill-box` (`.av-wing`, `.av-tail`, `.av-ear`, `.av-antenna`
…); where you write their origins in grid units, set `transform-box: view-box` on them in your own rule. If its nap
drawing has its own head (curled up),
hide `.av-head` while it naps, and give the nap head its own shut eyes. Keep your companion's existing touches (the
dog's tongue, the princess's crown, the snake's tongue …): they are already in your `life.css`, so adjust them to the
new drawing.

## Gaits

Set `gait` in your `companion` entry (along with `lively: true`). Cat.tsx adds `gait-<kind>` to the svg.

- **biped** (default): the shared walk in `life.css` (each leg strides from its hip, the body rises over the passing
  leg and leans into the walk, the free arm swings).
- **quadruped**: rests sitting, facing us. Standing and walking, it turns side on: a `g.av-side` (`opacity="0"`, a
  direct child of `av-body`, *not* inside `av-torso`) holds the whole figure side on, facing right, standing on the
  ground line, with its own `g.av-side-head` (wearing the face classes above: `.av-eyes`, `.av-happy`, `.av-shut`,
  `.av-glare` …, so moods show side on too), `g.av-side-tail`, and four legs `g.av-leg-fn`, `g.av-leg-ff`,
  `g.av-leg-bn`, `g.av-leg-bf` (near and far, front and back; the far ones drawn behind and a little darker). While
  standing, the front view (`av-torso`, `av-stance`) hides and `av-side` shows; walking left, `av-side` turns about
  `x = 32`. A trot: the near front and far back legs swing together, the other pair half a cycle behind, the body
  bobbing, the head nodding, the tail swaying. For the dance it may rise on its hind legs facing us (`av-stance` as
  hind legs, front paws up). The rules go in `gaits/quadruped.css`, written `.cat.is-lively.gait-quadruped …` with
  variables for what differs between companions; its header lists the parts and variables.
- **hop**: rests sitting, facing us; gets about in hops (up and forward, legs stretched behind, landing on the front
  feet, back legs gathering, a pause). The pilot chooses side on (an `av-side` as above, with `av-leg-front`,
  `av-leg-back`) or facing the way it goes, and writes it down in `gaits/hop.css`.
- **waddle**: walks facing us, rocking from foot to foot (the torso tipping about the feet), each foot (`av-step-left`,
  `av-step-right`) lifting as the body tips onto the other, the wings (`av-wing-left`, `av-wing-right`) held out a
  little. In `gaits/waddle.css`.
- **slither**: rests coiled, facing us; uncoils side on (`av-side`) and slithers, a wave running down the body from
  head to tail, the head held up and steady. Chromium animates a path's `d` in CSS keyframes (`d: path("…")`), which
  suits a body that bends. In `gaits/slither.css`.

All gaits keep the walk's clock: one cycle in 600 ms, 340 ms when hurrying (desktop/main.mjs moves the bubble at the
same speed for everyone).

## Checking your work

The lab server runs at `http://localhost:5391` (started by the lead; if it does not answer, stop and say so in your
report rather than starting another). Scripts live in `/private/tmp/claude-501/s/468637093044/scratchpad/pw`.

```sh
# Every state at once, held at telling moments; read the PNG with the Read tool and look closely at each cell.
node /private/tmp/claude-501/s/468637093044/scratchpad/pw/sheet.mjs <id> <out.png> 84
node …/sheet.mjs <id> <out.png> 84 'dark=1'                 # each cell on light and on a dark desktop
node …/sheet.mjs <id> <out.png> 44 'cols=12'                # picker size
node …/sheet.mjs <id> <out.png> 160 'only=nap,cross,dance'  # a closer look at some cells
node …/sheet.mjs <id> <out.png> 96 'cells=walk 0~is-standing+is-walking~0;walk 1~is-standing+is-walking~100'  # your own
RM=1 node …/sheet.mjs <id> <out.png> 84                     # reduced motion: poses and faces, no movement
```

The sheet loads only your companion, so another helper's half-finished file can't break it. Put your output under
`/private/tmp/claude-501/s/468637093044/scratchpad/agents/<id>/`. Type-check with
`npx tsc --noEmit -p tsconfig.json 2>&1 | grep companions/<id>` (errors in other folders belong to others).
