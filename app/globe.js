(() => {
  'use strict';
  const { world, us, lakes, rivers, texture, regionalRelief, countyUpdates } = window.ATLAS_GEOMETRY;
  const { geoOrthographic, geoPath, geoGraticule, geoCentroid, geoContains, geoDistance, geoArea } = window.d3;
  const topo = window.topojson;
  const nation = { id: 'US', name: 'United States', kind: 'nation' };
  const worldLand = topo.feature(world, world.objects.land);
  const worldBorders = topo.mesh(world, world.objects.countries, (a, b) => a !== b);
  const states = topo.feature(us, us.objects.states).features;
  const counties = topo.feature(us, us.objects.counties).features;
  const stateBorders = topo.mesh(us, us.objects.states, (a, b) => a !== b);
  const usLand = topo.feature(us, us.objects.nation);
  const foreignLand={type:'FeatureCollection',features:topo.feature(world,world.objects.countries).features.filter(f=>f.id!=='840')};
  const vectorLand = {type:'FeatureCollection',features:[...foreignLand.features,...usLand.features]};
  const vectorCoast = topo.mesh(world,world.objects.countries,(a,b)=>a===b && a.id!=='840');
  const vectorBorders = topo.mesh(world,world.objects.countries,(a,b)=>a!==b && a.id!=='840' && b.id!=='840');
  const usInternationalBorders = topo.mesh(world,world.objects.countries,(a,b)=>a!==b && (a.id==='840' || b.id==='840'));
  const countyByState = new Map();
  const features = new Map();
  const places = new Map([['US', nation]]);
  const stateCodes = { '01':'AL','02':'AK','04':'AZ','05':'AR','06':'CA','08':'CO','09':'CT','10':'DE','11':'DC','12':'FL','13':'GA','15':'HI','16':'ID','17':'IL','18':'IN','19':'IA','20':'KS','21':'KY','22':'LA','23':'ME','24':'MD','25':'MA','26':'MI','27':'MN','28':'MS','29':'MO','30':'MT','31':'NE','32':'NV','33':'NH','34':'NJ','35':'NM','36':'NY','37':'NC','38':'ND','39':'OH','40':'OK','41':'OR','42':'PA','44':'RI','45':'SC','46':'SD','47':'TN','48':'TX','49':'UT','50':'VT','51':'VA','53':'WA','54':'WV','55':'WI','56':'WY','72':'PR' };
  const manualCenters = { '02':[-152,64], '15':[-157.1,20.7] };
  const centers = new Map();
  const graticule = geoGraticule().step([10,10])();
  const RAD = Math.PI / 180;
  const colors = {
    ocean:'#263e4c', shore:'rgba(221,226,195,.58)', frontier:'rgba(46,58,51,.66)',
    state:'rgba(54,65,55,.56)', county:'rgba(51,57,52,.52)', lake:'#557079',
    vectorLand:'#aeb8a3', vectorWater:'#42616b'
  };
  const home = {lon:-97.5,lat:38.7,zoom:1};

  function addFeature(feature, kind) {
    const id = String(feature.id).padStart(kind === 'state' ? 2 : 5, '0');
    feature.id = id;
    const stateId = id.slice(0,2);
    const name = feature.properties.name;
    const place = kind === 'state' ? { id,name,kind,abbr:stateCodes[id] || '' } : { id,name,kind,stateId,abbr:stateCodes[stateId] || '' };
    features.set(id,feature);
    places.set(id,place);
    if (kind === 'county') {
      if (!countyByState.has(stateId)) countyByState.set(stateId,[]);
      countyByState.get(stateId).push(feature);
    }
  }
  states.forEach(f => addFeature(f,'state'));
  const replaced = new Set(countyUpdates?.replaceStates || []);
  counties.filter(f => !replaced.has(f.id.slice(0,2))).forEach(f => addFeature(f,'county'));
  (countyUpdates?.features || []).forEach(f => addFeature(f,'county'));
  const currentCounties = Array.from(countyByState.values()).flat();
  for (const lake of lakes.features) {
    if (geoArea(lake) > 2 * Math.PI && lake.geometry.type === 'Polygon') lake.geometry.coordinates.forEach(ring => ring.reverse());
  }
  window.atlasPlaces = Array.from(places.values());
  function centerOf(id) {
    if (!centers.has(id)) centers.set(id,manualCenters[id] || geoCentroid(features.get(id)));
    return centers.get(id);
  }
  const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
  const wrap = lon => (lon + 540) % 360 - 180;

  let countyExtents;
  function indexedCounties() {
    if (countyExtents) return countyExtents;
    countyExtents=currentCounties.map(feature=>{
      const center=centerOf(feature.id);
      const [[west,south],[east,north]]=window.d3.geoBounds(feature);
      const reach=(Math.max(Math.abs(wrap(west-center[0])), Math.abs(wrap(east-center[0])))+
        Math.max(north-center[1],center[1]-south))*RAD;
      return {feature,center,reach,size:Math.sqrt(geoArea(feature)),centerInside:geoContains(feature,center),
        corners:[[west,north],[east,north],[east,south],[west,south]]};
    });
    return countyExtents;
  }

  function createAtlasGlobe(host, { onSelect = () => {} } = {}) {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab;background:transparent';
    canvas.tabIndex = 0;
    canvas.setAttribute('role','group');
    canvas.setAttribute('aria-label','United States globe. Scroll over a place or pinch to zoom there. Drag or use arrow keys to rotate. Plus and minus zoom at the center. Enter selects the place at the center. Escape clears the selection and keeps this view. Home returns to the United States.');
    host.append(canvas);
    const hoverLabel=document.createElement('div');
    hoverLabel.hidden=true;
    hoverLabel.setAttribute('aria-hidden','true');
    hoverLabel.style.cssText='position:absolute;z-index:1;pointer-events:none;background:#10252e;color:#f1ebd8;border:1px solid #687c73;border-radius:4px;padding:5px 9px;font:500 13px/1.25 system-ui,sans-serif;max-width:240px';
    host.append(hoverLabel);
    const ctx = canvas.getContext('2d');
    const raster = document.createElement('canvas');
    const rasterCtx = raster.getContext('2d');
    const projection = geoOrthographic().clipAngle(90).precision(.4);
    const gestureProjection = geoOrthographic();
    const path = geoPath(projection,ctx);
    const view = {...home};
    let width=1, height=1, framingHeight=1, dpr=1, radius=1, cx=0, cy=0, frame=0, transition=0, motion=false;
    let fitToSelection=false;
    let selected = nation, terrain, detailTerrain, contiguousTerrain, layoutKey='', labelHits=[], pointerStart, pinchStart, wheelTimer=0;
    let requestedContiguousRelief=false;
    const reliefFrame={canvas:raster,needsBase:false};
    let paintRevision=0, sheetKey='';
    const detailControl=host.parentElement.querySelector('#map-detail-options');
    const readingStrip=host.parentElement.querySelector('.map-readings');
    const mobileLayout=window.matchMedia('(max-width:730px)');
    const localOptions={relief:true,urban:true,routes:true,rivers:true};
    const redrawDetails=()=>{if(canvas.isConnected){sheetKey='';schedule();}};
    const mapContext=window.createAtlasMapContext(redrawDetails);
    const fineRelief=window.createAtlasDetailRelief?.(redrawDetails);
    let contextPaths=null, contextStrength=0, stipple=null;
    function changeDetails(event){
      const input=event.target;
      if(input.type!=='checkbox'||!Object.hasOwn(localOptions,input.name))return;
      localOptions[input.name]=input.checked;
      redrawDetails();
    }
    function dismissDetails(event){
      if(detailControl?.open&&!detailControl.contains(event.target))detailControl.open=false;
    }
    function closeDetails(event){
      if(event.key==='Escape'&&detailControl.open){
        detailControl.open=false;detailControl.querySelector('summary').focus();event.stopPropagation();
      }
    }
    detailControl?.addEventListener('change',changeDetails);
    detailControl?.addEventListener('toggle',redrawDetails);
    detailControl?.addEventListener('keydown',closeDetails);
    document.addEventListener('pointerdown',dismissDetails);
    const sheet=document.createElement('canvas');
    const sheetCtx=sheet.getContext('2d');
    let hovered=null, hoverFrame=0, hoverPoint;
    let layer=null;
    const filledAreas=new Map();
    let visibleCounties=[], countyDetail=false, localCountyColors=false;
    const countyVertices=new WeakMap();
    let movingPaths;
    const fineStates=new Map(), loadingStates=new Set();
    let localLand=null;
    function loadFineState(code){
      if(loadingStates.has(code))return;
      loadingStates.add(code);
      const script=document.createElement('script');
      script.src='assets/county-detail/'+code+'.js';
      script.onload=()=>{
        const data=window.ATLAS_COUNTY_DETAIL?.[code];
        if(data){
          const counties=topo.feature(data,data.objects.counties).features;
          const state=topo.feature(data,data.objects.state);
          state.id=code;
          fineStates.set(code,{state,counties:new Map(counties.map(f=>[String(f.id).padStart(5,'0'),f]))});
          delete window.ATLAS_COUNTY_DETAIL[code];
          paintRevision++;schedule();
        }
        script.remove();
      };
      script.onerror=()=>script.remove();
      document.head.append(script);
    }
    function applyCountyDetail(){
      localLand=null;
      if(radius<7900 || !visibleCounties.length)return;
      const needed=new Set(visibleCounties.map(r=>r.feature.id.slice(0,2)));
      for(const code of needed){
        if(!fineStates.has(code) && !motion)loadFineState(code);
      }
      if([...needed].some(code=>!fineStates.has(code)))return;
      const outlines=[];
      for(const code of needed){
        const entry=fineStates.get(code);
        fineStates.delete(code);fineStates.set(code,entry);
        outlines.push(entry.state);
      }
      for(const record of visibleCounties){
        const id=record.feature.id, feature=fineStates.get(id.slice(0,2)).counties.get(id);
        if(feature){
          record.feature=feature;
          record.bounds=path.bounds(feature);
          record.centerInside=geoContains(feature,record.center);
        }
      }
      visibleCounties=visibleCounties.filter(r=>r.bounds[0][0]<r.bounds[1][0] && r.bounds[0][1]<r.bounds[1][1]);
      localLand={type:'FeatureCollection',features:outlines};
      while(fineStates.size>Math.max(6,needed.size)){
        const oldest=fineStates.keys().next().value;
        fineStates.delete(oldest);loadingStates.delete(oldest);
      }
    }
    function displayedFeature(id){
      if(localLand){
        const detail=fineStates.get(id.slice(0,2));
        if(detail)return (id.length===2?detail.state:detail.counties.get(id))||features.get(id);
      }
      return features.get(id);
    }
    const pointers = new Map();
    function loadRelief(source, bounds, feather, ready) {
      const image=new Image();
      image.onload=()=>{
        if (!canvas.isConnected) return;
        const surface=document.createElement('canvas');
        const width=surface.width=image.naturalWidth, height=surface.height=image.naturalHeight;
        const pixels=surface.getContext('2d',{willReadFrequently:true});
        pixels.drawImage(image,0,0);
        const [west,south,east,north]=bounds;
        const sx=width/(east-west), sy=height/(north-south);
        const data=pixels.getImageData(0,0,width,height).data;
        surface.width=surface.height=1;
        ready({pixels:data,width,height,west,south,east,north,sx,sy,feather});
        layoutKey='';
        paintRevision++;
        schedule();
      };
      image.src=source;
    }
    loadRelief(texture,[-180,-90,180,90],0,asset=>{terrain=asset;});
    if (regionalRelief) loadRelief(regionalRelief.texture,regionalRelief.bounds,5,asset=>{detailTerrain=asset;});

    function requestContiguousRelief() {
      if (requestedContiguousRelief || view.zoom<1.15 || radius<550 || radius>8500 ||
          view.lon<-155 || view.lon>-40 || view.lat<10 || view.lat>65) return;
      requestedContiguousRelief=true;

      const script=document.createElement('script');
      script.src='assets/contiguous-relief.js';
      script.addEventListener('load',()=>{
        const source=window.ATLAS_GEOMETRY.contiguousRelief;
        if (source) loadRelief(source.texture,source.bounds,2.3,asset=>{contiguousTerrain=asset;});
        script.remove();
      },{once:true});
      script.addEventListener('error',()=>script.remove(),{once:true});
      document.head.append(script);
    }


    const homeRadius=()=>Math.min(width*.98,framingHeight*1.52);
    const minimumZoom=()=>Math.min(width,framingHeight)*.40/homeRadius();

    function smooth(t) { t=clamp(t,0,1);return t*t*(3-2*t); }
    function reliefOpacity(asset) {
      if (!asset) return 0;

      const degreesPerTexel=Math.max(1/asset.sy,Math.cos(view.lat*RAD)/asset.sx);
      const pixelsPerTexel=radius*RAD*degreesPerTexel;
      return 1-smooth((pixelsPerTexel-1.5)/(3.25-1.5));
    }
    function paintVectorBase() {
      if(localLand){shape(foreignLand,colors.vectorLand);shape(localLand,colors.vectorLand);}
      else shape(vectorLand,colors.vectorLand);


      ctx.save();ctx.beginPath();path(worldLand);ctx.clip();
      shape(usInternationalBorders,null,colors.vectorLand,radius*RAD*.5);
      ctx.restore();
    }
    function sampleRelief(src,lon,lat,weight,out,offset,periodic) {
      const {width,height,pixels}=src;
      let u=(lon-src.west)*src.sx-.5;
      if (periodic) {
        if (u<0) u+=width;
        else if (u>=width) u-=width;
      } else u=clamp(u,0,width-1);
      const v=clamp((src.north-lat)*src.sy-.5,0,height-1);
      const x=Math.floor(u),y=Math.floor(v),fx=u-x,fy=v-y;
      const left=(y*width+x)*4;
      const right=x+1<width ? left+4 : periodic ? left-x*4 : left;
      const nextRow=y+1<height ? width*4 : 0;
      for (let c=0;c<3;c++) {
        const a=pixels[left+c]+fx*(pixels[right+c]-pixels[left+c]);
        const b=pixels[left+nextRow+c]+fx*(pixels[right+nextRow+c]-pixels[left+nextRow+c]);
        out[offset+c]+=(a+fy*(b-a))*weight;
      }
    }

    function insetRun(inset,lonMin,latMin,lonMax,latMax,crossesDateline) {
      const {west,south,east,north,feather}=inset;
      if (latMax<=south || latMin>=north || (!crossesDateline && (lonMax<=west || lonMin>=east))) return 0;
      if (lonMin>=west+feather && lonMax<=east-feather && latMin>=south+feather && latMax<=north-feather) return 1;
      return -1;
    }
    function insetBlend(inset,run,lon,lat) {
      return run>=0 ? run : smooth(Math.min(lon-inset.west,inset.east-lon,lat-inset.south,inset.north-lat)/inset.feather);
    }
    function paintTerrain(globalAlpha,regionalAlpha,contiguousAlpha) {
      const theme=useCountyPreview() ? countyPreview : null;
      if (!globalAlpha && !regionalAlpha && !contiguousAlpha && !theme) return null;
      const quality=motion ? Math.min(.65,Math.sqrt(130000/(width*height))) : Math.min(dpr,Math.sqrt(1450000/(width*height)));
      const rw=Math.max(1,Math.round(width*quality)), rh=Math.max(1,Math.round(height*quality));
      const key=[rw,rh,view.lon,view.lat,radius,cx,cy,paintRevision,!!theme].join('|');
      if (key===layoutKey) return reliefFrame;
      layoutKey=key;
      reliefFrame.needsBase=false;
      if (raster.width!==rw) raster.width=rw;
      if (raster.height!==rh) raster.height=rh;
      const dst=rasterCtx.createImageData(rw,rh), out=dst.data;
      const lat0=view.lat*RAD,lon0=view.lon*RAD,cos=Math.cos(lat0),sin=Math.sin(lat0);
      const detailMix=detailTerrain ? smooth((radius-130)/100) : 0;
      const contiguousMix=contiguousTerrain ? Math.min(smooth((radius-550)/500),smooth((view.zoom-1)/.3)) : 0;
      const dx=width/(rw*radius);
      for (let y=0;y<rh;y++) {
        const vy=(cy-(y+.5)*height/rh)/radius, y2=vy*vy;
        if (y2>=1) continue;
        const span=Math.sqrt(1-y2)*radius;
        const start=Math.max(0,Math.ceil((cx-span)*rw/width-.5));
        const end=Math.min(rw-1,Math.floor((cx+span)*rw/width-.5));
        let x=start;
        while(x<=end) {
          const vx=(x+.5)*dx-cx/radius;
          const z=Math.sqrt(Math.max(0,1-y2-vx*vx));

          const count=Math.min(end-x+1,z>.42?8:z>.20?4:1);
          const endX=vx+(count-1)*dx, endZ=Math.sqrt(Math.max(0,1-y2-endX*endX));
          const startLon=(lon0+Math.atan2(vx,z*cos-vy*sin))/RAD;
          const startLat=Math.asin(clamp(vy*cos+z*sin,-1,1))/RAD;
          const finishLon=(lon0+Math.atan2(endX,endZ*cos-vy*sin))/RAD;
          const finishLat=Math.asin(clamp(vy*cos+endZ*sin,-1,1))/RAD;
          let lon=wrap(startLon),lat=startLat;
          const deltaLon=wrap(finishLon-startLon), n=Math.max(1,count-1);
          const stepLon=deltaLon/n, stepLat=(finishLat-startLat)/n;
          const lonMin=Math.min(lon,lon+deltaLon),lonMax=Math.max(lon,lon+deltaLon);
          const latMin=Math.min(startLat,finishLat),latMax=Math.max(startLat,finishLat);
          const crossesDateline=lonMin<-180 || lonMax>180;
          const detailRun=detailMix ? insetRun(detailTerrain,lonMin,latMin,lonMax,latMax,crossesDateline) : 0;
          const contiguousRun=contiguousMix ? insetRun(contiguousTerrain,lonMin,latMin,lonMax,latMax,crossesDateline) : 0;

          let light=.81+.19*z;
          const stepLight=.19*(endZ-z)/n;
          for (let k=0;k<count;k++,lon+=stepLon,lat+=stepLat,light+=stepLight) {
            const insetLon=crossesDateline ? wrap(lon) : lon;
            const local=contiguousMix*insetBlend(contiguousTerrain,contiguousRun,insetLon,lat);
            const regional=(1-local)*detailMix*insetBlend(detailTerrain,detailRun,insetLon,lat);
            const localWeight=local*contiguousAlpha, regionalWeight=regional*regionalAlpha;
            const globalWeight=(1-local-regional)*globalAlpha;
            let alpha=localWeight+regionalWeight+globalWeight;
            if (alpha<.998) reliefFrame.needsBase=true;
            const o=(y*rw+x+k)*4;
            if (globalWeight) sampleRelief(terrain,lon,lat,light*globalWeight,out,o,true);
            if (regionalWeight) sampleRelief(detailTerrain,insetLon,lat,light*regionalWeight,out,o,false);
            if (localWeight) sampleRelief(contiguousTerrain,insetLon,lat,light*localWeight,out,o,false);
            if (theme) {
              const column=Math.floor((wrap(insetLon)+180)*theme.pixelsPerDegree);
              const row=Math.floor((theme.north-lat)*theme.pixelsPerDegree);
              if (row>=0 && row<theme.height) {
                const i=(row*theme.width+column)*4,coverage=theme.pixels[i+3]*(.94/255);
                for (let c=0;c<3;c++) out[o+c]=out[o+c]*(1-coverage)+theme.pixels[i+c]*coverage;
                alpha+=coverage*(1-alpha);
              }
            }
            if (alpha>0 && alpha<1) for (let c=0;c<3;c++) out[o+c]/=alpha;
            out[o+3]=255*alpha;
          }
          x+=count;
        }
      }
      rasterCtx.putImageData(dst,0,0);
      return reliefFrame;
    }
    function shape(geometry,fill,stroke,lineWidth=1) {
      ctx.beginPath(); path(geometry);
      if (fill) {ctx.fillStyle=fill;ctx.fill();}
      if (stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth;ctx.stroke();}
    }
    function paintLocalGeography(shading){
      contextStrength=smooth((radius-3900)/3900);
      contextPaths=null;
      if(!contextStrength||!visibleCounties.length)return;
      const camera={width,height,radius,lon:view.lon,lat:view.lat,motion};
      contextPaths=mapContext.prepare(projection,camera,localOptions);
      if((localOptions.relief&&fineRelief) || (localOptions.urban&&contextPaths)){
        const region=localLand||{type:'FeatureCollection',features:Array.from(
          new Set(visibleCounties.map(c=>c.feature.id.slice(0,2))),code=>features.get(code))};
        ctx.save();ctx.beginPath();path(region);ctx.clip();
        if(localOptions.relief) fineRelief?.draw(ctx,projection,{...camera,opacity:contextStrength*(shading?.34:1)});
        if(contextPaths&&localOptions.urban){
          ctx.globalAlpha=contextStrength*(shading?.07:.62);
          ctx.fillStyle='#d8c7a6';ctx.fill(contextPaths.urban);
          if(!stipple){
            const tile=document.createElement('canvas');tile.width=tile.height=5;
            const ink=tile.getContext('2d');ink.fillStyle='#695d4b';ink.beginPath();ink.arc(2,2,.75,0,Math.PI*2);ink.fill();
            stipple=ctx.createPattern(tile,'repeat');
          }
          ctx.globalAlpha=contextStrength*(shading?.19:.32);ctx.fillStyle=stipple;ctx.fill(contextPaths.urban);
        }
        ctx.restore();
      }
      if(localOptions.rivers&&contextPaths){
        ctx.save();ctx.strokeStyle=shading?'#31595c':'#456e75';ctx.lineWidth=.95;
        ctx.globalAlpha=contextStrength*(shading?.52:.78);ctx.stroke(contextPaths.rivers);ctx.restore();
      }
    }
    function paintHighways(shading){
      if(!contextPaths||!localOptions.routes)return;
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      ctx.globalAlpha=contextStrength*(shading?.46:.83);
      ctx.lineWidth=shading?1.7:2.2;ctx.strokeStyle='#f5ead1';ctx.stroke(contextPaths.roads);
      ctx.lineWidth=shading?.62:.85;ctx.strokeStyle='#795f47';ctx.stroke(contextPaths.roads);
      ctx.restore();
    }
    function countyLayer() {
      return layer?.scope==='county' || (layer?.scope==='mixed' && countyDetail);
    }
    function countiesInView(){
      const edge=Math.hypot(Math.max(cx,width-cx),Math.max(cy,height-cy));
      const angle=Math.asin(Math.min(1,edge/radius));
      const records=[];
      for(const entry of indexedCounties()){
        if(geoDistance(entry.center,[view.lon,view.lat])>angle+entry.reach)continue;
        let bounds;
        if(entry.reach>.12)bounds=path.bounds(entry.feature);
        else{
          const corners=entry.corners.map(projection);
          const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
          const pad=1+radius*(entry.reach**2/2+(radius>=7900?.0009:0));
          bounds=[[Math.max(0,Math.min(...xs)-pad),Math.max(0,Math.min(...ys)-pad)],
            [Math.min(width,Math.max(...xs)+pad),Math.min(height,Math.max(...ys)+pad)]];
        }
        if(bounds[0][0]<bounds[1][0] && bounds[0][1]<bounds[1][1])records.push({...entry,bounds});
      }
      return records;
    }


    function countyPathsInMotion(){
      if(!motion || visibleCounties.length<80 || radius<1.65*Math.hypot(width/2,.56*height) ||
        visibleCounties.some(entry=>entry.reach>.12))return null;
      const lon=view.lon*RAD,lat=view.lat*RAD;
      const ex=-radius*Math.sin(lon),ey=radius*Math.cos(lon);
      const nx=radius*Math.sin(lat)*Math.cos(lon),ny=radius*Math.sin(lat)*Math.sin(lon),nz=-radius*Math.cos(lat);
      const edges=[], bands=localCountyColors?layer.colors.map(()=>[]):null;
      let batch=0;
      for(const {feature} of visibleCounties){
        if(batch++%64===0){
          edges.push(new Path2D());
          if(bands)for(const group of bands)group.push(new Path2D());
        }
        let rings=countyVertices.get(feature);
        if(!rings){
          const polygons=feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.coordinates;
          rings=polygons.flat().map(ring=>{
            const xyz=new Float64Array(ring.length*3);
            ring.forEach(([lng,phi],i)=>{
              const cosPhi=Math.cos(phi*RAD);
              xyz[3*i]=cosPhi*Math.cos(lng*RAD);xyz[3*i+1]=cosPhi*Math.sin(lng*RAD);xyz[3*i+2]=Math.sin(phi*RAD);
            });
            return xyz;
          });
          countyVertices.set(feature,rings);
        }
        const polygon=bands?new Path2D():edges.at(-1);
        for(const xyz of rings){
          let previousX,previousY;
          for(let i=0;i<xyz.length;i+=3){
            const x=cx+ex*xyz[i]+ey*xyz[i+1],y=cy+nx*xyz[i]+ny*xyz[i+1]+nz*xyz[i+2];
            if(i>0 && Math.abs(x-previousX)<.65 && Math.abs(y-previousY)<.65)continue;
            if(i===0)polygon.moveTo(x,y);else polygon.lineTo(x,y);
            previousX=x;previousY=y;
          }
          polygon.closePath();
        }
        if(bands){edges.at(-1).addPath(polygon);bands[layer.band(feature.id)].at(-1).addPath(polygon);}
      }
      return {edges,bands};
    }
    let countyPreview=null;
    function useCountyPreview() {
      return motion && !localCountyColors && countyPreview && selected.kind==='nation' && layer?.scope==='county' && radius<2600;
    }
    function prepareCountyPreview(bands) {

      const surface=document.createElement('canvas');
      const pixelsPerDegree=8, north=75;
      surface.width=360*pixelsPerDegree;surface.height=60*pixelsPerDegree;
      const context=surface.getContext('2d',{willReadFrequently:true});
      const flat=window.d3.geoEquirectangular().scale(surface.width/(Math.PI*2))
        .translate([surface.width/2,north*pixelsPerDegree]).clipExtent([[0,0],[surface.width,surface.height]]);
      const flatPath=geoPath(flat,context);
      bands.forEach((group,i)=>{
        if(!group.features.length) return;
        context.beginPath();flatPath(group);context.fillStyle=layer.colors[i];context.fill();
      });
      countyPreview={pixels:context.getImageData(0,0,surface.width,surface.height).data,
        width:surface.width,height:surface.height,pixelsPerDegree,north};
      surface.width=1;surface.height=1;
    }
    function paintLayer() {
      if(localCountyColors){
        if(movingPaths?.bands){
          ctx.save();ctx.globalAlpha=.94;
          movingPaths.bands.forEach((group,i)=>{ctx.fillStyle=layer.colors[i];for(const band of group)ctx.fill(band);});
          ctx.restore();return;
        }
        const groups=layer.colors.map(()=>({type:'FeatureCollection',features:[]}));
        for(const {feature} of visibleCounties)groups[layer.band(feature.id)].features.push(feature);
        ctx.save();ctx.globalAlpha=.94;
        groups.forEach((g,i)=>{if(g.features.length)shape(g,layer.colors[i]);});
        ctx.restore();return;
      }
      if(localLand){
        ctx.save();ctx.globalAlpha=.94;
        for(const state of localLand.features)shape(state,layer.colors[layer.band(state.id)]);
        ctx.restore();return;
      }
      const area=countyLayer() ? 'counties' : 'states';
      if (!filledAreas.has(area)) {
        let polygons=states;
        if (area==='counties') polygons=currentCounties;
        const bands=layer.colors.map(()=>({type:'FeatureCollection',features:[]}));
        for (const polygon of polygons) bands[layer.band(polygon.id)].features.push(polygon);
        filledAreas.set(area,bands);
        if(area==='counties') prepareCountyPreview(bands);
      }
      ctx.save();ctx.globalAlpha=.94;
      if (!useCountyPreview()) filledAreas.get(area).forEach((band,i)=>{if(band.features.length)shape(band,layer.colors[i]);});
      ctx.restore();
    }
    function setLayer(next) {
      layer=next;countyPreview=null;
      paintRevision++;filledAreas.clear();
      clearHover();schedule();
    }
    const textWidths=new Map();
    function textWidthFor(name,style){
      const key=style.font+'|'+(style.space||'')+'|'+name;
      if(!textWidths.has(key)){
        ctx.font=style.font;
        if('letterSpacing' in ctx)ctx.letterSpacing=style.space||'0px';
        textWidths.set(key,ctx.measureText(name).width);
      }
      return textWidths.get(key);
    }
    function label(name,coords,style,options={}) {
      if (geoDistance(coords,[view.lon,view.lat])>1.44) return;
      const [px,py]=projection(coords);
      const x=px+(options.dx||0),y=py+(options.dy||0);
      if (x<6 || x>width-6 || y<12 || y>height-10) return;
      ctx.save();
      ctx.textAlign=options.dx>0?'left':options.dx<0?'right':'center';
      ctx.textBaseline='middle';ctx.font=style.font;
      if ('letterSpacing' in ctx) ctx.letterSpacing=style.space || '0px';
      const lines=Array.isArray(name)?name:[name];
      const lineHeight=style.lineHeight || 13;
      const labelWidth=Math.max(...lines.map(line=>textWidthFor(line,style)));
      const left=options.dx>0?x:options.dx<0?x-labelWidth:x-labelWidth/2;
      const pad=style.pad ?? 3, h=(style.h || 7)+(lines.length-1)*lineHeight/2;
      const rect=[Math.min(left-pad,px-2),Math.min(y-h,py-2),Math.max(left+labelWidth+pad,px+2),Math.max(y+h,py+2)];
      const clearance=options.clearance || 0;
      const farX=Math.max(Math.abs(rect[0]-cx),Math.abs(rect[2]-cx));
      const farY=Math.max(Math.abs(rect[1]-cy),Math.abs(rect[3]-cy));
      if (farX*farX+farY*farY>radius*radius || rect[0]<2 || rect[2]>width-2 || rect[1]<2 || rect[3]>height-2 ||
          labelHits.some(p=>rect[0]-clearance<p.rect[2] && rect[2]+clearance>p.rect[0] && rect[1]-clearance<p.rect[3] && rect[3]+clearance>p.rect[1])) {
        ctx.restore();return;
      }
      ctx.lineJoin='round';
      if (options.dot) {
        ctx.beginPath();ctx.arc(px,py,2.15,0,Math.PI*2);
        ctx.lineWidth=1.4;ctx.strokeStyle='#e3ddc2';ctx.stroke();
        ctx.fillStyle='#38423a';ctx.fill();
      }
      ctx.lineWidth=style.outline || 2.6;ctx.strokeStyle=style.halo;
      ctx.fillStyle=style.color;
      lines.forEach((line,i)=>{
        const baseline=y+(i-(lines.length-1)/2)*lineHeight;
        ctx.strokeText(line,x,baseline);ctx.fillText(line,x,baseline);
      });
      labelHits.push({rect,id:options.id});
      ctx.restore();return true;
    }
    const labels={
      nation:{font:'600 20px Georgia, serif',space:'3.4px',color:'#30382d',halo:'rgba(225,225,198,.70)',outline:3.4,h:11},
      smallNation:{font:'600 13px Georgia, serif',space:'1.6px',color:'#333b31',halo:'rgba(230,230,205,.75)'},
      country:{font:'600 12px system-ui,sans-serif',space:'2.5px',color:'#404d40',halo:'rgba(208,216,189,.73)'},
      sea:{font:'italic 16px Georgia,serif',space:'.9px',color:'#bfd1cf',halo:'rgba(36,57,70,.60)'},
      smallSea:{font:'italic 12px Georgia,serif',space:'.3px',color:'#c4d3d0',halo:'rgba(36,57,70,.65)'},
      physical:{font:'italic 12px Georgia,serif',space:'.55px',color:'#48574a',halo:'rgba(220,224,199,.78)',outline:2},
      city:{font:'500 10px system-ui,sans-serif',color:'#293e3b',halo:'rgba(228,229,206,.9)',outline:2.6},
      town:{font:'400 11px system-ui,sans-serif',color:'#324842',halo:'rgba(251,246,224,.91)',outline:2.7,pad:2},
      state:{font:'600 10px system-ui,sans-serif',space:'.8px',color:'#34423b',halo:'rgba(229,228,207,.92)'},
      regionalState:{font:'700 12px system-ui,sans-serif',space:'1.2px',color:'#27362e',halo:'#f4efd6',outline:3,pad:5},
      county:{font:'500 12px system-ui,sans-serif',color:'#202c2b',halo:'rgba(251,245,220,.94)',outline:2.7,pad:2},
      selected:{font:'600 16px Georgia,serif',color:'#242e29',halo:'#eee9d2',outline:3.2,h:10}
    };
    const countries=[
      ['CANADA',[-107,52.8]],['MEXICO',[-104,24.4]],['GREENLAND',[-42,72]],
      ['BRAZIL',[-52,-10]],['AUSTRALIA',[134,-26]],['AFRICA',[20,7]],
      ['EUROPE',[24,55]],['ASIA',[88,47]],['SOUTH AMERICA',[-63,-23]],['ANTARCTICA',[23,-79]]
    ];
    const oceans=[
      ['Pacific Ocean',[-127.7,32.4]],['Atlantic Ocean',[-69.8,31.4]],['Gulf of Mexico',[-90.2,25.3]],
      ['Caribbean Sea',[-74,14]],['Arctic Ocean',[-110,80]],['Indian Ocean',[80,-22]],
      ['Pacific Ocean',[-157,-13]],['Atlantic Ocean',[-34,-15]]
    ];
    const cities=[
      ['New York',[-74.01,40.71],7,-6],['Los Angeles',[-118.24,34.05],-7,8],
      ['Chicago',[-87.63,41.88],7,-6],['Seattle',[-122.33,47.61],-7,-4],
      ['Houston',[-95.37,29.76],6,8],['Denver',[-104.99,39.74],-6,-6],
      ['Atlanta',[-84.39,33.75],7,5],['Miami',[-80.19,25.76],7,4]
    ];
    function paintCountyLabel(record,clippedLabels){
      const {feature,center,bounds}=record;
      const primary=feature.id===selected.id;
      const style=primary?labels.selected:labels.county;
      const [[left,top],[right,bottom]]=bounds, w=right-left, h=bottom-top;
      if(!primary && (w<11 || h<12))return;
      const official=window.ATLAS_SERIES?.places?.[feature.id]?.name.split(',')[0];
      const name=official?.endsWith(' city')?official:places.get(feature.id).name;
      let lines=[name], textWidth=textWidthFor(name,style);
      if(textWidth>w && name.includes(' ') && h>=28){
        const words=name.split(' ');
        for(let i=1;i<words.length;i++){
          const pair=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
          const widest=Math.max(...pair.map(s=>textWidthFor(s,style)));
          if(widest<textWidth){textWidth=widest;lines=pair;}
        }
      }
      if(!primary && (w<textWidth*.42 || h<lines.length*11))return;
      const clearance=primary?0:(w<textWidth+4 || h<19?5:1);
      const tryPoint=(x,y)=>{
        if(x<left || x>right || y<top || y>bottom)return false;
        const point=projection.invert([x,y]);
        return geoContains(feature,point) && label(lines,point,style,{id:feature.id,clearance});
      };
      if(record.centerInside && label(lines,center,style,{id:feature.id,clearance}))return;
      if(motion&&!primary)return;

      const [mx,my]=path.centroid(feature);
      if(!Number.isFinite(mx)||!Number.isFinite(my))return;
      const tx=clamp(mx,2+textWidth/2,width-2-textWidth/2),ty=clamp(my,16,height-16);
      if(tryPoint(tx,ty))return;

      const dx=Math.min(24,w*.23),dy=Math.min(24,h*.23);
      for(const [ax,ay] of [[0,-dy],[0,dy],[-dx,0],[dx,0],[-dx,-dy],[dx,dy]]){
        if(tryPoint(tx+ax,ty+ay))return;
      }


      if((left<1 || top<1 || right>width-1 || bottom>height-1) && w>=textWidth && h>=28){
        clippedLabels.push(()=>{
          for(const fy of [.5,.2,.8,.1,.9]){
            for(const fx of [.5,.25,.75]){
              if(tryPoint(left+fx*w,top+fy*h))return;
            }
          }
        });
      }
    }
    function paintLabels() {
      const mapBox=host.getBoundingClientRect();
      labelHits=[];

      for (const control of host.parentElement.querySelectorAll('.map-title,.layer-toolbar,.map-back,.map-hold,#map-detail-options summary,#map-detail-options[open] .map-detail-panel,#clear-place,.map-nav,.map-readings')) {
        const box=control.getBoundingClientRect();
        if (box.width && box.height && box.top<mapBox.bottom) {
          labelHits.push({rect:[box.left-mapBox.left-3,box.top-mapBox.top-3,
            box.right-mapBox.left+3,box.bottom-mapBox.top+3]});
        }
      }
      const stateId=selected.id.slice(0,2), small=width<570;
      const stateView=selected.kind!=='nation' && view.zoom>1.05;
      if(!countyDetail && selected.kind==='county') label(selected.name,centerOf(selected.id),labels.selected,{id:selected.id});
      if (!countyDetail && !stateView && view.zoom<1.70) {
        label('UNITED STATES',[-99.5,38.5],small?labels.smallNation:labels.nation);
        for (const [name,point] of countries) label(name,point,small?labels.state:labels.country);
        for (const [name,point] of oceans) {
          const compact=small && (name==='Pacific Ocean' || name==='Atlantic Ocean');
          label(compact?name.split(' ')[0]:name,point,small?labels.smallSea:labels.sea);
        }
        label('ALASKA',[-152,63.5],labels.state,{id:'02'});
        label('Hawaiʻi',[-157.1,20.5],labels.smallSea,{id:'15',dx:7,dy:4,dot:true});
        if (radius>335 && !countyLayer()) {
          const count=small?3:cities.length;
          for (const [name,point,dx,dy] of cities.slice(0,count)) label(name,point,labels.city,{dx,dy,dot:true});
          if (!small && (!layer || layer.scope==='national')) {
            label('Rocky Mountains',[-112.2,45.9],labels.physical);
            label('Great Plains',[-99.8,43.9],labels.physical);
          }
        }
        return;
      }
      if(countyDetail){
        if(radius<3300){
          for(const state of states){
            const abbr=places.get(state.id).abbr;
            if(abbr && state.id!==stateId)label(abbr,centerOf(state.id),labels.regionalState,{id:state.id});
          }
        }
        const ordered=visibleCounties.slice().sort((a,b)=>
          Number(b.feature.id===selected.id)-Number(a.feature.id===selected.id) ||
          Number(b.feature.id.startsWith(stateId))-Number(a.feature.id.startsWith(stateId)) || b.size-a.size);
        const clippedLabels=[];
        for(const record of ordered)paintCountyLabel(record,clippedLabels);
        for(const paint of clippedLabels)paint();
        if(contextPaths&&localOptions.routes&&contextStrength>.2){

          const named=labelHits.filter(hit=>hit.id);
          const limit=clamp(Math.round(width*height/60000),3,14);
          const towns=[];
          for(const city of contextPaths.cities){
            const [x,y]=projection(city.coords);

            if(named.some(hit=>places.get(hit.id)?.name===city.name &&
              x>hit.rect[0]-60 && x<hit.rect[2]+60 && y>hit.rect[1]-45 && y<hit.rect[3]+45))continue;
            const spacing=city.rank<25000?80:city.rank<100000?38:14;
            if(towns.some(([tx,ty])=>Math.hypot(x-tx,y-ty)<spacing))continue;
            const offsets=[[6,-6],[-6,6],[6,7],[-6,-7]];
            if(offsets.some(([dx,dy])=>label(city.name,city.coords,labels.town,{dx,dy,dot:true,clearance:3})))towns.push([x,y]);
            if(towns.length>=limit)break;
          }
        }
      }else{
        for (const state of states) {
          const abbr=places.get(state.id).abbr;
          if(abbr) label(abbr,centerOf(state.id),labels.state,{id:state.id});
        }
      }
      if (!stateView) {
        for (const [name,point] of countries) label(name,point,labels.country);
        for (const [name,point] of oceans) label(name,point,labels.sea);
      }
    }
    function draw() {
      frame=0;
      if (width<2 || height<2) return;
      radius=homeRadius()*view.zoom;
      requestContiguousRelief();
      projection.translate([cx,cy]).scale(radius).rotate([-view.lon,-view.lat,0])
        .clipExtent([[0,0],[width,height]]);
      countyDetail=view.zoom>=1.65 && radius>=Math.min(760,Math.max(490,width*1.65));
      localCountyColors=countyDetail && countyLayer();
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const nextKey=[width,height,dpr,radius,view.lon,view.lat,selected.id,paintRevision,motion].join('|');
      if (nextKey===sheetKey) {
        ctx.clearRect(0,0,width,height);
        ctx.drawImage(sheet,0,0,width,height);
      } else {
        visibleCounties=countyDetail?countiesInView():[];
        applyCountyDetail();
        movingPaths=countyPathsInMotion();
        layer?.setCountyDisplay?.(countyLayer());
        ctx.clearRect(0,0,width,height);
        ctx.save();
        ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.clip();
        const globalAlpha=reliefOpacity(terrain),regionalAlpha=reliefOpacity(detailTerrain),contiguousAlpha=reliefOpacity(contiguousTerrain);
        const relief=paintTerrain(globalAlpha,regionalAlpha,contiguousAlpha);
        const needsBase=!relief || relief.needsBase;
        ctx.fillStyle=needsBase ? colors.vectorWater : colors.ocean;ctx.fillRect(0,0,width,height);
        if (needsBase) paintVectorBase();
        if (relief) ctx.drawImage(relief.canvas,0,0,width,height);
        const shading=layer && layer.scope!=='national';
        shape(graticule,null,'rgba(210,222,206,.23)',.65);
        if (!motion) shape(regionalAlpha===1 ? worldLand : vectorCoast,null,colors.shore,.64);
        shape(regionalAlpha===1 ? worldBorders : vectorBorders,null,colors.frontier,.75);
        if (rivers && radius<6500 && !motion && (radius<3900||localOptions.rivers)) {
          shape(rivers,null,'rgba(63,99,103,.54)',radius<450?.46:.65);
        }
        if (shading) paintLayer();
        else shape(localLand||usLand,'rgba(237,223,184,.10)');
        paintLocalGeography(shading);
        if (!motion) shape(localLand||usLand,null,'rgba(231,230,204,.8)',1.5);
        if(!localLand)shape(usLand,null,'rgba(55,66,59,.74)',.75);
        if(countyDetail){
          const ink=radius<2100?'rgba(60,65,59,.36)':colors.county;
          if(movingPaths){ctx.strokeStyle=ink;ctx.lineWidth=.66;for(const edge of movingPaths.edges)ctx.stroke(edge);}
          else shape({type:'FeatureCollection',features:visibleCounties.map(r=>r.feature)},null,ink,.66);
        }
        shape(localLand||stateBorders,null,shading?'rgba(49,55,49,.72)':colors.state,Math.min(1.45,.68+view.zoom*.09));
        if (selected.kind!=='nation') {
          const selectedState=selected.id.slice(0,2);
          shape(displayedFeature(selectedState),null,'rgba(239,230,202,.92)',2.5);
          shape(displayedFeature(selectedState),null,'#4b5448',1.05);
        }
        shape(lakes,colors.lake,'rgba(219,224,197,.63)',.65);
        paintHighways(shading);
        if (selected.kind==='county') {
          shape(displayedFeature(selected.id),shading?null:'rgba(249,224,164,.16)','#474a39',3.2);
          shape(displayedFeature(selected.id),null,'#fff0ba',1.7);
        }
        paintLabels();
        ctx.restore();
        ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);
        ctx.strokeStyle='rgba(172,189,183,.38)';ctx.lineWidth=.9;ctx.stroke();
        sheetKey=nextKey;
        sheetCtx.clearRect(0,0,sheet.width,sheet.height);sheetCtx.drawImage(canvas,0,0);
      }
      if (hovered && hovered.id!==selected.id) {
        shape(displayedFeature(hovered.id),'rgba(255,243,208,.13)','#3d443b',2.6);
        shape(displayedFeature(hovered.id),null,'#fff3ce',1.4);
      }
    }
    function schedule() { if (!frame) frame=requestAnimationFrame(draw); }
    function resize() {
      const oldWidth=width, oldFramingHeight=framingHeight;
      const bounds=host.getBoundingClientRect();
      width=Math.max(1,Math.round(bounds.width));height=Math.max(1,Math.round(bounds.height));

      framingHeight=mobileLayout.matches && readingStrip?.getClientRects().length
        ? clamp(Math.round(readingStrip.getBoundingClientRect().top-bounds.top),1,height) : height;
      cx=width*.5;cy=framingHeight*(width>=580?.45:.49);
      dpr=clamp(window.devicePixelRatio||1,1,2);
      const nativeWidth=Math.round(width*dpr), nativeHeight=Math.round(height*dpr);
      const changed=canvas.width!==nativeWidth || canvas.height!==nativeHeight;
      if(changed){
        canvas.width=sheet.width=nativeWidth;
        canvas.height=sheet.height=nativeHeight;
      }
      sheetKey='';layoutKey='';

      if(fitToSelection && (oldWidth!==width || oldFramingHeight!==framingHeight))focus(selected,Boolean(transition));

      if(changed){cancelAnimationFrame(frame);draw();}else schedule();
    }
    function cancelMove() { fitToSelection=false; cancelAnimationFrame(transition);clearTimeout(wheelTimer);transition=0;motion=false; }
    function moveTo(target,animate) {
      cancelMove();
      if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(view,target);schedule();return; }
      const src={...view}, start=performance.now(), dl=wrap(target.lon-src.lon);
      motion=true;
      function tick(now) {
        const t=clamp((now-start)/420,0,1), k=t*t*(3-2*t);
        view.lon=wrap(src.lon+dl*k);view.lat=src.lat+(target.lat-src.lat)*k;
        view.zoom=src.zoom*Math.pow(target.zoom/src.zoom,k);schedule();
        if (t<1) transition=requestAnimationFrame(tick);
        else {motion=false;transition=0;schedule();}
      }
      transition=requestAnimationFrame(tick);
    }
    function focus(place, animate=true) {
      const id=String(place?.id ?? 'US');
      const known=places.get(id);
      if (!known) return false;
      clearHover();
      selected=known;
      if (id==='US') {moveTo(home,animate);return true;}
      const [lon,lat]=centerOf(id);
      const probe=geoOrthographic().rotate([-lon,-lat]).scale(1).translate([0,0]);
      const bb=geoPath(probe).bounds(features.get(id));
      const initial=homeRadius();
      let zoom=Math.min(width*.69/(initial*Math.max(.012,bb[1][0]-bb[0][0])),framingHeight*.56/(initial*Math.max(.012,bb[1][1]-bb[0][1])));
      if (id==='02') zoom=Math.min(width*.78/(initial*.59),framingHeight*.60/(initial*.27));
      if (id==='15') zoom=Math.min(width*.66/(initial*.10),framingHeight*.55/(initial*.066));
      moveTo({lon,lat,zoom:clamp(zoom,.95,id.length===5?100:36)},animate);
      fitToSelection=true;
      return true;
    }
    function zoomBy(factor) {
      clearHover();cancelMove();view.zoom=clamp(view.zoom*factor,minimumZoom(),140);schedule();
    }
    function groundAt(point) {

      const scale=homeRadius()*view.zoom;
      if(Math.hypot(point[0]-cx,cy-point[1])>scale)return null;
      return gestureProjection.translate([cx,cy]).scale(scale).rotate([-view.lon,-view.lat]).invert(point);
    }
    function zoomAt(nextZoom,point,ground) {
      view.zoom=clamp(nextZoom,minimumZoom(),140);
      if(!ground)return;
      const scale=homeRadius()*view.zoom;

      const divisor=Math.max(scale,Math.hypot(point[0]-cx,point[1]-cy));
      const x=(point[0]-cx)/divisor, y=(cy-point[1])/divisor;
      const latitude=ground[1]*RAD, cosLat=Math.cos(latitude);

      const offset=Math.asin(clamp(x/Math.max(1e-15,cosLat),-1,1));
      const east=cosLat*Math.sin(offset);
      const depth=Math.sqrt(Math.max(0,1-east*east-y*y));
      const screenAngle=Math.atan2(y,depth);
      let best;
      for(const delta of [offset,Math.PI-offset]){
        const lon=wrap(ground[0]-delta/RAD);
        const angle=wrap((Math.atan2(Math.sin(latitude),cosLat*Math.cos(delta))-screenAngle)/RAD);
        const lat=clamp(angle,-90,90);
        const overflow=Math.abs(angle-lat);
        const travel=geoDistance([view.lon,view.lat],[lon,lat]);

        if(!best || overflow<best.overflow || (overflow===best.overflow && travel<best.travel))
          best={lon,lat,overflow,travel};
      }
      view.lon=best.lon;view.lat=best.lat;
    }
    function choose(place) {
      if (place && focus(place)) onSelect({...place});
    }
    function hit(x,y) {
      const nearby=labelHits.find(p=>p.id && x>=p.rect[0] && x<=p.rect[2] && y>=p.rect[1] && y<=p.rect[3]);
      if (nearby) return places.get(nearby.id);
      if ((x-cx)**2+(y-cy)**2>radius**2) return null;
      const lonlat=projection.invert([x,y]);
      if(countyDetail){
        const target=visibleCounties.find(({bounds,feature})=>x>=bounds[0][0] && x<=bounds[1][0] &&
          y>=bounds[0][1] && y<=bounds[1][1] && geoContains(feature,lonlat));
        if(target)return places.get(target.feature.id);
      }
      const state=states.find(f=>geoContains(f,lonlat));
      return state ? places.get(state.id) : null;
    }
    function local(e) {const box=canvas.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top];}
    function dist(a,b) {return Math.hypot(a[0]-b[0],a[1]-b[1]);}
    function midpoint(a,b) {return [(a[0]+b[0])/2,(a[1]+b[1])/2];}
    function clearHover() {
      cancelAnimationFrame(hoverFrame);hoverFrame=0;
      if (hovered) {hovered=null;schedule();}
      hoverLabel.hidden=true;
      if(!pointers.size) canvas.style.cursor='grab';
    }
    function inspectPoint(point) {
      hoverPoint=point;
      if (hoverFrame) return;
      hoverFrame=requestAnimationFrame(()=>{
        hoverFrame=0;
        if (motion || pointers.size) return;
        const [x,y]=hoverPoint, next=hit(x,y);
        if (next?.id!==hovered?.id) {hovered=next;schedule();}
        canvas.style.cursor=next?'pointer':'grab';
        hoverLabel.hidden=!next;
        if(!next)return;
        const placeLabel=next.kind==='county'?next.name+', '+(next.abbr || places.get(next.stateId).name):next.name;
        if (countyLayer() && next.kind==='state') {
          hoverLabel.textContent=next.name+' · Select to explore counties';
        } else {
          hoverLabel.textContent=layer?.tooltip(next) || placeLabel;
        }
        hoverLabel.style.left=clamp(x+12,3,Math.max(3,width-hoverLabel.offsetWidth-4))+'px';
        hoverLabel.style.top=clamp(y-32,4,height-hoverLabel.offsetHeight-4)+'px';
      });
    }
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0||pointers.size>=2)return;
      clearHover();cancelMove();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
      const p=local(e);pointers.set(e.pointerId,p);
      if(pointers.size===1) pointerStart={p,view:{...view},drag:false};
      if(pointers.size===2) {
        const [a,b]=pointers.values();
        pinchStart={length:dist(a,b),zoom:view.zoom,ground:groundAt(midpoint(a,b))};
        pointerStart.drag=true;
      }
      canvas.style.cursor='grabbing';
    });
    canvas.addEventListener('pointermove',e=>{
      if (!pointers.has(e.pointerId)) {if(e.pointerType==='mouse')inspectPoint(local(e));return;}
      const p=local(e);pointers.set(e.pointerId,p);
      if (pointers.size===2 && pinchStart) {
        const [a,b]=pointers.values();
        zoomAt(pinchStart.zoom*dist(a,b)/Math.max(1,pinchStart.length),midpoint(a,b),pinchStart.ground);
        motion=true;schedule();return;
      }
      if (!pointerStart || pinchStart) return;
      const dx=p[0]-pointerStart.p[0],dy=p[1]-pointerStart.p[1];
      if (Math.hypot(dx,dy)>4)pointerStart.drag=true;
      if (!pointerStart.drag)return;
      const degrees=57.2958/radius;
      view.lon=wrap(pointerStart.view.lon-dx*degrees/Math.max(.3,Math.cos(pointerStart.view.lat*RAD)));
      view.lat=clamp(pointerStart.view.lat+dy*degrees,-90,90);
      motion=true;schedule();
    });
    function endPointer(e,cancelled) {
      if (!pointers.has(e.pointerId)) return;
      const p=local(e), click=!cancelled && pointers.size===1 && pointerStart && !pointerStart.drag && !pinchStart;
      pointers.delete(e.pointerId);
      if (!pointers.size) {pointerStart=null;pinchStart=null;motion=false;canvas.style.cursor='grab';schedule();}
      else if(pinchStart) {
        pinchStart=null;pointerStart={p:pointers.values().next().value,view:{...view},drag:true};
      }
      if (click) choose(hit(p[0],p[1]));
    }
    canvas.addEventListener('pointerup',e=>endPointer(e,false));
    canvas.addEventListener('pointercancel',e=>endPointer(e,true));
    canvas.addEventListener('pointerleave',clearHover);
    canvas.addEventListener('wheel',e=>{
      if (e.deltaY===0)return;
      e.preventDefault();clearHover();cancelMove();motion=true;
      const point=local(e),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?height:1);
      zoomAt(view.zoom*Math.exp(-clamp(delta,-120,120)*.0017),point,groundAt(point));
      wheelTimer=setTimeout(()=>{motion=false;schedule();},95);schedule();
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      const n=(e.shiftKey?18:8)/view.zoom;
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
        cancelMove();view.lon=wrap(view.lon+(e.key==='ArrowLeft'?-n:e.key==='ArrowRight'?n:0));
        view.lat=clamp(view.lat+(e.key==='ArrowUp'?n:e.key==='ArrowDown'?-n:0),-90,90);
      } else if (e.key==='+'||e.key==='=')zoomBy(1.35);
      else if(e.key==='-')zoomBy(1/1.35);
      else if(e.key==='Home')choose(nation);
      else if(e.key==='Enter')choose(hit(cx,cy));
      else return;
      e.preventDefault();schedule();
    });
    const observer=new ResizeObserver(resize);
    observer.observe(host);
    if (readingStrip) observer.observe(readingStrip);
    const title=host.parentElement.querySelector('.map-title');
    if (title) observer.observe(title);
    resize();
    return {
      focus,zoomBy,setLayer,
      reset:()=>focus(nation),
      clearSelection:()=>{cancelMove();clearHover();selected=nation;schedule();},
      getPlace:id=>places.get(String(id))||null,
      destroy:()=>{
        detailControl?.removeEventListener('change',changeDetails);
        detailControl?.removeEventListener('toggle',redrawDetails);
        detailControl?.removeEventListener('keydown',closeDetails);
        document.removeEventListener('pointerdown',dismissDetails);
        observer.disconnect();clearHover();cancelMove();clearTimeout(wheelTimer);cancelAnimationFrame(frame);hoverLabel.remove();canvas.remove();
      }
    };
  }
  window.createAtlasGlobe=createAtlasGlobe;
})();
