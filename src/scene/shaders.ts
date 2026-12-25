// What the graphics card draws. The scene is brightness only and gets its colour at the very end,
// so it stays inside the three colours of the site. The picture keeps its own.
import { N } from './folds';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const TOOLS = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// whole numbers only, so neighbouring cells agree on every graphics card and no seams show
float cell(ivec2 p){ uint x=uint(p.x)*1597334677u^uint(p.y)*3812015801u; x=(x^(x>>15u))*2246822519u; x=(x^(x>>13u))*3266489917u; return float((x^(x>>16u))>>8u)/16777215.; }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); ivec2 k=ivec2(i); return mix(mix(cell(k),cell(k+ivec2(1,0)),f.x),mix(cell(k+ivec2(0,1)),cell(k+ivec2(1,1)),f.x),f.y); }
vec4 put(float L,float hot,float pale){ return vec4(sqrt(clamp(L*.25,0.,1.))+(h21(gl_FragCoord.xy)-.5)/1023.,hot,pale,1.); }
float get(float r){ return r*r*4.; }
uniform vec4 uDisc; uniform vec2 uHigh;
// how bright the sun is at a point of the plate: paler where it leans towards the pointer
float sunny(vec2 p){ vec2 q=(p-uDisc.xy)/uDisc.w; float d=length(q-uHigh); return .842+.34*exp(-d*d*2.4)-.050*smoothstep(.55,1.,length(q)); }
`;
// the light in the visitor's hand, its shadow, and what polished gold does with it
const LIGHT = `
uniform sampler2D uS; uniform mat4 uLM; uniform vec3 uE,uL,uK; uniform float uPow,uSun;
const vec2 PD[12]=vec2[12](vec2(-.94,-.40),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.92,.46),vec2(-.38,.28),vec2(.97,.76),vec2(.54,-.47),vec2(-.26,-.42),vec2(-.24,.997),vec2(-.81,.91),vec2(.20,.79));
const float N_=.10,F_=12.; float lin(float z){ return 2.*N_*F_/(F_+N_-(z*2.-1.)*(F_-N_)); }
float shade(vec3 p,vec3 n,float soft){ vec4 q=uLM*vec4(p+n*.012,1.); if(q.w<=0.) return 1.; vec2 s=q.xy/q.w*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return 1.; float zr=q.w-.018,r=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; mat2 m=mat2(cos(r),sin(r),-sin(r),cos(r)); float b=0.,c=0.;
  for(int i=0;i<8;i++){ float z=lin(textureLod(uS,s+m*PD[i]*.050*soft/max(zr,.5),0.).r); if(z<zr){ b+=z; c+=1.; } } if(c<.5) return 1.; b/=c; float w=clamp((zr-b)/b*.095*soft,.0016,.055)/max(zr*.8,.5),v=0.; for(int i=0;i<20;i++){ float a=float(i)*2.39996+r; v+=step(zr,lin(textureLod(uS,s+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/20.)*w,0.).r)); } return v/20.; }
