import * as THREE from 'three';
// Artistic surface models: no resolved surface maps exist for these exoplanets.
export function worldMaterial(name, color, star=false){
 const icy=name==='Sirius B', rocky=name.startsWith('Proxima');
 return new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color(color)},stellar:{value:star||icy?1:0},gas:{value:rocky?0:1},lightPosition:{value:new THREE.Vector3()},time:{value:0}},vertexShader:`varying vec3 p,n,w; void main(){p=position;n=normalize(mat3(modelMatrix)*normal);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 p,n,w;uniform vec3 tint,lightPosition;uniform float stellar,gas,time;
float h(vec3 x){return fract(sin(dot(x,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 x){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*noise(x);x=x*2.03+13.;a*=.5;}return s;}
void main(){vec3 q=normalize(p),N=normalize(n),L=normalize(lightPosition-w+vec3(.0001)),V=normalize(cameraPosition-w);float terrain=fb(q*5.+fb(q*11.)*2.),fine=fb(q*90.);float bands=sin(q.y*65.+fb(q*12.)*5.);vec3 rock=mix(tint*.22,tint*1.45,smoothstep(.25,.78,terrain))*(.65+fine*.7);vec3 cloud=tint*(.55+.22*bands+.45*terrain);vec3 c=mix(rock,cloud,gas);float day=max(dot(N,L),0.);float rim=pow(1.-max(dot(N,V),0.),4.);c=c*(.035+day*1.65)+tint*rim*day*.18;if(stellar>.5){float gran=fb(q*45.+vec3(time*.04));c=tint*(1.4+gran*2.5)*(.55+.45*max(dot(N,V),0.));}gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});}
