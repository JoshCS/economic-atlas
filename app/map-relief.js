(() => {
  const folder = new URL('assets/detail-relief/', document.currentScript?.src || location.href);
  const rad = Math.PI / 180;
  const latAt = fraction => Math.atan(Math.sinh(Math.PI * (1 - 2*fraction))) / rad;
  const smooth = t => { const x = Math.max(0, Math.min(1, t)); return x*x*(3-2*x); };
  let manifestRequest;

  function getManifest() {
    if (window.ATLAS_DETAIL_RELIEF) return Promise.resolve(window.ATLAS_DETAIL_RELIEF);
    if (!manifestRequest) manifestRequest = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = () => { script.remove(); resolve(window.ATLAS_DETAIL_RELIEF); };
      script.onerror = () => { script.remove(); reject(new Error('Bundled relief manifest unavailable')); };
      script.src = new URL('manifest.js', folder).href;
      document.head.append(script);
    });
    return manifestRequest;
  }



  function triangle(target, image, a, b, c, u, v, s, upper) {
    const midX = (a[0]+b[0]+c[0])/3, midY = (a[1]+b[1]+c[1])/3;
    const expanded = point => {
      const dx = point[0]-midX, dy = point[1]-midY;
      const amount = .72 / Math.max(.001, Math.hypot(dx,dy));
      return [point[0]+dx*amount, point[1]+dy*amount];
    };
    target.save();
    target.beginPath();
    target.moveTo(...expanded(a)); target.lineTo(...expanded(b)); target.lineTo(...expanded(c));
    target.closePath(); target.clip();
    const sign = upper ? 1 : -1;
    const xx = (b[0]-a[0])*sign/s, xy = (b[1]-a[1])*sign/s;
    const yx = (c[0]-a[0])*sign/s, yy = (c[1]-a[1])*sign/s;
    target.transform(xx,xy,yx,yy,a[0]-xx*u-yx*v,a[1]-xy*u-yy*v);

    const x0 = Math.max(0, (upper ? u : u-s)-1);
    const y0 = Math.max(0, (upper ? v : v-s)-1);
    const x1 = Math.min(image.width, (upper ? u+s : u)+1);
    const y1 = Math.min(image.height, (upper ? v+s : v)+1);
    target.drawImage(image,x0,y0,x1-x0,y1-y0,x0,y0,x1-x0,y1-y0);
    target.restore();
  }

  function paintPatch(target, patch, projection, radius, w, h) {
    const {x,y,slots,image} = patch;


    const n = Math.max(2, Math.min(12, Math.ceil(Math.sqrt(radius/2) * (2*Math.PI/slots))));
    const sourceStep = image.width/n;
    let top;
    for (let row=0; row<=n; row++) {
      const latitude = latAt((y+row/n)/slots);
      const bottom = [];
      for (let col=0; col<=n; col++)
        bottom.push(projection([(x+col/n)/slots*360-180, latitude]));
      if (top) for (let col=0; col<n; col++) {
        const a=top[col], b=top[col+1], c=bottom[col], d=bottom[col+1];
        if (Math.max(a[0],b[0],c[0],d[0])<0 || Math.max(a[1],b[1],c[1],d[1])<0 ||
            Math.min(a[0],b[0],c[0],d[0])>w || Math.min(a[1],b[1],c[1],d[1])>h) continue;
        const u=col*sourceStep, v=(row-1)*sourceStep;
        triangle(target,image,a,b,c,u,v,sourceStep,true);
        triangle(target,image,d,c,b,u+sourceStep,v+sourceStep,sourceStep,false);
      }
      top=bottom;
    }
  }

  window.createAtlasDetailRelief = function createAtlasDetailRelief(onReady=()=>{}) {
    let patches, loading=0, started=false, revision=0, lastKey='', hasInk=false, stamp=0;
    const composed = document.createElement('canvas');
    const plane = document.createElement('canvas');
    const picture = composed.getContext('2d'), brush = plane.getContext('2d');
    const invalidate = () => { revision++; onReady(); };

    function prepare(manifest) {
      patches=[];
      for (const [level, coords] of Object.entries(manifest.groups)) for (const [x,y] of coords) {
        const z=Number(level), slots=2**(z-1);
        const lon=((x+.5)/slots*360-180)*rad, lat=latAt((y+.5)/slots)*rad;
        const halfLon=Math.PI/slots, halfLat=Math.max(
          Math.abs(lat-latAt(y/slots)*rad),Math.abs(lat-latAt((y+1)/slots)*rad));
        patches.push({z,x,y,slots,east:Math.cos(lat)*Math.cos(lon),north:Math.cos(lat)*Math.sin(lon),
          up:Math.sin(lat),reach:halfLat+halfLon*Math.cos(Math.max(0,Math.abs(lat)-halfLat)),
          latitude:lat,image:null,state:'idle',used:0});
      }
      invalidate();
    }

    function request(patch) {
      loading++; patch.state='loading';
      const image=new Image();
      image.onload=()=>{ patch.image=image; patch.state='ready'; loading--; invalidate(); };
      image.onerror=()=>{ patch.state='unavailable'; loading--; invalidate(); };
      image.src=new URL(patch.z+'-'+patch.x+'-'+patch.y+'.webp',folder).href;
    }

    function draw(ctx,projection,{width,height,radius,lon,lat,motion,opacity=1}) {
      if (!(opacity>0) || radius<1200 || width<1 || height<1) return false;
      if (!started) {
        started=true;
        getManifest().then(prepare).catch(()=>{});
      }
      if (!patches) return false;
      const [cx,cy]=projection.translate();


      const range=Math.hypot(Math.max(cx,width-cx),Math.max(cy,height-cy));
      const cap=Math.asin(Math.min(1,range/radius)), phi=lat*rad, lambda=lon*rad;
      const vx=Math.cos(phi)*Math.cos(lambda),vy=Math.cos(phi)*Math.sin(lambda),vz=Math.sin(phi);
      const visible=[];
      for (const p of patches) {
        const dot=p.east*vx+p.north*vy+p.up*vz;
        if (dot<Math.cos(cap+p.reach)) continue;


        const texel=radius*(2*Math.PI/(256*2**p.z))*Math.cos(p.latitude);
        const inset = p.z>=9;
        const weight=smooth((radius-(inset?3800:1200))/(inset?3200:1800))*
          (1-smooth((texel-1.8)/2.4));
        if (weight>.005) visible.push({p,dot,weight});
      }
      if (!visible.length) return false;
      stamp++;
      for (const {p} of visible) p.used=stamp;
      if (!motion) {
        visible.sort((a,b)=>b.dot-a.dot || b.p.z-a.p.z);
        for (const {p} of visible) if (p.state==='idle' && loading<5) request(p);
        const resident=patches.filter(p=>p.image);
        if (resident.length>52) {
          const evict=resident.filter(p=>p.used!==stamp).sort((a,b)=>a.used-b.used);
          for (const p of evict.slice(0,resident.length-52)) {p.image=null;p.state='idle';}
        }
      }
      const active=visible.filter(item=>item.p.image);
      if (!active.length) return false;


      const scale=Math.min(motion?1:2,Math.max(1,ctx.canvas.width/width));
      const key=[width,height,scale,radius,cx,cy,lon,lat,revision].join('|');
      if (key!==lastKey) {
        lastKey=key;
        const w=Math.ceil(width*scale), h=Math.ceil(height*scale);
        if (composed.width!==w || composed.height!==h) {
          composed.width=plane.width=w;composed.height=plane.height=h;
        }
        picture.setTransform(scale,0,0,scale,0,0);
        picture.clearRect(0,0,width,height);
        brush.setTransform(scale,0,0,scale,0,0);
        brush.imageSmoothingEnabled=true; brush.imageSmoothingQuality='medium';
        hasInk=false;

        for (const z of [7,8,9,10]) {
          const level=active.filter(item=>item.p.z===z);
          if (!level.length) continue;
          brush.clearRect(0,0,width,height);
          for (const {p,weight} of level) {


            brush.globalAlpha=weight;
            paintPatch(brush,p,projection,radius,width,height);
          }
          brush.globalAlpha=1;
          picture.drawImage(plane,0,0,width,height);
          hasInk=true;
        }
      }
      if (hasInk) {
        ctx.save();
        ctx.globalCompositeOperation='soft-light';ctx.globalAlpha*=Math.min(1,opacity);
        ctx.drawImage(composed,0,0,width,height);ctx.restore();
      }
      return hasInk;
    }
    return {draw};
  };
})();
