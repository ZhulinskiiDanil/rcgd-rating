#version 300 es
precision highp float;
precision highp sampler2D;

in vec3 localPos;
in vec3 N;
in vec3 V;
in vec2 st;
flat in int kind;
out vec4 outColor;
uniform sampler2D plates, others, ticket, insert, wear, preview, dryBrush;
uniform float printed;
uniform vec2 tile;
uniform vec3 ink;
uniform float run;
uniform float night;
uniform float lidAngle;
uniform float focus;
uniform float fade;
uniform mat3 turn;
const float PI=3.14159265359;
float band(float x,float middle,float size,float edge){
  return 1.-smoothstep(size,size+edge,abs(x-middle));
}
float rnd(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
// Long stripboxes, cards, window and black baffles. The lighting stays in world space.
float studio(vec3 r) {
  float yaw=atan(r.x,r.z);
  float x=yaw-.22*r.y, y=r.y;
  float ceiling=band(y,.77,.13,.14)*1.24;
  float side=band(x,-1.1,.195,.02)*band(y,.14,.56,.035);
  float strip=band(x,.77,.094,.018)*band(y,.12,.7,.07);
  float flags=band(x,-.61,.011,.02)+band(x,1.96,.14,.04)+band(x,-2.14,.28,.05);
  float ground=band(y,-.72,.09,.04);
  return .06+ceiling+side+strip*.87+flags*.9+.84*ground+
    .32*smoothstep(-.26,.53,y)+.16*band(x,.27,.11,.44);
}
vec3 diffract(vec3 r,vec2 p){
  vec2 radial=normalize(p);
  vec2 t=vec2(-radial.y,radial.x);
  float l=dot(normalize(vec2(.67,.27)+r.xy),t);
  float e=dot(r.xy,radial);
  vec3 spectrum=.5+.5*cos(vec3(.6,2.7,4.76)+16.*l+e*5.);
  float a=band(l,0.,.07,.42)+.47*band(l,.84,.025,.13)+.44*band(l,-.92,.025,.16);
  vec3 base=vec3(.57,.57,.60)+studio(r)*.18;
  return mix(base,vec3(.33,.31,.35)+.86*spectrum,a*.87)+.33*band(l,-.1,.006,.096);
}
void main() {
  vec3 n=normalize(N), eye=normalize(V);
  if(kind==5 && (lidAngle<.07 || dot(n,eye)<.001))discard;
  if(dot(n,eye)<.0)n=-n;
  vec3 r=reflect(-eye,n);
  float f=pow(clamp(1.-dot(n,eye),0.,1.),4.);
  float lighting=studio(r);
  vec3 silver=vec3(.963,.974,1.);
  vec3 paper=vec3(.968,.95,.884);
  vec2 p=localPos.xy-vec2(.044,0.);
  float d=length(p);
  float grain=rnd(gl_FragCoord.xy)-.5;
  float a=1.;
  vec3 color;
  if (kind==1){
    vec2 cut=(tile+mix(vec2(.012),vec2(.988),st))/3.;
    vec3 art=run<9.?texture(plates,cut).rgb:texture(others,cut).rgb;
    if(run>=18.){
      // Secondary editions use distinct duotone inks, keyed to the level rather than its current rank.
      float v=dot(art,vec3(.27,.58,.15));
      vec3 deep=ink*.53;
      color=mix(mix(ink*.28,ink,smoothstep(.03,.46,v)),paper,smoothstep(.43,.88,v));
      if(mod(run,4.)>1.5) color=mix(deep,art,.46+v*.52);
    }else color=art;
    // Bisect the actual face through its spindle. Both inks share the
    // polycarbonate reflections, lettering and diffraction of the outer ring.
    // The preview and dry ink both use the same local axes. The image
    // lettering follows the diagonal even when the viewer turns the case.
    vec2 axis=vec2(.6,-.8);
    vec2 uv=st-.5;
    float along=.5+dot(uv,axis);
    float split=dot(uv,vec2(-axis.y,axis.x));
    vec2 photo=vec2(along,abs(.009+split*(16./9.)));
    vec3 thumbnail=texture(preview,photo).rgb;

    // Two different strips of the stroke catch ink from either side. Use
    // mip-filtered alpha so the fibres stay attached to the moving print.
    float brushX=mix(along,1.-along,mod(run,2.));
    float offset=.063*fract(run*.618);
    vec2 brushUV=vec2(.074+.86*brushX,.408+offset+split*1.35);
    float flecks=texture(dryBrush,brushUV).a;
    float gaps=texture(dryBrush,vec2(1.-brushUV.x,.634-offset-split*1.7)).a;
    float edge=split+.043*(flecks-gaps);
    float feather=max(.024,.68*fwidth(split));
    float coverage=smoothstep(-feather,feather,edge);
    color=mix(color,thumbnail,printed*coverage);
    float rim=1.-smoothstep(.119,.121,d);
    float outer=smoothstep(.456,.46,d);
    vec3 foil=diffract(r,p);
    float theta=atan(-p.x,p.y)/PI;
    // The title and issue number are repeated in the fine print around the pressing.
    vec2 words=vec2(fract(3.*theta+.5),clamp((.451-d)/.020,0.,1.));
    float text=texture(ticket,words).a;
    color=mix(color,vec3(.08,.071,.06),band(d,.441,.012,.002)*.45);
    color=mix(color,paper,text*band(d,.441,.009,.0015));
    color*=.93+.055*p.y;
    color+=silver*(.095*lighting+.009)+.036*foil;
    color=mix(color,foil*.91,outer);
    color=mix(color,vec3(.085)+silver*(.18*lighting+.09*band(d,.089,.002,.003)),rim);
    color+=.18*band(d,.126,.0008,.0015);
  }else if(kind==2){
    color=diffract(r,p);
    color*=.86+min(1.,.4+lighting)*.21;
    color*=1.-.53*band(d,.116,.016,.018);
    color+=.21*band(d,.132,.002,.002)+.022*cos(d*1285.);
  }else if(kind==3){
    vec4 words=texture(ticket,st);
    float lum=dot(ink,vec3(.25,.55,.2));
    vec3 stock=mix(ink,paper,run==0.? .89:.33);
    float front=step(.85,abs(dot(n,turn[2])));
    float fold=front*(1.-smoothstep(.765,.968,dot(n,eye)));
    float ribs=sin(st.x*425.)*.052;
    color=mix(stock,mix(paper,vec3(.03),step(.49,dot(stock,vec3(.26,.55,.19)))),words.a);
    color=mix(color,stock*.47+vec3(ribs+.194+.08*lighting),fold);
    color+=vec3(.085*lighting+.043*sin(st.y*3.14)-.105*pow(abs(st.y-.5)*2.,4.));
    color+=grain*.071;
  }else if(kind==5){
    color=texture(insert,st).rgb;
    color*=.97-.11*pow(st.x,9.);
    color+=grain*.045+.033*lighting;
    a=smoothstep(.07,.38,lidAngle);
  }else if(kind==6 || kind==7){
    float guard=kind==6?1.:.65;
    vec2 dirt=texture(wear,st).rg;
    float spark=pow(max(.0,lighting*.87),1.6);
    float haze=.064+.048*night;
    float cutout=1.-smoothstep(.0001,.013,abs(d-.473));
    float power=haze+guard*(.20*spark+.44*f)+.015*dirt.x+.34*dirt.y+cutout*.08;
    color=mix(vec3(.43,.45,.48),vec3(.975,.989,1.),min(1.,.12+.85*lighting+.5*dirt.y+.39*f));
    a=clamp(power,.0,.63);
  }else{
    // Alternating internal dark and silver reflections keep the bevels visible on pale paper.
    float ridge=pow(abs(dot(normalize(n+vec3(.003)),normalize(vec3(.41,.64,.65)))),6.);
    float edgeLight=lighting+.12*ridge;
    float angle=dot(n,eye);
    float sheen=smoothstep(.75,.99,angle);
    float spec=clamp(.19+.70*edgeLight+f*.42 + sheen*.11,0.,1.);
    float rim=smoothstep(.1,.98,abs(sin(angle*12.)));
    color=mix(vec3(.073,.073,.078),silver,clamp(spec-.13*rim+.09*night,0.,1.));
    if(kind==4)color*=.27;
    a=kind==4?.81:.39+.43*abs(spec-.5)*2.;
  }
  color+=grain*.019;
  color=mix(color,vec3(.94,.92,.89)*(1.-.93*night),focus*.26);
  outColor=vec4(color,a*fade);
}
