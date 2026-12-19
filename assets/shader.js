/* Mesh-gradient ground, built to the scrolltide shader house style:
   integer-lattice hashing, seamless loop on u_progress, five-stop palette blended in linear light,
   film grain + dither, DPR capped, pauses off screen, still frame under reduced motion. */
(function () {
  var HEADER = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_progress;
uniform float u_period;
uniform int u_seed;
out vec4 fragColor;
#define TAU 6.28318530718
`;

  var NOISE = `
uint st_mix(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
uint st_hash(ivec3 c){uvec3 u=uvec3(c);return st_mix(u.x*0x8da6b343u^st_mix(u.y*0xd8163841u^st_mix(u.z*0xcb1ab31fu^uint(u_seed))));}
float st_rand(ivec3 c){return float(st_hash(c)>>8)*(1.0/16777216.0);}
vec3 st_grad(ivec3 c){uint h=st_hash(c);return vec3(float(h&1023u),float((h>>10)&1023u),float((h>>20)&1023u))/511.5-1.0;}
float st_noise(vec3 p,int period){
  ivec3 i=ivec3(floor(p));vec3 f=fract(p);vec3 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  int z0=i.z%period; int z1=(z0+1)%period;
  float a=dot(st_grad(ivec3(i.x,i.y,z0)),f-vec3(0.0,0.0,0.0));
  float b=dot(st_grad(ivec3(i.x+1,i.y,z0)),f-vec3(1.0,0.0,0.0));
  float c=dot(st_grad(ivec3(i.x,i.y+1,z0)),f-vec3(0.0,1.0,0.0));
  float d=dot(st_grad(ivec3(i.x+1,i.y+1,z0)),f-vec3(1.0,1.0,0.0));
  float e=dot(st_grad(ivec3(i.x,i.y,z1)),f-vec3(0.0,0.0,1.0));
  float g=dot(st_grad(ivec3(i.x+1,i.y,z1)),f-vec3(1.0,0.0,1.0));
  float h=dot(st_grad(ivec3(i.x,i.y+1,z1)),f-vec3(0.0,1.0,1.0));
  float k=dot(st_grad(ivec3(i.x+1,i.y+1,z1)),f-vec3(1.0,1.0,1.0));
  return 1.6*mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),mix(mix(e,g,u.x),mix(h,k,u.x),u.y),u.z);
}
float st_fbm(vec2 p,float progress,int period,int octaves){
  float sum=0.0;float amp=0.5;int per=period;mat2 turn=mat2(0.8,0.6,-0.6,0.8);
  for(int k=0;k<8;k++){
    if(k>=octaves)break;
    sum+=amp*st_noise(vec3(p,progress*float(per)),per);
    p=turn*p*2.03+vec2(13.1,7.7);
    amp*=0.5;per*=2;
  }
  return sum;
}
`;

  var COLOR = `
vec3 st_toLinear(vec3 c){return pow(c,vec3(2.2));}
vec3 st_toSrgb(vec3 c){return pow(max(c,0.0),vec3(1.0/2.2));}
vec3 st_ramp(float x){
  x=clamp(x,0.0,1.0)*4.0;
  vec3 c=mix(st_toLinear(PAL_0),st_toLinear(PAL_1),smoothstep(0.0,1.0,x));
  c=mix(c,st_toLinear(PAL_2),smoothstep(1.0,2.0,x));
  c=mix(c,st_toLinear(PAL_3),smoothstep(2.0,3.0,x));
  return mix(c,st_toLinear(PAL_4),smoothstep(3.0,4.0,x));
}
vec3 st_finish(vec3 linear,vec2 frag,float progress){
  vec2 uv=frag/u_resolution;
  float edge=1.0-smoothstep(0.2,1.2,length((uv-0.5)*vec2(u_resolution.x/u_resolution.y,1.0))*1.1);
  linear*=mix(1.0-VIGNETTE,1.0,edge);
  int frame=int(progress*u_period*24.0);
  ivec3 cell=ivec3(ivec2(frag),frame);
  vec3 c=st_toSrgb(linear);
  c+=(st_rand(cell)-0.5)*GRAIN;
  c+=(st_rand(cell+ivec3(0,0,7919))+st_rand(cell+ivec3(0,0,104729))-1.0)/255.0;
  return clamp(c,0.0,1.0);
}
`;

  var PAL = ['#070605', '#120D07', '#6B4A00', '#FFD400', '#FFF6DC'];
  var DIALS = { SCALE: '1.0', WARP: '1.15', PERIOD_CELLS: '2', GRAIN: '0.028', VIGNETTE: '0.56' };

  function v3(hex) {
    var n = parseInt(hex.slice(1), 16);
    return 'vec3(' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) { return (v / 255).toFixed(3); }).join(',') + ')';
  }

  var FRAG = HEADER +
    PAL.map(function (c, i) { return '#define PAL_' + i + ' ' + v3(c); }).join('\n') + '\n' +
    Object.keys(DIALS).map(function (k) { return '#define ' + k + ' ' + DIALS[k]; }).join('\n') + '\n' +
    NOISE + COLOR + `
void main(){
  vec2 frag=gl_FragCoord.xy;
  vec2 p=(frag-0.5*u_resolution)/u_resolution.y*SCALE;
  float t=u_progress;
  vec2 q=vec2(st_fbm(p,t,PERIOD_CELLS,3),st_fbm(p+vec2(5.2,1.3),t,PERIOD_CELLS,3));
  float n=st_fbm(p+WARP*q,t,PERIOD_CELLS,4);
  float x=clamp(0.20+0.74*n+0.08*p.y,0.0,1.0);
  fragColor=vec4(st_finish(st_ramp(x),frag,t),1.0);
}`;

  var VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID&1)<<2),float((gl_VertexID&2)<<1))-1.0;gl_Position=vec4(p,0.0,1.0);}`;

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
    return s;
  }

  function mount(canvas) {
    var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return null;
    var vs = compile(gl, gl.VERTEX_SHADER, VERT), fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    var uRes = gl.getUniformLocation(prog, 'u_resolution');
    var uProg = gl.getUniformLocation(prog, 'u_progress');
    var uTime = gl.getUniformLocation(prog, 'u_time');
    var uPer = gl.getUniformLocation(prog, 'u_period');
    gl.uniform1i(gl.getUniformLocation(prog, 'u_seed'), 7);
    var PERIOD = 14;
    gl.uniform1f(uPer, PERIOD);
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var visible = false, raf = null, start = performance.now(), progress = 0.18;

    function size() {
      var r = canvas.getBoundingClientRect();
      var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uRes, w, h);
      }
    }

    function draw(t) {
      gl.uniform1f(uProg, t);
      gl.uniform1f(uTime, t * PERIOD);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now) {
      size();
      progress = ((now - start) / 1000 / PERIOD) % 1;
      draw(progress);
      raf = requestAnimationFrame(frame);
    }

    size();
    draw(progress);

    if (reduced) return { set: function () {} };

    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && raf === null) { start = performance.now() - progress * PERIOD * 1000; raf = requestAnimationFrame(frame); }
      else if (!visible && raf !== null) { cancelAnimationFrame(raf); raf = null; }
    }, { rootMargin: '80px' }).observe(canvas);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && raf !== null) { cancelAnimationFrame(raf); raf = null; }
      else if (!document.hidden && visible && raf === null) { raf = requestAnimationFrame(frame); }
    });

    if (window.ResizeObserver) new ResizeObserver(function () { size(); draw(progress); }).observe(canvas);
    return { set: function () {} };
  }

  window.MeshGround = { mount: mount };
  function boot() {
    [].forEach.call(document.querySelectorAll('canvas[data-shader]'), function (c) { mount(c); });
  }
  function whenIdle(fn){ if ('requestIdleCallback' in window) requestIdleCallback(fn, {timeout: 1500}); else setTimeout(fn, 800); }
  if (document.readyState === 'complete') whenIdle(boot);
  else window.addEventListener('load', function(){ whenIdle(boot); });
  if (false) document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
