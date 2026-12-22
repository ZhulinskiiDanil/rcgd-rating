#version 300 es
precision highp float;
precision highp sampler2D;

in vec3 N;
in vec3 V;
in vec2 st;
out vec4 outColor;
uniform sampler2D numerals;
uniform float accent, opacity, rank;

float line(float d,float width,float aa){
  return 1.-smoothstep(width,width+aa,abs(d));
}
float digits(vec2 uv) {
  // A small number sign followed by three tabular figures.
  float cell=floor(uv.x*4.);
  float digit=cell<.5?10.:mod(floor(rank/pow(10.,3.-cell)),10.);
  vec2 p=vec2(fract(uv.x*4.),uv.y);
  vec2 atlas=(vec2(mod(digit,6.),floor(digit/6.))+.5+(p-.5)*vec2(.78,.97))/vec2(6.,2.);
  float mask=textureGrad(numerals,atlas,dFdx(uv)*vec2(.52,.485),dFdy(uv)*vec2(.52,.485)).a;
  return mask*step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
}
void main() {
  vec3 n=normalize(N);
  vec3 view=normalize(V);
  if(dot(n,view)<0.)n=-n;
  vec3 light=normalize(vec3(-.69,.55,.72));
  float u=st.x, v=st.y;
  float aa=max(fwidth(u),fwidth(v));
  float edge=min(u,1.-u);
  float tail=1.-.27*edge-v;
  vec3 linen=vec3(.93,.897,.808);
  vec3 vermilion=vec3(.873,.203,.079);
  vec3 color=mix(linen,vermilion,accent);
  float numberY=mix(.489,.46,accent);
  float numberH=mix(.405,.445,accent);
  float text=digits(vec2((u-.055)/.86,(v-numberY)/numberH+.5));
  color=mix(color,mix(vec3(.107,.086,.073),vec3(1.,.989,.917),accent),text);

  // The sewn edges share material coordinates with the print, including the V cut.
  float seam=min(edge,tail);
  float thread=fract((tail<edge?u:v)*28.);
  float stitch=line(seam-.032,.002,aa)*smoothstep(.0,.12,thread)*(1.-smoothstep(.66,.93,thread));
  color*=1.-.145*line(seam-.017,.003,aa);
  color+=vec3(.26,.225,.182)*stitch+vec3(.12)*line(seam-.01,.003,aa);
  float warp=sin(528.*u+cos(64.*v)*.19);
  float weft=sin(606.*v+.23*warp);
  float weave=(.024*warp+.024*weft+.023*warp*weft)*(1.-smoothstep(.004,.012,aa));
  float diffuse=.735+.386*max(0.,dot(n,light));
  float silk=pow(max(0.,dot(n,normalize(view+light))),13.)*.157;
  float contact=.48+.52*smoothstep(-.032,.105,v);
  float roll=line(v-.037,.003,aa)-line(v-.049,.003,aa);
  color=(color*(diffuse+weave)+vec3(1.,.82,.64)*(silk+.08*roll))*contact;
  outColor=vec4(color,opacity);
}
