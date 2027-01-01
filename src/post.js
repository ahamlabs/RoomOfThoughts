// Final picture: the room is drawn once with smoothed edges, then glow, then one last pass for tone, grain, lens fringing and vignette.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const VERT = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const Film = {
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, k: { value: 1 }, res: { value: new THREE.Vector2(1, 1) }, toneMappingExposure: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
  fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; uniform float t,k; uniform vec2 res;
  #define toneMapping noTone
  #include <tonemapping_pars_fragment>
  #undef toneMapping
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  vec3 srgb(vec3 c){ return mix(pow(c,vec3(.41666))*1.055-vec3(.055),c*12.92,vec3(lessThanEqual(c,vec3(.0031308)))); }
  void main(){ vec2 d=v-.5; float r=dot(d,d); vec2 o=d*r*.0075*k; vec3 c=vec3(texture2D(tDiffuse,v+o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-o).b); c=srgb(ACESFilmicToneMapping(c));
    float l=dot(c,vec3(.3,.6,.1)); c+=(h(floor(v*res)+floor(t*18.)*17.)-.5)*(.055*k)*(1.-l*.7); c*=1.-smoothstep(.16,.62,r)*.62; gl_FragColor=vec4(c,1.); }`,
};
// Runs before the glow. Some GPUs return infinite or undefined values on sharp metal highlights; the glow would
// smear a single such pixel across the whole view, so each one is replaced or capped here.
const Guard = {
  uniforms: { tDiffuse: { value: null } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
  fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; bool bad(float x){ return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u; } bool bad(vec3 c){ return bad(c.r)||bad(c.g)||bad(c.b); }
  void main(){ vec3 c=texture2D(tDiffuse,v).rgb; if(bad(c)){ vec2 p=1./vec2(textureSize(tDiffuse,0)); vec3 s=vec3(0.); float n=0.; for(int i=0;i<4;i++){ vec3 q=texture2D(tDiffuse,v+p*2.*vec2(i<2?-1.:1.,i%2==0?-1.:1.)).rgb; if(!bad(q)){ s+=clamp(q,0.,4.); n+=1.; } } c=n>0.?s/n:vec3(0.); }
    c=max(c,0.); float m=max(c.r,max(c.g,c.b)); if(m>6.) c*=6./m; gl_FragColor=vec4(c,1.); }`,
};
// Smooth edges found in the finished picture: far cheaper than drawing every edge several times, for machines that need it.
const Edges = {
  uniforms: { tDiffuse: { value: null } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
  fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; float l(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
  void main(){ vec2 p=1./vec2(textureSize(tDiffuse,0)); vec3 m=texture2D(tDiffuse,v).rgb; float M=l(m),a=l(texture2D(tDiffuse,v+p*vec2(-1.,-1.)).rgb),b=l(texture2D(tDiffuse,v+p*vec2(1.,-1.)).rgb),c=l(texture2D(tDiffuse,v+p*vec2(-1.,1.)).rgb),d=l(texture2D(tDiffuse,v+p).rgb);
    float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d))); if(hi-lo<max(.035,hi*.11)){ gl_FragColor=vec4(m,1.); return; }
    vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float k=1./(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03125,.0078125)); g=clamp(g*k,-8.,8.)*p;
    vec3 A=.5*(texture2D(tDiffuse,v+g*(1./3.-.5)).rgb+texture2D(tDiffuse,v+g*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(tDiffuse,v-g*.5).rgb+texture2D(tDiffuse,v+g*.5).rgb); float L=l(B); gl_FragColor=vec4(L<lo||L>hi?A:B,1.); }`,
};
export class Post {
  constructor(r, scene, cam) {
    Object.assign(this, { r, scene, cam }); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.room = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true }); this.flat = new THREE.WebGLRenderTarget(4, 4, o); this.quad = new FullScreenQuad(); this.guard = new THREE.ShaderMaterial(Guard); this.film = new THREE.ShaderMaterial(Film); this.edges = new THREE.ShaderMaterial(Edges); this.done = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .2, .55, 1.15); this.bloom.renderToScreen = false;
  }
  // Two samples are enough once the picture is finer than the screen's own dots.
  size(w, h, pr) { const W = Math.max(1, Math.round(w * pr)), H = Math.max(1, Math.round(h * pr)), n = Math.min(this.samples ?? 4, pr >= 1.4 ? 2 : 4), g = this.half ?? 1; if (this.room.samples !== n) { this.room.samples = n; this.room.dispose(); } this.room.setSize(W, H); this.fx = !n; this.done.setSize(n ? 4 : W, n ? 4 : H); this.flat.setSize(W, H); if (g) this.bloom.setSize(Math.max(8, Math.round(W * g)), Math.max(8, Math.round(H * g))); this.film.uniforms.res.value.set(w * Math.min(pr, 1.5), h * Math.min(pr, 1.5)); }
  pass(m, from, to) { m.uniforms.tDiffuse.value = from.texture; this.quad.material = m; this.r.setRenderTarget(to); this.quad.render(this.r); }
  render(dt, t, grain, glow = true) {
    const r = this.r, u = this.film.uniforms; u.t.value = t % 97; u.k.value = grain ? 1 : 0; u.toneMappingExposure.value = r.toneMappingExposure; r.setRenderTarget(this.room); r.render(this.scene, this.cam); const auto = r.autoClear; r.autoClear = false; this.pass(this.guard, this.room, this.flat); if (glow && this.half !== 0) this.bloom.render(r, null, this.flat, dt, false); if (this.fx) { this.pass(this.film, this.flat, this.done); this.pass(this.edges, this.done, null); } else this.pass(this.film, this.flat, null); r.setRenderTarget(null); r.autoClear = auto;
  }
}
