import './life.css';
import './gaits/quadruped.css';
import './gaits/hop.css';
import './gaits/waddle.css';
import './gaits/slither.css';
import type { CSSProperties } from 'react';
import type { Avatar, AvatarId } from './kit';
import { companion as cCat } from './cat/art';
import { companion as cGinger } from './ginger/art';
import { companion as cOrange } from './orange/art';
import { companion as cRider } from './rider/art';
import { companion as cDog } from './dog/art';
import { companion as cPrincess } from './princess/art';
import { companion as cSnake } from './snake/art';
import { companion as cOwl } from './owl/art';
import { companion as cFox } from './fox/art';
import { companion as cBunny } from './bunny/art';
import { companion as cSittingPanda } from './sitting-panda/art';
import { companion as cPenguin } from './penguin/art';
import { companion as cFrog } from './frog/art';
import { companion as cDragon } from './dragon/art';
import { companion as cBear } from './bear/art';
import { companion as cHamster } from './hamster/art';
import { companion as cUnicorn } from './unicorn/art';
import { companion as cRobot } from './robot/art';
import { companion as cGuy } from './guy/art';
import { companion as cGal } from './gal/art';
import { companion as cSwimmer } from './swimmer/art';

/** Every companion, in the picker's order: Mewby first, the default. */
export const AVATARS: Avatar[] = [
  cCat,
  cGinger,
  cOrange,
  cRider,
  cDog,
  cPrincess,
  cSnake,
  cOwl,
  cFox,
  cBunny,
  cSittingPanda,
  cPenguin,
  cFrog,
  cDragon,
  cBear,
  cHamster,
  cUnicorn,
  cRobot,
  cGuy,
  cGal,
  cSwimmer,
];

export const DEFAULT_AVATAR: AvatarId = 'cat';

/**
 * Ids that no longer have a companion of their own, and the one that took their place: the whole cat became Mewby, and
 * the whole panda the only panda. A setting saved under an old id still finds its companion.
 */
const ALIASES: Record<string, AvatarId> = { 'sitting-cat': 'cat', panda: 'sitting-panda' };

/** The id a companion is known by now, for a stored or old one; unknown ids are Mewby. */
export const canonicalCompanion = (id: string | null | undefined): AvatarId =>
  (id && ALIASES[id]) || AVATARS.find((a) => a.id === id)?.id || DEFAULT_AVATAR;

export const avatarById = (id: string | null | undefined): Avatar => {
  const want = canonicalCompanion(id);
  return AVATARS.find((a) => a.id === want) ?? AVATARS[0];
};

/** The numbers each avatar's CSS reads: pupil travel and widening, and where the head turns about. */
export const avatarStyle = (a: Avatar): CSSProperties =>
  ({
    '--av-tx': a.travel.x,
    '--av-ty': a.travel.y,
    '--av-dx': a.dilate.x,
    '--av-dy': a.dilate.y,
    '--av-pivot': `${a.pivot[0]}px ${a.pivot[1]}px`,
  }) as CSSProperties;
