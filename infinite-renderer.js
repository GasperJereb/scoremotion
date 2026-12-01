'use strict';

function createInfiniteRenderer({ctx, getField: $, createCanvas, logo, positionAtTime}) {
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
 const num=id=>Number($(id).value);

 const reelFontFamily=ReelTypography.family;
 const reelTextFields={
  Composer:['composer','#332F29'],
  Title:['title','#2A2621'],
  Subtitle:['reelSubtitle','#6f6a62'],
  Performer:['reelPerformer','#6f6a62']
 };
 const introGroups=['Title','Composer','Subtitle','Brand','Performer'];
 function headlineText(k){return $('reelHeadline').checked&&(k==='Title'||k==='Subtitle')}
 function reelTextSpec(W,H,k,value){
  const headline=headlineText(k),caps=headline&&k==='Title';
  let byline=null;
  if(k==='Composer'&&$('reelHeadline').checked)return null;
  if(headline&&k==='Subtitle'){
   const composer=$('reelComposerOn').checked?$('composer').value.trim():'';
   const subtitle=$('reelSubtitleOn').checked?value.trim():'';
   const detail=composer&&subtitle?' · '+subtitle:subtitle;
   byline={composer,detail};
   value=composer+detail;
  }else if(!$('reel'+k+'On').checked)return null;
  value=String(value||'').trim();
  if(!value)return null;
  if(caps)value=value.toUpperCase();
  const weight=caps?'500 ':'',max=W*(headline ? .74 : .77);
  let size=H*clamp(num('reel'+k+'Size'),.5,headline&&k==='Subtitle'?1.8:15)/100;
  ctx.save();
  ctx.font=weight+size+'px '+reelFontFamily;
  const measured=ctx.measureText(value).width;
  if(measured>0){
   if(k==='Title'&&$('reelFitTitle').checked)size=Math.min(H*.075,size*max/measured);
   else if(measured>max)size*=max/measured;
  }
  ctx.restore();
  return {size,value,font:reelFontFamily,weight,height:size*1.12,byline};
 }
 function siteThroughout(){return $('reelSiteThroughout').checked&&!!$('reelSiteText').value.trim()}
 function reelSiteDuringPlayback(){return siteThroughout()||$('reelSiteOn').checked&&!!$('reelSiteText').value.trim()}
 function outroKeepsSite(){return siteThroughout()||reelSiteDuringPlayback()&&$('reelOutroExtra').value.trim()===$('reelSiteText').value.trim()}
 function reelBrandSpec(H,showSite,stacked=true){
  const logoH=$('reelLogoOn').checked?H*clamp(num('reelLogoSize'),.5,15)/100:0;
  const siteSize=showSite?H*clamp(num('reelSiteSize'),.5,siteThroughout()?1.6:15)/100:0;
  const siteH=siteSize*1.12,gap=logoH&&siteH?H*.006:0;
  const height=stacked?logoH+gap+siteH:Math.max(logoH,siteH);
  return {logoH,siteSize,siteH,gap,height};
 }
 function outroExtraText(){
  const text=$('reelOutroExtra').value.trim();
  return outroKeepsSite()&&text===$('reelSiteText').value.trim()?'':text;
 }
 function reelMetrics(W,H){
  const specs={};
  for(const [key,[field]] of Object.entries(reelTextFields)){
   specs[key]=reelTextSpec(W,H,key,$(field).value);
  }
  const header=['Composer','Title','Subtitle'].filter(key=>specs[key]);
  const lineGap=H*.008;
  const upper=H*clamp(num('reelUpperGap'),0,8)/100;
  const lower=H*clamp(num('reelLowerGap'),0,8)/100;
  const stacked=$('reelBrandRow').checked||siteThroughout();
  const brandH=reelBrandSpec(H,reelSiteDuringPlayback(),stacked).height;
  const performer=specs.Performer?.height||0;
  const headerHeight=header.reduce((sum,key)=>sum+specs[key].height,0);
  const top=header.length?headerHeight+lineGap*(header.length-1)+upper:0;
  const bottom=performer||brandH?lower+performer+brandH+(performer&&brandH?lineGap:0):0;
  return {specs,header,lineGap,upper,lower,brandH,performer,top,bottom};
 }

 function reelAdaptiveY(g,key){
  if(!g.adaptive&&!(g.annotationHeader&&g.metrics.header.includes(key)))return null;
  const m=g.metrics;
  let y=g.y-m.top-(g.annotationSpace||0);
  for(const header of m.header){
   const height=m.specs[header].height;
   if(header===key)return y+height/2;
   y+=height+m.lineGap;
  }
  const end=g.y+g.rows*g.band+(g.rows-1)*g.gap;
  if(key==='Performer'&&m.performer)return end+m.lower+m.performer/2;
  if(key==='Site'||key==='Logo')return end+m.lower+m.performer+(m.performer&&m.brandH?m.lineGap:0)+m.brandH/2;
  return null;
 }

 function reelBackground(g, target=ctx, offset=0){
  if(!$('branding').checked)return '#fff';
  if(!g.reel||!$('reelGradient').checked)return '#f5efe5';
  const gradient=target.createLinearGradient(0,-offset,0,g.H-offset);
  gradient.addColorStop(0,'#FAF7F0');
  gradient.addColorStop(.45,'#F5EFE5');
  gradient.addColorStop(1,'#F1E9DD');
  return gradient;
 }
 function smooth(value){
  const x=clamp(value,0,1);
  return x*x*(3-2*x);
 }

 function outroState(g){
  if(!g.reel||!g.run?.outro?.enabled||g.time<g.run.end)return null;
  const {move,fade}=g.run.outro,elapsed=g.time-g.run.end;
  const p=move?smooth(elapsed/move):1;
  return {p,score:fade?1-smooth(elapsed/fade):0,extra:smooth((p-.45)/.55)};
 }

 function outroLayout(g){
  const {W,H}=g,specs=[];
  // Keep the other closing elements in place as the performer credit fades out.
  for(const [k,[field]] of Object.entries(reelTextFields)){
   const spec=reelTextSpec(W,H,k,$(field).value);
   if(spec)specs.push([k,spec.height]);
  }
  const extra=outroExtraText(),extraIsSite=extra===$('reelSiteText').value.trim();
  if(extra&&!extraIsSite)specs.push(['Extra',H*.026]);
  const brandH=reelBrandSpec(H,outroKeepsSite()).height;
  if(brandH)specs.push(['Brand',brandH]);
  if(extra&&extraIsSite)specs.push(['Extra',H*.026]);
  const gap=H*.015,total=specs.reduce((sum,v)=>sum+v[1],0)+Math.max(0,specs.length-1)*gap;
  const scale=Math.min(1,H*.57/Math.max(1,total)),positions={};
  let y=H*.445-total*scale/2;
  for(const [k,h] of specs){positions[k]=y+h*scale/2;y+=(h+gap)*scale}
  return {positions,scale};
 }
 function outroY(g,k,y){
  const target=g.outroLayout?.positions[k];
  return target===undefined?y:y+(target-y)*g.outro.p;
 }
 function reelEffect(g,key){
  if(!g.reel||!g.run)return {alpha:1,rise:0};
  if(g.outro){
   if(key==='Score'||key==='Performer')return {alpha:g.outro.score,rise:0};
   return {alpha:key==='Rubric'?1-g.outro.p:1,rise:0};
  }
  const run=g.run;
  const length=Math.max(.001,(run.visualEnd??run.end)-run.start);
  const elapsed=clamp(g.time-run.start,0,length);
  let delay=0,fadeIn=0,fadeOut=0;
  if(key==='Score'){
   fadeIn=num('reelScoreIn');
   fadeOut=num('reelScoreOut');
  }else{
   if(!$('reelTextFade').checked)return {alpha:1,rise:0};
   const group=introGroups.includes(key)?key:'Brand';
   const musicLength=run.end-run.start;
   const lastDelay=Math.max(.001,...introGroups.map(name=>num('reel'+name+'Delay')));
   // Short excerpts speed up the whole sequence while preserving the gaps between entries.
   delay=num('reel'+group+'Delay')*Math.min(1,musicLength*.52/lastDelay);
   fadeIn=clamp(num('reel'+group+'In'),0,musicLength*.35);
   fadeOut=num('reel'+group+'Out');
  }
  fadeIn=clamp(fadeIn,0,length*.35);
  fadeOut=clamp(fadeOut,0,length*.4);
  const intro=elapsed<delay?0:fadeIn?smooth((elapsed-delay)/fadeIn):1;
  const outro=run.outro?.enabled?1:fadeOut?smooth((length-elapsed)/fadeOut):1;
  const rise=key!=='Score'&&$('reelSoftRise').checked?g.H*.006*(1-intro):0;
  return {alpha:Math.min(intro,outro),rise};
 }

 function reelText(g,key,value,color){
  const {W,H}=g,spec=reelTextSpec(W,H,key,value);
  if(!spec)return;
  const effect=reelEffect(g,spec.byline&&!spec.byline.detail?'Composer':key);
  const align=headlineText(key)?'center':$('reel'+key+'Align').value;
  const p=g.outro?.p||0;
  const scale=g.outro?1+(g.outroLayout.scale-1)*p:1;
  const x=align==='left'?W*.115:align==='right'?W*.885:W*.5;
  const y=reelAdaptiveY(g,key)??H*clamp(num('reel'+key+'Y'),0,100)/100;
  ctx.save();
  ctx.textAlign=align;
  ctx.textBaseline='middle';
  ctx.fillStyle=color;
  ctx.font=spec.weight+spec.size*scale+'px '+spec.font;
  const center=x+(W*.5-x)*p,baseline=outroY(g,key,y);
  const baseAlpha=ctx.globalAlpha;
  const paint=(text,at,fx)=>{
   if(fx.alpha<=0)return;
   ctx.globalAlpha=baseAlpha*fx.alpha;
   ctx.fillText(text,at,baseline+fx.rise);
  };
  if(spec.byline?.composer&&spec.byline.detail&&!g.outro){
   const composerEffect=reelEffect(g,'Composer');
   if(composerEffect.alpha!==effect.alpha||composerEffect.rise!==effect.rise){
    const width=ctx.measureText(spec.value).width,detailWidth=ctx.measureText(spec.byline.detail).width;
    ctx.textAlign='left';
    paint(spec.byline.composer,center-width/2,composerEffect);
    paint(spec.byline.detail,center+width/2-detailWidth,effect);
    ctx.restore();
    return;
   }
  }
  paint(spec.value,center,effect);
  ctx.restore();
 }

 function drawReelBrandStack(g){
  const {W,H}=g,persistent=siteThroughout(),showSite=reelSiteDuringPlayback();
  const {logoH,siteSize,siteH,gap}=reelBrandSpec(H,showSite);
  if(!logoH&&!showSite)return;
  const e=reelEffect(g,'Brand'),p=g.outro?.p||0,scale=g.outro?1+(g.outroLayout.scale-1)*p:1;
  const y=outroY(g,'Brand',reelAdaptiveY(g,'Site')??H*clamp(num('reelSiteY'),0,100)/100);
  const sitePresence=outroKeepsSite()?1:1-p;
  ctx.save();
  const alpha=ctx.globalAlpha;
  ctx.translate(0,e.rise);
  if(logoH&&logo.complete&&logo.naturalWidth){
   const h=logoH*scale,w=h*logo.naturalWidth/logo.naturalHeight;
   ctx.globalAlpha=alpha*e.alpha;
   ctx.drawImage(logo,(W-w)/2,y-(h+(siteH+gap)*scale*sitePresence)/2,w,h);
  }
  if(showSite){
   ctx.globalAlpha=alpha*e.alpha*sitePresence;
   ctx.font=Math.round(siteSize*scale)+'px '+reelFontFamily;
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle=persistent?'#2F6F58':'#00522c';
   ctx.fillText($('reelSiteText').value.trim(),W/2,y+(logoH?logoH+gap:0)*scale/2,W*.68);
  }
  ctx.restore();
 }
 let edgeCanvas=null;
 function scoreBackgroundLayer(w,band,y,g){
  if(!edgeCanvas)edgeCanvas=createCanvas();
  const canvasWidth=Math.max(1,Math.ceil(w)),canvasHeight=Math.max(1,Math.ceil(band));
  if(edgeCanvas.width!==canvasWidth)edgeCanvas.width=canvasWidth;
  if(edgeCanvas.height!==canvasHeight)edgeCanvas.height=canvasHeight;
  const layer=edgeCanvas.getContext('2d');
  layer.globalCompositeOperation='source-over';
  layer.clearRect(0,0,canvasWidth,canvasHeight);
  layer.fillStyle=reelBackground(g,layer,y);
  layer.fillRect(0,0,canvasWidth,canvasHeight);
  return edgeCanvas;
 }

 function edgeLayer(w,band,y,g,reverse){
  const canvas=scoreBackgroundLayer(w,band,y,g);
  const layer=canvas.getContext('2d');
  layer.globalCompositeOperation='destination-in';
  const mask=layer.createLinearGradient(0,0,canvas.width,0);
  mask.addColorStop(0,reverse?'transparent':'black');
  mask.addColorStop(1,reverse?'black':'transparent');
  layer.fillStyle=mask;
  layer.fillRect(0,0,canvas.width,canvas.height);
  layer.globalCompositeOperation='source-over';
  return canvas;
 }

 function scoreFocus(g,alpha){
  if(!g.reel||alpha<=0)return;
  const {W,head,y,band}=g;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,y,W,band);
  ctx.clip();

  if($('reelDim').checked){
   const opacity=(1-clamp(num('reelDimOpacity'),0,100)/100)*alpha;
   const transition=W*clamp(num('reelDimWidth'),0,25)/100;
   const start=Math.max(0,head-transition);
   if(opacity>0&&head>0){
    const layer=scoreBackgroundLayer(head,band,y,g);
    const layerContext=layer.getContext('2d');
    layerContext.globalCompositeOperation='destination-in';
    const mask=layerContext.createLinearGradient(0,0,layer.width,0);
    mask.addColorStop(0,'rgba(0,0,0,'+opacity+')');
    mask.addColorStop(clamp(start/head,0,.9999),'rgba(0,0,0,'+opacity+')');
    mask.addColorStop(1,'transparent');
    layerContext.fillStyle=mask;
    layerContext.fillRect(0,0,layer.width,layer.height);
    layerContext.globalCompositeOperation='source-over';
    ctx.drawImage(layer,0,y,head,band);
   }
  }

  if($('reelFocus').checked){
   const width=Math.max(1,W*clamp(num('reelFocusWidth'),0,25)/100/2+num('reelFocusBlur'));
   const opacity=clamp(num('reelFocusOpacity'),0,100)/100*alpha;
   const hex=$('reelFocusColor').value;
   if(opacity>0){
    const gradient=ctx.createLinearGradient(head-width,0,head+width,0);
    const rgb=[hex.slice(1,3),hex.slice(3,5),hex.slice(5,7)].map(channel=>parseInt(channel,16)).join(',');
    gradient.addColorStop(0,'rgba('+rgb+',0)');
    gradient.addColorStop(.5,'rgba('+rgb+','+opacity+')');
    gradient.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=gradient;
    ctx.fillRect(head-width,y,width*2,band);
   }
  }
  ctx.restore();
 }

 function shadeScoreSides(g){
  const {W,y,rows,band,gap}=g;
  const height=rows*band+(rows-1)*gap;
  const shade=ctx.createLinearGradient(0,0,W,0);
  for(const [x,opacity] of [[0,.56],[.12,.48],[.25,.28],[.37,.07],[.44,0],
                           [.56,0],[.63,.07],[.75,.28],[.88,.48],[1,.56]]){
   shade.addColorStop(x,'rgba(0,0,0,'+opacity+')');
  }
  const layer=scoreBackgroundLayer(W,height,y,g),mask=layer.getContext('2d');
  mask.globalCompositeOperation='destination-in';
  mask.fillStyle=shade;
  mask.fillRect(0,0,W,layer.height);
  mask.globalCompositeOperation='source-over';
  ctx.drawImage(layer,0,y,W,height);
 }

 function drawOutroExtra(g){
  if(!g.outro||!g.outroLayout.positions.Extra)return;
  const text=outroExtraText();
  if(!text)return;
  ctx.save();
  ctx.globalAlpha=g.outro.extra;
  let size=g.H*.023*g.outroLayout.scale;
  ctx.font=size+'px '+reelFontFamily;
  const measured=ctx.measureText(text).width;
  if(measured>g.W*.77){
   size*=g.W*.77/measured;
   ctx.font=size+'px '+reelFontFamily;
  }
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle='#00522c';
  ctx.fillText(text,g.W/2,g.outroLayout.positions.Extra);
  ctx.restore();
 }

 function drawReelBranding(g){
  const {W,H}=g;
  reelText(g,'Rubric',$('reelRubric').value,'#00522c');
  for(const key of ['Title','Subtitle','Composer','Performer']){
   const [field,color]=reelTextFields[key];
   reelText(g,key,$(field).value,color);
  }
  if($('reelBrandRow').checked||g.outro||siteThroughout()){
   drawReelBrandStack(g);
  }else{
   reelText(g,'Site',$('reelSiteText').value.trim(),'#00522c');
   if($('reelLogoOn').checked&&logo.complete&&logo.naturalWidth){
    const height=H*clamp(num('reelLogoSize'),.5,15)/100;
    const width=height*logo.naturalWidth/logo.naturalHeight;
    const align=$('reelLogoAlign').value;
    const x=align==='left'?W*.16:align==='right'?W*.84-width:W*.5-width/2;
    const y=reelAdaptiveY(g,'Logo')??H*num('reelLogoY')/100;
    const effect=reelEffect(g,'Brand');
    ctx.save();
    ctx.globalAlpha*=effect.alpha;
    ctx.drawImage(logo,x,y-height/2+effect.rise,width,height);
    ctx.restore();
   }
  }
  drawOutroExtra(g);
 }

 function drawLandscapeBranding({W,H,y,band}){
  ctx.textBaseline='alphabetic';
  ctx.fillStyle='#1b1a18';
  ctx.textAlign='center';
  ctx.font=Math.round(H*.045)+'px Georgia';
  ctx.fillText($('title').value,W/2,y*.55,W*.9);
  ctx.font=Math.round(H*.024)+'px Georgia';
  ctx.fillText($('composer').value,W/2,y+band+(H-y-band)*.36,W*.8);
  ctx.fillStyle='#00522c';
  ctx.font=Math.round(H*.016)+'px sans-serif';
  ctx.fillText('gasperjereb.com',W/2,H*.965);
  if(logo.complete&&logo.naturalWidth){
   const size=H*.055;
   ctx.drawImage(logo,W-size-24,H-size-18,size,size);
  }
 }

 function drawFrame(g,tiles,scoreIsPNG){
  const {W,H,band,scale,head,c,y}=g,branded=$('branding').checked;
  g.outro=outroState(g);
  if(g.outro)g.outroLayout=outroLayout(g);
  ctx.fillStyle=reelBackground(g);
  ctx.fillRect(0,0,W,H);

  const scoreFx=reelEffect(g,'Score');
  const centeredFocus=g.reel&&$('reelCenteredFocus').checked;
  const tintPlayed=g.reel&&!centeredFocus&&$('reelPlayedTint').checked;
  const fadeEdges=g.reel&&$('reelEdgeFade').checked;
  const edgeLeft=fadeEdges?clamp(num('reelEdgeLeft'),0,25)/100:0;
  const edgeRight=fadeEdges?clamp(num('reelEdgeRight'),0,25)/100:0;
  const symmetricEdge=(edgeLeft+edgeRight)/2;
  const scoreEdges=centeredFocus?{left:symmetricEdge,right:symmetricEdge}:{left:edgeLeft,right:edgeRight};
  ctx.save();
  ctx.globalAlpha=scoreFx.alpha;
  for(let i=0;i<g.rows;i++){
   const left=g.left+i*W/scale,rowY=y+i*(band+g.gap);
   if(!scoreIsPNG){
    ctx.fillStyle='#fff';
    ctx.fillRect(0,rowY,W,band);
   }
   if(tintPlayed&&i===0){
    ScoreTint.draw(ctx,g,tiles);
    continue;
   }
   ctx.save();
   ctx.beginPath();
   const start=Math.max(0,(c.l-left)*scale),end=Math.min(W,(c.r-left)*scale);
   ctx.rect(start,rowY,Math.max(0,end-start),band);
   ctx.clip();
   for(const [k,tile] of tiles)ctx.drawImage(tile,k*1024-left*scale,rowY);
   ctx.restore();
  }
  ctx.restore();

  if(centeredFocus)shadeScoreSides(g);
  else if(!tintPlayed)scoreFocus(g,scoreFx.alpha);
  if(fadeEdges){
   const left=W*scoreEdges.left,right=W*scoreEdges.right;
   for(let i=0;i<g.rows;i++){
    const rowY=y+i*(band+g.gap);
    for(const [x,width,reverse] of [[0,left,false],[W-right,right,true]]){
     if(width<=0)continue;
     const layer=edgeLayer(width,band,rowY,g,reverse);
     ctx.drawImage(layer,x,rowY,width,band);
    }
   }
  }
  if(branded){
   if(g.reel)drawReelBranding(g);
   else drawLandscapeBranding(g);
  }
  ScoreAnnotations.draw(ctx,g,positionAtTime,scoreFx.alpha,scoreEdges);

  if(!g.reel&&$('showHead').checked){
   ctx.save();
   ctx.globalAlpha=scoreFx.alpha;
   ctx.strokeStyle='#00522c';
   ctx.lineWidth=2;
   ctx.beginPath();
   ctx.moveTo(head,y);
   ctx.lineTo(head,y+band);
   ctx.stroke();
   ctx.restore();
  }

  if(g.run){
   const {start,end,visualEnd,fi,fo,fadeColor}=g.run;
   const elapsed=g.time-start,remain=(visualEnd??end)-g.time;
   const closingCard=g.reel&&$('reelOutro').checked&&branded;
   const fadeIn=fi?clamp(elapsed/fi,0,1):1;
   const fadeOut=!closingCard&&fo?clamp(remain/fo,0,1):1;
   const opacity=1-Math.min(fadeIn,fadeOut);
   if(opacity>0){
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.fillStyle=g.reel?reelBackground(g):fadeColor;
    ctx.fillRect(0,0,W,H);
    ctx.restore();
   }
  }
 }

 return {reelTextSpec,reelMetrics,drawFrame};
}