// the room the gold reflects: a glowing horizon, one tall window that follows the light, one fainter window opposite
float room(vec3 r,vec3 ld){ float y=r.y,az=atan(r.x,r.z),wz=atan(ld.x,.75)*.9; float L=.060+.30*exp(-pow((y-.12)*3.6,2.)); L+=.62*exp(-pow((az-wz-.85)*1.55,2.))*smoothstep(-.40,.30,y)*smoothstep(1.02,.55,y); L+=.30*exp(-pow((az-wz+1.45)*1.9,2.))*smoothstep(-.35,.25,y)*smoothstep(1.02,.6,y); L+=.70*pow(max(dot(r,ld),0.),7.); return L*mix(1.,.30,smoothstep(.02,-.55,y)); }
float metal(vec3 p,vec3 n,vec3 e,float oc,float rough,float foil){ vec3 l=uL-p; float d2=dot(l,l); l/=sqrt(d2); float at=uPow/(.42+d2*.50),k=max(dot(n,l),0.),s=k>0.?shade(p,n,.6):0.; vec3 h=normalize(l+e); float a=rough*rough,nh=max(dot(n,h),0.),q=nh*nh*(a-1.)+1.,D=a/(3.14159*q*q); vec3 r=reflect(-e,n),ld=normalize(uL-vec3(0.,.8,0.));
  float ne=max(dot(n,e),0.),fr=pow(1.-ne,4.); float L=(.045+room(r,ld)*foil*1.22)*mix(.24,1.,oc)*(.82+.6*fr)+at*s*(k*.44+min(D,6.)*.24*foil)*mix(.55,1.,oc);
  vec3 b=uK-p; float bd=dot(b,b); b/=sqrt(bd); L+=uSun*(pow(1.-ne,2.2)*.95+.10)*smoothstep(-.25,.7,dot(n,b)+.35)/(.55+bd*.32)*mix(.35,1.,oc); return L; }
`;
// every triangle knows its place in two figures and travels between them
export const VS_FOLD =
  HEAD +
  `layout(location=0) in vec3 a0; layout(location=1) in vec3 a1; layout(location=2) in vec3 a2; layout(location=3) in vec3 am; layout(location=4) in vec3 af; layout(location=5) in vec3 ab;
layout(location=6) in vec3 b0; layout(location=7) in vec3 b1; layout(location=8) in vec3 b2; layout(location=9) in vec3 bm; layout(location=10) in vec3 bf; layout(location=11) in vec3 bb;
uniform mat4 uV; uniform float uF,uMir; uniform vec4 uA,uB; out vec3 P,bc; out vec2 ao; flat out vec3 Nn,eg,tm;
float h(float n){ return fract(sin(n*91.3458)*47453.5453); }
mat3 rot(vec3 u,float a){ float c=cos(a),s=sin(a),k=1.-c; return mat3(c+u.x*u.x*k,u.x*u.y*k+u.z*s,u.x*u.z*k-u.y*s,u.x*u.y*k-u.z*s,c+u.y*u.y*k,u.y*u.z*k+u.x*s,u.x*u.z*k+u.y*s,u.y*u.z*k-u.x*s,c+u.z*u.z*k); }
vec3 put3(vec3 p,vec4 o){ float c=cos(o.w),s=sin(o.w); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)+o.xyz; }
vec3 bits(float b){ int i=int(b+.5); return vec3(float(i&1),float((i>>1)&1),float((i>>2)&1)); }
void main(){ float id=float(gl_InstanceID); vec4 r=vec4(h(id+.5),h(id+7.3),h(id+19.1),h(id+31.7)); float d=.30*id/${N}.+.25*r.x,t=smoothstep(d,d+.45,uF),m=sin(3.14159265*t);
  vec3 A0=put3(a0,uA),A1=put3(a1,uA),A2=put3(a2,uA),B0=put3(b0,uB),B1=put3(b1,uB),B2=put3(b2,uB),cA=(A0+A1+A2)/3.,cB=(B0+B1+B2)/3.;
  vec3 c=mix(cA,cB,t); vec2 mid=mix(uA.xz,uB.xz,t),w=c.xz-mid; float g=m*1.1*(r.x-.35); c.xz=mid+mat2(cos(g),sin(g),-sin(g),cos(g))*w*(1.+m*.30*r.w); c.y+=m*(r.z-.5)*.42; c.x+=m*(r.y-.5)*.40; c.z=max(c.z+m*.35,min(cA.z,cB.z));
  mat3 R=t<=0.||t>=1.?mat3(1.):rot(normalize(r.yzw-.48),6.2831853*t*(r.x>.5?1.:-1.)); vec3 q0=c+R*mix(A0-cA,B0-cB,t),q1=c+R*mix(A1-cA,B1-cB,t),q2=c+R*mix(A2-cA,B2-cB,t);
  int k=gl_VertexID; P=k==0?q0:k==1?q1:q2; bc=vec3(k==0?1.:0.,k==1?1.:0.,k==2?1.:0.); Nn=cross(q1-q0,q2-q0); Nn/=max(length(Nn),1e-9); eg=mix(bits(am.z),bits(bm.z),step(.5,t));
  float sa=step(5.,am.x),sb=step(5.,bm.x); tm=vec3(mix(mix(am.x,1.,sa),mix(bm.x,1.,sb),t),mix(am.y,bm.y,t),mix(sa,sb,t)); // tone, warmth, how much it still belongs to the sun
  ao=mix(vec2(af[k],ab[k]),vec2(bf[k],bb[k]),t); ao=mix(ao,vec2(.92),m*.8); gl_Position=uV*vec4(P.x,P.y*uMir,P.z,1.); }`;
export const FS_NONE = HEAD + `void main(){}`;
export const FS_FOLD =
  HEAD +
  `in vec3 P,bc; in vec2 ao; flat in vec3 Nn,eg,tm; out vec4 o; uniform float uClip,uNoon;` +
  TOOLS +
  LIGHT +
  `
