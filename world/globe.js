function planet(select){
 const canvas=document.querySelector('#globe'), sky=document.querySelector('#sky')
 const g=canvas.getContext('2d'), s=sky.getContext('2d')
 const pi=Math.PI, rad=pi/180, tau=2*pi
 const texture=new Image(), surface=document.createElement('canvas'), ctx=surface.getContext('2d')
 let pixels,W,H,cx,cy,R,scale=1,lon=0,lat=.08,drag,frame,region,layer,points=[],timer
 texture.onload=()=>{
   surface.width=2048;surface.height=1024
   ctx.drawImage(texture,0,0)
   pixels=ctx.getImageData(0,0,2048,1024).data
   resize()
 }
 texture.src=textureURL
 function resize(){
   const d=Math.min(2,devicePixelRatio)
   W=canvas.clientWidth; H=canvas.clientHeight
   cx=W/2;cy=H/2
   for(const c of [canvas,sky]){c.width=W*d;c.height=H*d;c.getContext('2d').scale(d,d)}
   render()
 }
 function render(){
   if(!pixels||!W)return
   R=Math.min(W*.43,H*(W<550?.36:.433))*scale
   s.clearRect(0,0,W,H)
   const halo=s.createRadialGradient(cx,cy,R*.93,cx,cy,R*1.44)
   ;[[0,'#338aff'],[.15,'#12365e'],[.44,'#0a1d36'],[1,'#040913']].forEach(([p,c])=>halo.addColorStop(p,c))
   s.fillStyle=halo;s.fillRect(0,0,W,H)
   const rand=World.random(474)
   for(let i=0;i<W*H/440;i++){
     s.fillStyle='rgba(195,221,255,'+rand()*.55+')'
     const size=.35+rand()**4*1.3
     s.fillRect(rand()*W,rand()*H,size,size)
   }
   const n=Math.min(drag?360:1460,Math.ceil(2*R*(drag?1:Math.max(devicePixelRatio,1.5))))
   surface.width=surface.height=n
   const img=ctx.createImageData(n,n), out=img.data
   const cos=Math.cos(lat),sin=Math.sin(lat)
   for(let v=0;v<n;v++){
     const y=1-(2*v+1)/n
     for(let u=0;u<n;u++){
       const x=(2*u+1)/n-1, zz=1-x*x-y*y
       if(zz<=0)continue
       const z=Math.sqrt(zz)
       const p=Math.asin(y*cos+z*sin), l=Math.atan2(x,z*cos-y*sin)+lon
       const idx=4*(2048*Math.min(1023,(512-p*1024/pi)|0)+(Math.floor(1024+l*1024/pi)&2047))
       const dst=4*(v*n+u)
       const light=Math.max(0,.73*z+.41*y-.52*x)
       const rim=(1-z)**4, shade=.22+.84*light
       out[dst]=pixels[idx]*shade+rim*52
       out[dst+1]=pixels[idx+1]*shade+rim*155+4
       out[dst+2]=pixels[idx+2]*(shade+.06)+rim*252+11
       out[dst+3]=255
     }
   }
   ctx.putImageData(img,0,0)
   s.drawImage(surface,cx-R,cy-R,R*2,R*2)
   s.strokeStyle='#7acbffa6';s.lineWidth=1.2;s.beginPath();s.arc(cx,cy,R,0,tau);s.stroke()
   points=World.regions.map(r=>{
     const t=r.lon*rad-lon, p=r.lat*rad
     const x=Math.sin(t)*Math.cos(p), y=Math.sin(p),z=Math.cos(t)*Math.cos(p)
     return {x:cx+R*x,y:cy-R*(y*cos-z*sin),z:z*cos+y*sin}
   })
   overlay()
 }
 function overlay(){
   if(!frame||!points.length)return
   g.clearRect(0,0,W,H)
   const routes=[]
   points.forEach((p,i)=>{
     if(p.z<.03)return
     points.forEach((q,j)=>{
       if(q.z<.03)return
       const amount=layer===2?(World.regions[j].up===i?frame.rows[i].out:0):
         (layer?frame.migration:frame.trade)[i][j]
       if(amount>.0001)routes.push({p,q,i,j,amount})
     })
   })
   const col=['#72fbdc','#ffc276','#74c9ff'][layer]
   routes.sort((a,b)=>b.amount-a.amount).slice(0,13).reverse().forEach(({p,q,amount,i,j})=>{
     const dx=q.x-p.x,dy=q.y-p.y
     const x=(p.x+q.x)/2+dy*.27, y=(p.y+q.y)/2-dx*.27
     g.beginPath();g.moveTo(p.x,p.y);g.quadraticCurveTo(x,y,q.x,q.y)
     g.strokeStyle=col;g.lineWidth=.7+Math.min(2.6,Math.sqrt(amount)*(layer===1?2:.45))
     g.globalAlpha=(i===region||j===region)?.94:.57;g.stroke()
     const t=.62,angle=Math.atan2((y-p.y)*(1-t)+(q.y-y)*t,(x-p.x)*(1-t)+(q.x-x)*t)
     g.save();g.translate(p.x*(1-t)**2+x*2*t*(1-t)+q.x*t*t,p.y*(1-t)**2+y*2*t*(1-t)+q.y*t*t)
     g.rotate(angle);g.fillStyle=col;g.beginPath();g.moveTo(5,0);g.lineTo(-4,-3);g.lineTo(-4,3);g.fill();g.restore()
   })
   g.globalAlpha=1
   points.forEach(({x,y,z},i)=>{
     if(z<.03)return
     const active=i===region,color=active?'#ffbd78':'#d9f7ff'
     const radius=active?6:3+Math.min(3,frame.rows[i].pop/45)
     g.shadowBlur=10;g.shadowColor=color;g.fillStyle=color;g.beginPath();g.arc(x,y,radius,0,tau);g.fill()
     g.shadowBlur=0;g.lineWidth=1;g.strokeStyle=color
     g.beginPath();g.arc(x,y,radius+4,0,tau);g.stroke()
     if(active){g.beginPath();g.arc(x,y,radius+11,0,tau);g.stroke()}
     g.font='600 '+(W<530?12:14)+'px system-ui';g.textAlign='center'
     g.fillStyle='#041322cb';g.beginPath();g.roundRect(x-23,y-40,46,23,6);g.fill()
     g.fillStyle=color;g.fillText(World.regions[i].name,x,y-23)
   })
 }
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,lon,lat};canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
   if(!drag)return
   lon=drag.lon+(drag.x-e.clientX)/R
   lat=Math.min(1.45,Math.max(-1.45,drag.lat+(e.clientY-drag.y)/R))
   if(!timer)timer=requestAnimationFrame(()=>{timer=0;render()})
 }
 canvas.onpointercancel=()=>{drag=null;render()}
 canvas.onpointerup=e=>{
   if(!drag)return
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6){
     const idx=points.findIndex(p=>p.z>.03&&Math.abs(p.x-e.offsetX)<23&&e.offsetY-p.y>-42&&e.offsetY-p.y<16)
     select(idx)
   }
   drag=null;render()
 }
 new ResizeObserver(resize).observe(canvas)
 document.querySelector('#plus').onclick=()=>{scale=Math.min(2.3,scale*1.2);render()}
 document.querySelector('#minus').onclick=()=>{scale=Math.max(.65,scale/1.2);render()}
 document.querySelector('#center').onclick=()=>{scale=1;lon=0;lat=.08;render()}
 return {
   show(f,r,l){frame=f;region=r;layer=l;overlay()},
   focus(i){lon=World.regions[i].lon*rad;lat=World.regions[i].lat*rad;render()}
 }
}
