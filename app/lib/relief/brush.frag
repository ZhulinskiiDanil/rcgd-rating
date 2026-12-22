#version 300 es
precision highp float;
in vec2 coord;
uniform highp sampler2D uLast;
uniform float uAspect;
uniform float uTime;
uniform float uStep;
uniform float uScroll;
uniform vec4 uStroke;
uniform float uPressure;
uniform vec3 uWind[3];
out vec4 outFlow;

float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.11369,.13787,.11311));
  q+=dot(q,q.zyx+31.14);
  return fract((q.x+q.z)*q.y);
}
float noise(vec2 p) {
  vec2 i=floor(p);
  vec2 f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 m=mix(vec2(hash(i),hash(i+vec2(0.,1.))),
             vec2(hash(i+vec2(1.,0.)),hash(i+1.)),f.x);
  return mix(m.x,m.y,f.y);
}
float brush(vec2 from,vec2 to,vec2 p,float radius) {
  vec2 path=to-from;
  float t=clamp(dot(p-from,path)/max(dot(path,path),.0000001),0.,1.);
  return 1.-smoothstep(.0,radius,distance(p,mix(from,to,t)));
}
void main() {
  vec2 previous=coord+vec2(0.,uScroll);
  // 128 encodes a motionless vector. Half a code unit prevents 8-bit trails
  // from freezing near zero while keeping filtering available on mobile GPUs.
  const vec2 center=vec2(128./255.);
  vec4 field=texture(uLast,previous)-vec4(center,0.,0.);
  field*=step(0.,previous.y)*step(previous.y,1.);
  field=sign(field)*max(vec4(0.),abs(field)*pow(.953,uStep)-.00198);
  vec2 metric=vec2(uAspect,1.);
  vec2 q=coord*metric;
  vec2 stroke=(uStroke.zw-uStroke.xy)*metric;
  float speed=clamp(length(stroke)*50./uStep,0.,1.);
  float strength=brush(uStroke.xy*metric,uStroke.zw*metric,q,.19)*uPressure;
  float wind=0.;
  for(int i=0;i<3;i++){
    wind+=uWind[i].z*brush(uWind[i].xy*metric,uWind[i].xy*metric,q,.167);
  }
  if(strength+wind>.0001){
    vec2 p=q*7.77+vec2(.03,-.21)*uTime;
    float swell=noise(p*.79)*.77+noise(p*1.72+.1)*.23;
    float patina=.15+.85*smoothstep(.39,.92,swell);
    float amount=strength*uStep*patina;
    vec2 velocity=stroke*min(42./uStep,1./max(.00001,length(stroke)));
    field.xy=clamp(field.xy+velocity*amount*.45,vec2(-.49),vec2(.49));
    field.z+=amount*speed*(2.-speed);
    field.w+=amount+wind*uStep*(.12+smoothstep(.36,.96,noise(p*.56))*.88);
  }
  outFlow=vec4(field.xy+center,field.zw);
}
