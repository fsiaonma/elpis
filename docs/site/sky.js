// Adapted from the supplied GENESIS-Dive.html. Keep its seeded disk and sky,
// with a fixed camera composition and no timeline, audio or input capture.
(() => {
'use strict';
const camera = `#version 300 es
precision highp float;
uniform vec2 res, mouse;
uniform float time, stage, heat;
uniform vec2 cursor, origin;
#define S smoothstep
#define PI 3.14159265
float unit(){return min(res.y,res.x*1.14);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float zoom(){return mix(1.12,.89,stage);}
vec2 center(){return origin*res/unit()+mouse*.018;}
float bell(float x){return exp(-x*x);}
vec3 flare(vec2 p,float gain){
  float r=length(p);
  vec3 light=vec3(.28,.51,1.)*(.39*exp(-r*13.)+.5*exp(-r*47.));
  light+=vec3(.74,.9,1.)*(.006/(r+.0003)+1.2*bell(r*113.)+2.*bell(r*234.));
  light+=vec3(.45,.7,1.)*(.0018/(abs(p.y)+.0006))*exp(-abs(p.x)*16.);
  light+=vec3(.44,.7,1.)*(.0008/(abs(p.x)+.0007))*exp(-abs(p.y)*35.);
  return light*gain;
}
`;

const noiseGL = `
uniform sampler2D noiseMap;
vec2 noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  return textureLod(noiseMap,(i+f*f*(3.-2.*f)+.5)/512.,0.).rg;
}
float n(vec2 p){return noise2(p).x;}
float fbm(vec2 p){
  float a=.5,v=0.;
  for(int i=0;i<6;i++){
    v+=a*n(p);
    p=mat2(1.66,1.2,-1.2,1.66)*p+6.73;
    a*=.51;
  }
  return v;
}
`;
const skyVertex = `#version 300 es
void main(){
  gl_Position=vec4(vec2(gl_VertexID<<1 & 2,gl_VertexID & 2)*2.-1.,0.,1.);
}`;

const spaceFragment = camera + noiseGL + `
out vec4 outColor;
vec3 nebula(vec2 pos,float birth){
  vec2 p=turn(-.39-mouse.x*.028)*pos;
  p.y/=mix(.57,.46,birth)+mouse.y*.025;
  float r=length(p);
  float a=atan(p.y,p.x)-.016*time+stage*.75;
  float spin=mix(1.58,2.95,birth)*log(r+.03);
  vec2 v=turn(-.018*time+stage*.75-spin)*p;
  float arms=.5+.5*cos(2.*(a-spin)-.9);
  float rim=.32+.088*sin(a*2.-.4)+.024*cos(a*3.);
  float radial=r-rim;
  vec2 q=v*5.1;
  vec2 curl=noise2(q+3.3)+.48*noise2(q*2.3)-.74;
  q+=curl*.47+.42*(noise2(p*9.)-.5)*(1.-birth);
  float dust=fbm(q*1.95+time*.013);
  float grains=fbm(q*9.+dust*3.6);
  float cloud=fbm(q*3.+2.6*dust+grains*.6);
  float lanes=radial+.11*(dust-.5)+.042*(cloud-.5);
  float window=bell((r-.38)*3.3);
  float glow=(.36+.65*arms)*window;
  float ring=bell(lanes*9.);
  float fog=pow(max(0.,dust*.65+cloud*.65+grains*.55-.46),3.);
  float wisp=pow(max(.0,1.-abs(cloud-.47)*2.),9.)*grains*grains;
  float streak=pow(n(vec2(140.*lanes,8.*dust)),5.);
  float bright=(glow*1.22+ring*1.8)*fog+(.3+ring)*wisp*window+.24*streak*ring;
  bright*=S(.11,.26,r)*(1.-S(.68,1.28,r));
  float gold=S(.12,.86,-cos(a-.55)+.6*(dust-.5)+.32*sin(4.*a+3.*r));
  vec3 tint=mix(vec3(.09,.32,1.),vec3(1.,.4,.095),gold);
  tint=mix(tint,vec3(.43,.34,.83),.45*bell((p.x+.04)*6.));
  vec3 gas=tint*(.9*bright+.12*window*arms+.032*window);
  gas+=mix(vec3(.45,.72,1.),vec3(1.,.86,.59),gold)*bright*bright*.94;
  gas+=vec3(.23,.36,.74)*fog*window*.31;
  if(birth>.0){
    float core=exp(-r*8.);
    vec3 galaxy=mix(vec3(.23,.44,1.),vec3(1.,.69,.40),sqrt(core));
    galaxy*=((.15+pow(arms,3.)*2.9)*(.25+fog*4.)*exp(-r*2.7)+core*2.);
    gas=mix(gas,galaxy,birth*.9);
  }
  return gas;
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*res)/unit()-center();
  vec3 color=vec3(.008,.016,.042);
  color+=nebula(p/zoom(),stage);
  color+=flare(p/(1.+stage),.96+.08*sin(time*1.7));
  color+=.013*(n(gl_FragCoord.xy)-.5);
  outColor=vec4(1.-exp(-color*1.12),1.);
}`;

const particleVertex = camera + `
layout(location=0) in vec4 seed;
out vec4 tint;
out float spike;
void main(){
  float u=seed.x,v=seed.y,w=seed.z,h=seed.w;
  float size=1.,light=1.;
  vec2 p;
  vec3 rgb;
  spike=0.;
  if(h<.069){
    float z=fract(w-stage*.81-time*.00098);
    p=(vec2(u,v)-.5)*vec2(2.5,1.8)/(z+.25);
    p+=mouse*.032/(z+.45);
    light=(.24+10.*pow(h/.069,12.))*(.65+.35*sin(time*1.5+u*611.))*(1.-S(.83,1.,z))*S(0.,.1,z);
    rgb=mix(vec3(.39,.65,1.),vec3(1.,.75,.47),pow(fract(u*41.),4.));
    size=(1.3+3.*pow(h/.069,9.))/(.6+z);
    if(h>.0684){size*=6.;spike=1.;}
  }else{
    float birth=S(.08,.83,stage);
    float width=w+v+fract(h*133.)-1.5;
    float a=u*2.*PI;
    float radius=.32+.088*sin(a*2.-.4)+.024*cos(a*3.);
    float r=radius+width*(.078+.42*pow(h,3.))+.009*sin(8.*a+v*3.);
    float angle=a+.016*time+(.25*sin(time*.055))*(.45-r);
    float orbit=.011*sin(r*40.+a*5.)+.021*sin(a*5.+w*3.)+.08*(fract(h*51.)-.5);
    r+=orbit;
    float galRadius=pow(v,1.06)*.87;
    float spiral=2.95*log(galRadius+.03)+.45+.016*time-stage*.75;
    float galAngle=spiral+step(.5,u)*PI+width*.79+pow(h,4.)*a;
    r=mix(r,galRadius,birth);
    angle=mix(angle,galAngle,birth);
    p=r*vec2(cos(angle),(mix(.57,.46,birth)+mouse.y*.025)*sin(angle));
    p.y+=.025*(h-.5)*birth;
    p=turn(.39+mouse.x*.028)*p*zoom();
    p+=mouse*.012*(v-.5);
    vec2 delta=cursor-center()-p;
    float influence=exp(-length(delta)*13.)*heat;
    p+=turn(.8)*delta*influence*1.1;
    float warm=S(.08,.84,-cos(angle-.55)+.3*sin(4.*angle+3.*r)+.8*(w-.5));
    rgb=mix(vec3(.3,.59,1.),vec3(1.,.72,.42),warm);
    rgb=mix(rgb,vec3(1.,.91,.83),.45*pow(v,4.));
    light=(.16+1.15*pow(fract(w*317.),5.))*(.68+.32*sin(time*1.7+u*111.));
    light*=S(.05,.21,r)+birth*.68;
    size=1.15+1.86*pow(fract(w*317.),6.);
  }
  tint=vec4(rgb,light);
  gl_Position=vec4((p+center())*2.*unit()/res,0.,1.);
  gl_PointSize=max(1.,size*max(.7,unit()/930.));
}`;
const particleFragment = `#version 300 es
precision highp float;
in vec4 tint;
in float spike;
out vec4 result;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=length(q);
  float g=exp(-16.*d*d);
  if(spike>.5){
    g=.023*exp(-d*7.)+.84*exp(-d*53.)+.097*exp(-min(abs(q.x),abs(q.y))*127.-d*8.);
  }
  result=vec4(tint.rgb*g*tint.a,1.);
}`;

function renderer(canvas, small) {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false});
  if (!gl) throw Error('WebGL 2 unavailable');
  function program(vertex,fragment){
    const handle=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(handle,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(handle);
    if(!gl.getProgramParameter(handle,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(handle));
    const loc={};
    return (values)=>{
      gl.useProgram(handle);
      for(const [name,v] of Object.entries(values)){
        if(!(name in loc))loc[name]=gl.getUniformLocation(handle,name);
        if(loc[name]===null)continue;
        if(name.endsWith('Map'))gl.uniform1i(loc[name],v);
        else if(Array.isArray(v))gl.uniform2fv(loc[name],v);
        else gl.uniform1f(loc[name],v);
      }
    };
  }
  let seed=7921;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function texture(index,size,format,data){
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+index);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,format===gl.RED?gl.R8:gl.RG8,size,size,0,format,gl.UNSIGNED_BYTE,data);
  }
  texture(0,512,gl.RG,Uint8Array.from({length:512*512*2},()=>random()*256));
  const maxStars = small.matches ? 26000 : 96000;
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from({length:maxStars*4},random),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
  const space=program(skyVertex,spaceFragment),stars=program(particleVertex,particleFragment);

  return function draw(uniforms, quality) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const budget = small.matches ? 380000 : 1620000;
    const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt(budget/(width*height))) * quality;
    const w = Math.max(1, Math.floor(width*scale)), h = Math.max(1, Math.floor(height*scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const values = {...uniforms, res:[w,h], noiseMap:0, origin:small.matches ? [0,0] : [.216,-.008]};
    gl.disable(gl.BLEND);
    space(values);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    stars(values);
    gl.drawArrays(gl.POINTS,0,Math.round(Math.min(maxStars,small.matches ? 26000 : maxStars)*quality));
  };
}

