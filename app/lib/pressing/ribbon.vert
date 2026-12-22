#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform vec2 projection;
out vec3 N;
out vec3 V;
out vec2 st;

void main(){
  N=normal;
  V=-position;
  st=uv;
  gl_Position=vec4(position.xy*projection,-1.05*position.z-1.025,-position.z);
}
