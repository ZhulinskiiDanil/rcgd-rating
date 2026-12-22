#version 300 es
precision highp float;
uniform highp sampler2D uLow;
uniform highp sampler2D uHigh;
uniform highp sampler2D uStudy;
uniform highp sampler2D uStudyHigh;
uniform highp sampler2D uPaper;
uniform vec2 uView;
uniform highp sampler2D uMonument;
uniform highp sampler2D uMonumentHigh;
uniform highp sampler2D uPaint;
uniform float uFestival;
in vec2 facade;
in vec2 city;
uniform float uScroll;
uniform float uGallery;
uniform float uDark;
uniform float uSurge;
uniform float uTime;
in vec2 panel;
in vec2 detail;
in vec2 base;
in vec4 mixLight;
in vec3 gesture;
out vec4 color;

const float flatValue=194./255.;
// Each virtual light pass was rendered at a different displacement in Cycles.
// Interpolate in display space so that the soft penumbra also grows in width.
float illuminate(vec3 lo,vec3 hi,float t) {
  float k=5.*t;
  float u=smoothstep(.0,1.,fract(k));
  if(k<1.)return mix(flatValue,lo.g,u);
  if(k<2.)return mix(lo.g,lo.b,u);
  if(k<3.)return mix(lo.b,hi.r,u);
  if(k<4.)return mix(hi.r,hi.g,u);
  return mix(hi.g,hi.b,smoothstep(4.,5.,k));
}
void main() {
  vec2 paper=(base+vec2(0.,uScroll))*uView/871.;
  float plaster=texture(uPaper,paper).r-.8078;
  float pores=texture(uPaper,paper*2.7+.23).r-.8078;
  float fiber=(plaster*.45+pores*.23)*mix(.76,1.,uGallery);
  float t=clamp(mixLight.z,0.,1.);
  vec3 lo=texture(uLow,panel).rgb;
  vec3 hi=texture(uHigh,panel).rgb;
  vec3 study=texture(uStudy,detail).rgb;
  vec3 last=texture(uStudyHigh,detail).rgb;
  float value=illuminate(lo,hi,t)-flatValue;
  float fine=illuminate(study,last,t)-flatValue;
  float lit=dot(vec2(value,fine),mixLight.xy)*mixLight.w;
  float height=dot(vec2(lo.r,study.r),mixLight.xy)*t;
  float pigmentMask=0.;
  float objectLight=0.;
  if(facade.x>0.){
    vec3 walls=texture(uMonument,city).rgb;
    vec3 raised=texture(uMonumentHigh,city).rgb;
    objectLight=illuminate(walls,raised,facade.y)-flatValue;
    // Near-flat areas on the calibrated wall carry no pigment or alpha.
    float natural=sign(objectLight)*max(.0,abs(objectLight)-.006);
    lit+=natural*facade.x*mix(1.48,1.17,uFestival);
    height+=walls.x*facade.x*facade.y;
    if(uFestival>.5) {
      float glaze=texture(uPaint,city).r*smoothstep(.235,.52,walls.r);
      pigmentMask=glaze*facade.x*smoothstep(.11,.79,facade.y);
    }
  }
  vec2 slope=vec2(dFdx(height),dFdy(height))*uView.y*.075;
  vec3 n=normalize(vec3(-slope,1.));
  float rim=pow(1.-n.z,3.);
  vec2 d=gesture.xy;
  float wave=sin(paper.y*17.+uTime*2.+4.*plaster)+cos(13.*paper.x-.47*uTime);
  float motion=length(d)*.48+uSurge*.27;
  // A thin iridescent edge coincides with the moving crest only.
  float sheen=(rim*.27+.019*abs(wave))*motion*gesture.z;
  vec3 tint=mix(vec3(.64,.92,.72),vec3(1.,.86,.52),smoothstep(-1.,1.,dot(n.xy,d)+.47*wave));
  float ambient=smoothstep(.02,.84,height);
  float night=.119*ambient+.034*rim*height;
  float light=lit*.99+fiber+uDark*night;
  vec3 shade=mix(vec3(.188,.121,.072),vec3(.047,.046,.054),uGallery);
  shade=mix(shade,vec3(.005),uDark);
  vec3 white=mix(vec3(1.,.997,.971),vec3(.98,.986,1.),uDark);
  float spec=max(light,0.)*mix(mix(5.5,4.32,uGallery),1.75,uDark);
  float shadow=max(-light,0.)*mix(1.42,2.51,uDark);
  float opacity=min(.94,shadow+spec+sheen);
  vec3 pigment=light>0.?white:shade;
  vec3 dyed=mix(pigment,tint,sheen/max(opacity,.00001));
  if(pigmentMask>.001) {
    // Mineral red suspended in the plaster, with the same cast shadows.
    vec3 vermilion=mix(vec3(.686,.17,.088),vec3(.69,.215,.132),uDark);
    vermilion+=vec3(1.35,.90,.59)*(objectLight+fiber)*1.32;
    vermilion+=vec3(.095,.03,.021)*(height-.4)+.065*gesture.z;
    float a=.83*pigmentMask;
    float total=opacity*(1.-a)+a;
    dyed=mix(dyed,vermilion,a/max(.0001,total));
    opacity=total;
  }
  color=vec4(dyed,opacity);
}
