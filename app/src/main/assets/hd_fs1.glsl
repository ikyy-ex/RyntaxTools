#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uT;uniform vec2 uSize;varying vec2 v;
vec3 T(vec2 q){return texture2D(uT,q).rgb;}
void main(){
 vec2 sp=v*uSize,tc=floor(sp-.5)+.5,f=sp-tc,f2=f*f;
 vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f2*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f2*(-.5+.5*f);
 vec2 w12=w1+w2,o12=w2/w12,t0=(tc-1.)/uSize,t3=(tc+2.)/uSize,t12=(tc+o12)/uSize;
 vec3 r=T(vec2(t0.x,t0.y))*w0.x*w0.y+T(vec2(t12.x,t0.y))*w12.x*w0.y+T(vec2(t3.x,t0.y))*w3.x*w0.y
  +T(vec2(t0.x,t12.y))*w0.x*w12.y+T(vec2(t12.x,t12.y))*w12.x*w12.y+T(vec2(t3.x,t12.y))*w3.x*w12.y
  +T(vec2(t0.x,t3.y))*w0.x*w3.y+T(vec2(t12.x,t3.y))*w12.x*w3.y+T(vec2(t3.x,t3.y))*w3.x*w3.y;
 gl_FragColor=vec4(clamp(r,0.,1.),1.);
}