#version 300 es
precision highp float;
out vec2 coord;

void main() {
  // The flow framebuffer is addressed from the same corner as the source bitmaps.
  coord=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(coord*2.-1.,0.,1.);
}
