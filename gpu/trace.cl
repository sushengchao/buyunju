// Binary bounding-volume hierarchy. Nodes 1..leaf-1 are internal.
// Each leaf contains at most four triangles. Distances in centimetres.
typedef struct {float4 p,e1,e2,albedo;} Tri;
typedef struct {float4 lo,hi;} Node;
typedef struct {int id;float d;float3 normal;float2 bary;int front;} Hit;
Hit ray(global const Node *boxes,global const Tri *tris,int leaf,float3 origin,float3 dir,float far,int shadow){
 int stack[24],sp=1;stack[0]=1;
 float3 inv=copysign(1.f/fmax(fabs(dir),1.e-8f),dir);
 Hit hit={-1,far,(float3)(0)};
 while(sp){
  int node=stack[--sp];if(boxes[node].lo.x>boxes[node].hi.x)continue;
  float3 a=(boxes[node].lo.xyz-origin)*inv,b=(boxes[node].hi.xyz-origin)*inv;
  float3 l=fmin(a,b),h=fmax(a,b);
  if(fmax(.03f,fmax(l.x,fmax(l.y,l.z)))>fmin(hit.d,fmin(h.x,fmin(h.y,h.z))))continue;
  if(node<leaf){stack[sp++]=node*2;stack[sp++]=node*2+1;continue;}
  for(int i=(node-leaf)*4;i<(node-leaf+1)*4;i++){
   Tri t=tris[i];
   if(shadow&&t.e1.w<=0)continue; // the exterior shell is a light portal
   float3 p=cross(dir,t.e2.xyz);
   float det=dot(t.e1.xyz,p);
   if(fabs(det)<1.e-6f)continue;
   float3 r=origin-t.p.xyz;
   float u=dot(r,p)/det;
   if(u<0||u>1)continue;
   float3 q=cross(r,t.e1.xyz);
   float v=dot(dir,q)/det;
   if(v<0||u+v>1)continue;
   float d=dot(t.e2.xyz,q)/det;
   if(d<.045f||d>=hit.d)continue;
   hit.d=d;hit.id=i;
   if(shadow)return hit;
   hit.bary=(float2)(u,v);hit.front=det>0;
   hit.normal=normalize(cross(t.e1.xyz,t.e2.xyz))*copysign(1.f,det);
  }
 }
 return hit;
}
float random01(uint *x){
 *x=(*x)*1664525u+1013904223u;
 return (float)(*x>>8)*5.96046448e-8f;
}
float3 hemi(float3 n,float r,float phi){
 float3 t=normalize(fabs(n.y)>.97f?(float3)(n.y,-n.x,0):(float3)(n.z,0,-n.x));
 return n*sqrt(1.f-r)+sqrt(r)*(cos(phi)*t+sin(phi)*cross(n,t));
}
// 1 = silvered mirror, 2 = clear dielectric, 3 = steel, 4 = warm alloy.
// Texture coordinates are interpolated at the actual ray hit.
float3 reflectance(global const uchar4 *tiles,float8 f,Hit h,float3 base){
 if(f.s6<1.f)return base;
 float2 st=f.s01*(1-h.bary.x-h.bary.y)+f.s23*h.bary.x+f.s45*h.bary.y;
 st=(st-floor(st))*127.f;
 int2 lo=convert_int2(st),hi=min(lo+1,(int2)(127));
 float2 t=st-convert_float2(lo);
 int k=((int)f.s6-1)*16384;
 float3 a=mix(convert_float3(tiles[k+lo.y*128+lo.x].xyz),convert_float3(tiles[k+lo.y*128+hi.x].xyz),t.x);
 float3 b=mix(convert_float3(tiles[k+hi.y*128+lo.x].xyz),convert_float3(tiles[k+hi.y*128+hi.x].xyz),t.x);
 float3 rgb=mix(a,b,t.y)/255.f;
 return mix(base,rgb*rgb,.86f);
}
float3 metalColor(int kind){
 return kind==4?(float3)(.94f,.64f,.27f):kind==3?(float3)(.63f,.68f,.74f):(float3)(.94f,.955f,.96f);
}
float3 glossyRay(float3 d,float3 n,float rough,float r,float phi){
 float a=rough*rough;
 float3 h=hemi(n,r*a*a/fmax(.00001f,1+(a*a-1)*r),phi);
 float3 outDir=d-2*dot(h,d)*h;
 return dot(outDir,n)>0?outDir:d-2*dot(n,d)*n;
}
// Snell refraction at each boundary, with total internal reflection.
float3 through(float3 d,float3 n,int entering,float *F){
 float eta=entering?1.f/1.52f:1.52f,cosine=clamp(-dot(n,d),0.f,1.f);
 float disc=1-eta*eta*(1-cosine*cosine);
 if(disc<=0){*F=1;return d-2*dot(n,d)*n;}
 float ct=sqrt(disc);
 float s=(eta*cosine-ct)/fmax(.0001f,eta*cosine+ct);
 float p=(cosine-eta*ct)/fmax(.0001f,cosine+eta*ct);
 *F=.5f*(s*s+p*p);
 return normalize(eta*d+(eta*cosine-ct)*n);
}
// Continue both the diffuse and glossy paths. Choose one lobe per hit with
// its Fresnel probability, carrying linear throughput into the next segment.
float3 indirect(global const Node *boxes,global const Tri *tris,global const float8 *fields,global const uchar4 *tiles,int medium,int leaf,float3 p,float3 dir,
 float3 L,float power,int depth,int spec,uint *seed,float *occlusion){
 float3 sum=0.f,weight=1.f;
 int throughGlass=medium;
 for(int k=0;k<depth;k++){
  Hit h=ray(boxes,tris,leaf,p,dir,3500,0);
  if(h.id<0){
   if(spec||k)sum+=weight*(float3)(.85f,.91f,1.f)*(k?.14f:1.f);
   break;
  }
  if(!k&&!spec)*occlusion+=exp(-h.d/47.f);
  Tri tri=tris[h.id];
  float3 n=h.normal;
  float8 uv=fields[h.id];
  int kind=(int)uv.s7;
  if(medium)weight*=exp(-h.d*(float3)(.014f,.003f,.005f));
  p+=dir*h.d;
  if(kind==2){
   float f;
   float3 transmitted=through(dir,n,h.front,&f);
   if(f>=1||(!medium&&random01(seed)<f))dir-=2*dot(n,dir)*n;
   else{
    if(medium)weight*=1-f;
    dir=transmitted;medium=h.front;
   }
   p+=n*copysign(.065f,dot(dir,n));
   continue;
  }
  p+=n*.12f;
  if(kind){
   weight*=metalColor(kind);
   float r=random01(seed),phi=6.2831853f*random01(seed);
   dir=glossyRay(dir,n,tri.p.w,r,phi);
   continue;
  }
  float3 color=clamp(reflectance(tiles,uv,h,tri.albedo.xyz),0.f,.98f);
  float rough=clamp(tri.p.w,.09f,.98f);
  float f0=clamp(tri.albedo.w,.01f,.85f);
  float F=f0+(1-f0)*pown(clamp(1+dot(n,dir),0.f,1.f),5);
  float direct=fmax(0.f,dot(n,L));
  if(direct>.01f&&ray(boxes,tris,leaf,p,L,2500,1).id>=0)direct=0;
  float ambient=throughGlass?.46f:(k?.06f:(spec?.30f:.14f));
  throughGlass=0;
  sum+=weight*color*(1-F)*(ambient+(1-ambient)*direct*power);
  if(k+1>=depth)break;
  float phi=random01(seed)*6.2831853f,r=random01(seed);
  if(random01(seed)<F){
   float a=rough*rough;
   float3 R=dir-2*dot(n,dir)*n;
   dir=hemi(R,r*a*a/fmax(.001f,1+(a*a-1)*r),phi);
   if(dot(dir,n)<=0)break;
   weight*=1.f-.45f*rough;
  }else{
   weight*=color;
   dir=hemi(n,r,phi);
  }
  if(fmax(weight.x,fmax(weight.y,weight.z))<.008f)break;
 }
 return fmin(sum,3.f);
}
kernel void trace(global const Node *boxes,global const Tri *tris,global const float4 *cam,
 global const float8 *fields,global const uchar4 *tiles,global uchar8 *output,int leaf,int w,int h,int start,int samples){
 int i=start+get_global_id(0);
 float2 uv=((float2)(i%w,i/w)+.5f)/(float2)(w,h)*2-1;
 float3 eye=cam[0].xyz,dir=normalize(cam[1].xyz+uv.x*cam[2].xyz-uv.y*cam[3].xyz);
 float3 sun=cam[4].xyz;
 int depth=clamp((int)cam[0].w,1,4);
 Hit first=ray(boxes,tris,leaf,eye,dir,5000,0);
 if(first.id<0){output[i]=(uchar8)(128,128,128,255,0,0,0,255);return;}
 float3 n=first.normal,p=eye+dir*first.d+n*.22f;
 Tri m=tris[first.id];
 float rough=clamp(m.p.w,.09f,.98f);
 float3 glossy=0.f,bounce=0.f;
 float shadow=0.f,ao=0.f;
 uint seed=(uint)(i+77)*2654435769u;
 int kind=(int)fields[first.id].s7;
 if(kind){
  // For special surfaces the overlay carries absolute linear radiance.
  // Separate the two primary glass lobes to avoid flicker at low sample count.
  float3 sum=0.f;
  for(int s=0;s<samples;s++){
   float phi=6.2831853f*random01(&seed);
   float r=(s+random01(&seed))/samples;
   float3 L=hemi(sun,r*.008f,phi);
   float3 R=glossyRay(dir,n,m.p.w,r,phi);
   float3 reflection=indirect(boxes,tris,fields,tiles,0,leaf,p,R,L,cam[4].w,depth,1,&seed,&ao);
   if(kind==2){
    float F;
    float3 T=through(dir,n,first.front,&F);
    float3 transmission=0.f;
    if(F<1)transmission=indirect(boxes,tris,fields,tiles,first.front,leaf,p-n*.29f,T,L,cam[4].w,depth,1,&seed,&ao);
    sum+=mix(transmission,reflection,F);
   }else{
    float3 f0=metalColor(kind);
    float3 fresnel=f0+(1-f0)*pown(clamp(1+dot(n,dir),0.f,1.f),5);
    float glint=pow(fmax(0.f,dot(R,L)),180.f)*cam[4].w;
    sum+=fresnel*(reflection+glint);
   }
  }
  sum/=samples;
  output[i]=(uchar8)(0,0,0,(uchar)kind,convert_uchar3_sat_rte(sum*255),convert_uchar_sat_rte(first.d*.4f));
  return;
 }
 float3 refl=dir-2*dot(n,dir)*n;
 for(int s=0;s<samples;s++){
  float phi=6.2831853f*random01(&seed);
  float r=(s+random01(&seed))/samples;
  float3 L=hemi(sun,r*.008f,phi);
  if(dot(n,L)>.01f&&ray(boxes,tris,leaf,p,L,2500,1).id>=0)shadow+=1;
  float3 diffuse=hemi(n,r,phi);
  bounce+=indirect(boxes,tris,fields,tiles,0,leaf,p,diffuse,L,cam[4].w,depth,0,&seed,&ao);
  float a=rough*rough;
  float3 R=hemi(refl,r*a*a/fmax(.001f,1+(a*a-1)*r),phi);
  if(dot(R,n)<0)continue;
  glossy+=indirect(boxes,tris,fields,tiles,0,leaf,p,R,L,cam[4].w,depth,1,&seed,&ao);
 }
 float f0=m.albedo.w;
 float fresnel=f0+(1-f0)*pow(clamp(1+dot(n,dir),0.f,1.f),5.f);
 float strength=fmin(.48f,fresnel*(1-.6f*rough))*m.e2.w;
 float3 gain=(1-.32f*ao/samples-.29f*shadow/samples*cam[4].w+.33f*bounce/samples)*(1-strength);
 float3 add=strength*glossy/samples;
 output[i]=(uchar8)(convert_uchar3_sat_rte(gain*128),255,convert_uchar3_sat_rte(add*510),255);
}
