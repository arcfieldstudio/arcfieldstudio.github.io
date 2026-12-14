import { scene01 } from './scene01.js';
import { scene02 } from './scene02.js';
import { scene03 } from './scene03.js';
import { scene04 } from './scene04.js';
import { scene05 } from './scene05.js';
import scene06 from './scene06.js';

export const SCENES = [scene01, scene02, scene03, scene04, scene05, scene06];

export function getSceneById(id) {
  return SCENES.find((s) => s.id === id) || null;
}