void main(){ if(uClip>.5&&P.y<0.) discard; vec3 e=normalize(uE-P),n=normalize(Nn); float s=dot(n,e),oc=s<0.?ao.y:ao.x; if(s<0.) n=-n; vec3 pa=abs(n); vec2 fp=pa.z>pa.x&&pa.z>pa.y?P.xy:pa.x>pa.y?P.zy:P.xz; mat2 tw=mat2(.80,.60,-.60,.80); vec2 f3=tw*fp; float f1=n2(f3*19.)*.6+n2(tw*f3*43.)*.4,f2=n2(tw*f3*23.+9.)*.6+n2(f3*51.+3.)*.4; vec3 nf=normalize(n+vec3(f1-.5,f2-.5,f1-f2)*.055);
  float L=metal(P,nf,e,oc,.34,.90+.20*f1)*tm.x; vec3 w=fwidth(bc),d=mix(vec3(99.),bc/max(w,vec3(1e-5)),eg); float big=1.-smoothstep(.10,.34,max(w.x,max(w.y,w.z))),line=(1.-smoothstep(.35,1.45,min(d.x,min(d.y,d.z))))*big; L+=line*(.035+.22*L); float near=1./(.6+dot(uL-P,uL-P)*.42),own=tm.y*(1.-tm.z); L+=own*(.26+.78*near);
  L=mix(L,L*1.30+.17*mix(.35,1.,oc)*tm.x,uNoon); L=mix(L,sunny(P.xy),smoothstep(0.,.9,tm.z)); o=put(L,tm.y,uClip>.5?clamp(P.y*.4,0.,1.):0.); }`;
// the wall and the round plate on it
export const VS_WALL =
  HEAD + `layout(location=0) in vec2 a; out vec2 s; void main(){ s=a*2.-1.; gl_Position=vec4(s,.99999,1.); }`;
export const FS_WALL =
  HEAD +
  `in vec2 s; out vec4 o; uniform vec4 uLens,uPage; uniform vec3 uX,uYy,uZz; uniform float uDay,uGlow,uNoon,uT;` +
  TOOLS +
  LIGHT +
  `
