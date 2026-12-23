#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uT;uniform vec2 uPx;uniform float uStep,uDn,uSh,uCl,uCt,uSa,uBr,uWm,uSd,uLo,uGain;varying vec2 v;
vec3 S(vec2 o){return texture2D(uT,v+o*uPx*uStep).rgb;}
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec3 c0=S(vec2(0.)),c1=S(vec2(-1.,-1.)),c2=S(vec2(0.,-1.)),c3=S(vec2(1.,-1.)),c4=S(vec2(-1.,0.)),c5=S(vec2(1.,0.)),c6=S(vec2(-1.,1.)),c7=S(vec2(0.,1.)),c8=S(vec2(1.,1.));
 vec3 bl=(c0*4.+(c2+c4+c5+c7)*2.+(c1+c3+c6+c8))/16.;
 vec3 base=c0;
 if(uDn>.001){
  float sg=.02+uDn*.13,iv=1./(sg*sg);
  float a1=exp(-dot(c1-c0,c1-c0)*iv)*.7,a2=exp(-dot(c2-c0,c2-c0)*iv),a3=exp(-dot(c3-c0,c3-c0)*iv)*.7,a4=exp(-dot(c4-c0,c4-c0)*iv);
  float a5=exp(-dot(c5-c0,c5-c0)*iv),a6=exp(-dot(c6-c0,c6-c0)*iv)*.7,a7=exp(-dot(c7-c0,c7-c0)*iv),a8=exp(-dot(c8-c0,c8-c0)*iv)*.7;
  vec3 den=(c0+c1*a1+c2*a2+c3*a3+c4*a4+c5*a5+c6*a6+c7*a7+c8*a8)/(1.+a1+a2+a3+a4+a5+a6+a7+a8);
  base=mix(c0,den,clamp(uDn*1.4,0.,1.));
 }
 float y=L(base);
 if(uSh>.001){float d=clamp((y-L(bl))*uSh*1.6,-.2,.2);base+=d;}
 if(uCl>.001){
  vec3 q=S(vec2(-3.,-3.))+S(vec2(0.,-3.))+S(vec2(3.,-3.))+S(vec2(-3.,0.))+S(vec2(3.,0.))+S(vec2(-3.,3.))+S(vec2(0.,3.))+S(vec2(3.,3.))+c0;
  float m=1.-abs(2.*y-1.);
  base+=(y-L(q/9.))*uCl*.9*m;
 }
 base=(base-uLo)*uGain;
 float yy=L(base);
 base+=uSd*pow(clamp(1.-yy,0.,1.),2.)*.22;
 base+=uBr*.2;
 base=(base-.5)*uCt+.5;
 float g=L(base);base=mix(vec3(g),base,uSa);
 base.r+=uWm*.07;base.b-=uWm*.07;
 gl_FragColor=vec4(clamp(base,0.,1.),1.);
}