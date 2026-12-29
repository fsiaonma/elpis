// Elpis · Hope. One continuous orbit, independent of the document router.
(() => {
'use strict';
const box = document.querySelector('.site .cosmos');
const canvas = box.querySelector('[data-sky]');
const controls = box.querySelector('[data-sky-controls]');
const pause = controls.querySelector('[data-pause]');
const next = controls.querySelector('[data-next]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const intro = box.querySelector('.intro');
// Translation key, arrival time and paused preview time (seconds).
const stops = [
  ['rings',0,0], ['hole',12,21], ['tunnel',27,32], ['binary',37.5,47], ['hope',53,62.5]
];
let still = false, scene = 0;

function labels() {
  pause.classList.toggle('paused', still);
  pause.setAttribute('aria-label', still ? pause.dataset.play : pause.dataset.pause);
  next.querySelector('span').textContent = next.dataset[stops[scene][0]];
}

function createScene() {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL2');
  // Instanced, individually lit ice fragments distributed on the same plane
// as the analytic ring. Only the local belt is needed at this distance.
const vertexIce=`#version 300 es
precision highp float;
uniform vec3 centre,axisRing;
uniform vec2 res,focus;
uniform float radius,seconds;
out vec2 point;
flat out vec4 crystal;
flat out float opacity;
float hash(float x){
  float a=fract(x*.1031);
  a*=a+33.33;
  a*=a+a;
  return fract(a);
}
void main(){
  float i=float(gl_InstanceID)+.17;
  float size=hash(i+317.);
  float a=hash(i+2.),b=hash(i+834.),c=hash(i+77.);
  vec3 along=normalize(vec3(axisRing.y,-axisRing.x,0.));
  vec3 across=cross(axisRing,along);
  vec3 passage=normalize(vec3(-1.33,-.836,-.96));
  float angle=atan(dot(passage,across),dot(passage,along));
  float r=1.155+1.14*b;
  float orbit=angle+(a-.5)*1.75+(.025+.014*(r-1.82))*(seconds-11.);
  vec3 p=centre+r*(cos(orbit)*along+sin(orbit)*across)+axisRing*(c-.5)*.069;
  float z=p.z;
  float coverage=smoothstep(.04,.24,z)*(1.-smoothstep(1.1,2.8,z));
  coverage*=smoothstep(1.15,1.4,r)*(1.-smoothstep(2.,2.29,r));
  coverage*=.15+.85*smoothstep(.025,.042,abs(r-1.825));
  float alpha=.25+.75*hash(i+4.);
  opacity=coverage*alpha;
  if(z<=.045||opacity<.006||length(cross(normalize(p),centre))<1.&&dot(normalize(p),centre)<length(p)){
    gl_Position=vec4(-3.,-3.,0.,1.);return;
  }
  vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1));
  point=corners[gl_VertexID];
  vec2 pos=3.614208*p.xy/z;
  float diameter=(.00031+.00055*size+.0064*pow(size,32.))*3.614208/z;
  float width=clamp(diameter,.0026,.12);
  float spin=7.*a+seconds*(c-.5)*1.63;
  vec2 local=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*point;
  vec2 uv=focus+(pos+width*local)*radius*res.y/res;
  gl_Position=vec4(uv*2.-1.,0.,1.);
  crystal=vec4(a,c,spin,width);
}`;
const fragmentIce=`#version 300 es
precision highp float;
in vec2 point;
flat in vec4 crystal;
flat in float opacity;
uniform vec2 res,border,traveller;
uniform float portrait;
out vec4 outputColor;
void main(){
  vec2 uv=gl_FragCoord.xy/res;
  vec2 p=point*vec2(1.,1.1+crystal.x*.6);
  float a=atan(p.y,p.x);
  float edge=length(p)+.078*sin(a*5.+crystal.x*3.)+.07*cos(3.*a);
  if(edge>.885)discard;
  vec3 N=normalize(vec3(p,sqrt(max(.0,.76-dot(p,p)))));
  N=normalize(floor(N*3.+.5));
  vec3 L=normalize(vec3(sin(crystal.z-.78),cos(crystal.z-.78),.24));
  float bright=max(0.,dot(N,L));
  vec3 color=mix(vec3(.077,.142,.239),vec3(1.37,1.26,1.09),pow(bright,1.8));
  color+=vec3(.15,.37,.51)*pow(edge,6.);
  color+=vec3(.72,.89,1.)*(1.-smoothstep(.003,.013,crystal.w));
  float mask=mix(smoothstep(border.x,border.y,uv.x),1.-smoothstep(border.x,border.y,uv.y),portrait);
  mask*=1.-.78*max(smoothstep(.81,.97,uv.y),smoothstep(.71,.83,uv.x)*(1.-smoothstep(.04,.16,uv.y)));
  float nearby=smoothstep(.018,.07,length((uv-traveller)*res/res.y));
  outputColor=vec4(color,opacity*mask*nearby*(1.-smoothstep(.72,.89,edge)));
}`;

  const space=gl.createProgram(),ice=gl.createProgram();
  let program=space;
  function compile(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  compile(gl.VERTEX_SHADER,`#version 300 es
  void main(){
    gl_Position=vec4(vec2(gl_VertexID<<1 & 2,gl_VertexID & 2)*2.-1.,0.,1.);
  }`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
#define S smoothstep
#define PI 3.14159265
uniform vec2 res, focus, traveller, drift, beacon;
uniform float time, radius, scaleSuit, tilt, motion, epoch, portrait, phase, seconds;
uniform vec2 hole, border, mark;
uniform float reach, side, lock, flight, plunge;
uniform float horizon, roll, transit, iris, clockSuit, approach;
uniform vec3 centre, axisRing;
const float lens=3.614208;
out vec4 frag;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float bell(float v){return exp(-v*v);}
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

vec2 hash22(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.xx+a.yz)*a.zy);
}
float pin(vec2 p, float scale,float size){
  vec2 a=p*scale;
  vec2 st=hash22(floor(a));
  vec2 dist=fract(a)-.16-.68*st;
  float mag=fract(st.y*123.28);
  return pow(mag,23.)*exp(-dot(dist,dist)/size);
}

float nearHit(vec3 p,vec3 d,float r){
  float z=dot(p,d);
  float h=r*r-dot(p,p)+z*z;
  return h>0.&&z>0.?z-sqrt(h):1e4;
}
vec3 sunVector=normalize(vec3(.88,.58,.16));
vec3 bands(vec3 norm){
  vec3 p=norm;
  p.xy=turn(-.425)*p.xy;
  float y=asin(clamp(p.y,-1.,1.));
  float x=atan(p.x,-p.z)+.011*time;
  vec2 q=vec2(x,y);
  // Differential rotation and a vortex disturb the layers of the atmosphere.
  vec2 vortex=vec2(.48,-.235);
  vec2 delta=(q-vortex)*vec2(1.,2.5);
  float r=length(delta);
  q=vortex+(turn(4.*exp(-60.*r*r))*delta)/vec2(1.,2.5);
  q.x+=.076*sin(q.y*19.)+.022*sin(y*51.);
  float k=fbm(q*vec2(8.,19.));
  float l=fbm(q*vec2(25.,74.)+k*3.);
  q.y+=.034*(l-.5)+.052*(k-.5);
  float b=fbm(q*vec2(1.1,27.));
  float f=fbm(q*vec2(9.,243.)+k);
  float g=fbm(q*vec2(34.,890.)+l);
  float value=.71*b+.24*f+.21*g+.037*sin(q.y*47.);
  vec3 c=mix(vec3(.058,.19,.265),vec3(.34,.62,.72),S(.29,.58,value));
  c=mix(c,vec3(.99,.91,.74),S(.46,.735,value));
  c=mix(c,vec3(.78,.42,.245),S(.69,.87,value));
  return c*(.36+.7*l+.58*g);
}

float capsule(vec3 p,vec3 a,vec3 b,float r){
  vec3 v=b-a;
  float k=clamp(dot(p-a,v)/dot(v,v),0.,1.);
  return length(p-a-v*k)-r;
}
float panelBox(vec3 p,vec3 b,float r){
  vec3 q=abs(p)-b;
  return length(max(q,.0))+min(max(q.x,max(q.y,q.z)),.0)-r;
}
void part(inout vec2 best,float dist,float material){
  if(dist<best.x)best=vec2(dist,material);
}
vec2 suit(vec3 p){
  p.xz=turn(plunge*(.23*sin(flight*1.82)+.12))*p.xz;
  p.yz=turn(mix(mix(.36+motion*.32,.09,reach),1.03,plunge))*p.yz;
  float s=sign(p.x);
  p.x=abs(p.x);
  vec2 m=vec2(3.,.0);
  float phase=sin(clockSuit+s*1.42);
  part(m,length((p-vec3(0.,.68,.04))*vec3(1.,1.,.91))-.254,1.);
  part(m,length(p-vec3(0.,.66,-.066))-.237,2.);
  part(m,panelBox(p-vec3(.235,.64,.04),vec3(.018,.074,.065),.022),3.);
  part(m,capsule(p,vec3(0.,.39,0.),vec3(0.,-.134,0.),.22),1.);
  part(m,panelBox(p-vec3(0.,.14,-.233),vec3(.196,.262,.109),.044),3.);
  part(m,panelBox(p-vec3(0.,.17,-.30),vec3(.162,.178,.067),.027),1.);
  part(m,panelBox(p-vec3(0.,.214,-.369),vec3(.11,.066,.01),.008),2.);
  part(m,panelBox(p-vec3(0.,.216,-.385),vec3(.086,.015,.007),.005),4.);
  part(m,capsule(p,vec3(.214,.32,-.26),vec3(.214,-.057,-.26),.064),1.);
  part(m,capsule(p,vec3(.214,-.1,-.26),vec3(.214,-.154,-.26),.056),4.);
  vec3 shoulder=vec3(.247,.33,0.);
  vec3 elbow=vec3(.436+.03*phase,.105-.207*s,.04);
  vec3 wrist=vec3(.537+.028*phase+.104*s,.23+.062*phase-.424*s,.146);
  elbow=mix(elbow,vec3(.35,.035+.03*s,-.092),plunge);
  wrist=mix(wrist,vec3(.318,-.272+.055*s,-.105),plunge);
  float extension=s>0.?reach:0.;
  elbow=mix(elbow,vec3(.515,.533,-.025),extension);
  wrist=mix(wrist,vec3(.612,.821,-.06),extension);
  if(s<0.){
    elbow=mix(elbow,vec3(.41,.075,.06),reach);
    wrist=mix(wrist,vec3(.674,.062,.11),reach);
  }
  part(m,capsule(p,shoulder,elbow,.091),1.);
  part(m,capsule(p,shoulder,mix(shoulder,elbow,.27),.1),5.);
  part(m,capsule(p,elbow,wrist,.074),1.);
  part(m,capsule(p,wrist,wrist+mix(vec3(.055,-.085*s,.034),vec3(.039,.094,.0),extension),.068),2.);
  vec3 knee=vec3(.165+.056*phase,-.53,-.085+.14*phase);
  vec3 heel=vec3(.235+.082*phase,-.865+.07*phase,-.29+.16*phase);
  knee=mix(knee,vec3(.135,-.52,-.043),plunge);
  heel=mix(heel,vec3(.161,-.925,-.12+.05*s),plunge);
  part(m,capsule(p,vec3(.107,-.176,.01),knee,.116),1.);
  part(m,capsule(p,knee,heel,.094),1.);
  part(m,capsule(p,knee,mix(knee,heel,.21),.11),3.);
  part(m,capsule(p,heel,heel+vec3(.0,-.06,.12),.099),2.);
  return m;
}
vec3 figure(vec2 uv,vec3 bg){
  vec2 p=turn(-tilt)*((uv-traveller)*res/res.y)/scaleSuit;
  if(abs(p.x)>1.||p.y>1.24||p.y< -2.75)return bg;
  vec2 nozzle=vec2(abs(p.x)-.214,p.y+.24);
  if(nozzle.y<0.){
    float v=abs(nozzle.y);
    bg+=vec3(.23,.68,1.)*exp(-abs(nozzle.x)*14.-v*2.4)*(.74+motion);
    bg+=vec3(.77,.95,1.)*exp(-abs(nozzle.x)*47.-v*3.5)*(1.+motion);
  }
  if(p.y< -1.22)return bg;
  vec3 pt=vec3(p,-1.28);
  vec2 hit;
  for(int i=0;i<25;i++){
    hit=suit(pt);
    pt.z+=hit.x;
    if(hit.x<.009||pt.z>1.22)break;
  }
  if(hit.x>.019)return bg;
  vec2 e=vec2(.009,0.);
  vec3 N=normalize(vec3(suit(pt+e.xyy).x-suit(pt-e.xyy).x,
    suit(pt+e.yxy).x-suit(pt-e.yxy).x,suit(pt+e.yyx).x-suit(pt-e.yyx).x));
  float lambert=max(.0,dot(N,normalize(vec3(-.47,.83,-.12))));
  float fringe=pow(1.-abs(N.z),2.);
  vec3 surface=hit.y==1.?vec3(.76,.81,.83):hit.y==2.?vec3(.024,.039,.058):hit.y==3.?vec3(.21,.25,.29):vec3(.98,.4,.069);
  vec3 outCol=surface*(vec3(.18,.28,.395)+vec3(1.46,1.18,.86)*lambert);
  outCol+=vec3(.35,.67,.95)*fringe+vec3(.98,.76,.43)*fringe*max(0.,N.y);
  if(hit.y==4.)outCol=vec3(1.42,1.1,.45);
  vec2 offset=(uv-beacon)*res/res.y/scaleSuit;
  float reflection=reach*exp(-.95*length(offset));
  outCol+=reflection*vec3(1.,.56,.172)*(.34+1.94*fringe+1.27*max(dot(N,normalize(vec3(.68,.82,-.07))),.0));
  vec3 rimLight=mix(vec3(1.,.4,.1),vec3(.13,.75,1.),S(26.,28.,flight));
  outCol=mix(outCol,outCol*.59+rimLight*(.12+.97*fringe),plunge);
  return outCol;
}
vec3 spark(vec2 p){
  float r=length(p);
  vec3 honey=vec3(1.,.59,.21);
  vec3 light=honey*(.108*exp(-r*7.)+.39*exp(-r*32.)+.82*exp(-r*116.));
  vec2 star=abs(p);
  float blade=exp(-star.y*1150.-star.x*15.)+.89*exp(-star.x*850.-star.y*38.);
  float core=exp(-pow(star.x*star.y*14800.,.63)-r*83.);
  light+=vec3(1.,.88,.51)*(blade*.83+3.8*core);
  light+=vec3(.98,.69,.39)*.28*exp(-abs(p.y)*266.-abs(p.x)*6.);
  return light;
}


vec3 voidSky(vec3 d){
  vec2 base=d.xy/max(.001,d.z);
  vec2 q=base+drift*.022;
  float span=dot(q,vec2(-.47,.89));
  float gas=fbm(q*2.+.9);
  float k=fbm(q*6.+gas*1.9);
  float detail=fbm(q*21.+2.*k);
  float fiber=fbm(q*62.+detail*2.7);
  float sheet=exp(-abs(span+.07+.24*(gas-.5)+.21*(k-.45))*6.);
  float clouds=pow(max(0.,.77*gas+.58*k+.62*detail+.38*fiber-.5),3.);
  vec3 tint=mix(vec3(.081,.195,.415),vec3(.42,.28,.26),S(.5,.84,k));
  vec3 haze=tint*clouds*(.076+1.37*sheet)+vec3(.04,.09,.18)*sheet;
  float glint=pin(q,36.,.0035)*1.62+pin(q,92.,.009)*1.32+pin(q,224.,.025)*.87+pin(q,439.,.034)*.44;
  vec3 sky=vec3(.007,.017,.043)+haze+vec3(.81,.88,1.)*glint*(.56+sheet*.82);
  return sky;
}
vec3 planet(vec2 xy,vec3 sky){
  // The observer crosses the annulus at a radius of 1.825 planetary radii.
  vec3 d=normalize(vec3(xy,lens));
  vec3 C=centre;
  vec3 L=normalize(vec3(-.87,.55,.46));
  vec3 normal=axisRing;
  float hit=nearHit(C,d,1.);
  float edge=length(cross(C,d));
  if(dot(C,d)<0.)edge=100.;
  vec3 color=sky;
  float light=max(0.,dot(normalize((dot(C,d)*d-C).xy+.00001),normalize(L.xy)));
  float halo=abs(edge-1.);
  if(hit<9999.){
    vec3 N=normalize(d*hit-C);
    float rim=1.-max(.0,dot(-d,N));
    float sun=dot(N,L);
    vec3 cloud=bands(N);
    float path=-dot(N,normal)/dot(L,normal);
    float band=length(N+L*path);
    float occult=path>0.?S(1.18,1.43,band)*(1.-S(1.97,2.17,band)):0.;
    vec3 ice=mix(vec3(.038,.135,.264),vec3(.74,.85,1.),S(.10,.82,cloud.g));
    ice=mix(ice,vec3(1.,.70,.48),S(.06,.34,cloud.r-cloud.b)*.75);
    vec3 body=vec3(.008,.021,.058)+ice*(vec3(.022,.048,.094)+vec3(1.15,1.095,1.08)*pow(max(0.,sun+.059),.74)*(1.-.67*occult));
    body+=vec3(.035,.136,.312)*pow(rim,2.)*(.45+light);
    body+=vec3(.26,.53,.87)*pow(rim,4.)*(.1+light*.9);
    body+=vec3(.085,.23,.46)*pow(max(0.,sun+.09),1.21);
    color=body;
  }
  color+=vec3(.19,.44,.8)*(.57*exp(-halo*20.)+.82*exp(-halo*146.))*(.12+light);
  color+=vec3(.06,.13,.25)*exp(-halo*6.)*light;
  float t=dot(C,normal)/dot(d,normal);
  if(t>0.&&t<hit){
    vec3 r=d*t-C;
    float rad=length(r);
    if(rad>1.13&&rad<2.31){
      float footprint=max(.00002,fwidth(rad));
      float cloud=n(vec2(rad*18.,.9));
      float fields=n(vec2(rad*103.,7.));
      float lanes=n(vec2(rad*456.,4.));
      float ice=n(vec2(rad*1090.,3.));
      lanes=mix(lanes,.5,S(.001,.005,footprint));
      ice=mix(ice,.5,S(.0005,.002,footprint));
      fields=mix(fields,.5,S(.005,.013,footprint));
      float mass=(.21+.36*cloud+.37*fields+.24*lanes+.15*ice);
      mass*=S(1.13,1.47,rad)*(1.-S(1.97,2.31,rad));
      mass*=.07+.93*S(.019,.023,abs(rad-1.825));
      // Resolve near lanes as individual particles at the crossing.
      mass*=S(.03,.92,t);
      mass*=.33+.67*S(.003,.008,abs(rad-2.04));
      mass*=.67+.33*S(.015,.051,abs(rad-1.55));
      float shade=dot(r,L)<0.?S(.968,1.055,length(cross(r,L))):1.;
      float angle=atan(r.x,r.z);
      float grit=n(vec2(rad*439.,angle*537.+time*.65));
      vec3 pigment=mix(vec3(.36,.57,.82),vec3(1.23,1.09,.904),.55*cloud+.36*fields);
      pigment*=mix(.09,1.,shade)*(.55+.21*lanes+.145*ice+.28*grit);
      color=mix(color,pigment,clamp(mass,.0,.96));
      color+=vec3(.22,.4,.7)*mass*pow(grit,9.)*shade;
    }
  }
  // A single small foreground moon gives the viewer a second depth reference.
  vec2 moon=xy-vec2(.575+.135*sin(phase*2.)+1.8*approach,-.93+.049*cos(phase)-1.83*approach);
  float size=.087+.17*approach;
  if(length(moon)<size){
    vec2 x=moon/size;
    vec3 norm=vec3(x,-sqrt(max(0.,1.-dot(x,x))));
    float dust=fbm(x*6.)+.27*fbm(x*31.);
    color=vec3(.009,.019,.038)+vec3(.83,.79,.74)*dust*max(0.,dot(norm,L))+
      vec3(.14,.31,.48)*pow(1.+norm.z,3.);
  }
  return color;
}
vec3 gravity(vec3 d,vec3 o){
  vec3 bh=vec3(10.,.04,24.8)-o;
  vec3 axis=normalize(bh);
  vec3 ex=normalize(cross(vec3(0.,1.,0.),axis)),ey=cross(axis,ex);
  float z=dot(axis,d);
  if(z<.25)return voidSky(d);
  float angular=1.82/length(bh);
  vec2 p=turn(.136+.064*sin(epoch*.33))*vec2(dot(d,ex),dot(d,ey))/(z*angular);
  float r=length(p);
  vec3 bent=normalize(d-(d-z*axis)*1.36/(r*r+.004));
  vec3 color=voidSky(bent);
  if(r>9.)return color;
  float horizon=S(.995,1.008,r);
  color*=horizon*(.18+.82*S(1.03,1.42,r));
  float x=p.x,y=p.y;
  float doppler=clamp(.7-.47*x/sqrt(r*r+.45),.12,1.);
  vec3 gold=mix(vec3(1.,.24,.056),vec3(1.24,.91,.61),doppler);
  float flux=0.;
  for(int i=0;i<3;i++){
    float side=i==1?1.:-1.;
    float arc=i==0?y:r-(i==1?1.18:1.055);
    float h=i==0?.128:i==1?.18:.065;
    float warp=i==0?x:atan(x,abs(y))*1.48;
    float dist=i==0?length(vec2(x,(y+.185)/.135)):1.7+3.1*abs(arc)/h*.4;
    float filaments=fbm(vec2(warp*2.4+epoch*.27,arc/h*5.+.33*sin(x*2.+epoch*.25)));
    float streak=n(vec2(warp*6.+epoch,arc/h*44.+filaments*2.));
    float flatDisk=exp(-abs(arc+.048)*3./h)*(.3+1.22*S(.34,.79,filaments));
    flatDisk+=.62*exp(-abs(arc+.045)*.58/h)*(.45+.9*filaments);
    float shape=i==0?S(.67,1.55,dist)*(1.-S(2.,6.5,dist)):S(.0,.5,side*y)*horizon;
    flux+=flatDisk*shape*(i==0?1.63:i==1?.88:.58)*(.65+.62*streak);
  }
  float halo=abs(r-1.);
  float ring=exp(-halo*92.)*1.62+exp(-halo*11.)*.33;
  color+=gold*(.26+.86*doppler)*(flux+ring+.16*exp(-halo*1.9)*horizon);
  color+=vec3(1.,.43,.16)*(.44+.91*doppler)*exp(-abs(y)*2.4-abs(x)*.39)*.42;
  color+=vec3(1.,.77,.52)*pow(min(1.,flux*.72),3.)*.58;
  return color;
}


// A few dust lanes stream out from the vanishing point. Integer turns in
// logarithmic depth keep the particles continuous across successive orbits.
vec3 stardust(vec2 p){
  float radiusP=length(p);
  float az=atan(p.y,p.x)/6.2831853+.5;
  float spin=phase/6.2831853;
  float light=0.;
  for(int i=0;i<3;i++){
    float j=float(i);
    vec2 zone=vec2(az*(108.+j*62.),log(radiusP+.012)*1.9-spin*(7.+4.*j)-.72*sin(phase*2.+.4));
    vec2 rnd=hash22(vec2(floor(zone.x),mod(floor(zone.y),7.+4.*j))+41.*j);
    vec2 pixel=fract(zone)-.76*rnd-.12;
    float ray=bell(pixel.x*(17.+radiusP*11.))*bell(pixel.y*(14.-10.*transit));
    light+=ray*pow(fract(rnd.x*61.32),5.);
  }
  return vec3(.72,.85,1.)*light*S(.15,1.34,radiusP)*(.29+transit*.67);
}
vec3 sun(vec3 sky,vec2 p,vec3 tint){
  float r=length(p),h=max(0.,r-1.);
  if(h>2.)return sky;
  vec2 q=p/max(.01,r)*10.+vec2(h*5.-seconds*.39,h*2.);
  float f=fbm(q+fbm(3.*q));
  vec3 glow=tint*(.44*exp(-h*2.4)+1.4*exp(-h*26.)+1.36*exp(-h*5.)*S(.35,.8,f));
  if(r>1.01)return sky+glow;
  float z=sqrt(max(0.,1.-r*r));
  q=vec2(atan(p.x,z)+seconds*.09,asin(clamp(p.y,-1.,1.)))*5.;
  float gas=fbm(q);
  float v=.36*gas+.64*fbm(q*5.+gas*4.)+.28*fbm(q*18.+gas);
  float flare=pow(v,4.)*1.61;
  vec3 disk=tint*(.18+.9*v*v+.47*gas)+vec3(.88,.71,.5)*flare;
  return mix(disk*(.49+.58*z)+glow*.23,sky+glow,S(.993,1.009,r));
}

float rectD(vec2 p,vec2 b){
  vec2 q=abs(p)-b;
  return length(max(q,0.))+min(max(q.x,q.y),0.);
}
float monogram(vec2 a){
  vec2 p=vec2(32.)+a*vec2(64.,-64.);
  float stem=rectD(p-vec2(22.,33.),vec2(4.,15.));
  float outside=rectD(vec2(p.x-32.,abs(p.y-33.)-11.5),vec2(14.,3.5));
  float crossbar=rectD(p-vec2(34.,33.),vec2(8.,3.));
  return min(stem,min(outside,crossbar))/64.;
}
// Light scattered by the halo of the arriving stars, behind the point cloud.
vec3 arrival(vec2 p,vec2 star){
  float a=seconds-47.35;
  float contact=bell(a*2.75);
  float wake=S(-4.,-.35,a)*(1.-S(.1,1.8,a));
  float radius=length(star);
  float wave=max(a,0.)*(.85-.11*clamp(a,0.,3.));
  vec3 warm=vec3(1.,.56,.17);
  vec3 glow=warm*((.79*wake+2.2*contact)*exp(-radius*6.)+contact*.62*exp(-radius*1.47));
  glow+=vec3(1.,.86,.61)*contact*(exp(-abs(star.y)*450.)*1.78+exp(-abs(star.x)*650.))*exp(-radius*2.52);
  float rim=abs(radius-wave);
  glow+=mix(warm,vec3(.41,.74,1.),S(.1,.8,a))*S(.0,.18,a)*exp(-max(a,0.)*1.32)*(.49*exp(-165.*rim)+.28*exp(-13.*rim));
  float cloud=S(-1.7,2.3,a)*(1.-S(10.,15.,a));
  float r=length(p);
  vec2 w=turn(1.6*log(r+.35)+.042*a)*p;
  float dust=fbm(w*3.2+fbm(w*5.1+seconds*.06));
  float filament=fbm(w*11.+dust);
  float fog=pow(max(.0,dust*.97+filament*.66-.31),3.);
  vec3 spectrum=mix(vec3(.08,.31,.84),vec3(.69,.39,.77),S(.35,.78,filament));
  float strip=bell((w.y+.17*(filament-.44))*5.5);
  float shadeCore=S(1.8,4.4,a)*(1.-S(8.,10.35,a))*(1.-S(.30,.71,r));
  glow+=spectrum*cloud*(.125+fog*(1.0+strip*1.19))*exp(-r*1.65)*(1.-shadeCore*.92);
  float flight=S(7.95,8.9,a)*(1.-S(8.9,11.,a));
  glow+=vec3(.39,.65,1.)*flight*(.48*exp(-r*3.)+.16*bell((r-.3-.47*(a-8.))*4.));
  float settle=S(2.55,5.45,a)*(1.-S(8.2,9.72,a));
  float spread=S(7.86,9.9,a);
  float e=monogram(p);
  float edge=rectD(p,vec2(.25))-.25;
  float halo=exp(-abs(edge)*31.);
  vec3 blue=mix(vec3(.038,.164,.71),vec3(.14,.49,1.),clamp(.55+.63*(p.x-p.y),0.,1.));
  float grain=n(gl_FragCoord.xy*.9);
  float shade=dust*.44+filament*.68+.19*grain;
  float blur=.009+spread*.18;
  vec3 base=blue*(.47*shade*(1.-S(-blur,blur,edge))+.42*halo*shade);
  base+=vec3(.31,.65,1.)*exp(-abs(edge)*148.)*(.16+.4*filament)*(1.-spread);
  base+=vec3(.53,.79,1.)*(.18*exp(-abs(e)*28.)+.12*exp(-abs(e)*9.));
  base+=vec3(.65,.85,1.)*(.26+grain*.29)*(1.-S(-blur,blur,e));
  // The golden beacon is the four-unit orange accent of the original E.
  float gold=1.-S(.054,.063,radius);
  base*=1.-.85*gold;
  base+=vec3(1.,.38,.026)*(.53*exp(-radius*22.)+.135*exp(-radius*7.)+gold*.64);
  base+=vec3(1.,.64,.1)*.51*exp(-radius*46.);
  float sweep=bell((p.x-.5*p.y-.58*(a-6.8))*11.);
  base+=vec3(.39,.68,1.)*sweep*(.78*exp(-abs(edge)*112.)+.41*exp(-abs(e)*21.));
  float flare=bell((a-8.72)*2.62);
  glow+=vec3(1.,.68,.32)*flare*(.77*exp(-radius*4.1)+1.54*exp(-abs(star.y)*623.-abs(star.x)*2.7));
  return glow+base*settle;
}

// Nested translucent shells around a curving optical axis. Intersect the
// camera ray with each shell, then advect dust in axial (world) distance.
vec3 throat(vec2 xy,vec2 axis,float u){
  vec2 p=xy-axis;
  float r=length(p);
  float leaving=S(6.9,10.1,u);
  float enter=1.-S(.0,3.3,u);
  float travel=1.35*u+2.8*pow(max(0.,u-7.),2.)*.37+.29*sin(2.*u);
  vec2 curve=vec2(.35*sin(.99*u-.65),.24*cos(1.32*u))*(1.-leaving);
  vec3 L=vec3(.001,.003,.011);
  float spin=.18*u+.13*sin(u*1.11);
  float rad=length(p);
  for(int i=0;i<4;i++){
    float j=float(i);
    float R=.66+.255*j;
    float z=R/(.018+r);
    vec2 wall=p;
    for(int k=0;k<4;k++){
      wall=p-curve*(1.-exp(-z*.96))/(1.+.28*z);
      z=mix(z,R/max(.035,length(wall)),.73);
    }
    vec2 dir=wall/max(.001,length(wall));
    float depth=travel+z;
    float phi=spin+.15*depth+1.72*j+.31*sin(depth*.53+j)+.18*sin(z*.68-u*.63);
    dir=turn(phi)*dir;
    vec2 sheet=dir*2.2+vec2(.06*depth,.12*depth);
    float cloud=fbm(sheet+18.7*j);
    float lace=fbm(5.6*sheet+2.3*cloud);
    float fog=pow(max(.0,cloud*.94+lace*.53-.32),2.65);
    float a=atan(dir.y,dir.x)/6.2831853+.5;
    float rippled=depth*.29+.13*dir.y+.057*lace;
    float knot=.5+.5*sin(6.2831853*rippled);
    float folds=.18+pow(knot,6.)*.8+pow(knot,48.)*.99;
    float stream=n(vec2(dir.x*77.,dir.y*77.)+cloud*6.+j*18.+depth*.036);
    float streak=n(dir*228.+depth*.28+j*42.);
    float beams=pow(stream,5.)*.88+pow(streak,8.)*.48;
    float occ=S(.13,.61,r)*(1.-S(1.28,2.85,r));
    float glint=pow(.5+.5*sin(dir.x*22.+dir.y*18.+cloud*4.+depth*.6),15.);
    float amplitude=.59/(1.+.55*j)*S(.06,.49,r)*(1.-S(1.32,3.8,r));
    float ember=S(.68,.98,cloud+.18*dir.y);
    vec3 tone=mix(vec3(.086,.21,.68),vec3(.065,.75,1.16),S(.35,.77,lace+.13*dir.x));
    tone=mix(tone,vec3(.65,.24,.99),.64*S(.25,.94,dir.y));
    tone=mix(tone,vec3(1.7,.59,.16),clamp(enter+.62*ember+.66*leaving,0.,1.));
    float bright=fog*(.52+folds*1.1+beams*2.61+glint*.54);
    L+=tone*bright*amplitude;
    L+=vec3(.68,.89,1.)*amplitude*bright*bright*.22;
    // Long exposure of particles on successive moving cylinders.
    float count=round(179.+j*82.);
    vec2 bins=vec2(a*count,depth*(1.05+.18*j));
    vec2 tile=floor(bins);
    vec2 rnd=hash22(tile+j*177.);
    vec2 d=fract(bins)-.21-.58*rnd;
    float seed=fract(32.712*rnd.y);
    float sparks=bell(d.x*(8.+16.*r))*bell(d.y*(6.+14.*rnd.x));
    L+=(tone+.68)*occ*sparks*(.035+1.88*pow(seed,5.));
  }
  // Radial, almost straight dust with individual shutter lengths.
  float az=atan(p.y,p.x)/6.2831853+.5;
  for(int j=0;j<4;j++){
    float k=float(j);
    vec2 zone=vec2(az*(164.+k*106.)+k*71.,log(r+.009)*1.25-travel*(.48+.069*k));
    vec2 grain=hash22(floor(zone)+k*104.);
    vec2 e=fract(zone)-.5-(grain-.5)*.58;
    float power=pow(fract(grain.x*432.13),6.);
    float jet=bell(e.x*(5.+13.*r))*bell(e.y*(4.8+grain.y*6.));
    L+=mix(vec3(.32,.78,1.),vec3(1.,.65,.35),grain.x)*power*jet*3.*S(.13,.65,r);
  }
  // Caustics on curved wave fronts. Each crest passes the lens once.
  for(int i=0;i<6;i++){
    float k=float(i+1)+floor(travel*.68);
    float z=(k-travel*.68)*1.47;
    vec2 q=p*z-curve*z*(1.-exp(-z*.96))/(1.+.28*z);
    float az=atan(q.y,q.x);
    float layer=sin(k*9.83);
    float w=az*2.+layer*7.+spin*2.1;
    float stretch=1.+.125*sin(w)+.082*sin(3.*az-k*.77-spin);
    float d=length(q)*stretch;
    float x=d-1.3-.1*layer;
    vec2 arc=vec2(cos(az),sin(az))*3.4+17.3*k;
    float cloud=fbm(arc+spin*.35+x*.6);
    x+=.14*(cloud-.5);
    float fill=(.02+1.68*S(.36,.76,cloud+.085*sin(w*3.)))*S(.0,1.,z)*(1.-S(4.2,8.4,z));
    float fringe=abs(x+.013*sin(x*91.+cloud*78.));
    float line=exp(-abs(x)*4.8)*.36+exp(-fringe*35.)*.58+exp(-abs(x)*116.)*.55;
    vec3 glass=mix(vec3(.054,.37,1.),vec3(.69,.96,1.4),S(.48,.74,cloud+.13*layer));
    glass=mix(glass,vec3(1.4,.54,.16),clamp(enter+.65*leaving+.46*max(0.,layer),0.,1.));
    L+=glass*line*fill*(.68+.38*n(arc*27.+x*7.));
  }
  float door=exp(-r*6.)+.17*exp(-r*1.84);
  L+=vec3(.12,.46,1.)*exp(-abs(r-.23)*8.)*.22;
  L+=vec3(1.12,.71,.37)*door*(.46+leaving*3.2);
  L+=vec3(.4,.68,1.)*exp(-abs(p.y)*100.-r*1.7)*leaving;
  return L/(1.+L*.5);
}

vec3 drive(vec2 uv){
  vec2 p=turn(-tilt)*((uv-traveller)*res/res.y)/scaleSuit;
  float y=(-p.y-.28)/(1.+.85*plunge);
  if(y<0.||y>6.||abs(p.x)>1.8)return vec3(0.);
  float k=motion*.65+.35;
  float bend=.022*y*y*sin(phase*5.);
  float gap=abs(abs(p.x-bend)-.21);
  float exhaust=exp(-gap*20./(1.+y*.36)-y*1.14/k);
  exhaust+=.21*exp(-abs(p.x-bend)*4.2-y*.61/k);
  return vec3(.25,.65,1.)*exhaust*k;
}

void main(){
  vec2 uv=gl_FragCoord.xy/res;
  vec2 pixelScale=res/res.y;
  vec2 xy=(uv-focus)*pixelScale/radius;
  vec3 base=normalize(vec3((uv-vec2(.75,.53))*pixelScale,1.));
  vec3 sky=voidSky(base);
  vec2 q=(xy-hole)/horizon;
  float eye=length(q);
  float blur=.047+.065*S(.08,.75,iris);
  float reveal=1.-S(iris-blur,iris+blur,eye);
  vec3 c=sky;
  // A gravitational lens opens onto the next orbit while its outer edge
  // and accretion disk continue past the camera.
  if(reveal<1.&&eye<9.){
    vec3 ray=normalize(vec3(turn(roll)*q,3.55));
    vec3 bh=gravity(ray,vec3(10.,.04,24.8-1.82*3.55));
    c=mix(bh,sky,max(reveal,S(5.7,8.95,eye)));
  }
  if(seconds<17.){
    c=planet(xy,c);
  }
  if(seconds>57.)c=mix(c,planet(xy,c),S(57.,64.5,seconds));
  // Reveal the binary through the opening in the accretion disk.
  if(flight>35.5&&seconds<48.){
    float t=seconds-38.+6.1*(1.-S(28.,38.,seconds)), z=exp(.18*t);
    vec2 u=turn(.51+.14*t)*vec2(.69+.064*max(t,0.),0.);
    vec2 path=turn(-.51-.14*t)*(xy/z);
    float dust=fbm(vec2(path.x*6.-t,path.y*19.));
    float bridge=path.y+.1*sin(6.*path.x)+.14*(dust-.52);
    vec3 wind=mix(vec3(.25,.53,1.),vec3(1.,.62,.29),S(-.48,.12,path.x));
    c+=reveal*wind*bell(path.x*2.)*exp(-abs(bridge)*13.)*dust*S(30.,37.,seconds)*(1.-S(38.,42.,seconds));
    vec3 pair=sun(c,(xy/z+u)/.35,vec3(.32,.59,1.06));
    pair=sun(pair,(xy/z-u*.64)/.59,vec3(1.07,.42,.145));
    c=mix(c,pair,reveal*S(35.5,36.6,flight)*(1.-S(43.,48.,seconds)));
  }
  float u=flight-27.;
  float capture=S(23.35,26.8,flight);
  float gate=S(26.65,28.08,flight);
  float escape=S(35.6,38.36,flight);
  float inTube=gate*(1.-escape);
  float rim=length(xy-hole);
  vec2 axis=(beacon-focus)*pixelScale/radius;
  float dst=length(xy-axis);
  // Crossing the photon sphere: the last image of the hot disk wraps
  // around the camera. The guide light is the vanishing point inside.
  if(flight>23.35&&flight<29.){
    float edge=.82+1.42*S(25.9,27.95,flight);
    float core=1.-S(edge-.22,edge+.05,rim);
    c*=1.-capture*core*.997;
    c+=vec3(1.,.39,.12)*exp(-abs(rim-edge)*36.)*capture*(1.-gate)*.47;
  }
  if(flight>26.65&&flight<38.36){
    float irisR=.015+3.65*pow(gate,2.35);
    float pore=.001+3.65*pow(escape,3.25);
    float through=gate*(1.-S(irisR-.22,irisR+.22,dst));
    float outside=escape*(1.-S(pore-.26,pore+.24,dst));
    vec3 lines=throat(xy,axis,u);
    float fade=through*(1.-outside)*(1.-S(38.09,38.36,flight));
    c=mix(c,lines,fade);
    c+=vec3(1.,.63,.29)*exp(-abs(dst-pore)*19.)*escape*(1.-escape)*3.;
  }
  float flash=bell((flight-37.48)*3.82);
  c+=vec3(.99,.84,.69)*flash*(exp(-dst*1.84)*1.17+.08+exp(-abs(xy.y-axis.y)*19.)*.41);
  c+=stardust(xy-axis)*mix(1.,.32,inTube);
  vec2 light=(uv-beacon)*pixelScale;
  float len=length(light);
  if(seconds>42.5&&seconds<64.)
    c+=arrival((uv-mark)*pixelScale/side,light/side);
  vec3 nebula=c;
  // Keep the beacon readable when it crosses the sunlit ring or disk.
  float glare=max(0.,dot(c,vec3(.27,.66,.07))-.34);
  c*=1.-.75*S(29.,34.,seconds)*(1.-S(44.,49.,seconds))*S(.29,.8,glare)*exp(-len*20.);
  c*=1.-.64*min(1.,glare*1.67)*exp(-len*12.);
  float starDepth=1.-.3*S(.62,1.,glare);
  float pulse=1.+.07*sin(phase*7.)+.32*transit;
  c+=vec3(1.,.526,.188)*(.54*exp(-len*13.)+.093*exp(-len*4.))*starDepth;
  c+=spark(light*(.98-.16*cos(phase)))*pulse;
  c+=vec3(.65,.75,1.)*(exp(-abs(light.y)*844.-abs(light.x)*5.)*.45+.19*exp(-abs(light.y)*147.-abs(light.x)*6.));
  float quiet=S(43.7,46.65,seconds)*(1.-S(46.95,47.32,seconds));
  float held=S(49.6,52.5,seconds)*(1.-S(55.1,56.95,seconds));
  float disappear=S(24.6,26.59,flight)*(1.-S(27.,28.12,flight));
  float beam=(1.-disappear)*(1.-.71*inTube);
  c=mix(nebula,c,(1.-.59*quiet)*(1.-.885*held)*beam);
  if(seconds>44.&&seconds<62.){
    vec2 u=light/side;
    float contact=bell((seconds-47.35)*3.25);
    c+=vec3(1.,.46,.09)*(.57+1.7*contact)*(1.-.97*held)*exp(-dot(u,u)*840.)*S(44.,46.8,seconds)*(1.-S(58.,62.,seconds));
  }
  c+=vec3(.24,.38,.57)*exp(-length((uv-traveller)*pixelScale)*12.)*.52;
  float backLight=length((uv-traveller)*pixelScale)/scaleSuit;
  c*=1.-.33*exp(-backLight*backLight*.57);
  float occult=S(26.35,26.94,flight)*(1.-S(27.28,27.95,flight));
  vec3 suitSky=c;
  c+=drive(uv)*(1.-.86*reach)*(1.+plunge*.62);
  c=mix(figure(uv,c),suitSky,occult);
  c+=vec3(1.,.7,.25)*reach*(.77+bell((seconds-47.35)*4.1))*exp(-len/side*55.);
  float fall=mix(S(border.x,border.y,uv.x),1.-S(border.x,border.y,uv.y),portrait);
  // Keep pinpoints visible across the title, masking only the bright objects.
  vec2 field=base.xy/base.z+drift*.009;
  float glints=pin(field,17.,.0016)+pin(field,46.,.0044)*.75;
  vec3 dim=vec3(.009,.021,.045)+min(sky*.6,vec3(.19,.26,.33));
  float nav=S(.805,.971,uv.y);
  float controls=S(.708,.83,uv.x)*(1.-S(.034,.16,uv.y));
  c=mix(dim,min(c,vec3(1.23)),fall*(1.-.75*max(nav,controls)));
  c+=vec3(.74,.87,1.)*glints*(1.-fall*.92);
  c*=1.02-.38*pow(abs(uv.y*2.-1.),2.);
  c+=.014*(n(gl_FragCoord.xy)-.5);
  frag=vec4(c,1.);
}
`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  program=ice;
  compile(gl.VERTEX_SHADER,vertexIce);
  compile(gl.FRAGMENT_SHADER,fragmentIce);
  gl.linkProgram(ice);
  if(!gl.getProgramParameter(ice,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(ice));
  const grains=gl.createProgram();
  program=grains;
  compile(gl.VERTEX_SHADER,`#version 300 es
precision highp float;
precision highp int;
uniform vec2 res, mark, border, beacon, traveller;
uniform float seconds, side, portrait, scaleSuit, density;
out vec3 tint;
out vec2 direction;
out float streak;
out float gleam;
#define S smoothstep
const float tau=6.2831853;
uint seed;
float rand1(){
  seed=seed*747796405u+2891336453u;
  uint x=((seed>>((seed>>28u)+4u))^seed)*277803737u;
  return float((x>>22u)^x)/4294967296.;
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 circle(float a){return vec2(cos(a),sin(a));}
float bell(float a){return exp(-a*a);}
// The exact rectilinear strokes of the Elpis mark, in its 64-unit viewBox.
vec2 letter(vec2 uv,float m){
  vec2 p;
  if(m<240.) p=vec2(18)+uv*vec2(8,30);
  else if(m<380.) p=vec2(26,18)+uv*vec2(20,7);
  else if(m<476.) p=vec2(26,30)+uv*vec2(16,6);
  else p=vec2(26,41)+uv*vec2(20,7);
  return (p-32.)*vec2(1.,-1.)/64.;
}
void main(){
  seed=uint(gl_VertexID)+3921u;
  vec2 uv=vec2(rand1(),rand1());
  float m=rand1(), l=rand1(), z=rand1(), f=rand1(), b=rand1();
  float angle=tau*rand1();
  vec2 target=uv-.5;
  vec2 corner=max(abs(target)-.25,0.);
  float d=length(corner)+min(max(abs(target.x),abs(target.y))-.25,0.);
  bool ink=m<.34, rim=m>=.34&&m<.48, gold=m>.965;
  float bright=pow(l,6.);
  if(ink){
    target=letter(uv,616.*rand1());
  }else if(rim){
    vec2 core=clamp(target,vec2(-.25),vec2(.25));
    vec2 n=target-core;
    if(length(n)<.001)n=normalize(target+1.e-6);
    target=core+normalize(n)*(.244+.022*(z+f-1.));
  }else if(gold){
    target=vec2(14.,-1.)/64.+circle(angle)*sqrt(f)*.0625;
  }else if(d>.25){
    gl_Position=vec4(3.,3.,0.,1.);gl_PointSize=1.;return;
  }
  // A particle cloud with a shallow depth of field, individual arrival times
  // and transverse motion around the island of illuminated grains.
  float t=seconds;
  float a=t-47.35;
  float phase=a*(1.3+z)+30.*b;
  float arrival=a-1.84*rand1();
  float lock=S(-.24,3.95,arrival);
  float free=1.-lock;
  float away=max(0.,t-55.35-1.68*rand1()-.65*length(target));
  float burst=1.-exp(-away*away*.91);
  float orbit=angle+(z-.5)*.42;
  float lens=1.+.021*sin(a*.64+angle)*(z-.5);
  target+=circle(phase)*(.002+.023*pow(b,12.));
  vec2 p=target*lens;
  // Arm-like stellar currents meet at the glove, then separate into strokes.
  float arm=floor(rand1()*7.);
  float spiral=arm*tau/7.+(z-.5)*.43+free*(1.84+1.43*f)+.21*a;
  float depth=free*(.22+f*.7);
  vec2 flow=rot(.35)*vec2(1.,.62)*circle(spiral);
  vec2 where=flow*depth*(1.1+1.22*f)/(1.15-.41*free*b);
  vec2 source=(beacon-mark)*res/res.y/side;
  float expansion=S(-.08,2.5,arrival);
  vec2 gather=rot(-free*1.65)*p+where;
  float fromOutside=step(.28,rand1());
  p=mix(source+circle(orbit)*.031,gather,mix(expansion,1.,fromOutside));
  // The distant stars expand more slowly than grains passing the lens.
  vec2 ray=normalize(target+circle(orbit)*(.055+.48*z));
  float dist=(.22+1.36*pow(f,2.))*(away-.36*(1.-exp(-away*2.8)));
  float flight=dist/(1.+.35*dist*(1.-b));
  p+=rot(.44*burst*(z-.18))*ray*flight;
  p=rot(-.083*burst)*p;
  vec2 pos=mark+p*side*res.y/res;
  gl_Position=vec4(pos*2.-1.,0.,1.);
  float flicker=.77+.23*sin(phase*2.34);
  float star=pow(l,46.);
  float size=1.04+1.9*bright+1.86*star+2.1*star*(free+burst);
  float pixel=clamp(side*res.y/410.,.67,1.85);
  float tail=burst*(1.-S(1.,3.3,away));
  streak=1.+tail*pow(f,3.)*6.;
  direction=rot(.44*burst*(z-.18)-.083*burst)*ray;
  gleam=pow(l,90.)*flicker;
  gl_PointSize=min(29.,max(1.25,size*pixel)*(streak+1.45*gleam));
  vec3 ice=mix(vec3(.13,.36,1.),vec3(.58,.84,1.),b*b);
  vec3 white=mix(vec3(.53,.77,1.),vec3(1.,.98,.93),z);
  vec3 amber=mix(vec3(1.,.27,.025),vec3(1.,.84,.37),f);
  vec3 col=gold?amber:ink?white:ice;
  float energy=gold?.27:ink?.46:rim?.37:.22;
  col=mix(mix(ice,amber,step(.695,b)),col,lock);
  col=mix(col,mix(white,amber,step(.78,b)),burst*.84);
  float appear=mix(S(.05,.57,arrival),S(-1.4,1.7,arrival),fromOutside);
  float fade=1.-S(1.4+1.8*z,4.6+1.2*z,away);
  float intro=mix(.019+.205*expansion,.29,fromOutside);
  energy=mix(intro,energy,lock);
  energy=mix(energy,.195+.42*bright,burst);
  float inFrame=mix(S(border.x-.24,border.y-.07,pos.x),1.-S(border.x,border.y,pos.y),portrait);
  float suit=length((pos-traveller)*res/res.y)/scaleSuit;
  energy*=mix(inFrame,.092*(1.-S(.26,.7,away))+max(.31,inFrame),burst);
  energy*=S(.76,1.85,suit)*S(.03,.17,pos.y)*(1.-S(.84,.985,pos.y));
  tint=col*energy*(.48+1.75*bright+star+1.1*star*(free+burst))*flicker*appear*fade*density;
}
`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 tint;
in vec2 direction;
in float streak;
in float gleam;
out vec4 color;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  d.y=-d.y;
  vec2 q=vec2(dot(d,direction),dot(d,vec2(direction.y,-direction.x)));
  q*=vec2(1.,streak)*(1.+1.45*gleam/streak);
  float r2=dot(q,q);
  float psf=exp(-r2*5.6)+.095*exp(-r2*1.72);
  float spikes=exp(-min(abs(d.x),abs(d.y))*42.)*(1.-smoothstep(.0,1.,length(d)));
  color=vec4(tint*(psf+gleam*spikes*.76),1.);
}
`);
  gl.linkProgram(grains);
  if(!gl.getProgramParameter(grains,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(grains));
  program=space;
  gl.useProgram(space);
  let seed=7921;
  const pixels=Uint8Array.from({length:512*512*2},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed>>>24;
  });
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,512,512,0,gl.RG,gl.UNSIGNED_BYTE,pixels);
  const locations=new Map([[space,{}],[ice,{}],[grains,{}]]);
  function set(key,a,b,c){
    const u=locations.get(program)[key]??=gl.getUniformLocation(program,key);
    if(b===undefined)gl.uniform1f(u,a);
    else if(c===undefined)gl.uniform2f(u,a,b);
    else gl.uniform3f(u,a,b,c);
  }
  const portrait=matchMedia('(max-aspect-ratio:11/10), (max-width:850px)');
  let W,H,aspect,isTall,extent,baseY,border;
  const period=77,TAU=2*Math.PI;
  // Screen coordinates in units of the planet's initial apparent radius.
  // End tangents are shared with the start and the guide always leads the pilot.
  const path=[
    [0,-.61,-1.038,-.992,.53,.115],
    [3,-.69,-.844,-.928,.496,.112],
    [6,-.644,-.516,-.57,.318,.101],
    [8,-.49,-.323,-.27,.184,.088],
    [10,-.315,-.165,.014,.145,.077],
    [11.4,-.19,-.105,.16,.204,.078],
    [13,.035,-.128,.32,.376,.088],
    [16,.262,-.42,.294,.574,.108],
    [19,.18,-.727,-.12,.693,.116],
    [22,-.255,-.837,-.735,.595,.119],
    [23.6,-.483,-.652,-.451,.262,.154],
    [24.75,-.425,-.453,-.101,.074,.156],
    [25.75,-.202,-.211,.012,.005,.099],
    [26.49,-.054,-.062,.018,.002,.037],
    [26.96,.005,-.017,.02,.0,.008],
    [27.36,-.024,-.066,.04,.017,.025],
    [28.25,-.252,-.39,.204,.062,.108],
    [29.85,-.216,-.652,.296,.145,.137],
    [31.76,.225,-.508,-.082,.214,.128],
    [33.75,.29,-.386,-.271,-.001,.134],
    [35.35,-.126,-.47,-.184,.035,.119],
    [36.58,-.285,-.355,.009,.058,.087],
    [37.48,-.118,-.165,.054,.073,.042],
    [38.43,-.083,-.398,.162,.351,.091],
    [40,-.316,-.717,.24,.56,.136],
    [42,-.184,-.61,.322,.493,.109],
    [45,.21,-.68,.04,.58,.086],
    [48,-.08,-.84,-.8,.3,.11],
    [51,-.33,-.55,-.01,.20,.108],
    [52.8,-.48,-.62,.14,.31,.145],
    [54.45,-.405,-.45,.152,.22,.187],
    [56.34,-.059,-.089,.124,.096,.235],
    [56.92,-.057,-.095,.13,.106,.225],
    [58.34,-.31,-.48,.24,.095,.167],
    [60.85,-.53,-.914,.32,.03,.10],
    [63.6,-.415,-.985,.35,.05,.096],
    [65.45,-.39,-.966,.35,.05,.099],
    [67.2,-.45,-.84,.36,.13,.104],
    [69.55,-.26,-.63,.21,.341,.088],
    [72.1,-.138,-.505,-.352,.48,.08],
    [74,-.33,-.81,-.85,.56,.101],
    [76,-.524,-1.024,-.938,.53,.118]
  ];
  function smooth(a,b,v){
    const f=clamp((v-a)/(b-a),0,1);
    return f*f*(3-2*f);
  }
  function pose(at){
    let i=path.findLastIndex(row=>row[0]<=at);
    const n=path.length;
    function key(j){
      const k=path[(j+n)%n].slice();
      k[0]+=Math.floor(j/n)*period;
      return k;
    }
    const [a,b,c,d]=[i-1,i,i+1,i+2].map(key);
    const span=c[0]-b[0],u=(at-b[0])/span,f=u*u*(3-2*u);
    return b.slice(1).map((value,k)=>{
      const j=k+1;
      return value*(1-f)+c[j]*f+span*u*(1-u)*((1-u)*(c[j]-a[j])/(c[0]-a[0])-u*(d[j]-b[j])/(d[0]-b[0]));
    });
  }
  let raf=0,prev=0,t=0,x=0,y=0,mx=0,my=0;
  let target=null,subX=0,subY=0,zoom=0,quality=1,elapsed=0,count=0;
  const keys=new Set();
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function resize(){
    if(!active())return;
    W=box.clientWidth;H=box.clientHeight;
    if(!W||!H)return;
    aspect=W/H;
    isTall=portrait.matches;
    const px=Math.min(devicePixelRatio,2,Math.sqrt((W<=760?380000:1620000)/(W*H)))*quality;
    canvas.width=Math.max(1,Math.floor(W*px));canvas.height=Math.max(1,Math.floor(H*px));
    gl.viewport(0,0,canvas.width,canvas.height);
    const room=box.getBoundingClientRect().bottom-intro.getBoundingClientRect().bottom;
    baseY=isTall?Math.max(.145,room/H*.54):.551;
    extent=isTall ? Math.min(.32*aspect,baseY*.70) : Math.min(H<540?.308:.34,aspect*.198);
    const text=Math.max(box.querySelector('.pitch').getBoundingClientRect().right/W,.43);
    border=isTall?[baseY*1.53,baseY*2.03]:[Math.min(.495,text-.016),Math.min(.635,text+.153)];
    draw();
    controls.hidden=canvas.hidden=false;
  }
  function draw(){
    const flight=t%period,ang=TAU*flight/period;
    // Keep the ring, binary and finale cues on their original timeline.
    // The dive and tunnel use flight, which continues during these nine seconds.
    const sec=flight<26?flight:Math.max(26,flight-9);
    const plunge=smooth(22.4,25.54,flight)*(1-smooth(26.9,29.6,flight))
       +.4*smooth(28.8,31.5,flight)*(1-smooth(34.,35.8,flight))
       +smooth(34.9,37.15,flight)*(1-smooth(37.5,39.65,flight));
    const [ux,uy,bx,by,size]=pose(flight);
    const shot=sec>=62?0:stops.findLastIndex(stop=>stop[1]<=flight);
    if(shot!==scene){scene=shot;labels()}
    const wake=smooth(5,10.9,sec)*(1-smooth(11.1,15,sec));
    const sling=smooth(21.4,26.3,flight)*(1-smooth(37.48,40,flight));
    const rush=wake+.89*sling;
    const dx=.008*Math.sin(ang*2)+.006*x+subX*.013;
    const dy=.015*Math.sin(ang*3)+.012*y+subY*.015;
    const r=extent*(1+.064*zoom);
    const sceneLift=smooth(41.1,47,sec)*(1-smooth(58,66,sec));
    const px=(isTall?.643:.793)+dx-(isTall?.10:.038)*sceneLift;
    const py=baseY+dy*r/.34;
    const side=r*(1.52+.045*Math.sin((sec-51)*.73));
    const signX=px,signY=py+.055*r;
    const lock=smooth(47.85,50.65,sec)*(1-smooth(57.65,61.8,sec));
    const reach=smooth(44.1,46.96,sec)*(1-smooth(48.25,50.88,sec));
    const grip=smooth(45.15,47.32,sec)*(1-smooth(47.85,49.86,sec));
    const scale=Math.max(1.5/H,r*size);
    const hx=px+(r*bx*(1-lock)+side*14/64*lock)/aspect;
    const hy=(py+r*by)*(1-lock)+(signY-side/64)*lock;
    const aimX=px+r/aspect*(ux+(.032*x+.041*subX)*(1-grip));
    const aimY=py+r*(uy+.029*y+.036*subY)*(isTall ? .905 : 1);
    const humanX=aimX*(1-grip)+(hx-.785*scale/aspect)*grip;
    const humanY=aimY*(1-grip)+(hy-.818*scale)*grip;
    const heading=Math.atan2((humanX-hx)*aspect,hy-humanY)+.624*reach;
    const local=flight>21?flight-period:flight;
    const approach=smooth(0,11,local);
    // Fly through the dark lane between the two principal ring bands.
    const z=3.75-.07*local+(local<0 ? .074 : -.016694215)*local*local;
    const cx=1.33*approach+.12*Math.max(0,local-11);
    const cy=(.415*1.33+.226*.96)/.92*approach+.052*Math.max(0,local-11);
    const norm=Math.hypot(.415,.92,.226);
    const holeX=-.24+.261*smooth(7,20,sec)-.04*Math.sin(ang*3);
    const holeY=.154-.173*smooth(8,19,sec)+.035*Math.cos(ang*2);
    const horizon=.046+.076*smooth(0,11,flight)+.477*smooth(10,23,flight)
      +.024*Math.max(0,flight-22)**2*smooth(21,29,flight)+4.2*smooth(25.3,28.25,flight);
    const iris=-.1+3.9*smooth(27.65,28.75,flight);
    function shared(){
      set('res',canvas.width,canvas.height);
      set('focus',px,py);set('radius',r);
      set('traveller',humanX,humanY);
      set('centre',cx,cy,z);set('axisRing',-.415/norm,.92/norm,-.226/norm);
      set('seconds',sec);set('portrait',isTall?1:0);
      set('border',...border);
    }
    program=space;gl.useProgram(space);shared();
    set('flight',flight);set('plunge',plunge);set('approach',approach);set('phase',ang);
    // The planet rotates through the cut point at t=0. Its clock wraps
    // while behind the camera. The disk has its own continuously moving clock.
    set('time',.55*local);set('epoch',flight*.74);
    set('clockSuit',ang*6.);set('transit',rush);
    set('hole',holeX,holeY);set('horizon',horizon);
    set('roll',-.412-.16*Math.sin(ang*2)-.92*smooth(22,27,flight));
    set('iris',iris);set('motion',.34+.72*rush);
    set('tilt',heading+.037*Math.sin(ang*7));
    set('beacon',hx,hy);set('drift',x*.18+Math.sin(ang),y*.18+.87*Math.cos(ang));
    set('scaleSuit',scale);
    set('side',side);set('mark',signX,signY);set('lock',lock);set('reach',reach);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(sec>45.8&&sec<64.2){
      program=grains;gl.useProgram(grains);shared();
      set('side',side);set('mark',signX,signY);
      set('beacon',hx,hy);set('scaleSuit',scale);
      const pixels=side*canvas.height;
      const count=Math.floor(clamp(pixels*pixels*.55,18500,144000));
      set('density',clamp(pixels*pixels*.55/count,.48,1.12));
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE);
      gl.drawArrays(gl.POINTS,0,count);
      gl.disable(gl.BLEND);
      program=space;gl.useProgram(space);
    }
    if(sec>3&&sec<16){
      program=ice;gl.useProgram(ice);shared();
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,isTall?7200:14200);
      gl.disable(gl.BLEND);
      program=space;gl.useProgram(space);
    }
  }

  let visible = false;
  const active = () => visible && !document.hidden && !reduced.matches && !box.closest('[hidden]');
  function request() {
    if (!raf && active() && !still) raf = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = prev = 0;
    keys.clear();
  }
  function sync() {
    stop();
    if (reduced.matches) canvas.hidden = controls.hidden = true;
    if (active()) {
      resize();
      request();
    }
  }
  function frame(now){
    raf=0;
    if(!active()||still)return;
    if(prev&&now-prev<31){request();return}
    const dt=prev?Math.min(.095,(now-prev)/1000):.016;
    prev=now;
    let speed=1;
    if(target!==null){
      const left=target-t;
      if(left<.04)target=null;
      else speed=1+Math.min(5.6,left*2.7);
    }
    t+=dt*speed;
    if(t>=period){t-=period;if(target!==null)target-=period}
    const follow=1-Math.exp(-dt*2.8);
    x+=(mx-x)*follow;y+=(my-y)*follow;
    subX=clamp(subX+(keys.has('KeyD')-keys.has('KeyA'))*dt,-1,1);
    subY=clamp(subY+(keys.has('KeyE')-keys.has('KeyQ'))*dt,-1,1);
    zoom=clamp(zoom+(keys.has('KeyW')-keys.has('KeyS'))*dt,-1,1);
    elapsed+=dt;count++;
    if(elapsed>3){
      if(count/elapsed<21&&quality>.69){quality-=.12;resize()}
      count=elapsed=0;
    }
    draw();request();
  }

  const events = new AbortController();
  const options = {signal:events.signal};
  pause.addEventListener('click', () => {
    still = !still;
    labels();
    if (still) {
      target = null;
      stop();
    } else request();
  }, options);
  next.addEventListener('click', () => {
    const index = target === null ? scene : stops.findIndex(stop => stop[2] === target % period);
    const goal = stops[(index + 1) % stops.length][2];
    if (still) {
      t = goal;
      draw();
    } else {
      target = goal + (t >= goal ? period : 0);
      request();
    }
  }, options);
  addEventListener('keydown', e => {
    if (!active() || still || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented ||
        e.target.isContentEditable || e.target.closest?.('input, textarea, select, dialog')) return;
    if (e.code === 'KeyR') subX = subY = zoom = 0;
    if (/^Key[WASDQE]$/.test(e.code)) keys.add(e.code);
  }, options);
  addEventListener('keyup', e => keys.delete(e.code), options);
  addEventListener('blur', () => keys.clear(), options);
  box.addEventListener('pointermove', e => {
    if (!still && e.pointerType === 'mouse') {
      mx = clamp(2*e.clientX/innerWidth-1,-1,1);
      my = clamp(1-2*e.clientY/innerHeight,-1,1);
    }
  }, options);
  document.addEventListener('visibilitychange', sync, options);
  reduced.addEventListener('change', sync, options);
  portrait.addEventListener('change', sync, options);
  const size = new ResizeObserver(resize);
  size.observe(box);
  size.observe(intro);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  view.observe(box);
  labels();
  return () => {
    stop();
    events.abort();
    size.disconnect();
    view.disconnect();
  };
}

let dispose;
function start() {
  if (dispose || reduced.matches) return;
  try {
    dispose = createScene();
  } catch (err) {
    canvas.hidden = controls.hidden = true;
    console.warn('Elpis sky', err.message);
  }
}
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  dispose?.();
  dispose = null;
  canvas.hidden = controls.hidden = true;
});
canvas.addEventListener('webglcontextrestored', start);
reduced.addEventListener('change', start);
start();
})();