void main(){ vec3 d=uX*((s.x-uLens.z)/uLens.x)+uYy*((s.y-uLens.w)/uLens.y)-uZz; vec3 P=uE+d*((uDisc.z-uE.z)/d.z); vec2 q=P.xy-uDisc.xy; float r=length(q),R=uDisc.w,px=max(fwidth(r),1e-5),in_=clamp((R-r)/px+.5,0.,1.);
  vec3 l=uL-P; float d2=dot(l,l); l/=sqrt(d2); float at=uPow/(.42+d2*.50),far=length(P.xy-uL.xy),x=max(r-R,0.)/R;
  float mist=n2(P.xy*vec2(.42,.80)+vec2(uT*.020,3.))*.6+n2(P.xy*vec2(1.1,2.1)-vec2(uT*.030,1.))*.4;
  float dusk=.150+.235*exp(-far*far*.080)+.10*exp(-far*1.4); dusk+=uGlow*(.40*exp(-x/.075)+.27*exp(-x/.36)+.20*exp(-x/1.15)); dusk*=(.985+.03*n2(P.xy*60.))*(1.+(mist-.5)*.55);
// the same light as the calm pages: white at the pointer, pale gold far away
  float w=min(length(gl_FragCoord.xy-uPage.xy)*uPage.z+uPage.w,1.),noon=w<.26?mix(1.20,1.0,w/.26):w<.6?mix(1.0,.895,(w-.26)/.34):mix(.895,.76,(w-.6)/.4); noon-=.055*exp(-x/.16)*(1.-in_);
  float low=0.; if(in_>0.&&uDay<1.){ float grain=n2(P.xy*46.)*.6+n2(P.xy*113.)*.4,sh=shade(P,vec3(0.,0.,1.),1.); low=(.56+at*l.z*mix(.04,1.,sh)*1.62)*(.985+.03*grain); }
  float ring=(1.-uDay)*exp(-pow((R-r)/(px*1.7)-1.1,2.)),c=max(dot(q/max(r,1e-4),normalize(uL.xy-uDisc.xy+1e-4)),0.);
  vec4 back=vec4(mix(dusk,noon,uNoon),0.,uNoon,0.),plate=vec4(mix(low,sunny(P.xy),uDay),uDay,1.-uDay,0.); vec4 k=mix(back,plate,in_); k=mix(k,vec4(.60+.42*c*c*c,.35,0.,0.),ring*in_*.92); o=put(k.x,k.y,k.z); }`;
// far mountains in mist, like the edge of the Simien plateau
export const VS_SKY =
  HEAD + `layout(location=0) in vec2 a; out vec2 s; void main(){ s=a*2.-1.; gl_Position=vec4(s,.99999,1.); }`;
export const FS_SKY =
  HEAD +
  `in vec2 s; out vec4 o; uniform sampler2D uR; uniform vec4 uLens; uniform vec3 uX,uYy,uZz; uniform vec2 uLS; uniform float uAsp,uMir,uClip,uSun,uFar;` +
  TOOLS +
  `
