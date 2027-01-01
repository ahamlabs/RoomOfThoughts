// The pictures on the walls. art/1.jpg hangs in frame 1, art/2.png in frame 2, and so on up to 12.
// A number with no picture gets no frame at all. Whatever is hung is faded to suit the room.
import * as THREE from 'three';
import { WZ, HALL, HEARTH } from './place.js';
import { TYPES, hang, fade } from './frames.js';
import { fuse } from './smooth.js';

const H = Math.PI / 2, R = HALL.x - .02, B = HALL.back - .02;
// frame number, where it hangs, x, y, z, turn, the largest width and height a picture may take there
export const FRAMES = [
  [1, 'over the fireplace', HEARTH.x, 9.1, WZ + .02, 0, 6.2, 5.3], [2, 'left wall, near the window', -R, 7, -7.5, H, 7.4, 7], [3, 'left wall, behind the armchair', -R, 7, 3.6, H, 7.4, 8], [4, 'window wall, right of the bookcases', 24.6, 7.2, WZ + .02, 0, 9.6, 7.2],
  [5, 'right wall, past the bookcases', R, 7.2, 8, -H, 7, 7.2], [6, 'right wall, past the lamp', R, 7.4, 25, -H, 8.4, 6.6], [7, 'door wall, left of the door', 22.4, 7.4, B, Math.PI, 8.4, 6.6], [8, 'door wall, right of the door', -4.4, 7.6, B, Math.PI, 9.2, 6.6],
  [9, 'door wall, far right', -21.4, 7.5, B, Math.PI, 8.2, 6.8], [10, 'window wall, left of the fireplace', -25.4, 7, WZ + .02, 0, 7.4, 7], [11, 'left wall, past the bookcases', -R, 7.2, 36.4, H, 4.4, 6.4], [12, 'right wall, far corner', R, 7.2, 35, -H, 7, 6.8],
];
const get = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.naturalWidth ? ok(i) : no()); i.onerror = no; i.src = src; });
function print(img) { const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(2, Math.round(img.naturalWidth * k)); c.height = Math.max(2, Math.round(img.naturalHeight * k)); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#e8dfcb'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); const p = x.getImageData(0, 0, c.width, c.height); fade(p.data, c.width, c.height); x.putImageData(p, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export class Pictures {
  constructor(scene, box, mat) { this.scene = scene; this.box = box; this.prints = []; this.m = { gilt: mat(0x7d6238, { metalness: .25, roughness: .62 }), slip: mat(0x3a2718, { roughness: .7 }), mount: mat(0xcfc4ab, { roughness: 1 }) }; this.ready = this.load(); }
  async load() {
    let l; try { const r = await fetch('art/list.json', { cache: 'no-store' }); l = r.ok ? await r.json() : null; } catch { }
    if (Array.isArray(l)) return Promise.all([...hang(l)].map(([n, f]) => get('art/' + encodeURIComponent(f)).then(i => this.frame(n, i)).catch(() => { })));
    return Promise.all(FRAMES.map(async ([n]) => { for (const t of TYPES) { try { return this.frame(n, await get(`art/${n}.${t}`)); } catch { } } }));       // a plain web host cannot list a folder, so try the names
  }
  frame(n, img) {
    const [, , x, y, z, ry, W, H2] = FRAMES[n - 1], a = img.naturalWidth / img.naturalHeight, w = Math.min(W, H2 * a), h = w / a, { gilt, slip, mount } = this.m, box = this.box, t = print(img), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.userData.frame = n; this.scene.add(g); box(w + 1.5, h + 1.5, .1, mount, 0, 0, .05, g, false);
    for (const [X, Y, A, C] of [[0, h / 2 + .85, w + 2.1, .4], [0, -h / 2 - .85, w + 2.1, .4], [w / 2 + .85, 0, .4, h + 2.1], [-w / 2 - .85, 0, .4, h + 2.1]]) box(A, C, .3, gilt, X, Y, .15, g); for (const [X, Y, A, C] of [[0, h / 2 + .04, w + .16, .08], [0, -h / 2 - .04, w + .16, .08], [w / 2 + .04, 0, .08, h], [-w / 2 - .04, 0, .08, h]]) box(A, C, .06, slip, X, Y, .12, g, false);
    const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0, roughness: 1 }), p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.z = .115; p.receiveShadow = true; g.add(p); this.prints.push(m); fuse(g, [p]);
  }
}
