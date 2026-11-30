'use strict';
importScripts('infinite-mp4.js', 'infinite-score-annotations.js?v=annotation-type-1','infinite-score-tint.js?v=played-note-color-1');
let cv,ctx,logo,viewport,points,scoreAnnotations,startX,endX,fields,trackDuration,exportRun,manual=0,following=true,scoreIsPNG=true;
const audio={currentTime:0},clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),$=k=>({value:String(fields[k]??''),checked:fields[k]===true}),num=k=>Number(fields[k]),duration=()=>trackDuration,animationRun=()=>exportRun;
function isReel(){return ['9:16','shorts'].includes($('format').value)}
function reelZoomId(){return $('reelMode').value==='tall'?'reelTallZoom':$('reelMode').value==='stacked'?'reelStackZoom':'reelZoom'}
function crop(){if(!viewport)return null;const w=viewport.width,h=viewport.height,l=clamp(num('left'),0,99.9)*w/100,r=clamp(num('right'),.1,100)*w/100,t=clamp(num('top'),0,99)*h/100,b=clamp(num('bottom'),1,100)*h/100;return r>l&&b>t?{l,r,t,b,w:r-l,h:b-t}:null}
function position(t){const d=duration();if(!d)return manual;const a=[{t:0,x:startX},...points.filter(p=>p.t>0&&p.t<d),{t:d,x:endX}];if(t<=0)return a[0].x;for(let i=1;i<a.length;i++)if(t<=a[i].t)return a[i-1].x+(a[i].x-a[i-1].x)*(t-a[i-1].t)/(a[i].t-a[i-1].t);return endX}
function geometry(atTime){const base=crop();if(!base)return null;const W=cv.width,H=cv.height,reel=isReel(),mode=reel?$('reelMode').value:'single',rows=mode==='stacked'?clamp(Math.round(num('reelRows')),2,3):1,gap=rows>1?H*clamp(num('reelGap'),0,8)/100:0;let c=base;if(reel&&$('reelOwnCrop').checked){const l=viewport.width*clamp(num('reelLeft'),0,99.9)/100,r=viewport.width*clamp(num('reelRight'),.1,100)/100,t=viewport.height*clamp(num('reelTop'),0,99)/100,b=viewport.height*clamp(num('reelBottom'),1,100)/100;if(r>l&&b>t)c={l,r,t,b,w:r-l,h:b-t}}const desiredBand=reel?Math.min(H*clamp(num(reelZoomId()),8,80)/100,(H*.94-gap*(rows-1))/rows):H*clamp(num('zoom'),15,90)/100,adaptive=reel&&$('reelAdaptive').checked&&$('branding').checked&&mode==='single',metrics=adaptive?reelMetrics(W,H):null,band=adaptive?Math.min(desiredBand,Math.max(H*.06,H*.75-H*.14-metrics.top-metrics.bottom)):desiredBand,scale=band/c.h,head=W*clamp(num(reel?'reelHead':'head'),5,90)/100,x=Number.isFinite(atTime)?position(atTime):following?position(audio.currentTime):manual,total=rows*band+(rows-1)*gap,center=reel?H*clamp(num('reelY'),10,90)/100:H/2,y=adaptive?clamp(center-total/2,H*.14+metrics.top,Math.max(H*.14+metrics.top,H*.75-metrics.bottom-total)):clamp(center-total/2,0,H-total);const g={c,base,W,H,band,scale,head,x,y,rows,gap,reel,adaptive,metrics};
const cueLayout=reel&&scoreAnnotations.length?ScoreAnnotations.reserve(g,ctx,$,reelTextSpec,metrics||($('branding').checked?reelMetrics(W,H):null),scoreAnnotations,exportRun):g;
cueLayout.left=base.l+x*base.w-head/cueLayout.scale;
return cueLayout}
function headlineText(k){return $('reelHeadline').checked&&(k==='Title'||k==='Subtitle')}
function reelTextSpec(W,H,k,value,font){
 const headline=headlineText(k),bold=headline&&k==='Title';
 if(k==='Composer'&&$('reelHeadline').checked)return null;
 if(headline&&k==='Subtitle'){
  const composer=$('reelComposerOn').checked?$('composer').value.trim():'';
  const subtitle=$('reelSubtitleOn').checked?value.trim():'';
  value=[composer,subtitle].filter(Boolean).join(' · ');
 }else if(!$('reel'+k+'On').checked)return null;
 value=String(value||'').trim();
 if(!value)return null;
 if(bold){value=value.toUpperCase();font='Arial, sans-serif'}
 const weight=bold?'800 ':'',max=W*(headline ? .74 : .77);
 let size=H*clamp(num('reel'+k+'Size'),.5,headline&&k==='Subtitle'?1.8:15)/100;
 ctx.save();
 ctx.font=weight+size+'px '+font;
 const measured=ctx.measureText(value).width;
 if(measured>0){
  if(k==='Title'&&$('reelFitTitle').checked)size=Math.min(H*.075,size*max/measured);
  else if(measured>max)size*=max/measured;
 }
 ctx.restore();
 return {size,value,font,weight,height:size*1.12};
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
function reelMetrics(W,H){const specs={};for(const [k,v,f] of [['Composer',$('composer').value,'Georgia'],['Title',$('title').value,'Georgia'],['Subtitle',$('reelSubtitle').value,'Inter, sans-serif'],['Performer',$('reelPerformer').value,'sans-serif']])specs[k]=reelTextSpec(W,H,k,v,f);const header=['Composer','Title','Subtitle'].filter(k=>specs[k]),lineGap=H*.008,upper=H*clamp(num('reelUpperGap'),0,8)/100,lower=H*clamp(num('reelLowerGap'),0,8)/100,brandH=reelBrandSpec(H,reelSiteDuringPlayback(),$('reelBrandRow').checked||siteThroughout()).height,performer=specs.Performer?.height||0,top=header.length?header.reduce((s,k)=>s+specs[k].height,0)+lineGap*(header.length-1)+upper:0,bottom=(performer||brandH)?lower+performer+brandH+(performer&&brandH?lineGap:0):0;return {specs,header,lineGap,upper,lower,brandH,performer,top,bottom}}
function reelAdaptiveY(g,k){if(!g.adaptive&&!(g.annotationHeader&&g.metrics.header.includes(k)))return null;const m=g.metrics;let y=g.y-m.top-(g.annotationSpace||0);for(const key of m.header){const h=m.specs[key].height;if(key===k)return y+h/2;y+=h+m.lineGap}const end=g.y+g.rows*g.band+(g.rows-1)*g.gap;if(k==='Performer'&&m.performer)return end+m.lower+m.performer/2;if(k==='Site'||k==='Logo')return end+m.lower+m.performer+(m.performer&&m.brandH?m.lineGap:0)+m.brandH/2;return null}
function reelBackground(g){if(g.reel&&$('branding').checked&&$('reelGradient').checked){const grad=ctx.createLinearGradient(0,0,0,g.H);grad.addColorStop(0,'#FAF7F0');grad.addColorStop(.45,'#F5EFE5');grad.addColorStop(1,'#F1E9DD');return grad}return $('branding').checked?'#f5efe5':'#fff'}
function outroState(g){if(!g.reel||!animationRun()||!animationRun().outro?.enabled)return null;const r=animationRun(),o=r.outro,now=g.time??audio.currentTime;if(now<r.end)return null;const t=now-r.end,smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},p=o.move?smooth(t/o.move):1;return {p,score:o.fade?1-smooth(t/o.fade):0,extra:smooth((p-.45)/.55)}}
function outroLayout(g){
 const {W,H}=g,specs=[];
 for(const [k,v,f] of [['Composer',$('composer').value,'Georgia'],['Title',$('title').value,'Georgia'],['Subtitle',$('reelSubtitle').value,'Inter, sans-serif'],['Performer',$('reelPerformer').value,'sans-serif']]){
  const spec=reelTextSpec(W,H,k,v,f);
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
function outroY(g,k,y){const o=g.outro;if(!o)return y;const target=g.outroLayout.positions[['Logo','Site','Brand'].includes(k)?'Brand':k];return target===undefined?y:y+(target-y)*o.p}
function reelEffect(g,k){if(!g.reel||!animationRun())return {alpha:1,rise:0};if(g.outro){if(k==='Score')return {alpha:g.outro.score,rise:0};return {alpha:k==='Rubric'?1-g.outro.p:1,rise:0}}const r=animationRun(),time=g.time??audio.currentTime,len=Math.max(.001,(r.visualEnd??r.end)-r.start),t=clamp(time-r.start,0,len),remain=len-t;let delay=0,fi=0,fo=0;if(k==='Score'){fi=num('reelScoreIn');fo=num('reelScoreOut')}else{if(!$('reelTextFade').checked)return {alpha:1,rise:0};const key=['Composer','Title','Subtitle'].includes(k)?k:'Brand';delay=num('reel'+key+'Delay');fi=num('reel'+key+'In');fo=num('reel'+key+'Out')}delay=clamp(delay,0,len*.25);fi=clamp(fi,0,len*.35);fo=clamp(fo,0,len*.4);const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},intro=t<delay?0:fi?smooth((t-delay)/fi):1,outro=r.outro?.enabled?1:fo?smooth(remain/fo):1;return {alpha:Math.min(intro,outro),rise:k!=='Score'&&$('reelSoftRise').checked?g.H*.006*(1-intro):0}}
function reelText(g,k,value,font,color){const {W,H}=g,s=reelTextSpec(W,H,k,value,font);if(!s)return;const e=reelEffect(g,k);ctx.save();ctx.globalAlpha*=e.alpha;ctx.translate(0,e.rise);const a=headlineText(k)?'center':$('reel'+k+'Align').value;ctx.textAlign=a;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.font=s.weight+(s.size*(g.outro?1+(g.outroLayout.scale-1)*g.outro.p:1))+'px '+s.font;const x=a==='left'?W*.115:a==='right'?W*.885:W*.5,yy=reelAdaptiveY(g,k)??H*clamp(num('reel'+k+'Y'),0,100)/100;ctx.fillText(s.value,x+(W*.5-x)*(g.outro?.p||0),outroY(g,k,yy));ctx.restore()}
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
  ctx.globalAlpha=alpha*(persistent?1:e.alpha*sitePresence);
  ctx.font=Math.round(siteSize*scale)+'px Inter, sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle=persistent?'#2F6F58':'#00522c';
  ctx.fillText($('reelSiteText').value.trim(),W/2,y+(logoH?logoH+gap:0)*scale/2,W*.68);
 }
 ctx.restore();
}
function scoreFocus(g,alpha){if(!g.reel||alpha<=0)return;const {W,H,head,y,band}=g;ctx.save();ctx.beginPath();ctx.rect(0,y,W,band);ctx.clip();if($('reelDim').checked){const a=(1-clamp(num('reelDimOpacity'),0,100)/100)*alpha,transition=W*clamp(num('reelDimWidth'),0,25)/100,l=Math.max(0,head-transition);if(a>0&&head>0){const layer=edgeLayer(head,band,y,g,false);const x=layer.getContext('2d');x.globalCompositeOperation='source-over';x.clearRect(0,0,layer.width,layer.height);if($('branding').checked&&$('reelGradient').checked){const bg=x.createLinearGradient(0,-y,0,H-y);bg.addColorStop(0,'#FAF7F0');bg.addColorStop(.45,'#F5EFE5');bg.addColorStop(1,'#F1E9DD');x.fillStyle=bg}else x.fillStyle=$('branding').checked?'#f5efe5':'#fff';x.fillRect(0,0,layer.width,layer.height);x.globalCompositeOperation='destination-in';const mask=x.createLinearGradient(0,0,layer.width,0);mask.addColorStop(0,'rgba(0,0,0,'+a+')');mask.addColorStop(clamp(l/head,0,.9999),'rgba(0,0,0,'+a+')');mask.addColorStop(1,'transparent');x.fillStyle=mask;x.fillRect(0,0,layer.width,layer.height);x.globalCompositeOperation='source-over';ctx.drawImage(layer,0,y,head,band)}}if($('reelFocus').checked){const width=Math.max(1,W*clamp(num('reelFocusWidth'),0,25)/100/2+num('reelFocusBlur')),a=clamp(num('reelFocusOpacity'),0,100)/100*alpha,hex=$('reelFocusColor').value;if(a>0){const grad=ctx.createLinearGradient(head-width,0,head+width,0),rgb=[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)].join(',');grad.addColorStop(0,'rgba('+rgb+',0)');grad.addColorStop(.5,'rgba('+rgb+','+a+')');grad.addColorStop(1,'rgba('+rgb+',0)');ctx.fillStyle=grad;ctx.fillRect(head-width,y,width*2,band)}}ctx.restore()}
function drawOutroExtra(g){if(!g.outro||!g.outroLayout.positions.Extra)return;const text=outroExtraText();if(!text)return;ctx.save();ctx.globalAlpha=g.outro.extra;let size=g.H*.023*g.outroLayout.scale;ctx.font=size+'px Inter, sans-serif';const w=ctx.measureText(text).width;if(w>g.W*.77){size*=g.W*.77/w;ctx.font=size+'px Inter, sans-serif'}ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#00522c';ctx.fillText(text,g.W/2,g.outroLayout.positions.Extra);ctx.restore()}
function frame(g,tiles){const {W,H,band,scale,head,c,y}=g,br=$('branding').checked;g.outro=outroState(g);if(g.outro)g.outroLayout=outroLayout(g);ctx.fillStyle=reelBackground(g);ctx.fillRect(0,0,W,H);const scoreFx=reelEffect(g,'Score'),tintPlayed=g.reel&&$('reelPlayedTint').checked,fadeEdges=g.reel&&$('reelEdgeFade').checked,scoreEdges=fadeEdges?{left:clamp(num('reelEdgeLeft'),0,25)/100,right:clamp(num('reelEdgeRight'),0,25)/100}:{left:0,right:0};ctx.save();ctx.globalAlpha=scoreFx.alpha;for(let i=0;i<g.rows;i++){const left=g.left+i*W/scale,yy=y+i*(band+g.gap);if(!scoreIsPNG){ctx.fillStyle='#fff';ctx.fillRect(0,yy,W,band)}if(tintPlayed&&i===0){ScoreTint.draw(ctx,g,tiles);continue}ctx.save();ctx.beginPath();const l=Math.max(0,(c.l-left)*scale),r=Math.min(W,(c.r-left)*scale);ctx.rect(l,yy,Math.max(0,r-l),band);ctx.clip();for(const [k,t] of tiles)ctx.drawImage(t,k*1024-left*scale,yy);ctx.restore()}ctx.restore();if(!tintPlayed)scoreFocus(g,scoreFx.alpha);if(fadeEdges){for(let i=0;i<g.rows;i++){const yy=y+i*(band+g.gap),l=W*scoreEdges.left,r=W*scoreEdges.right;for(const [x,w,reverse] of [[0,l,false],[W-r,r,true]]){if(w<=0)continue;ctx.save();const layer=edgeLayer(w,band,yy,g,reverse);ctx.drawImage(layer,x,yy,w,band);ctx.restore()}}}if(br&&g.reel){reelText(g,'Rubric',$('reelRubric').value,'sans-serif','#00522c');reelText(g,'Title',$('title').value.trim(),'Georgia','#2A2621');reelText(g,'Subtitle',$('reelSubtitle').value,'Inter, sans-serif','#6f6a62');reelText(g,'Composer',$('composer').value,'Georgia','#332F29');reelText(g,'Performer',$('reelPerformer').value,'sans-serif','#6f6a62');if($('reelBrandRow').checked||g.outro||siteThroughout()){drawReelBrandStack(g)}else{reelText(g,'Site',$('reelSiteText').value.trim(),'sans-serif','#00522c');if($('reelLogoOn').checked&&logo.complete&&logo.naturalWidth){const h=H*clamp(num('reelLogoSize'),.5,15)/100,w=h*logo.naturalWidth/logo.naturalHeight,a=$('reelLogoAlign').value,x=a==='left'?W*.16:a==='right'?W*.84-w:W*.5-w/2;const e=reelEffect(g,'Brand');ctx.save();ctx.globalAlpha*=e.alpha;ctx.drawImage(logo,x,(reelAdaptiveY(g,'Logo')??H*num('reelLogoY')/100)-h/2+e.rise,w,h);ctx.restore()}}drawOutroExtra(g)}else if(br){ctx.textBaseline='alphabetic';ctx.fillStyle='#1b1a18';ctx.textAlign='center';ctx.font=Math.round(H*.045)+'px Georgia';ctx.fillText($('title').value,W/2,y*.55,W*.9);ctx.font=Math.round(H*.024)+'px Georgia';ctx.fillText($('composer').value,W/2,y+band+(H-y-band)*.36,W*.8);ctx.fillStyle='#00522c';ctx.font=Math.round(H*.016)+'px sans-serif';ctx.fillText('gasperjereb.com',W/2,H*.965);if(logo.complete&&logo.naturalWidth){const s=H*.055;ctx.drawImage(logo,W-s-24,H-s-18,s,s)}}ScoreAnnotations.draw(ctx,g,position,scoreFx.alpha,scoreEdges);if(!tintPlayed&&$('showHead').checked){ctx.save();ctx.globalAlpha=scoreFx.alpha*(g.reel ? .45 : 1);ctx.strokeStyle='#00522c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(head,y);ctx.lineTo(head,y+band);ctx.stroke();ctx.restore()}if(animationRun()){const r=animationRun(),t=(g.time??audio.currentTime)-r.start,remain=(r.visualEnd??r.end)-(g.time??audio.currentTime),opacity=1-Math.min(1,r.fi?clamp(t/r.fi,0,1):1,(g.reel&&$('reelOutro').checked&&br)?1:r.fo?clamp(remain/r.fo,0,1):1);if(opacity>0){ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=g.reel?reelBackground(g):r.fadeColor;ctx.fillRect(0,0,W,H);ctx.restore()}}}
let edgeCanvas=null;function edgeLayer(w,band,yy,g,reverse){if(!edgeCanvas)edgeCanvas=new OffscreenCanvas(1,1);const c=edgeCanvas,cw=Math.max(1,Math.ceil(w)),ch=Math.max(1,Math.ceil(band));if(c.width!==cw)c.width=cw;if(c.height!==ch)c.height=ch;const x=c.getContext('2d');x.globalCompositeOperation='source-over';x.clearRect(0,0,cw,ch);if(g.reel&&$('branding').checked&&$('reelGradient').checked){const bg=x.createLinearGradient(0,-yy,0,g.H-yy);bg.addColorStop(0,'#FAF7F0');bg.addColorStop(.45,'#F5EFE5');bg.addColorStop(1,'#F1E9DD');x.fillStyle=bg}else x.fillStyle=$('branding').checked?'#f5efe5':'#fff';x.fillRect(0,0,cw,ch);x.globalCompositeOperation='destination-in';const a=x.createLinearGradient(0,0,cw,0);a.addColorStop(0,reverse?'transparent':'black');a.addColorStop(1,reverse?'black':'transparent');x.fillStyle=a;x.fillRect(0,0,cw,ch);x.globalCompositeOperation='source-over';return c}
self.onmessage=async e=>{const j=e.data;let ve,ae,score,logoBitmap;try{fields=j.fields;points=j.points;scoreAnnotations=j.scoreAnnotations||[];startX=j.startX;endX=j.endX;trackDuration=j.duration;exportRun=j.run;cv=new OffscreenCanvas(j.width,j.height);ctx=cv.getContext('2d',{alpha:false});score=await createImageBitmap(j.score);viewport={width:score.width,height:score.height};if(j.logo){logoBitmap=await createImageBitmap(j.logo);logo=logoBitmap;Object.defineProperties(logo,{complete:{value:true},naturalWidth:{value:logo.width},naturalHeight:{value:logo.height}})}else logo={complete:false,naturalWidth:0};let err;const {fps,frames,sr,total,musicTotal,afi,afo}=j,mux=new Mp4Writer({width:j.width,height:j.height,fps,codec:'avc',audio:{sampleRate:sr,channels:2}});ae=new AudioEncoder({output:(c,m)=>mux.addAudio(c,m),error:e=>err=e});ae.configure(j.config.audio);const channels=j.channels.map(x=>new Float32Array(x));for(let pos=0;pos<total;pos+=1024){if(err)throw err;const n=Math.min(1024,total-pos),data=new Float32Array(n*2);for(let i=0;i<n;i++){const t=(pos+i)/sr,a=Math.min(1,afi?clamp(t/afi,0,1):1,afo?clamp((musicTotal-pos-i)/sr/afo,0,1):1);for(let c=0;c<2;c++)data[c*n+i]=pos+i<musicTotal?(channels[c][pos+i]||0)*a:0}const ad=new AudioData({format:'f32-planar',sampleRate:sr,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(pos*1e6/sr),data});try{ae.encode(ad)}finally{ad.close()}if(ae.encodeQueueSize>24)await ae.flush()}await ae.flush();if(err)throw err;mux.setAudioTrim(0,total);ae.close();ae=null;
ve=new VideoEncoder({output:(c,m)=>mux.addVideo(c,m),error:e=>err=e});ve.configure(j.config.video);const cache=new Map();for(let i=0;i<frames;i++){if(err)throw err;const t=exportRun.start+i/fps,g=geometry(Math.min(t,exportRun.end));g.time=t;g.annotationInk=j.scoreInk;const tiles=[],lo=Math.max(g.c.l,g.left)*g.scale,hi=Math.min(g.c.r,g.left+g.rows*g.W/g.scale)*g.scale;for(let k=Math.floor(lo/1024);k<=Math.floor(hi/1024)&&hi>lo;k++){const key=[g.scale,g.c.t,k].join('|');let tile=cache.get(key);if(!tile){tile=new OffscreenCanvas(1024,Math.ceil(g.band));const x=tile.getContext('2d'),left=Math.max(0,k*1024/g.scale),right=Math.min(score.width,(k+1)*1024/g.scale),top=g.c.t,bottom=Math.min(score.height,top+tile.height/g.scale);if(right>left&&bottom>top)x.drawImage(score,left,top,right-left,bottom-top,left*g.scale-k*1024,0,(right-left)*g.scale,(bottom-top)*g.scale);cache.set(key,tile);if(cache.size>16)cache.delete(cache.keys().next().value)}tiles.push([k,tile])}frame(g,tiles);const ts=Math.round(i*1e6/fps),vf=new VideoFrame(cv,{timestamp:ts,duration:Math.round((i+1)*1e6/fps)-ts});try{ve.encode(vf,{keyFrame:i%(fps*2)===0})}finally{vf.close()}if(ve.encodeQueueSize>8)await ve.flush();if(i%15===0)self.postMessage({progress:(i+1)/frames,frame:i+1})}await ve.flush();if(err)throw err;if(mux.v.length!==frames||!mux.avcC||!mux.a.length)throw Error('Incomplete encoded media');self.postMessage({blob:mux.finalize()})}catch(e){self.postMessage({error:e.message||String(e)})}finally{try{ve?.close()}catch(_){}try{ae?.close()}catch(_){}score?.close();logoBitmap?.close()}};
