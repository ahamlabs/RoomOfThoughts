// One unit is 10 cm. The writer is 5 ft 7 in (170 cm), which puts the eyes at 158.5 cm.
export const FLOOR = -7.5, TALL = 17, EYE = FLOOR + TALL - 1.15;
// Where things stand. One place for the size of the study, so the room, the shelf and your feet agree.
export const WZ = -14;                                        // the window wall; the desk's back edge is at -3.3
export const HALL = { x: 32, back: 40, top: 20.6 };           // side walls at -x and x, the door wall, the ceiling
export const SHELF = { x: 8.5, z: WZ + .55 }, HEARTH = { x: -13.5, z: WZ + .3 }, ARM = { x: -13.5, z: -3.5 }, DOOR = { x: 9, w: 7.4, h: 19.8 };
// The cats' corner: a low cabinet with the food jar, two bowls, and the litter box out of the way.
export const CATS = { shelf: { x: 30.6, z: 16.6 }, bowl: { x: 29, z: 20.6 }, water: { x: 29.6, z: 25.4 }, box: { x: -28.6, z: 37 } };
export const CHESS = { x: 22.6, z: 31 };                      // the chess table, on the rug in the far corner; the middle of the room stays clear
export const MIRROR = { x: -HALL.x + .32, z: 27.1, turn: Math.PI / 2 }; // the tall mirror, flat on the left wall past the bookcases
export const SUN = [.22, -.43, .88];                          // low enough to cross the gap and still land on the desk