const canvas = document.querySelector('[data-sky]');
if (!canvas) return;
const controls = document.querySelector('[data-sky-controls]');
const pause = controls.querySelector('[data-pause]');
const next = controls.querySelector('[data-next]');
const small = matchMedia('(max-width: 760px)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const values = {stage:1, time:0, heat:0, cursor:[0,0], mouse:[0,0]};
let draw, frame, last, paused = false, visible = false, failed = false;
let slow = 0, quality = 1, over = false;
function fallback() {
  cancelAnimationFrame(frame);
  canvas.hidden = controls.hidden = true;
}
function tick(now) {
  frame = requestAnimationFrame(tick);
  const dt = now-last;
  if (dt < (small.matches ? 39 : 31)) return;
  last = now;
  slow = dt > 70 ? slow+1 : 0;
  if (slow >= 8 && quality > .65) {
    quality *= .8;
    slow = 0;
  }
  values.time += Math.min(dt,100)*.0008;
  values.heat += ((over ? .56 : 0)-values.heat)*.1;
  values.mouse.forEach((v,i) => values.mouse[i] += ((over ? values.cursor[i] : 0)-v)*.07);
  draw(values,quality);
}
function sync() {
  cancelAnimationFrame(frame);
  if (failed || still.matches) return fallback();
  if (!visible || document.hidden) return;
  try {
    draw ||= renderer(canvas, small);
    canvas.hidden = controls.hidden = false;
    draw(values,quality);
    last = performance.now();
    if (!paused) frame = requestAnimationFrame(tick);
  } catch (error) {
    failed = true;
    fallback();
    console.warn('Elpis sky', error.message);
  }
}
pause.onclick = () => {
  paused = !paused;
  pause.setAttribute('aria-label',paused ? pause.dataset.play : pause.dataset.pause);
  pause.classList.toggle('paused',paused);
  sync();
};
next.onclick = () => {
  values.stage = 1-values.stage;
  next.querySelector('span').textContent = values.stage ? next.dataset.galaxy : next.dataset.nebula;
  sync();
};
canvas.parentElement.addEventListener('pointermove', event => {
  if (paused || event.pointerType !== 'mouse') return;
  const rect = canvas.getBoundingClientRect();
  const unit = Math.min(rect.height, rect.width*1.14);
  if (!unit) return;
  over = true;
  values.cursor = [(event.clientX-rect.left-rect.width/2)/unit,(rect.top+rect.height/2-event.clientY)/unit];
});
canvas.parentElement.addEventListener('pointerleave', () => { over = false; });
canvas.addEventListener('webglcontextlost', () => { failed = true; fallback(); });
document.addEventListener('visibilitychange',sync);
still.addEventListener('change',sync);
window.addEventListener('resize',sync);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
}).observe(canvas.parentElement);
})();
