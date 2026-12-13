#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
uniform vec2 fit;
uniform vec2 tilt;
uniform float phase;
uniform float release;
uniform float count;
uniform float arrival;
out vec3 N;
out vec3 P;
out float seam;
out float edge;

mat2 turn(float a) {
  float c=cos(a), s=sin(a);
  return mat2(c,s,-s,c);
}
void main() {
  float index=float(gl_InstanceID)/count;
  float angle=index*6.2831853 + phase;
  float ripple=3.*angle - phase*1.75;
  float unfolding=smoothstep(.2*index,.7+.3*index,arrival);
  vec2 R=vec2(cos(angle),sin(angle)), T=vec2(-R.y,R.x);
  // Half twists close the ribbon because the foil section is centrally symmetric.
  mat2 twist=turn(1.5*angle + .36*sin(ripple) - phase*1.28 + .55 + release*1.7 + (1.-unfolding)*1.4);
  vec2 crossSection=twist*position.xy*mix(.2,1.,unfolding);
  vec2 gradient=twist*normal.xy;
  float radius=1.025 + .07*cos(ripple) + release*.44;
  float lean=.34*sin(ripple+.32) + .58;
  float sweep=position.z+lean*crossSection.x;
  vec3 p=vec3(R*(radius+crossSection.x)+T*sweep, crossSection.y+.16*sin(ripple));
  vec3 n=vec3(R*(gradient.x-lean*normal.z)+T*normal.z,gradient.y);
  // Scrolling opens the rotor along its axis, in a traveling wave.
  float wave=sin(angle*2.-phase+.7);
  p.z+=release*(.85*wave+.18*sin(index*182.));
  mat2 pitch=turn(.56+tilt.y+.52*release+.68*(1.-arrival));
  mat2 yaw=turn(-.38+tilt.x+.24*cos(phase*.75));
  mat2 roll=turn(-.54+release*.52);
  p.yz=pitch*p.yz; n.yz=pitch*n.yz;
  p.xz=yaw*p.xz; n.xz=yaw*n.xz;
  p.xy=roll*p.xy; n.xy=roll*n.xy;
  P=p;
  N=normalize(n);
  seam=position.x/.53;
  edge=abs(normal.z);
  gl_Position=vec4(p.xy*fit, -p.z*.28, 1.-p.z*.131);
}