void main(){ vec3 d=normalize(uX*((s.x-uLens.z)/uLens.x)+uYy*((s.y-uLens.w)/uLens.y)-uZz); d.y*=uMir; float e=d.y/length(d.xz),a=atan(d.x,-d.z),px=fwidth(e)*.75+1e-5; vec2 q=(s-uLS)*vec2(uAsp,1.); float r=length(q),g=exp(-r*1.9)*uSun,low=exp(-abs(e)*4.2);
  float L=.078+.185*low+g*(.12+.26*low),open=1.; for(int i=0;i<5;i++){ float k=float(i),h=texture(uR,vec2(a*(.17+.040*k)+k*.37,(k+.5)/8.)).r,top=h*(.34-.040*k)+.050-.012*k-uFar*(.010+.006*k); float m=smoothstep(-px,px,top-e); if(m<=0.) continue; float mist=exp(-max(e,0.)*(22.-2.6*k)); float D=mix(.200,.050,k/4.)+mist*mix(.135,.085,k/4.)+g*mix(.22,.05,k/4.)*(.35+mist)+g*.16*exp(-(top-e)/.0060)*mix(1.,.45,k/4.); L=mix(L,D,m); open=mix(open,mix(.80,.30,k/4.),m); }
  L=L*1.16+.012; o=put(L,0.,uClip>.5?.5:open); }`;
export const VS_SEA =
  HEAD +
  `layout(location=0) in vec2 a; uniform mat4 uV; out vec3 P; void main(){ vec2 q=a*2.-1.; P=vec3(q.x*90.,0.,q.y*90.-60.); gl_Position=uV*vec4(P,1.); }`;
export const FS_SEA =
  HEAD +
  `in vec3 P; out vec4 o; uniform sampler2D uM; uniform vec2 uRes; uniform vec3 uE,uL,uK; uniform float uT,uSun; uniform vec4 uRing[6];` +
  TOOLS +
  `
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec3 v=uE-P; float D=length(v); vec3 e=v/D; vec2 g=(vec2(n2(P.xz*vec2(1.0,2.4)+uT*.10),n2(P.xz*vec2(.9,2.9)-uT*.08+7.))-.5)*.010+(vec2(n2(P.xz*vec2(3.2,7.)-uT*.16),n2(P.xz*vec2(3.6,8.)+uT*.18))-.5)*.0026; float crest=0.;
  for(int i=0;i<6;i++){ vec4 R=uRing[i]; if(R.w<=0.) continue; vec2 q=P.xz-R.xy; float d=length(q),f=R.z*.36,b=exp(-pow((d-f*.62)/(.10+f*.36),2.))*R.w*exp(-R.z*.42),c=cos((d-f)*34.); g+=q/max(d,.02)*c*b*.085; crest+=max(c,0.)*b; }
  vec2 k=vec2(g.x,g.y*.55)*min(1.4,3.2/D); vec3 m=texture(uM,uv+k*.6).rgb; float sp=(.0014+.024*m.b)*(1.+18.*abs(g.y)),L=0.,hot=0.,w=0.; for(int i=0;i<11;i++){ float t=(float(i)-5.)/5.,q=exp(-t*t*1.6); vec3 c=texture(uM,uv+k+vec2(t*sp*.10,t*sp)).rgb; L+=get(c.r)*q; hot+=c.g*q; w+=q; } L/=w; hot/=w;
  float F=mix(.36,.97,pow(1.-clamp(e.y,0.,1.),4.)); L=L*F+.006; vec3 l=uK-P; float dl=dot(l,l); L+=uSun*crest*.16/(.6+dl*.3)+crest*.030; o=put(L,hot*F,.22*F); }`;
export const VS_FULL =
  HEAD + `layout(location=0) in vec2 a; out vec2 uv; void main(){ uv=a; gl_Position=vec4(a*2.-1.,0.,1.); }`;
// a soft bloom round the brightest gold
export const FS_SOFT =
  HEAD +
  `in vec2 uv; out vec4 o; uniform sampler2D uC; uniform vec2 uDir; uniform float uPick;
void main(){ float s=0.,w=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)*.14); vec3 c=texture(uC,uv+uDir*float(i)).rgb; float v=c.r; if(uPick>.5) v=clamp(v*v*4.-.98,0.,1.)*(1.-c.b); s+=v*k; w+=k; } o=vec4(s/w,0.,0.,1.); }`;
// light shafts: whatever stands in front of the light cuts them
export const FS_MASK =
  HEAD +
  `in vec2 uv; out vec4 o; uniform sampler2D uC,uP; uniform vec2 uLS,uRes; uniform vec4 uBox; uniform float uShow,uPond;` +
  TOOLS +
  `
void main(){ vec2 px=1./vec2(textureSize(uC,0)); vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=texture(uC,uv+px*(vec2(i&1,i>>1)*2.-1.)).rgb*.25; vec2 q=(uv*2.-1.-uLS)*vec2(uRes.x/uRes.y,1.); float r=dot(q,q),open=uPond>.5?c.b:1.-smoothstep(.55,.95,get(c.r))*(1.-c.g);
  vec2 b=(vec2(uv.x,1.-uv.y)*uRes-uBox.xy)/uBox.zw; if(uShow>0.&&b.x>0.&&b.y>0.&&b.x<1.&&b.y<1.) open*=1.-texture(uP,b).a*uShow; o=vec4(open*(exp(-r*5.5)*.8+exp(-r*1.1)*.35),0.,0.,1.); }`;
export const FS_RAYS =
  HEAD +
  `in vec2 uv; out vec4 o; uniform sampler2D uC; uniform vec2 uLS; uniform float uStep;` +
  TOOLS +
  `
