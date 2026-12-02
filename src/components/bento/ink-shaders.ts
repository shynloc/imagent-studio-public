// Dye textures store optical density (RGBA16F). Their row zero is the top
// of the bath, matching the CPU water grid. Only the display pass flips Y.
export const vertex = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;

const header = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D src, predicted, water;
uniform vec2 world, texel;
uniform float dt, age;
uniform vec4 pose[6], shape[6];
uniform vec3 absorb[6];
in vec2 uv;
out vec4 color;
`;
const flow = `
vec2 current(vec2 p){
  vec2 g=clamp(p,0.,1.)*(world-1.)*.25, f=fract(g);
  ivec2 k=ivec2(g);
  vec2 v=mix(mix(texelFetch(water,k,0).rg,texelFetch(water,k+ivec2(1,0),0).rg,f.x),
             mix(texelFetch(water,k+ivec2(0,1),0).rg,texelFetch(water,k+ivec2(1,1),0).rg,f.x),f.y);
  // A small divergence-free ripple below the spacing of the water grid.
  vec2 q=p*world/min(world.x,world.y)*93.;
  v+=.0028*min(world.x,world.y)*vec2(sin(q.x+age*.4)*cos(q.y),-cos(q.x+age*.4)*sin(q.y));
  return v/world*dt;
}
vec2 traceStep(vec2 p,float direction){
  vec2 v=current(p);
  return current(p+direction*.5*v);
}
`;
const inlet = `
vec2 local(vec2 p,int i){
  vec2 d=p-pose[i].xy, a=pose[i].zw;
  return vec2(dot(d,a),dot(d,vec2(-a.y,a.x)));
}
`;
const noise = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.55);}
float grain(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y)-.5;
}
`;
export const prime = header + inlet + noise + `
void main(){
  vec2 p=uv*(world-1.);float shortSide=min(world.x,world.y); vec3 dye=vec3(0);
  for(int i=0;i<6;i++){
    float phase=shape[i].x,t=age-shape[i].y,r=shape[i].w;
    float len=shape[i].z*(1.-exp(-.29*t)), radius=r*(1.5+.2*t);
    vec2 z=local(p,i);
    if(z.x< -2.*r || z.x>len+2.4*radius || abs(z.y)>3.6*radius) continue;
    z.y-=.64*r*(sin(phase+z.x/shortSide*14.)-sin(phase));
    z+=r*vec2(.65*grain(p/(r*1.4)+phase),.88*grain(p/(r*1.9)-phase));
    vec2 q=(z-vec2(len-.27*radius,0))/vec2(radius,1.43*radius);
    float core=exp(-1.85*dot(q,q))*(.33+.12*grain(p/r+phase));
    for(int j=0;j<2;j++){
      float s=j==0?-1.:1.;vec2 center=vec2(len-.24*radius,s*radius*.89),b=z-center;
      float a=-s*(2.5+.8*sin(phase+s))*exp(-dot(b,b)/(1.8*radius*radius));
      z=center+mat2(cos(a),sin(a),-sin(a),cos(a))*b;
    }
    float band=z.y/(r*(.66+.42*clamp(z.x/len,0.,1.)));
    float neck=exp(-.84*band*band)*clamp((len-z.x)/r+.25,0.,1.);
    vec2 edge=(z-vec2(len,0))/vec2(.68*radius,1.54*radius);float lip=dot(edge,edge);
    float crown=exp(-1.55*lip)*(.45+.52*exp(-11.*(lip-.61)*(lip-.61)));
    float silk=.69+.16*cos(band*7.3+.8*sin(phase+z.x/r*.47))+.10*sin(band*13.-z.x/r*.6)
      +.05*cos(27.*band+.65*sin(z.x/r+phase));
    dye+=absorb[i]*((neck*1.26+crown*1.18)*silk+core);
  }
  color=vec4(dye,1);
}`;
export const predict = header + flow + `
void main(){color=texture(src,uv-traceStep(uv,-1.));}
`;
export const correct = header + flow + inlet + `
void main(){
  vec2 back=clamp(uv-traceStep(uv,-1.),texel*.5,1.-texel*.5);
  vec3 pred=texture(predicted,uv).rgb;
  vec3 d=pred+.5*(texture(src,uv).rgb-texture(predicted,uv+traceStep(uv,1.)).rgb);
  // Bound the correction to the four donor cells so wisps stay sharp without ringing.
  ivec2 limit=textureSize(src,0)-1,k=clamp(ivec2(floor(back/texel-.5)),ivec2(0),limit);
  vec3 a=texelFetch(src,k,0).rgb,b=texelFetch(src,min(k+ivec2(1,0),limit),0).rgb;
  vec3 c=texelFetch(src,min(k+ivec2(0,1),limit),0).rgb,e=texelFetch(src,min(k+ivec2(1),limit),0).rgb;
  d=clamp(d,min(min(a,b),min(c,e)),max(max(a,b),max(c,e)));
  vec3 diffuse=(texture(predicted,uv+vec2(texel.x,0)).rgb+texture(predicted,uv-vec2(texel.x,0)).rgb
    +texture(predicted,uv+vec2(0,texel.y)).rgb+texture(predicted,uv-vec2(0,texel.y)).rgb)*.25;
  d=mix(d,diffuse,min(.18,dt*(age>12.?1.2:.32)))*exp(-dt*(age>15.?.38:.085));
  vec2 p=uv*(world-1.);
  for(int i=0;i<6;i++){
    float t=age-shape[i].y;
    if(t<0.||t>7.) continue;
    vec2 z=local(p,i)/shape[i].w;float ph=shape[i].x;
    z.y-=.28*sin(t*2.1+ph);float density=.46*z.x*z.x+z.y*z.y;
    if(density>5.) continue;
    float silk=.67+.19*sin(z.y*6.7+t*2.+ph)+.09*sin(z.y*15.-t*1.2+ph)+.05*sin(z.y*32.+sin(t+ph));
    d+=absorb[i]*dt*4.3*clamp((7.-t)*.8,0.,1.)*exp(-density)*silk;
  }
  color=vec4(d,1);
}`;
export const display = header + `
void main(){
  vec2 p=vec2(uv.x,1.-uv.y);
  vec3 d=texture(src,p).rgb;
  vec3 ridge=texture(src,p-texel*1.5).rgb-texture(src,p+texel*.5).rgb;
  float fold=clamp(dot(ridge,vec3(.26)),-.18,.18);
  vec3 light=exp(-d);
  // Sub-LSB dither only tinted areas: thin transparent gradients need to
  // survive conversion from half-float pigment to an 8-bit display.
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  color=vec4(light+(fold>0.?1.-light:light)*fold+min(1.,dot(d,vec3(18.)))*n/255.,1);
}`;
