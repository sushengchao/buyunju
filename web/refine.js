// CPU differentiable rasteriser for local refinement. Runs inside a disposable
// worker. Fit in the ORIGINAL scan coordinates, never bake edits into a scan.
function fitSplats(input,progress){
 const {frames,items,steps}=input
 const clipped=(x,l,h)=>Math.max(l,Math.min(h,x))
 const K=8,params=10
 const count=items.reduce((s,p)=>s+p.opacity.length,0)
 const x=new Float32Array(count*params),basis=new Float32Array(count*9)
 let n=0
 for(const g of items){
  g.start=n
  for(let j=0;j<g.opacity.length;j++,n++){
   const b=n*9,k=3*j,l=params*n
   const nx=g.axis[k],ny=g.axis[k+1],nz=g.axis[k+2]
   let tx,ty,tz
   if(Math.abs(ny)>.95){tx=-ny;ty=nx;tz=0}else{tx=nz;ty=0;tz=-nx}
   const length=Math.hypot(tx,ty,tz)||1
   tx/=length;ty/=length;tz/=length
   basis.set([tx,ty,tz,ny*tz-nz*ty,nz*tx-nx*tz,nx*ty-ny*tx,nx,ny,nz],b)
   for(let q=0;q<3;q++){
    x[l+q]=g.position[k+q];x[l+3+q]=g.rgb[k+q];x[l+6+q]=g.sigma[k+q]
   }
   x[l+9]=g.opacity[j]
  }
 }
 const initial=x.slice(),grad=new Float32Array(x.length),weights=new Float32Array(count)
 const maxPixels=Math.max(...frames.map(f=>f.w*f.h))
 const ids=new Int32Array(maxPixels*K),alpha=new Float32Array(ids.length),trans=new Float32Array(K)
 const proj=new Float32Array(count*12),A=new Float32Array(3),B=new Float32Array(3)
 const samples=[],validationSamples=[]
 const validation=new Uint8Array(maxPixels),errors=new Float32Array(maxPixels)
 const ownerCount=1+Math.max(...items.map(g=>g.id))
 const obs=new Float32Array(count*frames.length).fill(-1)
 let fixed=false
 function render(f,train,collect){
  const {w,h,fx,sn,cs,eye,owner,image,depth}=f
  ids.fill(-1)
  for(const g of items){
   const ox=g.x-eye[0],oz=g.z-eye[1]
   const u0=cs*ox+sn*oz,z0=sn*ox-cs*oz
   const ux=cs*g.cs+sn*g.sn,uz=sn*g.cs-cs*g.sn
   for(let j=0;j<g.opacity.length;j++){
    const i=g.start+j,l=i*params,b=i*9,a=12*i
    const z=z0+uz*x[l]-ux*x[l+2]
    if(z<22)continue
    const F=fx/z,u=F*(u0+ux*x[l]+uz*x[l+2]),v=F*(142-x[l+1])
    if(Math.abs(u)>w*.5+8||Math.abs(v)>h*.5+8)continue
    const cx=u+w*.5-.5,cy=v+h*.5-.5
    const nx=basis[b+6],ny=basis[b+7],nz=basis[b+8]
    const cosine=(-(ux*nx+uz*nz)*u+ny*v)/fx-uz*nx+ux*nz
    if(cosine<.065)continue
    let va=.28,vb=0,vc=.28
    for(let k=0;k<3;k++){
     const m=b+3*k,dx=ux*basis[m]+uz*basis[m+2],dz=uz*basis[m]-ux*basis[m+2]
     const p=F*(dx-u*dz/fx)*x[l+6+k],q=F*(-basis[m+1]-v*dz/fx)*x[l+6+k]
     A[k]=p;B[k]=q;va+=p*p;vb+=p*q;vc+=q*q
    }
    const det=va*vc-vb*vb,ix=vc/det,iy=-vb/det,iz=va/det
    const rx=Math.min(6,2.6*Math.sqrt(va)),ry=Math.min(6,2.6*Math.sqrt(vc))
    const start=Math.max(0,Math.ceil(cx-rx)),end=Math.min(w-1,Math.floor(cx+rx))
    const bottom=Math.min(h-1,Math.floor(cy+ry))
    let used=false
    for(let y=Math.max(0,Math.ceil(cy-ry));y<=bottom;y++)for(let col=start;col<=end;col++){
     const p=y*w+col
     if(owner[p]!==g.id||depth[p]&&Math.abs(z-depth[p])>Math.max(40,.30*depth[p]))continue
     const dx=col-cx,dy=y-cy,q=ix*dx*dx+2*iy*dx*dy+iz*dy*dy
     if(q>6.76)continue
     const opacity=x[l+9]*Math.exp(-.5*q)*Math.min(1,cosine*3)
     if(opacity<.014)continue
     const base=p*K
     let slot=base
     while(slot<base+K&&ids[slot]>=0&&proj[ids[slot]*12]<=z)slot++
     if(slot===base+K)continue
     for(let s=base+K-1;s>slot;s--){ids[s]=ids[s-1];alpha[s]=alpha[s-1]}
     ids[slot]=i;alpha[slot]=opacity;used=true
    }
    if(!used)continue
    proj[a]=z;proj[a+1]=cx;proj[a+2]=cy
    proj[a+3]=ix;proj[a+4]=iy;proj[a+5]=iz
    proj.set(A,a+6);proj.set(B,a+9)
   }
  }
  let loss=0,num=0
  if(!train&&!collect)errors.fill(.24)
  for(let p=0;p<w*h;p++){
   const verify=!train&&!collect
   if(verify&&fixed&&!validation[p])continue
   if(verify&&fixed){loss+=.24;num++}
   const base=p*K
   if(ids[base]<0)continue
   let remain=1,r=0,g=0,b=0,len=0
   for(;len<K&&ids[base+len]>=0&&remain>.008;len++){
    const l=ids[base+len]*params,a=alpha[base+len],w=remain*a
    trans[len]=remain;remain*=1-a
    r+=x[l+3]*w;g+=x[l+4]*w;b+=x[l+5]*w
   }
   const total=1-remain
   if(total<.19)continue
   r/=total;g/=total;b/=total
   const er=r-image[p*4]/255,eg=g-image[p*4+1]/255,eb=b-image[p*4+2]/255
   const err=Math.sqrt((er*er+eg*eg+eb*eb)/3+.0001)
   if(err>.24)continue
   if(verify){
    errors[p]=err
    if(fixed){loss-=.24;num--}else validation[p]=1
   }
   loss+=err;num++
   const examples=f===test?validationSamples:samples
   if(collect&&err<.16){
    const j=frames.indexOf(f)*count
    for(let t=0;t<len;t++){
     const i=ids[base+t],a=12*i
     if(alpha[base+t]>.08&&Math.abs(p%w-proj[a+1])<=.5&&Math.abs((p/w|0)-proj[a+2])<=.5&&proj[a]-proj[12*ids[base]]<Math.max(2,x[i*params+6]*2))
      obs[j+i]=.2126*(image[4*p]/255)**2.2+.7152*(image[4*p+1]/255)**2.2+.0722*(image[4*p+2]/255)**2.2
    }
   }
   if(collect&&p%17===0&&err<.12&&examples.length<4000){
    const i=ids[base],a=i*12,item=items.find(v=>v.id===owner[p])
    const k=(i-item.start)*3,ref=item.reference
    const u=(p%w+.5-w*.5)/fx,v=((p/w|0)+.5-h*.5)/fx
    const len=Math.hypot(u,v,1),ux=cs*item.cs+sn*item.sn,uz=sn*item.cs-cs*item.sn
    const xyz=[x[i*params]/200,x[i*params+1]/200,x[i*params+2]/200]
    examples.push({xyz,c:[r,g,b],from:[ref[k],ref[k+1],ref[k+2]],to:[(-ux*u-uz)/len,v/len,(-uz*u+ux)/len],target:[-er,-eg,-eb]})
   }
   if(!train)continue
   let tailR=0,tailG=0,tailB=0
   const inv=.06/(total*Math.max(err,.04))
   for(let j=len-1;j>=0;j--){
    const i=ids[base+j],a=alpha[base+j],l=params*i,k=12*i
    const w0=trans[j]*a,cr=x[l+3]-r,cg=x[l+4]-g,cb=x[l+5]-b
    const da=inv*(w0*(cr*er+cg*eg+cb*eb)-a/(1-a)*(tailR*er+tailG*eg+tailB*eb))
    tailR+=w0*cr;tailG+=w0*cg;tailB+=w0*cb
    grad[l+3]+=inv*w0*er;grad[l+4]+=inv*w0*eg;grad[l+5]+=inv*w0*eb
    grad[l+9]+=da/x[l+9]
    const du=p%w-proj[k+1],dv=(p/w|0)-proj[k+2]
    const gu=du*proj[k+3]+dv*proj[k+4],gv=du*proj[k+4]+dv*proj[k+5]
    const F=fx/proj[k]
    // Store gradients in the camera frame, then rotate the minibatch below.
    grad[l]+=da*gu*F;grad[l+1]-=da*gv*F
    grad[l+2]-=da*F*((proj[k+1]+.5-w*.5)*gu+(proj[k+2]+.5-h*.5)*gv)/fx
    for(let q=0;q<3;q++)grad[l+6+q]+=da*(gu*proj[k+6+q]+gv*proj[k+9+q])**2
    weights[i]+=w0
   }
  }
  if(train)for(const g of items){
   const ux=cs*g.cs+sn*g.sn,uz=sn*g.cs-cs*g.sn
   for(let j=0;j<g.opacity.length;j++){
    const i=g.start+j,l=i*params
    if(weights[i]<.001)continue
    const coef=1/(.6+weights[i]),u=grad[l],z=grad[l+2]
    grad[l]=ux*u+uz*z;grad[l+2]=uz*u-ux*z
    const size=initial[l+6]
    for(let k=0;k<3;k++){
     const m=l+k
     x[m]=initial[m]+clipped(x[m]-initial[m]-2.2*coef*grad[m]*size*size,-size*.48,size*.48)
     x[m+3]=clipped(x[m+3]-.33*coef*grad[m+3],Math.max(0,initial[m+3]-.1),Math.min(1,initial[m+3]+.1))
     x[m+6]=initial[m+6]*clipped(x[m+6]/initial[m+6]-1.2*coef*grad[m+6],.78,1.22)
    }
    x[l+9]=clipped(x[l+9]-.65*coef*grad[l+9],.15,.96)
   }
  }
  grad.fill(0);weights.fill(0)
  return {error:num?loss/num:Infinity,num}
 }
 const test=frames[frames.length>>1],train=frames.filter(f=>f!==test)
 const base=render(test,false,false)
 fixed=true
 const saved=initial.slice(),pixels=new Int32Array(ownerCount),bestPart=new Float64Array(ownerCount)
 function sums(){
  const total=new Float64Array(ownerCount)
  for(let p=0;p<test.owner.length;p++)if(validation[p])total[test.owner[p]]+=errors[p]
  return total
 }
 for(let p=0;p<test.owner.length;p++)if(validation[p])pixels[test.owner[p]]++
 bestPart.set(sums())
 let pass=0
 if(base.num>100)for(let epoch=0;epoch<steps;epoch++){
  for(const f of train)render(f,true,false)
  render(test,false,false)
  const score=sums()
  for(const g of items)if(pixels[g.id]>=12&&score[g.id]<bestPart[g.id]){
   const start=g.start*params
   saved.set(x.subarray(start,start+g.opacity.length*params),start)
   bestPart[g.id]=score[g.id];pass=epoch+1
   g.epoch=pass
  }
  progress(epoch+1,steps)
 }
 const best=base.num?bestPart.reduce((a,b)=>a+b,0)/base.num:base.error
 x.set(saved)
 for(const frame of frames)render(frame,false,true)
 for(const g of items)for(let j=0;j<g.opacity.length;j++){
  const l=(g.start+j)*params
  for(let k=0;k<3;k++){
   g.position[j*3+k]=x[l+k];g.rgb[j*3+k]=x[l+3+k];g.sigma[j*3+k]=x[l+6+k]
  }
  g.opacity[j]=x[l+9]
 }
 // Bounded diffuse + view-dependent lobe estimate for offline/mobile use.
 for(const g of items){
  const [lx,ly,lz]=input.sun||[0,1,0],L=[g.cs*lx+g.sn*lz,ly,g.cs*lz-g.sn*lx]
  const illum=new Float32Array(frames.length)
  g.lobes=new Float32Array(3*g.opacity.length)
  g.fitted=0
  for(let j=0;j<g.opacity.length;j++){
   const a=3*j,i=g.start+j,N=g.axis
   let num=0,mean=0
   for(let k=0;k<frames.length;k++){
    const y=obs[count*k+i]
    if(y>=0){num++;mean+=y}
   }
   if(num<3)continue
   const nl=N[a]*L[0]+N[a+1]*L[1]+N[a+2]*L[2]
   if(nl<.08)continue
   mean/=num
   for(let k=0;k<frames.length;k++)if(obs[count*k+i]>=0){
    const [ex,ez]=frames[k].eye
    const dx=ex-g.x,dz=ez-g.z
    const vx=g.cs*dx+g.sn*dz-g.position[a],vy=142-g.position[a+1],vz=g.cs*dz-g.sn*dx-g.position[a+2]
    const length=Math.hypot(vx,vy,vz)||1
    const u=L[0]+vx/length,v=L[1]+vy/length,w=L[2]+vz/length
    illum[k]=clipped((u*N[a]+v*N[a+1]+w*N[a+2])/(Math.hypot(u,v,w)||1),0,1)
   }
   let bestGain=.00005
   for(const rough of [.28,.42,.56,.7,.84]){
    let sum=0,sq=0,cov=0
    for(let k=0;k<frames.length;k++){
     const y=obs[count*k+i]
     if(y<0)continue
     const h=nl*illum[k]**(2/rough**4-2)
     sum+=h;sq+=h*h;cov+=h*(y-mean)
    }
    const variance=sq-sum*sum/num
    const strength=clipped(cov/(variance+.003),0,.38)
    const gain=strength*(2*cov-variance*strength)-.00045*Math.abs(rough-g.rough)
    if(variance>.005&&gain>bestGain){
     bestGain=gain;g.lobes.set([rough,strength,strength*sum/num],a)
    }
   }
   if(g.lobes[a]>0)g.fitted++
  }
 }
 return {items,pass,before:base.error,after:best,pixels:base.num,samples,validationSamples}
}

