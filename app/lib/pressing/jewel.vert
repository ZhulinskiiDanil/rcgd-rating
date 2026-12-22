#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float surface;
layout(location=4) in float lid;

uniform vec2 projection;
uniform vec3 pivot;
uniform mat3 turn;
uniform vec3 joint; // cosine, sine, hinge x
uniform float size;
out vec3 localPos;
out vec3 N;
out vec3 V;
out vec2 st;
flat out int kind;
void main(){
  vec3 p=position, n=normal;
  if (lid>.5) {
    mat2 hinge=mat2(joint.x,joint.y,-joint.y,joint.x);
    vec2 pin=vec2(joint.z,.032);
    p.xz=hinge*(p.xz-pin)+pin;
    n.xz=hinge*n.xz;
  }
  vec3 camera=pivot + turn*p*size;
  localPos=position;
  N=turn*n;
  V=-camera;
  st=uv;
  kind=int(surface);
  // Standard perspective transform with a short clipping range around the rack.
  gl_Position=vec4(camera.xy*projection,-1.05*camera.z-1.025,-camera.z);
}