void main(){ vec2 d=(uLS*.5+.5-uv)*uStep; float j=h21(gl_FragCoord.xy)*.9,s=0.,w=0.; for(int i=0;i<14;i++){ float t=(float(i)+j)/14.,k=1.-t*.55; s+=texture(uC,uv+d*t).r*k; w+=k; } o=vec4(s/w,0.,0.,1.); }`;
export const FS_LAST =
  HEAD +
  `in vec2 uv; out vec4 o; uniform sampler2D uC,uG,uY; uniform vec2 uRes,uLS; uniform vec4 uZone; uniform float uT,uFade,uRay,uPond,uCap,uLight;` +
  TOOLS +
  `
vec3 gold(float t){ vec3 a=vec3(.043,.024,.011),b=vec3(.165,.094,.041),c=vec3(.376,.243,.118),d=vec3(.690,.460,.190),e=vec3(1.,.765,.302),f=vec3(.945,.816,.659),g=vec3(1.,.965,.900); vec3 k=mix(a,b,smoothstep(0.,.11,t)); k=mix(k,c,smoothstep(.09,.30,t)); k=mix(k,d,smoothstep(.28,.56,t)); k=mix(k,e,smoothstep(.52,.84,t)); vec3 p=mix(e,f,smoothstep(.86,1.18,t)); p=mix(p,g,smoothstep(1.2,1.9,t)); return mix(k,p,step(.86,t)); }
vec3 glow(float t){ vec3 k=mix(vec3(.93,.64,.20),vec3(1.,.765,.302),smoothstep(.70,.85,t)); k=mix(k,vec3(1.,.872,.600),smoothstep(.86,1.18,t)); return mix(k,vec3(1.,.972,.905),smoothstep(1.2,1.8,t)); }
vec3 white(float t){ vec3 k=mix(vec3(.17,.095,.042),vec3(.46,.30,.155),smoothstep(0.,.28,t)); k=mix(k,vec3(.78,.60,.385),smoothstep(.22,.54,t)); k=mix(k,vec3(.945,.816,.659),smoothstep(.46,.76,t)); k=mix(k,vec3(.992,.945,.868),smoothstep(.70,.98,t)); return mix(k,vec3(1.,.988,.960),smoothstep(.92,1.18,t)); }
void main(){ vec3 c=texture(uC,uv).rgb; if(uPond>.5) c.b=0.; float L=get(c.r)+texture(uG,uv).r*.5; vec2 v=uv-.5; float vg=smoothstep(.34,.86,length(v*vec2(1.,.92)))*(1.-c.g)*(1.-c.b);
// it stays calm behind the words
  vec2 z=abs((vec2(uv.x,1.-uv.y)*uRes-uZone.xy)/max(uZone.zw,vec2(1.))); float in_=(1.-smoothstep(.62,1.30,pow(pow(z.x,3.)+pow(z.y,3.),.3333)))*(1.-c.b)*(1.-c.g); L=mix(L,uCap*(1.-exp(-L/uCap)),in_); L*=(1.-.30*vg)*uFade; float n=h21(gl_FragCoord.xy+fract(uT)*61.)-.5,n1=h21(gl_FragCoord.yx*1.37+fract(uT)*17.)-.5; L=max(L+n*.008*(.3+L),0.); vec3 k=mix(mix(gold(L),white(L),c.b),glow(L),clamp(c.g,0.,1.)*smoothstep(.45,.75,L)); k=mix(k,mix(vec3(.953,.843,.612),vec3(1.,.945,.820),smoothstep(.88,1.25,L)),uLight*smoothstep(.40,.86,L)*(1.-c.b));
  if(uRay>.001){ vec2 q=(uv*2.-1.-uLS)*vec2(uRes.x/uRes.y,1.); float R=length(q),ray=texture(uY,uv).r*uRay*(1.-.30*vg)*uFade*(1.-.75*c.g*step(uPond,.5))*(1.-c.b)*(1.-.62*in_); vec2 dir=q/max(R,1e-3); float sh=n2(dir*2.6+vec2(uT*.030,4.))*.62+n2(dir*6.1-vec2(uT*.045,9.))*.38; ray*=mix(1.,.40+1.10*smoothstep(.22,.80,sh),smoothstep(.05,.60,R)); vec3 b=mix(vec3(1.,.600,.190),vec3(1.,.880,.640),smoothstep(.30,1.15,ray))*ray; k=1.-(1.-k)*(1.-min(b,vec3(.97))); }
  o=vec4(k+(n+n1)/255.,1.); }`;
// the picture: its own colours, plus the light of the pointer falling on it from the side it comes from
export const VS_ME =
  HEAD +
  `layout(location=0) in vec2 a; out vec2 uv; uniform vec4 uBox; uniform vec2 uRes; void main(){ uv=a; vec2 p=uBox.xy+a*uBox.zw; gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
export const FS_ME =
  HEAD +
  `in vec2 uv; out vec4 o; uniform sampler2D uP,uN; uniform vec3 uAt; uniform float uBase,uLamp,uShow,uFoot;
void main(){ vec4 c=texture(uP,uv); if(c.a<.004) discard; vec3 n=normalize(texture(uN,uv).xyz*2.-1.),col=c.rgb/c.a; vec2 d=uAt.xy-uv; float d2=dot(d,d); vec3 l=normalize(vec3(d,uAt.z)); float at=1./(1.+d2*5.5),k=max(dot(n,l),0.); vec2 to=d/max(sqrt(d2),1e-3); float edge=pow(clamp(1.-n.z,0.,1.),1.5),rim=edge*max(dot(n.xy,to),0.)*at;
  vec3 lamp=vec3(1.,.87,.64); col*=uBase*(.93+.07*k)+lamp*k*at*uLamp*.30; col+=lamp*rim*uLamp*.55; float a=c.a*uShow*(1.-uFoot*smoothstep(.87,.992,uv.y)); o=vec4(min(col,vec3(1.))*a,a); }`;
// the point of light at the pointer
export const FS_ORB =
  HEAD +
  `in vec2 uv; out vec4 o; uniform float uOrb,uSize,uTiny; void main(){ vec2 q=(uv*2.-1.)*uSize; float r=length(q),fall=1.-smoothstep(.62,1.,r/uSize); if(uTiny>.5){ o=vec4(vec3(1.,.97,.90)*(.85*exp(-r*r/3.6)+.09*exp(-r/7.))*uOrb*fall,0.); return; } float w=exp(-r*r/16.)*1.0+.50*exp(-r*r/120.); vec3 c=vec3(1.,.97,.90)*w+vec3(1.,.765,.302)*(.34*exp(-r/17.)+.15*exp(-r/58.)); q=abs(q); c+=vec3(1.,.90,.66)*.42*(exp(-q.y*1.5)*exp(-q.x/15.)+exp(-q.x*1.5)*exp(-q.y/10.)); o=vec4(min(c*uOrb*fall,vec3(1.)),0.); }`;
export const VS_DOT =
  HEAD +
  `layout(location=0) in vec4 a; out float v; uniform vec2 uRes; uniform float uDpr; void main(){ gl_Position=vec4(a.x/uRes.x*2.-1.,1.-a.y/uRes.y*2.,0.,1.); gl_PointSize=max(a.z*uDpr,1.); v=a.w; }`;
export const FS_DOT =
  HEAD +
  `in float v; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; o=vec4(vec3(1.,.80,.42)*(pow(1.-r,2.)*.5+exp(-r*18.))*v,0.); }`;
