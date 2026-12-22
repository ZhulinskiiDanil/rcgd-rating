#version 300 es
precision highp float;
layout(location=0) in vec2 aPoint;
uniform highp sampler2D uFlow;
uniform highp sampler2D uLow;
uniform highp sampler2D uStudy;
uniform vec2 uView;
uniform highp sampler2D uMonument;
uniform vec4 uRect;
uniform float uTime;
uniform float uUnfold;
out vec2 city;
out vec2 facade;
uniform float uScroll;
uniform float uGallery;
uniform float uIntro;
uniform float uFestival;
uniform float uStatic;
uniform float uSurge;
out vec2 panel;
out vec2 detail;
out vec2 base;
out vec4 mixLight;
out vec3 gesture;

float feather(vec2 p,float width) {
  vec2 edge=min(p,1.-p);
  return smoothstep(.0,width,min(edge.x,edge.y));
}
void main() {
  vec2 q=aPoint;
  base=q;
  float aspect=uView.x/uView.y;
  vec4 flow=textureLod(uFlow,q,0.);
  vec2 current=(flow.xy-vec2(128./255.))*2.;
  float wash=clamp(flow.z+flow.w,0.,1.);
  // Two plates on a roll of plaster. Keep the actual proportions of the
  // ornaments even when the viewport is tall; hide joins in a flat margin.
  float y=q.y+uScroll;
  float width=max(1.63,aspect);
  float row=y*1.7778/width+uGallery*(1.12-.06*uFestival);
  float tile=floor((row+.05)*.5);
  float flip=mod(tile,2.);
  float x=.5+(q.x-.5)*aspect/width;
  x-=max(.0,1.-aspect/width)*mix(.28,.22,uFestival);
  float ay=mod(row+.05,2.)-.05;
  panel=vec2(mix(x,1.-x,flip),ay);
  float bx=(q.x-.5)*min(1.69,aspect)*.93+.47;
  bx+=.12*sin(tile*7.7)-.05*uFestival;
  detail=vec2(1.-abs(mod(bx,2.)-1.),(ay-.92)*.88);
  float b=feather(detail,.085);
  float a=feather(panel,.051)*(1.-b);
  // In the gallery set the peony just above the first print. Across the
  // width of the wall a second frieze of leaves fills the spaces between buds.
  if(uGallery>.5 && uFestival<.5){
    vec2 spread=vec2((q.x-.5)*aspect,y);
    vec2 motif=vec2(.418,.48)+(spread-vec2(.015,.343))*1.76;
    float layer=floor((motif.y+.09)/1.53);
    motif.y-=1.53*layer;
    if(layer>.0)motif.x+=.6*sin(layer*4.54);
    panel=1.-abs(mod(spread*.78+vec2(.5,.32),2.)-1.);
    detail=motif;
    b=feather(motif,.153);
    a=feather(panel,.091)*(1.-b);
  }
  city=(q-uRect.xy)/uRect.zw;
  float mask=feather(city,.031);
  mask*=mix(smoothstep(.03,.24,city.x),1.,uFestival);
  float nearby=textureLod(uMonument,city,3.8).r;
  float contour=smoothstep(.0,.09,nearby)*mask;
  float ripple=sin(uTime*.71+city.x*4.5-2.*city.y);
  float engrave=.831+.06*ripple*(1.-uStatic)+.195*wash;
  float reveal=smoothstep(-.15,.42,uUnfold*1.35-(.62*abs(city.x-.49)+.23*(1.-city.y)));
  facade=vec2(mask,clamp(engrave*reveal,0.,1.));
  a*=1.-contour;b*=1.-contour;
  float h0=textureLod(uLow,panel,1.35).r;
  float h1=textureLod(uStudy,detail,1.35).r;
  float elevation=a*h0+b*h1;
  float still=mix(.016,.0,uGallery)+uStatic*(.18+.1*smoothstep(.21,.5,abs(q.x-.5)));
  float lift=mix(still,1.,wash);
  float phone=1.-step(741.,uView.x);
  float copy=mix((1.-smoothstep(.13,.31,abs(q.x-.235)))*(1.-smoothstep(.08,.27,abs(q.y-.45))),
                 smoothstep(.31,.60,q.y),phone);
  copy=mix(copy,1.-smoothstep(.18,.37,length((q-vec2(.5,.31))*vec2(.93,1.))),uFestival);
  float contrast=mix(.62,1.,max(uIntro,uGallery));
  contrast*=1.-copy*uIntro*.5;
  float z=elevation*lift;
  float front=facade.y*textureLod(uMonument,city,3.8).r*mask;
  float tilt=sin(.35*uTime)*(1.-uStatic);
  vec2 perspective=vec2((city.x-.55+tilt*.115)/aspect, .51-city.y);

  gesture=vec3(current,wash);
  mixLight=vec4(a,b,lift,contrast);
  vec2 local=vec2(q.x*2.-1.,1.-q.y*2.);
  // Focal length stays fixed. The displaced mesh, not a warped flat poster,
  // determines the visible edge of a petal when it moves towards the lens.
  local+=vec2(current.x/aspect,-current.y)*z*.011;
  local+=perspective*min(.015,.021*aspect)*front;
  z+=front*.52;
  local*=1.+uSurge*.025*(1.-mask);
  gl_Position=vec4(local,-z*.41,1.-z*.048);
}
