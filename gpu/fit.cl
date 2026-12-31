// Object-local anisotropic splats. A depth key + point id makes top-K insertion
// deterministic even for coplanar samples. 18 bits for ids, 14 for depth.
#define K 10
#define EMPTY 0xffffffffu
#define MASK 262143u
typedef struct { float3 p,c,s; float a; } Model;
typedef struct { float3 n; int id; float2 offset, rot; float rough; } Shape;
typedef struct { float2 uv; float z,face; float3 conic,dx,dy; } Projected;
typedef struct { int w,h; float fx,sn,cs,ex,ez; } Camera;
float2 frame(Camera cam, Shape g){
 return (float2)(cam.cs*g.rot.x+cam.sn*g.rot.y,cam.sn*g.rot.x-cam.cs*g.rot.y);
}
float2 turn(float2 r,float2 p){return (float2)(dot(r,p),r.y*p.x-r.x*p.y);}
float3 display(float3 x){return native_powr(clamp(x,0.f,1.f),(float3)(2.2f));}

kernel void project(global const Model *x,global const Shape *shape,global Projected *out,
 global uint *slots,global const short *owner,global const float *depth,Camera cam){
 int i=get_global_id(0);
 Model v=x[i];Shape g=shape[i];float2 r=frame(cam,g);
 float2 q=turn((float2)(cam.cs,cam.sn),g.offset-(float2)(cam.ex,cam.ez))+turn(r,v.p.xz);
 float z=q.y;
 if(z<22.f||z>2047.f)return;
 float f=cam.fx/z;
 float2 uv=(float2)(q.x,142.f-v.p.y)*f;
 float2 centre=uv+(float2)(cam.w-1,cam.h-1)*.5f;
 if(centre.x < -10||centre.y < -10||centre.x>cam.w+10||centre.y>cam.h+10)return;
 float3 n=g.n;
 float2 dn=turn(r,n.xz);
 float face=(-uv.x*dn.x+uv.y*n.y)/cam.fx-dn.y;
 if(face<.06f)return;
 float3 t=normalize(fabs(n.y)>.95f?(float3)(-n.y,n.x,0):(float3)(n.z,0,-n.x));
 float3 b=cross(n,t),X=(float3)(t.x,b.x,n.x),Y=(float3)(t.y,b.y,n.y),Z=(float3)(t.z,b.z,n.z);
 float3 dz=X*r.y-Z*r.x;
 float3 dx=(X*r.x+Z*r.y-dz*(uv.x/cam.fx))*f*v.s;
 float3 dy=(-Y-dz*(uv.y/cam.fx))*f*v.s;
 float A=.28f+dot(dx,dx),B=dot(dx,dy),C=.28f+dot(dy,dy);
 float3 inv=(float3)(C,-B,A)/fmax(A*C-B*B,1.e-6f);
 out[i]=(Projected){centre,z,fmin(1.f,face*3),inv,dx,dy};
 int2 lo=max((int2)(0),convert_int2_rtp(centre-fmin((float2)(8),2.6f*sqrt((float2)(A,C)))));
 int2 hi=min((int2)(cam.w-1,cam.h-1),convert_int2_rtn(centre+fmin((float2)(8),2.6f*sqrt((float2)(A,C)))));
 for(int y=lo.y;y<=hi.y;y++)for(int u=lo.x;u<=hi.x;u++){
  int p=y*cam.w+u;
  if(owner[p]!=g.id||(depth[p]>0&&fabs(z-depth[p])>fmax(40.f,.3f*depth[p])))continue;
  float2 d=(float2)(u,y)-centre;
  float l=dot(inv,(float3)(d.x*d.x,2*d.x*d.y,d.y*d.y));
  if(l>6.76f||v.a*face*3*native_exp(-.5f*l)<.012f)continue;
  uint key=((uint)(z*8)<<18)|(uint)i;
  for(int a=0;a<K;a++){
   uint old=atomic_min(slots+p*K+a,key);
   if(old==EMPTY)break;
   key=max(key,old);
  }
 }
}
// Accumulate fixed-point derivatives without GPU-specific float atomics.
void add(global int *g,float v){atomic_add(g,convert_int_rte(65536.f*clamp(v,-4.f,4.f)));}
void add3(global int *g,float3 v){add(g,v.x);add(g+1,v.y);add(g+2,v.z);}
kernel void compose(global const Model *x,global const Shape *shape,global const Projected *out,
 global const uint *slots,global const uchar4 *image,global int *grad,global float *loss,Camera cam,int train){
 int p=get_global_id(0);loss[p]=1.f;
 float2 uv=(float2)(p%cam.w,p/cam.w);
 float trans=1.f,w[K],a[K];float3 color=0.f;
 int k=0;
 for(;k<K&&trans>.006f;k++){
  uint key=slots[p*K+k];if(key==EMPTY)break;
  uint i=key&MASK;
  Projected q=out[i];
  float2 d=uv-q.uv;
  float l=dot(q.conic,(float3)(d.x*d.x,2*d.x*d.y,d.y*d.y));
  a[k]=clamp(x[i].a*q.face*native_exp(-.5f*l),0.f,.98f);
  w[k]=a[k]*trans;color+=w[k]*x[i].c;trans*=1-a[k];
 }
 if(trans>.81f)return;
 color/=1-trans;
 float3 e=color-convert_float3(image[p].xyz)/255.f;
 float error=sqrt(dot(e,e)/3+.0001f);
 loss[p]=error;
 if(!train||error>.29f)return;
 float3 tail=0.f,delta=e/(3*fmax(.035f,error)*(1-trans));
 while(k>0){
  k--;uint i=slots[p*K+k]&MASK;
  Projected q=out[i];global int *g=grad+11*i;
  float3 c=w[k]*(x[i].c-color);
  float da=dot(delta,c-a[k]/(1-a[k])*tail);
  tail+=c;
  add3(g+3,w[k]*delta);add(g+9,da/x[i].a);
  float2 d=uv-q.uv;
  float2 du=(float2)(dot(d,q.conic.xy),dot(d,q.conic.yz));
  float dz=-dot(du,q.uv-(float2)(cam.w-1,cam.h-1)*.5f)/cam.fx;
  float2 dp=turn(frame(cam,shape[i]),(float2)(du.x,dz));
  add3(g,da*cam.fx/q.z*(float3)(dp.x,-du.y,dp.y));
  float3 ds=q.dx*du.x+q.dy*du.y;
  add3(g+6,da*ds*ds);add(g+10,w[k]);
 }
}
kernel void step_model(global Model *x,global const Model *prior,global const int *grad,
 global float *m,global float *v,float rate){
 int i=get_global_id(0),j=i*11;
 if(grad[j+10]<200)return;
 Model orig=prior[i],u=x[i];float step[10];
 for(int a=0;a<10;a++){
  int k=j+a;
  float g=(float)grad[k]/(32768.f+grad[j+10]);
  m[k]=.9f*m[k]+.1f*g;v[k]=.99f*v[k]+.01f*g*g;
  step[a]=rate*m[k]/(sqrt(v[k])+.0002f);
 }
 float s=orig.s.x;
 u.p=clamp(u.p-.043f*s*vload3(0,step),orig.p-.56f*s,orig.p+.56f*s);
 u.c=clamp(u.c-.012f*vload3(1,step),fmax(0.f,orig.c-.12f),fmin(1.f,orig.c+.12f));
 u.s=clamp(u.s-.038f*orig.s*vload3(2,step),orig.s*.71f,orig.s*1.29f);
 u.a=clamp(u.a-.034f*step[9],.15f,.965f);
 x[i]=u;
}
// Estimate the diffuse component and an achromatic view-dependent lobe.
// Only sample a point when its centre is close to the visible surface.
kernel void observe(global const Model *x,global const Shape *shape,global const Projected *out,
 global const uint *slots,global const uchar4 *image,global float8 *rays,Camera cam,float4 sun,int index){
 rays+=index*get_global_size(0);
 int i=get_global_id(0);Projected q=out[i];Shape g=shape[i];
 rays[i]=(float8)(0,0,0,-1,0,0,0,0);
 if(q.z<22)return;
 int2 xy=convert_int2_rte(q.uv);
 if(xy.x<0||xy.y<0||xy.x>=cam.w||xy.y>=cam.h)return;
 int p=xy.y*cam.w+xy.x;
 uint key=slots[p*K];if(key==EMPTY||q.z>out[key&MASK].z+fmax(1.4f,2*x[i].s.x))return;
 int ok=0;
 for(int j=0;j<K;j++)ok|=((slots[p*K+j]&MASK)==i);
 if(!ok)return;
 float3 rgb=convert_float3(image[p].xyz)/255.f;
 if(distance(x[i].c,rgb)>.36f)return;
 float2 dv=(q.uv-(float2)(cam.w-1,cam.h-1)*.5f)/cam.fx;
 float2 h=turn(frame(cam,g),(float2)(-dv.x,-1.f));
 float3 V=normalize((float3)(h.x,dv.y,h.y));
 float2 s=(float2)(dot(g.rot,sun.xz),-g.rot.y*sun.x+g.rot.x*sun.z);
 float3 L=(float3)(s.x,sun.y,s.y);
 float3 H=normalize(L+V);
 rays[i]=(float8)(display(rgb),clamp(dot(g.n,H),0.f,1.f),fmax(.04f,dot(g.n,V)),clamp(dot(V,H),0.f,1.f),0,0);
}
kernel void material(global const Model *x,global const Shape *shape,global float8 *rays,
 global float *result,int views,float4 sun){
 int i=get_global_id(0),n=get_global_size(0);Shape g=shape[i];Model u=x[i];
 float3 rgb=display(u.c);float count=0,mean=0.f;
 for(int k=0;k<views;k++){
  float8 r=rays[i+n*k];if(r.w<0)continue;
  count++;mean+=dot(r.xyz,(float3)(.2126f,.7152f,.0722f));
 }
 mean/=fmax(count,1.f);
 float rough=g.rough,amp=.04f,removed=0.f,best=0.f;
 float nl=fmax(0.f,dot(g.n,(float3)(dot(g.rot,sun.xz),sun.y,-g.rot.y*sun.x+g.rot.x*sun.z)));
 if(count>=3&&nl>.08f)for(int j=0;j<6;j++){
  float r=.2f+.14f*j,a2=r*r*r*r;
  float sx=0,xx=0,xy=0;
  for(int k=0;k<views;k++){
   float8 ray=rays[i+n*k];if(ray.w<0)continue;
   // GGX distribution, height-correlated Smith visibility and Schlick Fresnel.
   float d=1.f+(a2-1.f)*ray.w*ray.w;
   float D=a2/(3.14159265f*d*d);
   float nv=ray.s4;
   float vis=.5f/(nl*sqrt(nv*nv*(1-a2)+a2)+nv*sqrt(nl*nl*(1-a2)+a2));
   float a=nl*D*vis*(1.f-native_powr(1.f-ray.s5,5.f));
   float b=dot(ray.xyz,(float3)(.2126f,.7152f,.0722f))-mean;
   sx+=a;xx+=a*a;xy+=a*b;
  }
  float var=xx-sx*sx/count;
  float power=clamp(xy/(var+.003f),0.f,.24f);
  float gain=power*(2*xy-power*var)-.00045f*fabs(r-g.rough);
  if(power>.006f&&var>.001f&&gain>best+.00002f){
   rough=r;amp=power;removed=power*sx/count;best=gain;
  }
 }
 float3 base=clamp((rgb-fmin(removed,.36f*rgb))/(.84f+.28f*nl),0.f,1.f);
 global float *dst=result+i*16;
 vstore3(u.p,0,dst);vstore3(u.c,1,dst);vstore3(u.s,2,dst);dst[9]=u.a;
 vstore3(base,0,dst+10);dst[13]=rough;dst[14]=amp;dst[15]=best>0.f?count:0.f;
}
