#version 300 es
precision highp float;
in vec3 N;
in vec3 P;
in float seam;
in float edge;
out vec4 color;

// A dark studio with two strip lights and a broad, warm overhead reflector.
float strip(float x, float width, float blur) {
  return 1.-smoothstep(width,width+blur,abs(x));
}
void main(){
  vec3 n=normalize(N);
  vec3 v=normalize(vec3(0.,0.,7.63)-P);
  vec3 r=reflect(-v,n);
  float rim=pow(1.-abs(dot(v,n)),3.);
  float top=smoothstep(-.25,.9,r.y);
  float key=strip(dot(r,normalize(vec3(.8,.45,.3)))-.26,.065,.24);
  float light=strip(r.y+.22*r.z+.56,.028,.07);
  float band=strip(r.x+.5*r.y+.36,.015,.16);
  float shadow=mix(.42,1.,smoothstep(-1.25,.7,P.z));
  float occlusion=.44+.56*smoothstep(.12,1.,abs(seam));
  vec3 silver=vec3(.68,.76,.85);
  vec3 warm=vec3(1.,.947,.81);
  vec3 c=vec3(.012,.015,.02)+silver*(.43*top+.83*key+.17*band)+warm*(.72*light+.16*top);
  c+=.12*silver*max(0.,dot(n,normalize(vec3(-.6,.9,.22))));
  c*=mix(1.,occlusion,edge)*shadow;
  c+=mix(silver,warm,.46)*(.14+.42*rim)*(1.-edge*.89);
  c+=rim*vec3(.12,.14,.16);
  c=pow(c,vec3(.71));
  color=vec4(c,1.);
}