function refinementInput(clouds,views,original,gpu=false){
 const mobile=innerWidth<760||native,r=original.rooms[original.active||0].r
 const items=clouds.map(c=>{
  const id=r.items.findIndex(o=>o.id===c.userData.owner)+1
  const o=r.items[id-1],b=o&&box(o),angle=o?rad(o.r*90+(o.fine||0)):0
  const g={id,rough:c.userData.roughness??.82,x:b?b.x+b.w/2-r.w/2:0,z:b?b.y+b.h/2-r.h/2:0,cs:Math.cos(angle),sn:Math.sin(angle)}
  for(const name of ['position','rgb','axis','sigma','opacity','reference'])g[name]=c.geometry.attributes[name].array.slice()
  return g
 })
 const size=Math.min(views.length,gpu?12:mobile?5:8)
 const frames=Array.from({length:size},(_,i)=>{
  const v=views[Math.round(i*(views.length-1)/(size-1))]
  const longest=Math.max(v.source.width,v.source.height)
  const scale=gpu?Math.min((mobile?512:640)/longest,Math.sqrt(3100000/(size*v.source.width*v.source.height))):(mobile?144:216)/longest
  const w=Math.round(v.source.width*scale),h=Math.round(v.source.height*scale)
  const ctx=makeCanvas(w,h).getContext('2d',{willReadFrequently:true})
  ctx.drawImage(v.source,0,0,w,h)
  const image=ctx.getImageData(0,0,w,h).data,owner=new Int16Array(w*h),depth=new Float32Array(w*h)
  const {n,labels}=v.seg,marks=new Int16Array(n*n)
  for(let j=0;j<marks.length;j++)if(catalog[sceneClasses[labels[j]]])marks[j]=-1
  for(const o of v.items)if(o.modelId){
   const id=r.items.findIndex(q=>q.id===o.modelId)+1
   for(const j of completeSeat(v,o).pixels)marks[j]=id||-1
  }
  for(let j=0;j<h;j++)for(let k=0;k<w;k++){
   const u=(k+.5)/w,t=(j+.5)/h,p=j*w+k
   depth[p]=v.depth.data[Math.floor(t*v.depth.height)*v.depth.width+Math.floor(u*v.depth.width)]*100*v.scale
   owner[p]=marks[Math.floor(t*n)*n+Math.floor(u*n)]
  }
  if(v.pitch||v.roll||Math.abs(cameraHeight(v)-142)>.01)levelTrainingFrame(v,w,h,focal(v)*scale,owner,image,depth)
  return {w,h,fx:focal(v)*scale,sn:Math.sin(rad(v.viewAngle)),cs:Math.cos(rad(v.viewAngle)),
   eye:[v.eye[0]-r.w/2,v.eye[1]-r.h/2],owner,image,depth}
 })
 return {frames,items,steps:mobile?3:5}
}
function refineScan(state,s,api,views,update){
 const el=$('#refineResult')
 if(!el||views.length<3)return
 const code=fitSplats.toString()+'\n'+trainRadiance.toString()+'\nonmessage=e=>{const r=fitSplats(e.data,(step,total)=>postMessage({step,total}));r.network=trainRadiance(r.samples,true,r.validationSamples);delete r.samples;delete r.validationSamples;postMessage(r)}'
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 return new Promise(resolve=>{
  let worker,timer,closed=false
  function end(message){
   if(closed)return
   closed=true;clearTimeout(timer)
   worker?.terminate();URL.revokeObjectURL(url);state.cancelRefine=null
   if(s.extra===state)el.textContent=message
   resolve()
  }
  state.cancelRefine=()=>end('保留初始模型')
  try{
   worker=new Worker(url)
   worker.onerror=()=>end('精修不可用，保留初始模型')
   timer=setTimeout(()=>end('精修超时，保留初始模型'),90000)
   worker.onmessage=({data:r})=>{
    if(s.extra!==state||closed){end('');return}
    if(r.step){el.textContent='多视角精修　'+r.step+' / '+r.total;return}
    if(r.pass)for(let i=0;i<api.clouds.length;i++){
     const geo=api.clouds[i].geometry
     for(const name of ['position','rgb','opacity','sigma']){
      const a=geo.attributes[name]
      a.array.set(r.items[i][name]);a.needsUpdate=true
     }
     geo.computeBoundingSphere()
    }
    for(let i=0;i<api.clouds.length;i++){
     api.clouds[i].userData.lobes=r.items[i].lobes
     api.clouds[i].userData.resort=true
    }
    api.refinement={instances:r.items.filter(g=>g.epoch&&g.id).length,fitted:r.items.reduce((n,g)=>n+g.fitted,0),before:r.before,after:r.after,pass:r.pass,pixels:r.pixels,neural:r.network.active,appearanceRatio:r.network.baseline?r.network.best/r.network.baseline:null}
    if(r.network.active){
     const uniforms=api.material.uniforms
     for(const [key,val] of Object.entries(radianceUniforms(r.network)))uniforms['appearance_'+key]=val
     uniforms.spatialW.value.forEach((v,i)=>v.fromArray(r.network.weights,80+i*3))
     uniforms.appearance.value=1
     if(!api.net.active)uniforms.neural.value=1
     api.net.active=true;api.sync()
    }
    update()
    end((r.pass?'多视角精修完成':'保留初始高斯')+(r.network.active?' · 神经外观校正':''))
   }
   const input=refinementInput(api.clouds,views,s.original)
   const a=state.captureAngle||0
   input.sun=new THREE.Vector3(Math.sin(a),.83,-Math.cos(a)).normalize().toArray()
   worker.postMessage(input)
  }catch(e){console.warn(e);end('保留初始模型')}
 })
}
