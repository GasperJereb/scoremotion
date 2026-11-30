'use strict';
(()=>{const $=id=>document.getElementById(id),cv=$('canvas'),ctx=cv.getContext('2d',{alpha:false}),audio=$('audio'),status=$('status'),logo=new Image();logo.src='brand/scoremotion.svg';let pdfFile=null,soundFile=null,projectHandle=null,projectSaved=null,projectBusy=false,mediaRevision=0;let doc,page,viewport,scoreIsPNG=false,points=[],manual=0,startX=0,endX=1,following=true,gen=0,rendering=false,queued=false,exporting=false,recorder=null,ac=null,source=null,dest=null,blobURL=null;const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),num=id=>Number($(id).value),duration=()=>Number.isFinite(audio.duration)?audio.duration:0;
const reelDefaults={"reelMode":"single","reelZoom":"28","reelTallZoom":"48","reelStackZoom":"18","reelY":"47","reelRows":"2","reelGap":"2","reelLeft":"0","reelRight":"100","reelTop":"0","reelBottom":"100","reelOwnCrop":false,"reelHead":"22","reelSubtitle":"","reelPerformer":"","reelRubric":"","reelTitleOn":true,"reelSubtitleOn":true,"reelComposerOn":true,"reelPerformerOn":true,"reelLogoOn":true,"reelSiteOn":true,"reelSiteThroughout":false,"reelRubricOn":false,"reelTitleY":"23","reelSubtitleY":"29","reelComposerY":"17","reelPerformerY":"64","reelSiteY":"70","reelLogoY":"70","reelRubricY":"17","reelTitleSize":"5.6","reelSubtitleSize":"2.7","reelComposerSize":"3.2","reelPerformerSize":"2.2","reelSiteSize":"2.3","reelLogoSize":"5","reelRubricSize":"1.5","reelTitleAlign":"center","reelSubtitleAlign":"center","reelComposerAlign":"center","reelPerformerAlign":"center","reelSiteAlign":"center","reelLogoAlign":"center","reelRubricAlign":"center","reelBrandRow":true,"reelSiteText":"gasperjereb.com","reelAdaptive":true,"reelFitTitle":true,"reelHeadline":false,"reelUpperGap":"2","reelLowerGap":"2","reelVideoFadeIn":"0.5","reelVideoFadeOut":"1.2","reelAudioFadeIn":"0.3","reelAudioFadeOut":"1.5","reelGradient":true,"reelEdgeFade":true,"reelEdgeLeft":"5","reelEdgeRight":"5","reelTextFade":true,"reelSoftRise":true,"reelScoreIn":"0.2","reelScoreOut":"0.8","reelComposerDelay":"0.15","reelComposerIn":"0.4","reelComposerOut":"0.9","reelTitleDelay":"0.3","reelTitleIn":"0.65","reelTitleOut":"1","reelSubtitleDelay":"0.5","reelSubtitleIn":"0.6","reelSubtitleOut":"1.2","reelBrandDelay":"0.9","reelBrandIn":"0.6","reelBrandOut":"0.6","reelPlayedTint":false,"reelDim":true,"reelDimOpacity":"45","reelDimWidth":"6","reelFocus":true,"reelFocusOpacity":"14","reelFocusWidth":"4","reelFocusBlur":"20","reelFocusColor":"#2f6f58","reelOutro":true,"reelOutroStart":"1.8","reelOutroMove":"0.9","reelOutroHold":"2.5","reelOutroExtra":"gasperjereb.com"};
const exportDefaults={...reelDefaults,fps:'60',quality:'standard',container:'mp4',safeZones:false,clipEnabled:false,clipStart:'0',clipEnd:'',fadeIn:'0',fadeOut:'0'};
const historyFields=['left','right','top','bottom','zoom','head','title','composer','format','branding','showHead',...Object.keys(exportDefaults)];
const presets={'16:9':[1920,1080],'9:16':[1080,1920],shorts:[1080,1920],'4k':[3840,2160],'4:5':[1080,1350],'1:1':[1080,1080]};
let exportRun=null,exportGain=null,scoreAnnotations=[];
function isReel(){return ['9:16','shorts'].includes($('format').value)}
function reelZoomId(){return $('reelMode').value==='tall'?'reelTallZoom':$('reelMode').value==='stacked'?'reelStackZoom':'reelZoom'}
function updateReelUI(){const on=isReel(),mode=$('reelMode').value;$('reelPanel').hidden=$('scoreAnnotationsPanel').hidden=!on;$('scoreAnnotationControls').disabled=exporting;$('reelFades').hidden=!on;$('normalFades').hidden=on;$('reelSingleSize').hidden=mode!=='single';$('reelTallSize').hidden=mode!=='tall';$('reelStackSize').hidden=$('reelStackSettings').hidden=$('reelStackNote').hidden=mode!=='stacked';$('zoom').closest('label').hidden=on;$('head').closest('label').hidden=on;for(const k of Object.keys(reelDefaults))$(k).disabled=exporting;const tint=on&&$('reelPlayedTint').checked;for(const key of ['showHead','reelDim','reelDimOpacity','reelDimWidth','reelFocus','reelFocusOpacity','reelFocusWidth','reelFocusBlur','reelFocusColor'])$(key).disabled=exporting||tint; $('reelCopyCrop').disabled=exporting;$('reelStandard').disabled=exporting;}
function resizeVideo(){const [w,h]=presets[$('format').value]||presets['16:9'];cv.width=w;cv.height=h;updateExportUI();updateReelUI()}
function clipBounds(){const d=duration(),enabled=$('clipEnabled').checked;return {start:enabled?num('clipStart'):0,end:enabled&&$('clipEnd').value!==''?num('clipEnd'):d}}
function updateExportUI(){const [w,h]=presets[$('format').value]||presets['16:9'],vertical=w<h,short=$('format').value==='9:16'||$('format').value==='shorts';$('safeOverlay').hidden=!$('safeZones').checked||exporting; $('safeOverlay').querySelector('.safe-rect').style.inset=short?'14% 16% 25% 7%':vertical?'8% 8% 12% 8%':'5% 5% 5% 5%';const {start,end}=clipBounds();$('clipInfo').textContent=duration()?(end>start&&start>=0&&end<=duration()+.001?'Duration: '+(end-start).toFixed(2)+' s':'Invalid time selection'):'Load audio to select a range';for(const k of ['clipStart','clipEnd','clipStartNow','clipEndNow'])$(k).disabled=exporting||!$('clipEnabled').checked;$('exportInfo').textContent=w+' × '+h+' · '+$('fps').value+' fps target · '+(videoBitrate()/1000000)+' Mbps video target · 320 kbps audio target · safe guides are never exported';request()}
function videoBitrate(){const four=$('format').value==='4k',fast=$('fps').value==='60',max=$('quality').value==='max';return (four?(fast?(max?68:53):(max?45:35)):(fast?(max?24:16):(max?18:12)))*1000000}

let undoStack=[],redoStack=[],lastState=null,historyBusy=false,historyTimer=0;
function snapshot(){return {fields:Object.fromEntries(historyFields.map(k=>[k,$(k).type==='checkbox'?$(k).checked:$(k).value])),points:points.map(p=>({...p})),annotations:scoreAnnotations.map(cue=>({...cue})),startX,endX}}
function historyButtons(){$('undo').disabled=!undoStack.length||exporting;$('redo').disabled=!redoStack.length||exporting}
function record(){if(historyBusy)return;const now=snapshot();if(lastState&&JSON.stringify(now)!==JSON.stringify(lastState)){undoStack.push(lastState);if(undoStack.length>100)undoStack.shift();redoStack=[]}lastState=now;historyButtons();projectUI()}
function flush(){clearTimeout(historyTimer);historyTimer=0;record()}
function resetHistory(){clearTimeout(historyTimer);historyTimer=0;undoStack=[];redoStack=[];lastState=snapshot();historyButtons()}
function restore(s){historyBusy=true;audio.pause();const old=crop(),g=geometry(),abs=old&&g?old.l+g.x*old.w:null;for(const k of historyFields){if($(k).type==='checkbox')$(k).checked=s.fields[k];else $(k).value=s.fields[k]}points=s.points.map(p=>({...p}));scoreAnnotations=s.annotations.map(cue=>({...cue}));drawAnnotationControls();startX=s.startX;endX=s.endX;resizeVideo();const now=crop();if(now&&abs!==null)manual=clamp((abs-now.l)/now.w,0,1);following=false;updateEnds();drawMarks();$('position').value=Math.round(manual*100000);$('positionLabel').value=(manual*100).toFixed(3)+'%';lastState=snapshot();historyBusy=false;invalidate();historyButtons();projectUI()}
function historyStep(redo){if(exporting)return;flush();const from=redo?redoStack:undoStack,to=redo?undoStack:redoStack;if(!from.length)return;to.push(snapshot());restore(from.pop());status.textContent=redo?'Change redone.':'Change undone.'}
$('undo').onclick=()=>historyStep(false);$('redo').onclick=()=>historyStep(true);
function crop(){if(!viewport)return null;const w=viewport.width,h=viewport.height,l=clamp(num('left'),0,99.9)*w/100,r=clamp(num('right'),.1,100)*w/100,t=clamp(num('top'),0,99)*h/100,b=clamp(num('bottom'),1,100)*h/100;return r>l&&b>t?{l,r,t,b,w:r-l,h:b-t}:null}
function position(t){const d=duration();if(!d)return manual;const a=[{t:0,x:startX},...points.filter(p=>p.t>0&&p.t<d),{t:d,x:endX}];if(t<=0)return a[0].x;for(let i=1;i<a.length;i++)if(t<=a[i].t)return a[i-1].x+(a[i].x-a[i-1].x)*(t-a[i-1].t)/(a[i].t-a[i-1].t);return endX}
function geometry(atTime){const base=crop();if(!base)return null;const W=cv.width,H=cv.height,reel=isReel(),mode=reel?$('reelMode').value:'single',rows=mode==='stacked'?clamp(Math.round(num('reelRows')),2,3):1,gap=rows>1?H*clamp(num('reelGap'),0,8)/100:0;let c=base;if(reel&&$('reelOwnCrop').checked){const l=viewport.width*clamp(num('reelLeft'),0,99.9)/100,r=viewport.width*clamp(num('reelRight'),.1,100)/100,t=viewport.height*clamp(num('reelTop'),0,99)/100,b=viewport.height*clamp(num('reelBottom'),1,100)/100;if(r>l&&b>t)c={l,r,t,b,w:r-l,h:b-t}}const desiredBand=reel?Math.min(H*clamp(num(reelZoomId()),8,80)/100,(H*.94-gap*(rows-1))/rows):H*clamp(num('zoom'),15,90)/100,adaptive=reel&&$('reelAdaptive').checked&&$('branding').checked&&mode==='single',metrics=adaptive?reelMetrics(W,H):null,band=adaptive?Math.min(desiredBand,Math.max(H*.06,H*.75-H*.14-metrics.top-metrics.bottom)):desiredBand,scale=band/c.h,head=W*clamp(num(reel?'reelHead':'head'),5,90)/100,x=Number.isFinite(atTime)?position(atTime):following?position(audio.currentTime):manual,total=rows*band+(rows-1)*gap,center=reel?H*clamp(num('reelY'),10,90)/100:H/2,y=adaptive?clamp(center-total/2,H*.14+metrics.top,Math.max(H*.14+metrics.top,H*.75-metrics.bottom-total)):clamp(center-total/2,0,H-total);const g={c,base,W,H,band,scale,head,x,y,rows,gap,reel,adaptive,metrics};
const cueLayout=reel&&scoreAnnotations.length?ScoreAnnotations.reserve(g,ctx,$,reelTextSpec,metrics||($('branding').checked?reelMetrics(W,H):null),scoreAnnotations,exportRun||clipBounds()):g;
cueLayout.left=base.l+x*base.w-head/cueLayout.scale;
return cueLayout}
let tileCache=new Map();function invalidate(){gen++;tileCache.clear();request()}
async function loadScore(f){const png=f.type==='image/png'||/\.png$/i.test(f.name);if(png){const header=new Uint8Array(await f.slice(0,8).arrayBuffer());if(header.join(',')!=='137,80,78,71,13,10,26,10')throw Error('Invalid PNG file');const url=URL.createObjectURL(f),img=new Image();try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}if(!img.naturalWidth||!img.naturalHeight)throw Error('Empty PNG');const p={getViewport:({scale})=>({width:img.naturalWidth*scale,height:img.naturalHeight*scale,scale}),render:({canvasContext:x,viewport:v,transform=[1,0,0,1,0,0],background})=>({promise:Promise.resolve().then(()=>{x.save();try{if(background&&background!=='transparent'){x.fillStyle=background;x.fillRect(0,0,x.canvas.width,x.canvas.height)}x.transform(...transform);x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';const scale=v.scale;const l=Math.max(0,-transform[4]/scale),t=Math.max(0,-transform[5]/scale),r=Math.min(img.naturalWidth,(x.canvas.width-transform[4])/scale),b=Math.min(img.naturalHeight,(x.canvas.height-transform[5])/scale);if(r>l&&b>t)x.drawImage(img,l,t,r-l,b-t,l*scale,t*scale,(r-l)*scale,(b-t)*scale)}finally{x.restore()}})})};return {doc:null,page:p,png:true}}pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js';const d=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;if(d.numPages!==1){await d.destroy();throw Error('Use a single-page wide PDF')}return {doc:d,page:await d.getPage(1),png:false}}
const inkByPage=new WeakMap();
function annotationInk(){
 const cached=inkByPage.get(page);
 if(cached)return cached;
 const scorePage=page,scale=Math.min(1,8192/viewport.width,320/viewport.height);
 const view=scorePage.getViewport({scale}),canvas=document.createElement('canvas');
 canvas.width=Math.ceil(view.width);
 canvas.height=Math.ceil(view.height);
 const inkCtx=canvas.getContext('2d',{willReadFrequently:true});
 const ink=Promise.resolve().then(async()=>{
  await scorePage.render({canvasContext:inkCtx,viewport:view,background:'#fff'}).promise;
  return ScoreAnnotations.readInk(inkCtx,canvas.width,canvas.height,scale);
 }).catch(()=>null);
 inkByPage.set(scorePage,ink);
 return ink;
}
async function tile(g,k,id){const size=1024, key=[g.scale,g.c.t,k].join('|');if(tileCache.has(key))return tileCache.get(key);const c=document.createElement('canvas');c.width=size;c.height=Math.ceil(g.band);const png=scoreIsPNG,x=c.getContext('2d',{alpha:png});if(!png){x.fillStyle='white';x.fillRect(0,0,c.width,c.height)}const v=page.getViewport({scale:g.scale});await page.render({canvasContext:x,viewport:v,transform:[1,0,0,1,-k*size,-g.c.t*g.scale],background:png?'transparent':'#fff'}).promise;if(id===gen){tileCache.set(key,c);while(tileCache.size>16)tileCache.delete(tileCache.keys().next().value)}return c}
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
function outroTiming(){const enabled=isReel()&&$('branding').checked&&$('reelOutro').checked,move=enabled?clamp(num('reelOutroMove')||0,0,10):0,fade=enabled?clamp(num('reelScoreOut')||0,0,10):0,hold=enabled?clamp(num('reelOutroHold')||0,0,10):0,transition=Math.max(move,fade);return {enabled,move,fade,hold,transition,extension:transition+hold}}
let previewRun=null,previewToken=0,previewTime=null,internalAudioTime=null;
function previewTiming(){
 if(!page||!soundFile||!duration())return null;
 const {start,end}=clipBounds(),length=end-start;
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>duration()+.001||length<.1)return null;
 const reel=isReel(),outro=outroTiming(),fade=k=>clamp(num(k)||0,0,length/2);
 return {start,end,outro,visualEnd:end+outro.extension,fi:fade(reel?'reelVideoFadeIn':'fadeIn'),fo:fade(reel?'reelVideoFadeOut':'fadeOut'),fadeColor:reel?($('branding').checked?'#F5EFE5':'#FFFFFF'):'#000000'};
}
function updatePreviewTimeline(timing,time){
 const slider=$('previewTimeline'),length=timing?timing.visualEnd-timing.start:0;
 const elapsed=timing?clamp(time-timing.start,0,length):0;
 slider.disabled=!timing||exporting;
 if(Number(slider.max)!==length)slider.max=length;
 if(slider.valueAsNumber!==elapsed)slider.value=elapsed;
 const seconds=value=>value.toFixed(2)+' s';
 slider.setAttribute('aria-valuetext',seconds(elapsed)+(timing?.outro.extension&&time>=timing.end?' · Closing card':''));
 $('previewTime').textContent=seconds(elapsed)+' / '+seconds(length);
}
function outroState(g){if(!g.reel||!g.run?.outro?.enabled)return null;const r=g.run,o=r.outro,now=g.time;if(now<r.end)return null;const t=now-r.end,smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},p=o.move?smooth(t/o.move):1;return {p,score:o.fade?1-smooth(t/o.fade):0,extra:smooth((p-.45)/.55)}}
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
function reelEffect(g,k){if(!g.reel||!g.run)return {alpha:1,rise:0};if(g.outro){if(k==='Score')return {alpha:g.outro.score,rise:0};return {alpha:k==='Rubric'?1-g.outro.p:1,rise:0}}const r=g.run,time=g.time,len=Math.max(.001,(r.visualEnd??r.end)-r.start),t=clamp(time-r.start,0,len),remain=len-t;let delay=0,fi=0,fo=0;if(k==='Score'){fi=num('reelScoreIn');fo=num('reelScoreOut')}else{if(!$('reelTextFade').checked)return {alpha:1,rise:0};const key=['Composer','Title','Subtitle'].includes(k)?k:'Brand';delay=num('reel'+key+'Delay');fi=num('reel'+key+'In');fo=num('reel'+key+'Out')}delay=clamp(delay,0,len*.25);fi=clamp(fi,0,len*.35);fo=clamp(fo,0,len*.4);const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},intro=t<delay?0:fi?smooth((t-delay)/fi):1,outro=r.outro?.enabled?1:fo?smooth(remain/fo):1;return {alpha:Math.min(intro,outro),rise:k!=='Score'&&$('reelSoftRise').checked?g.H*.006*(1-intro):0}}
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
let edgeCanvas=null;function edgeLayer(w,band,yy,g,reverse){if(!edgeCanvas)edgeCanvas=document.createElement('canvas');const c=edgeCanvas,cw=Math.max(1,Math.ceil(w)),ch=Math.max(1,Math.ceil(band));if(c.width!==cw)c.width=cw;if(c.height!==ch)c.height=ch;const x=c.getContext('2d');x.globalCompositeOperation='source-over';x.clearRect(0,0,cw,ch);if(g.reel&&$('branding').checked&&$('reelGradient').checked){const bg=x.createLinearGradient(0,-yy,0,g.H-yy);bg.addColorStop(0,'#FAF7F0');bg.addColorStop(.45,'#F5EFE5');bg.addColorStop(1,'#F1E9DD');x.fillStyle=bg}else x.fillStyle=$('branding').checked?'#f5efe5':'#fff';x.fillRect(0,0,cw,ch);x.globalCompositeOperation='destination-in';const a=x.createLinearGradient(0,0,cw,0);a.addColorStop(0,reverse?'transparent':'black');a.addColorStop(1,reverse?'black':'transparent');x.fillStyle=a;x.fillRect(0,0,cw,ch);x.globalCompositeOperation='source-over';return c}
function scoreFocus(g,alpha){if(!g.reel||alpha<=0)return;const {W,H,head,y,band}=g;ctx.save();ctx.beginPath();ctx.rect(0,y,W,band);ctx.clip();if($('reelDim').checked){const a=(1-clamp(num('reelDimOpacity'),0,100)/100)*alpha,transition=W*clamp(num('reelDimWidth'),0,25)/100,l=Math.max(0,head-transition);if(a>0&&head>0){const layer=edgeLayer(head,band,y,g,false);const x=layer.getContext('2d');x.globalCompositeOperation='source-over';x.clearRect(0,0,layer.width,layer.height);if($('branding').checked&&$('reelGradient').checked){const bg=x.createLinearGradient(0,-y,0,H-y);bg.addColorStop(0,'#FAF7F0');bg.addColorStop(.45,'#F5EFE5');bg.addColorStop(1,'#F1E9DD');x.fillStyle=bg}else x.fillStyle=$('branding').checked?'#f5efe5':'#fff';x.fillRect(0,0,layer.width,layer.height);x.globalCompositeOperation='destination-in';const mask=x.createLinearGradient(0,0,layer.width,0);mask.addColorStop(0,'rgba(0,0,0,'+a+')');mask.addColorStop(clamp(l/head,0,.9999),'rgba(0,0,0,'+a+')');mask.addColorStop(1,'transparent');x.fillStyle=mask;x.fillRect(0,0,layer.width,layer.height);x.globalCompositeOperation='source-over';ctx.drawImage(layer,0,y,head,band)}}if($('reelFocus').checked){const width=Math.max(1,W*clamp(num('reelFocusWidth'),0,25)/100/2+num('reelFocusBlur')),a=clamp(num('reelFocusOpacity'),0,100)/100*alpha,hex=$('reelFocusColor').value;if(a>0){const grad=ctx.createLinearGradient(head-width,0,head+width,0),rgb=[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)].join(',');grad.addColorStop(0,'rgba('+rgb+',0)');grad.addColorStop(.5,'rgba('+rgb+','+a+')');grad.addColorStop(1,'rgba('+rgb+',0)');ctx.fillStyle=grad;ctx.fillRect(head-width,y,width*2,band)}}ctx.restore()}
function drawOutroExtra(g){if(!g.outro||!g.outroLayout.positions.Extra)return;const text=outroExtraText();if(!text)return;ctx.save();ctx.globalAlpha=g.outro.extra;let size=g.H*.023*g.outroLayout.scale;ctx.font=size+'px Inter, sans-serif';const w=ctx.measureText(text).width;if(w>g.W*.77){size*=g.W*.77/w;ctx.font=size+'px Inter, sans-serif'}ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#00522c';ctx.fillText(text,g.W/2,g.outroLayout.positions.Extra);ctx.restore()}
function frame(g,tiles){const {W,H,band,scale,head,c,y}=g,br=$('branding').checked;g.outro=outroState(g);if(g.outro)g.outroLayout=outroLayout(g);ctx.fillStyle=reelBackground(g);ctx.fillRect(0,0,W,H);const scoreFx=reelEffect(g,'Score'),tintPlayed=g.reel&&$('reelPlayedTint').checked,fadeEdges=g.reel&&$('reelEdgeFade').checked,scoreEdges=fadeEdges?{left:clamp(num('reelEdgeLeft'),0,25)/100,right:clamp(num('reelEdgeRight'),0,25)/100}:{left:0,right:0};ctx.save();ctx.globalAlpha=scoreFx.alpha;for(let i=0;i<g.rows;i++){const left=g.left+i*W/scale,yy=y+i*(band+g.gap);if(!scoreIsPNG){ctx.fillStyle='#fff';ctx.fillRect(0,yy,W,band)}if(tintPlayed&&i===0){ScoreTint.draw(ctx,g,tiles);continue}ctx.save();ctx.beginPath();const l=Math.max(0,(c.l-left)*scale),r=Math.min(W,(c.r-left)*scale);ctx.rect(l,yy,Math.max(0,r-l),band);ctx.clip();for(const [k,t] of tiles)ctx.drawImage(t,k*1024-left*scale,yy);ctx.restore()}ctx.restore();if(!tintPlayed)scoreFocus(g,scoreFx.alpha);if(fadeEdges){for(let i=0;i<g.rows;i++){const yy=y+i*(band+g.gap),l=W*scoreEdges.left,r=W*scoreEdges.right;for(const [x,w,reverse] of [[0,l,false],[W-r,r,true]]){if(w<=0)continue;ctx.save();const layer=edgeLayer(w,band,yy,g,reverse);ctx.drawImage(layer,x,yy,w,band);ctx.restore()}}}if(br&&g.reel){reelText(g,'Rubric',$('reelRubric').value,'sans-serif','#00522c');reelText(g,'Title',$('title').value.trim(),'Georgia','#2A2621');reelText(g,'Subtitle',$('reelSubtitle').value,'Inter, sans-serif','#6f6a62');reelText(g,'Composer',$('composer').value,'Georgia','#332F29');reelText(g,'Performer',$('reelPerformer').value,'sans-serif','#6f6a62');if($('reelBrandRow').checked||g.outro||siteThroughout()){drawReelBrandStack(g)}else{reelText(g,'Site',$('reelSiteText').value.trim(),'sans-serif','#00522c');if($('reelLogoOn').checked&&logo.complete&&logo.naturalWidth){const h=H*clamp(num('reelLogoSize'),.5,15)/100,w=h*logo.naturalWidth/logo.naturalHeight,a=$('reelLogoAlign').value,x=a==='left'?W*.16:a==='right'?W*.84-w:W*.5-w/2;const e=reelEffect(g,'Brand');ctx.save();ctx.globalAlpha*=e.alpha;ctx.drawImage(logo,x,(reelAdaptiveY(g,'Logo')??H*num('reelLogoY')/100)-h/2+e.rise,w,h);ctx.restore()}}drawOutroExtra(g)}else if(br){ctx.textBaseline='alphabetic';ctx.fillStyle='#1b1a18';ctx.textAlign='center';ctx.font=Math.round(H*.045)+'px Georgia';ctx.fillText($('title').value,W/2,y*.55,W*.9);ctx.font=Math.round(H*.024)+'px Georgia';ctx.fillText($('composer').value,W/2,y+band+(H-y-band)*.36,W*.8);ctx.fillStyle='#00522c';ctx.font=Math.round(H*.016)+'px sans-serif';ctx.fillText('gasperjereb.com',W/2,H*.965);if(logo.complete&&logo.naturalWidth){const s=H*.055;ctx.drawImage(logo,W-s-24,H-s-18,s,s)}}ScoreAnnotations.draw(ctx,g,position,scoreFx.alpha,scoreEdges);if(!tintPlayed&&$('showHead').checked){ctx.save();ctx.globalAlpha=scoreFx.alpha*(g.reel ? .45 : 1);ctx.strokeStyle='#00522c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(head,y);ctx.lineTo(head,y+band);ctx.stroke();ctx.restore()}if(g.run){const r=g.run,t=g.time-r.start,remain=(r.visualEnd??r.end)-g.time,opacity=1-Math.min(1,r.fi?clamp(t/r.fi,0,1):1,(g.reel&&$('reelOutro').checked&&br)?1:r.fo?clamp(remain/r.fo,0,1):1);if(opacity>0){ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=g.reel?reelBackground(g):r.fadeColor;ctx.fillRect(0,0,W,H);ctx.restore()}}}
async function render(atTime){
 const activeExport=exportRun,timing=activeExport||previewRun||previewTiming();
 if(!Number.isFinite(atTime)){
  if(timing?.outroClock!=null)atTime=timing.end+Math.min(timing.outro.extension,(performance.now()-timing.outroClock)/1000);
  else atTime=previewTime!==null&&timing&&!activeExport?clamp(previewTime,timing.start,timing.visualEnd):audio.currentTime;
 }
 if(!activeExport)updatePreviewTimeline(timing,atTime);
 if(!page)return;
 const run=activeExport||previewRun||(following&&timing&&atTime>=timing.start&&atTime<=timing.visualEnd?timing:null);
 const scoreTime=run?.outro.enabled?Math.min(atTime,run.end):atTime;
 const g=geometry(following||run?scoreTime:undefined);
 if(!g)return;
 g.time=atTime;
 g.run=run;
 const id=gen,token=previewToken,tiles=[],lo=Math.max(g.c.l,g.left)*g.scale,hi=Math.min(g.c.r,g.left+g.rows*g.W/g.scale)*g.scale;
 const ink=g.annotationLane?annotationInk():null;
 for(let k=Math.floor(lo/1024);k<=Math.floor(hi/1024)&&hi>lo;k++)tiles.push([k,await tile(g,k,id)]);
 if(ink)g.annotationInk=await ink;
 if(id!==gen||activeExport!==exportRun||(!activeExport&&token!==previewToken))return;
 frame(g,tiles);
 if(following&&!drag){$('position').value=Math.round(g.x*100000);$('positionLabel').value=(g.x*100).toFixed(2)+'%'}
}
function request(){if(exportRun?.offline)return;queued=true;if(rendering)return;rendering=true;(async()=>{while(queued){queued=false;try{await render()}catch(e){status.textContent='Render error: '+e.message}}rendering=false})()}
async function autoCrop(){if(!page)return;const id=gen;status.textContent='Detecting score bounds…';const s=Math.min(.18,8000/viewport.width),v=page.getViewport({scale:s}),c=document.createElement('canvas');c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);const x=c.getContext('2d',{willReadFrequently:true});await page.render({canvasContext:x,viewport:v,background:'#fff'}).promise;if(id!==gen)return;const d=x.getImageData(0,0,c.width,c.height).data,rows=[];for(let y=0;y<c.height;y++){let n=0;for(let i=0;i<c.width;i++){const j=(y*c.width+i)*4;if(d[j]<180&&d[j+1]<180&&d[j+2]<180)n++}rows.push(n)}const peak=Math.max(...rows),active=rows.map((n,i)=>n>Math.max(4,peak*.035)?i:-1).filter(i=>i>=0);if(!active.length)throw Error('No score detected');const t=Math.max(0,active[0]-4),b=Math.min(c.height,active.at(-1)+5);let l=c.width,r=0;for(let y=t;y<b;y++)for(let i=0;i<c.width;i++){const j=(y*c.width+i)*4;if(d[j]<180&&d[j+1]<180&&d[j+2]<180){l=Math.min(l,i);r=Math.max(r,i)}}$('left').value=Math.max(0,(l-3)/c.width*100).toFixed(2);$('right').value=Math.min(100,(r+4)/c.width*100).toFixed(2);$('top').value=(t/c.height*100).toFixed(2);$('bottom').value=(b/c.height*100).toFixed(2);status.textContent='Estimated crop — verify and adjust the four edges.';invalidate()}
$('pdf').onchange=async()=>{try{const f=$('pdf').files[0];if(!f)return;status.textContent='Loading score…';const next=await loadScore(f);gen++;tileCache.clear();doc=next.doc;page=next.page;scoreIsPNG=next.png;viewport=page.getViewport({scale:1});points=[];startX=0;endX=1;manual=0;following=false;updateEnds();drawMarks();$('detect').disabled=false;$('visualCrop').disabled=false;pdfFile=f;try{await autoCrop()}catch(e){for(const [k,v] of Object.entries({left:0,right:100,top:0,bottom:100}))$(k).value=v;invalidate();status.textContent='Score loaded. Adjust crop manually: '+e.message}projectHandle=null;mediaRevision++;resetHistory();projectUI()}catch(e){status.textContent=e.message}};
$('detect').onclick=()=>{if(!exporting){flush();autoCrop().then(record).catch(e=>status.textContent=e.message)}};
const cd=$('cropDialog'),cc=$('cropCanvas'),cx=cc.getContext('2d',{alpha:false}),sel=$('cropSelection');let draft=null,draftUndo=[],draftRedo=[],viewX=0,viewW=0,cs=1,crunning=false,cqueued=false,cedge=null,ctoken=0;
function draftButtons(){$('cropUndo').disabled=!draftUndo.length;$('cropRedo').disabled=!draftRedo.length}
function draftStep(redo){const from=redo?draftRedo:draftUndo,to=redo?draftUndo:draftRedo;if(!from.length)return;to.push({...draft});draft=from.pop();cropOverlay();draftButtons()}
$('cropUndo').onclick=()=>draftStep(false);$('cropRedo').onclick=()=>draftStep(true);
function cropOverlay(){if(!draft||!viewport)return;const pw=viewport.width,ph=viewport.height;const l=(draft.left/100*pw-viewX)/viewW*100,r=(draft.right/100*pw-viewX)/viewW*100;sel.style.left=l+'%';sel.style.width=Math.max(0,r-l)+'%';sel.style.top=draft.top+'%';sel.style.height=(draft.bottom-draft.top)+'%';const visibleL=Math.max(0,l),visibleR=Math.min(100,r),mid=(visibleL+visibleR)/2;for(const e of ['top','bottom'])sel.querySelector('[data-edge='+e+']').style.left=((mid-l)/Math.max(.000001,r-l)*100)+'%';for(const e of ['left','right'])sel.querySelector('[data-edge='+e+']').hidden=(e==='left'?l:r)<0||(e==='left'?l:r)>100;sel.hidden=visibleR<=visibleL;$('cropInfo').textContent='Left '+draft.left.toFixed(3)+'% · Right '+draft.right.toFixed(3)+'% · Top '+draft.top.toFixed(2)+'% · Bottom '+draft.bottom.toFixed(2)+'%'}
function cropView(){if(!viewport)return;cs=cc.height/viewport.height;viewW=cc.width/cs;viewX=Math.max(0,viewport.width-viewW)*num('cropNav')/100000;cropOverlay();cqueued=true;if(crunning)return;crunning=true;(async()=>{while(cqueued&&cd.open){cqueued=false;const id=ctoken,p=page,v=p.getViewport({scale:cs}),x=viewX;const tmp=document.createElement('canvas');tmp.width=cc.width;tmp.height=cc.height;try{await p.render({canvasContext:tmp.getContext('2d',{alpha:false}),viewport:v,transform:[1,0,0,1,-x*cs,0],background:'#fff'}).promise;if(id===ctoken&&cd.open){cx.drawImage(tmp,0,0)}}catch(e){$('cropInfo').textContent=e.message}}crunning=false})()}
$('visualCrop').onclick=()=>{if(!page||exporting)return;audio.pause();draft=Object.fromEntries(['left','right','top','bottom'].map(k=>[k,num(k)]));draftUndo=[];draftRedo=[];draftButtons();ctoken++;$('cropNav').value=0;cd.showModal();cropView()};
$('cropCancel').onclick=()=>cd.close();cd.addEventListener('close',()=>{ctoken++;cedge=null});
$('cropNav').oninput=cropView;$('cropBeginning').onclick=()=>{$('cropNav').value=0;cropView()};$('cropEnding').onclick=()=>{$('cropNav').value=100000;cropView()};
$('cropReset').onclick=()=>{draftUndo.push({...draft});draftRedo=[];draft={left:0,right:100,top:0,bottom:100};cropOverlay();draftButtons()};
sel.querySelectorAll('button[data-edge]').forEach(btn=>{btn.addEventListener('pointerdown',e=>{e.preventDefault();cedge={id:e.pointerId,edge:btn.dataset.edge,el:btn,before:{...draft}};btn.setPointerCapture(e.pointerId)});btn.addEventListener('pointermove',e=>{if(!cedge||cedge.id!==e.pointerId)return;const r=cc.getBoundingClientRect(),x=100*(viewX+(e.clientX-r.left)/r.width*viewW)/viewport.width,y=100*(e.clientY-r.top)/r.height,k=cedge.edge;if(k==='left')draft.left=clamp(x,0,draft.right-.001);if(k==='right')draft.right=clamp(x,draft.left+.001,100);if(k==='top')draft.top=clamp(y,0,draft.bottom-.1);if(k==='bottom')draft.bottom=clamp(y,draft.top+.1,100);cropOverlay()});for(const ev of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(ev,()=>{if(cedge&&JSON.stringify(cedge.before)!==JSON.stringify(draft)){draftUndo.push(cedge.before);draftRedo=[];draftButtons()}cedge=null})});
$('cropApply').onclick=()=>{if(!draft||!viewport)return;const old=crop(),g=geometry(),abs=x=>old.l+x*old.w;for(const k of ['left','right','top','bottom'])$(k).value=draft[k].toFixed(4);const now=crop();if(old&&now){const map=x=>clamp((abs(x)-now.l)/now.w,0,1);manual=map(g.x);startX=map(startX);endX=map(endX);points=points.map(p=>({t:p.t,x:map(p.x)}));following=false;updateEnds();drawMarks();$('position').value=Math.round(manual*100000);$('positionLabel').value=(manual*100).toFixed(3)+'%'}cd.close();invalidate();record();status.textContent='Crop applied. Original score unchanged.'};
$('audioFile').onchange=()=>{const f=$('audioFile').files[0];if(!f)return;if(blobURL)URL.revokeObjectURL(blobURL);blobURL=URL.createObjectURL(f);audio.src=blobURL;soundFile=f;mediaRevision++;points=[];drawMarks();resetHistory();projectUI()};
function drawMarks(){$('marks').replaceChildren();points.forEach((p,i)=>{const tr=document.createElement('tr');for(const v of [p.t.toFixed(3),(p.x*100).toFixed(3)]){const td=document.createElement('td');td.textContent=v;tr.append(td)}const td=document.createElement('td'),b=document.createElement('button');b.textContent='Remove';b.onclick=()=>{flush();points.splice(i,1);drawMarks();record();request()};td.append(b);tr.append(td);$('marks').append(tr)})}
let drag=null;
function moveTo(x){if(exporting)return;audio.pause();if(previewRun)clearLivePreview('');previewTime=null;following=false;manual=clamp(x,0,1);$('position').value=Math.round(manual*100000);$('positionLabel').value=(manual*100).toFixed(3)+'%';request()}
function nudge(px){const g=geometry();if(g)moveTo(g.x+px*cv.width/Math.max(1,cv.getBoundingClientRect().width)/(g.base.w*g.scale))}
cv.addEventListener('pointerdown',e=>{if(!page||exporting||e.button!==0)return;const g=geometry();if(!g)return;e.preventDefault();cv.focus();moveTo(g.x);drag={id:e.pointerId,x:e.clientX,initial:manual,factor:cv.width/Math.max(1,cv.getBoundingClientRect().width)/(g.base.w*g.scale)};cv.setPointerCapture(e.pointerId);cv.classList.add('dragging')});
cv.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id)moveTo(drag.initial-(e.clientX-drag.x)*drag.factor)});
function finishDrag(e){if(drag&&e.pointerId===drag.id){drag=null;cv.classList.remove('dragging')}}
for(const type of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(type,finishDrag);
cv.addEventListener('wheel',e=>{if(!page||exporting)return;e.preventDefault();if(e.ctrlKey){const k=isReel()?reelZoomId():'zoom';$(k).value=clamp(num(k)+(e.deltaY<0?2:-2),+$(k).min,+$(k).max);clearTimeout(historyTimer);historyTimer=setTimeout(record,250);invalidate()}else nudge((Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode===1?16:e.deltaMode===2?cv.clientWidth:1))},{passive:false});
cv.addEventListener('keydown',e=>{if(!page||exporting||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();nudge((e.key==='ArrowRight'?1:-1)*(e.shiftKey?80:8))});
$('position').oninput=()=>moveTo(num('position')/100000);
$('setStart').onclick=()=>{if(!page||exporting)return;flush();startX=geometry().x;updateEnds();record();request()};
$('setEnd').onclick=()=>{if(!page||exporting)return;flush();endX=geometry().x;updateEnds();record();request()};
$('resetEnds').onclick=()=>{if(exporting)return;flush();startX=0;endX=1;updateEnds();record();request()};
function updateEnds(){$('ends').textContent='Start: '+(startX*100).toFixed(3)+'% · End: '+(endX*100).toFixed(3)+'%'}
$('follow').onclick=()=>{following=true;request()};$('mark').onclick=()=>{if(!page||!duration())return;const t=audio.currentTime;if(t<=0||t>=duration()){status.textContent='Add points inside the audio duration.';return}flush();const x=following?position(t):manual;points=points.filter(p=>Math.abs(p.t-t)>.025);points.push({t,x});points.sort((a,b)=>a.t-b.t);drawMarks();record();status.textContent='Sync point added.'};$('clear').onclick=()=>{flush();points=[];drawMarks();record();request()};function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}
$('save').onclick=()=>download(new Blob([JSON.stringify({points,startX,endX},null,2)],{type:'application/json'}),'scroll-points.json');$('load').onchange=async()=>{try{const j=JSON.parse(await $('load').files[0].text());if(!Array.isArray(j.points)||j.points.some(p=>!Number.isFinite(p.t)||!Number.isFinite(p.x)||p.t<=0||p.x<0||p.x>1))throw Error('Invalid points');flush();startX=Number.isFinite(j.startX)?clamp(j.startX,0,1):0;endX=Number.isFinite(j.endX)?clamp(j.endX,0,1):1;updateEnds();points=j.points.sort((a,b)=>a.t-b.t).filter((p,i,a)=>!i||p.t>a[i-1].t);drawMarks();record();request()}catch(e){status.textContent=e.message}};
$('format').onchange=()=>{resizeVideo();invalidate()};for(const id of ['left','right','top','bottom','zoom','head'])$(id).onchange=invalidate;for(const id of ['title','composer','branding','showHead'])$(id).oninput=request;audio.onplay=()=>{previewTime=null;following=true;request()};audio.ontimeupdate=()=>{if(following)request();checkExportEnd()};function tick(){if(!audio.paused&&following)request();checkLivePreview();checkExportEnd();requestAnimationFrame(tick)}requestAnimationFrame(tick);
function checkExportEnd(){if(!exporting||!exportRun||exportRun.offline||!exportRun.started)return;const r=exportRun;if(r.outroClock!=null){const elapsed=(performance.now()-r.outroClock)/1000;$('exportProgress').value=clamp((r.end-r.start+elapsed)/(r.end-r.start+r.outro.extension),0,1);if(elapsed>=r.outro.extension&&!r.finishing){r.finishing=true;render(r.end+r.outro.extension).then(()=>stopExport(false),()=>stopExport(false))}else if(!r.finishing)request();return}const t=audio.currentTime;$('exportProgress').value=clamp((t-r.start)/(r.end-r.start+r.outro.extension),0,1);if(t>=r.end||audio.ended){if(r.outro.extension>0){audio.pause();r.outroClock=performance.now();request()}else stopExport(false)}}
function lockExport(on){$('livePreview').disabled=on;$('stopPreview').disabled=on||!previewRun;for(const k of ['pdf','audioFile','title','composer','format','zoom','head','showHead','branding','left','right','top','bottom','detect','visualCrop','position','follow','setStart','setEnd','resetEnds','mark','clear','save','load','fps','quality','container','safeZones','clipEnabled','clipReset','fadeIn','fadeOut'])$(k).disabled=on;for(const b of $('marks').querySelectorAll('button'))b.disabled=on;$('export').disabled=on;$('cancel').disabled=!on;$('previewTimeline').disabled=on||!previewTiming();historyButtons();projectUI();updateExportUI();updateReelUI()}
function seekAudio(t){return new Promise((resolve,reject)=>{if(Math.abs(audio.currentTime-t)<.0005&&!audio.seeking){resolve();return}let timer;const done=()=>{clearTimeout(timer);audio.removeEventListener('seeked',done);resolve()};audio.addEventListener('seeked',done);timer=setTimeout(()=>{audio.removeEventListener('seeked',done);reject(Error('Audio seek timed out'))},10000);audio.currentTime=t})}
function recordingOptions(){const mp4=['video/mp4;codecs=avc1.420034,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4'],webm=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];return ($('container').value==='mp4'?[...mp4,...webm]:webm).filter(x=>MediaRecorder.isTypeSupported(x))}
async function offlineConfigs(fps){if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined'||typeof AudioEncoder==='undefined'||typeof AudioData==='undefined'||typeof OfflineAudioContext==='undefined'||typeof Mp4Writer==='undefined'||!soundFile)return null;let video=null,audioConfig=null;for(const codec of ['avc1.640033','avc1.640034','avc1.64002a','avc1.420034','avc1.420033']){const c={codec,width:cv.width,height:cv.height,bitrate:videoBitrate(),framerate:fps,latencyMode:'realtime',avc:{format:'avc'}};try{if((await VideoEncoder.isConfigSupported(c)).supported){video=c;break}}catch(_){}}for(const bitrate of [320000,256000,192000,128000]){const c={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate};try{if((await AudioEncoder.isConfigSupported(c)).supported){audioConfig=c;break}}catch(_){}}return video&&audioConfig?{video,audio:audioConfig}:null}
let videoResultURL=null,backgroundWorker=null,wakeLock=null;const originalTabTitle=document.title;
async function keepAwake(){try{if(navigator.wakeLock&&document.visibilityState==='visible'&&exporting&&!wakeLock){wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null})}}catch(_){}}
document.addEventListener('visibilitychange',()=>{if(exporting&&document.visibilityState==='visible')keepAwake();if(exporting&&document.hidden&&!backgroundWorker)$('exportStatus').textContent+=' · Background tab may slow this export.'});
function exportTabProgress(p){document.title='ScoreMotion – '+Math.round(p*100)+'%'}
async function backgroundPNG(c,r,fps,frames,sr,total,musicTotal,afi,afo){if(!scoreIsPNG||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return null;const decoder=new OfflineAudioContext(2,1,sr),buf=await decoder.decodeAudioData(await soundFile.arrayBuffer()),first=Math.round(r.start*sr),channels=[0,Math.min(1,buf.numberOfChannels-1)].map(ch=>buf.getChannelData(ch).slice(first,first+musicTotal).buffer);let lb=null;if(logo.complete&&logo.naturalWidth){const lc=document.createElement('canvas');lc.width=logo.naturalWidth;lc.height=logo.naturalHeight;lc.getContext('2d').drawImage(logo,0,0);lb=await new Promise(resolve=>lc.toBlob(resolve,'image/png'))}const scoreInk=isReel()&&scoreAnnotations.some(cue=>cue.text.trim())?await annotationInk():null;if(r.cancelled)return null;return new Promise((resolve,reject)=>{const w=new Worker('infinite-export-worker.js?v=reel-brand-stack-1');backgroundWorker=w;r.workerCancel=()=>{w.terminate();backgroundWorker=null;resolve(null)};const done=(error,blob)=>{w.terminate();backgroundWorker=null;r.workerCancel=null;error?reject(Error(error)):resolve(blob)};w.onerror=e=>done(e.message||'Worker failed');w.onmessage=e=>{const m=e.data;if(m.error)done(m.error);else if(m.blob)done(null,m.blob);else if(Number.isFinite(m.progress)){$('exportProgress').value=m.progress;exportTabProgress(m.progress);$('exportStatus').textContent='Background export · '+m.frame+' / '+frames+' frames'}};w.postMessage({fields:snapshot().fields,points,scoreAnnotations,scoreInk,startX,endX,duration:duration(),run:{...r,workerCancel:undefined},width:cv.width,height:cv.height,score:pdfFile,logo:lb,channels,config:c,fps,frames,sr,total,musicTotal,afi,afo},channels)})}

function clearVideoResult(){const v=$('videoPreview'),link=$('videoDownload');v.pause();v.removeAttribute('src');v.load();link.removeAttribute('href');if(videoResultURL)URL.revokeObjectURL(videoResultURL);videoResultURL=null;$('videoResult').hidden=true}
function showVideoResult(blob,filename,details){if(!blob||!blob.size)throw Error('Export produced an empty file');clearVideoResult();videoResultURL=URL.createObjectURL(blob);const link=$('videoDownload');link.href=videoResultURL;link.download=filename;link.textContent='Download '+(filename.endsWith('.mp4')?'MP4':'WebM');$('videoDetails').textContent=filename+' · '+(blob.size/1048576).toFixed(2)+' MB · '+details;$('videoPreview').src=videoResultURL;$('videoResult').hidden=false;$('videoResult').scrollIntoView({block:'nearest',behavior:'smooth'})}
$('videoDiscard').onclick=clearVideoResult;
async function exportFixedFrames(c,start,end,fi,fo,afi,afo){const fps=num('fps'),outro=outroTiming(),frames=Math.ceil((end-start+outro.extension)*fps),sr=48000,musicTotal=Math.round((end-start)*sr),total=Math.round(frames/fps*sr),r={start,end,outro,visualEnd:start+(frames-1)/fps,fi,fo,fadeColor:isReel()?($('branding').checked?'#F5EFE5':'#FFFFFF'):'#000000',offline:true,cancelled:false};let ve=null,ae=null,err=null;audio.pause();exportRun=r;exporting=true;lockExport(true);$('exportProgress').hidden=false;$('exportProgress').value=0;
try{keepAwake();if(scoreIsPNG&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){try{$('exportStatus').textContent='Preparing background export…';const blob=await backgroundPNG(c,r,fps,frames,sr,total,musicTotal,afi,afo);if(r.cancelled)return;if(blob){showVideoResult(blob,projectName().replace(/\.scoremotion$/i,'')+($('clipEnabled').checked?'-'+start.toFixed(2)+'-'+end.toFixed(2):'')+'.mp4',frames+' frames · fixed '+fps+' fps · background export');$('exportProgress').value=1;$('exportStatus').textContent='Video ready. Click Download MP4.';return}}catch(e){$('exportStatus').textContent='Background export unavailable; using normal renderer: '+e.message}}$('exportStatus').textContent='Waiting for score preview…';const deadline=performance.now()+15000;while(rendering){if(r.cancelled)return;if(performance.now()>deadline)throw Error('Score renderer did not finish');await new Promise(resolve=>setTimeout(resolve,10))}const mux=new Mp4Writer({width:cv.width,height:cv.height,fps,codec:'avc',audio:{sampleRate:sr,channels:2}});$('exportStatus').textContent='Preparing audio for fixed-frame MP4 export…';const decoder=new OfflineAudioContext(2,1,sr),buf=await Promise.race([decoder.decodeAudioData(await soundFile.arrayBuffer()),new Promise((_,reject)=>setTimeout(()=>reject(Error('Audio decoding timed out')),30000))]);if(r.cancelled)return;ae=new AudioEncoder({output:(chunk,meta)=>mux.addAudio(chunk,meta),error:e=>{err=e}});ae.configure(c.audio);const channels=[buf.getChannelData(0),buf.getChannelData(Math.min(1,buf.numberOfChannels-1))],first=Math.round(start*sr);for(let pos=0;pos<total;pos+=1024){if(r.cancelled)return;if(err)throw err;const n=Math.min(1024,total-pos),data=new Float32Array(n*2);for(let i=0;i<n;i++){const t=(pos+i)/sr,amp=Math.min(1,afi?clamp(t/afi,0,1):1,afo?clamp(((musicTotal-pos-i)/sr)/afo,0,1):1);for(let ch=0;ch<2;ch++)data[ch*n+i]=pos+i<musicTotal?(channels[ch][first+pos+i]||0)*amp:0}const ad=new AudioData({format:'f32-planar',sampleRate:sr,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(pos*1e6/sr),data});try{ae.encode(ad)}finally{ad.close()}if(ae.encodeQueueSize>24)await ae.flush();if(pos%(1024*64)===0)await new Promise(resolve=>setTimeout(resolve,0))}await ae.flush();if(err)throw err;mux.setAudioTrim(0,total);ae.close();ae=null;
ve=new VideoEncoder({output:(chunk,meta)=>mux.addVideo(chunk,meta),error:e=>{err=e}});ve.configure(c.video);for(let i=0;i<frames;i++){if(r.cancelled)return;if(err)throw err;await render(start+i/fps);const ts=Math.round(i*1e6/fps),dur=Math.round((i+1)*1e6/fps)-ts,vf=new VideoFrame(cv,{timestamp:ts,duration:dur});try{ve.encode(vf,{keyFrame:i%(fps*2)===0})}finally{vf.close()}if(ve.encodeQueueSize>8)await ve.flush();if(i%5===0){$('exportProgress').value=(i+1)/frames;exportTabProgress((i+1)/frames);$('exportStatus').textContent='Rendering fixed-frame MP4 · '+(i+1)+' / '+frames+' frames · '+fps+' fps';await new Promise(resolve=>setTimeout(resolve,0))}}await ve.flush();if(err)throw err;if(r.cancelled)return;if(mux.v.length!==frames)throw Error('Encoder returned '+mux.v.length+' of '+frames+' frames');if(!mux.avcC||!mux.a.length)throw Error('Incomplete encoded media');const blob=mux.finalize();if(!blob.size)throw Error('Empty MP4');const filename=projectName().replace(/\.scoremotion$/i,'')+($('clipEnabled').checked?'-'+start.toFixed(2)+'-'+end.toFixed(2):'')+'.mp4';showVideoResult(blob,filename,frames+' frames · fixed '+fps+' fps · audio target '+Math.round(c.audio.bitrate/1000)+' kbps');$('exportProgress').value=1;$('exportStatus').textContent='Video ready. Click Download MP4 to save the file.';
}catch(e){$('exportStatus').textContent='Fixed-frame export failed: '+e.message+'. Select WebM for real-time fallback.'}finally{try{ve?.close()}catch(_){}try{ae?.close()}catch(_){}if(r.cancelled)$('exportStatus').textContent='Export cancelled.';exportRun=null;exporting=false;if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null}document.title=originalTabTitle;lockExport(false);request()}}
$('export').onclick=async()=>{if(previewRun)stopLivePreview();const out=$('exportStatus');if(exporting||projectBusy){out.textContent='Another operation is in progress.';return}out.textContent='Checking export…';if(!page){out.textContent='Load a PDF or PNG score first.';return}if(!soundFile){out.textContent='Load an audio file first.';return}if(!crop()){out.textContent='Invalid score crop. Check crop boundaries.';return}let stream=null;try{if(!duration()){out.textContent='Waiting for audio metadata…';await new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);audio.removeEventListener('loadedmetadata',done);audio.removeEventListener('error',fail)};const done=()=>{clean();resolve()};const fail=()=>{clean();reject(Error('Audio could not be decoded'))};audio.addEventListener('loadedmetadata',done);audio.addEventListener('error',fail);timer=setTimeout(()=>{clean();reject(Error('Audio duration unavailable. Reload the original audio file.'))},6000);if(duration())done()});if(!duration())throw Error('Audio duration unavailable. Reload the original audio file.')}out.textContent='Checking encoder support…';
 const {start,end}=clipBounds();if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>duration()+.001||end<=start||end-start<.1)throw Error('Select a valid audio range of at least 0.1 seconds');
 const length=end-start,reel=isReel(),fade=k=>clamp(num(k)||0,0,Math.min(10,length/2)),fi=fade(reel?'reelVideoFadeIn':'fadeIn'),fo=fade(reel?'reelVideoFadeOut':'fadeOut'),afi=fade(reel?'reelAudioFadeIn':'fadeIn'),afo=fade(reel?'reelAudioFadeOut':'fadeOut');if($('container').value==='mp4'){const cfg=await Promise.race([offlineConfigs(num('fps')),new Promise(resolve=>setTimeout(()=>resolve(null),5000))]);if(cfg){out.textContent='Starting fixed-frame MP4 export…';await exportFixedFrames(cfg,start,end,fi,fo,afi,afo);return}out.textContent='Fixed-frame encoder unavailable; starting real-time fallback…';}if(!window.MediaRecorder||!cv.captureStream)throw Error('Browser does not support real-time recording');audio.pause();
 if(!ac){try{ac=new AudioContext({sampleRate:48000})}catch(_){ac=new AudioContext()}source=ac.createMediaElementSource(audio);dest=ac.createMediaStreamDestination();dest.channelCount=2;exportGain=ac.createGain();source.connect(exportGain);exportGain.connect(dest);exportGain.connect(ac.destination)}
 out.textContent='Starting real-time audio…';await Promise.race([ac.resume(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Audio context could not start')),8000))]);await seekAudio(start);following=true;const outro=outroTiming();exportRun={start,end,outro,visualEnd:end+outro.extension,fi,fo,fadeColor:reel?($('branding').checked?'#F5EFE5':'#FFFFFF'):'#000000',started:false,cancelled:false,failed:false};exporting=true;lockExport(true);$('exportProgress').hidden=false;$('exportProgress').value=0;
 while(rendering)await new Promise(r=>setTimeout(r,10));await render();stream=cv.captureStream(num('fps'));for(const t of dest.stream.getAudioTracks())stream.addTrack(t);
 const options=recordingOptions();for(const mimeType of options){try{recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:videoBitrate(),audioBitsPerSecond:320000});break}catch(_){recorder=null}}if(!recorder)throw Error('No supported recording format');
 const r=exportRun,rec=recorder,chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onerror=e=>{r.failed=true;$('exportStatus').textContent='Recording failed: '+(e.error?.message||'Encoder error');stopExport(true)};
 rec.onstop=()=>{stream.getVideoTracks().forEach(t=>t.stop());exportGain.gain.cancelScheduledValues(ac.currentTime);exportGain.gain.setValueAtTime(1,ac.currentTime);exporting=false;exportRun=null;recorder=null;lockExport(false);request();if(r.failed)return;if(!chunks.length){$('exportStatus').textContent='Recording produced no data.';return}const mime=rec.mimeType||chunks[0].type||'video/webm',ext=mime.includes('mp4')?'mp4':'webm',filename=projectName().replace(/\.scoremotion$/i,'')+($('clipEnabled').checked?'-'+r.start.toFixed(2)+'-'+r.end.toFixed(2):'')+'.'+ext;showVideoResult(new Blob(chunks,{type:mime}),filename,(r.cancelled?'Partial recording · ':'')+mime);$('exportStatus').textContent=(r.cancelled?'Partial recording ready.':'Video ready.')+' Click Download '+ext.toUpperCase()+' to save the file.'};
 const gain=exportGain.gain;gain.cancelScheduledValues(ac.currentTime);gain.setValueAtTime(afi?0:1,ac.currentTime);rec.start(500);await audio.play();r.started=true;const now=ac.currentTime,elapsed=Math.max(0,audio.currentTime-start),remaining=Math.max(0,end-audio.currentTime);gain.cancelScheduledValues(now);gain.setValueAtTime(afi?clamp(elapsed/afi,0,1):1,now);if(afi>elapsed)gain.linearRampToValueAtTime(1,now+afi-elapsed);if(afo){gain.setValueAtTime(1,now+Math.max(afi-elapsed,remaining-afo,0));gain.linearRampToValueAtTime(0,now+Math.max(remaining,.001))}
 $('exportStatus').textContent='Recording in real time · '+rec.mimeType+' · '+Math.round(rec.videoBitsPerSecond/1000000)+' Mbps video · '+Math.round(rec.audioBitsPerSecond/1000)+' kbps audio · '+ac.sampleRate+' Hz. Keep this tab visible.';checkExportEnd()
 }catch(e){$('exportStatus').textContent=e.message;if(exportRun)exportRun.failed=true;if(recorder&&recorder.state!=='inactive')stopExport(true);else{stream?.getVideoTracks().forEach(t=>t.stop());if(exportGain){exportGain.gain.cancelScheduledValues(ac.currentTime);exportGain.gain.setValueAtTime(1,ac.currentTime)}exporting=false;exportRun=null;recorder=null;lockExport(false)}}};
function stopExport(cancelled=false){if(!exportRun)return;exportRun.cancelled=cancelled;if(exportRun.offline){exportRun.workerCancel?.();return}audio.pause();if(recorder&&recorder.state!=='inactive')recorder.stop()}
$('cancel').onclick=()=>stopExport(true);audio.onended=()=>{if(exporting)checkExportEnd();else checkLivePreview()};
for(const k of Object.keys(exportDefaults))$(k).addEventListener('input',updateExportUI);for(const k of Object.keys(reelDefaults))$(k).addEventListener('input',()=>{updateReelUI();invalidate()});function applyReelStandard(initial=false){const values={...reelDefaults,reelPlayedTint:true,reelSiteOn:false,reelSiteThroughout:true,reelHeadline:true,format:'9:16',fps:'60',quality:'standard',container:'mp4',branding:true,showHead:true};for(const [k,v] of Object.entries(values)){if(!initial&&['reelSubtitle','reelPerformer','reelRubric','reelLeft','reelRight','reelTop','reelBottom','reelOwnCrop'].includes(k))continue;const el=$(k);if(el.type==='checkbox')el.checked=v;else el.value=v}resizeVideo();invalidate();if(!initial)record()}$('reelStandard').onclick=()=>applyReelStandard();$('reelCopyCrop').onclick=()=>{for(const k of ['Left','Right','Top','Bottom'])$('reel'+k).value=$(k.toLowerCase()).value;$('reelOwnCrop').checked=true;invalidate();record()};
$('clipStartNow').onclick=()=>{$('clipStart').value=audio.currentTime.toFixed(3);updateExportUI();record()};
$('clipEndNow').onclick=()=>{$('clipEnd').value=Math.min(duration(),audio.currentTime).toFixed(3);updateExportUI();record()};
$('clipReset').onclick=()=>{$('clipEnabled').checked=false;$('clipStart').value='0';$('clipEnd').value='';updateExportUI();record()};
audio.addEventListener('loadedmetadata',updateExportUI);audio.addEventListener('loadedmetadata',projectUI);audio.addEventListener('emptied',projectUI);audio.addEventListener('durationchange',updateExportUI);
for(const k of historyFields){$(k).addEventListener('change',()=>record());$(k).addEventListener('input',()=>projectUI())}
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||!['z','y'].includes(e.key.toLowerCase()))return;const el=e.target;if(el.matches('input:not([type=checkbox]):not([type=range]),textarea,[contenteditable=true]'))return;e.preventDefault();const redo=e.shiftKey||e.key.toLowerCase()==='y';if(cd.open)draftStep(redo);else historyStep(redo)});
// Container: 8-byte magic, 4-byte little-endian JSON length, UTF-8 manifest, then unchanged PDF and audio bytes.
const projectMagic='SCMOT001',projectEncoder=new TextEncoder(),projectDecoder=new TextDecoder();
function signature(){return JSON.stringify({state:snapshot(),mediaRevision})}
function projectDirty(){return !!(pdfFile||soundFile)&&signature()!==projectSaved}
function projectUI(){if(previewRun&&projectBusy)stopLivePreview();const link=$('projectDownload');if(link.dataset.signature&&link.dataset.signature!==signature()){link.hidden=true;if(link.dataset.url)URL.revokeObjectURL(link.dataset.url);delete link.dataset.url;delete link.dataset.signature;link.removeAttribute('href')}const ready=!!pdfFile&&!projectBusy&&!exporting;$('saveProject').disabled=!ready;$('openProject').disabled=projectBusy||exporting;$('scoreAnnotationControls').disabled=projectBusy||exporting;$('addScoreAnnotation').disabled=!pdfFile||!duration();$('projectStatus').textContent=projectBusy?'Working…':!pdfFile?'No project':projectDirty()?($('projectDownload').dataset.signature===signature()?'Download requested · verify file':'Unsaved changes'):'Project saved'}
function scoreFilenameTitle(){return (pdfFile?.name||'').replace(/\.(pdf|png)$/i,'').replace(/[_]+/g,' ').trim()}
function projectName(){return (($('title').value.trim()||pdfFile?.name.replace(/\.(pdf|png)$/i,'')||'ScoreMotion').replace(/[\\/:*?"<>|]+/g,'-').slice(0,120)||'ScoreMotion')+'.scoremotion'}
function packProject(){const state=snapshot(),manifest={version:1,state,position:geometry()?.x??manual,time:audio.currentTime||0,pdf:{name:pdfFile.name,size:pdfFile.size,type:scoreIsPNG?'image/png':'application/pdf'},audio:soundFile?{name:soundFile.name,size:soundFile.size,type:soundFile.type}:null};const m=projectEncoder.encode(JSON.stringify(manifest)),head=new Uint8Array(12);head.set(projectEncoder.encode(projectMagic));new DataView(head.buffer).setUint32(8,m.length,true);return new Blob([head,m,pdfFile,...(soundFile?[soundFile]:[])],{type:'application/octet-stream'})}
async function verifyProjectBlob(blob){if(blob.size<12)throw Error('Project is empty');const h=new Uint8Array(await blob.slice(0,12).arrayBuffer());if(h.length!==12||projectDecoder.decode(h.slice(0,8))!==projectMagic)throw Error('Invalid project header');const n=new DataView(h.buffer).getUint32(8,true);if(n<2||n>16*1024*1024||12+n>blob.size)throw Error('Invalid project manifest length');validateManifest(JSON.parse(await blob.slice(12,12+n).text()),blob.size,12+n);return blob.size}
async function saveProject(){if(!pdfFile||projectBusy||exporting)return;audio.pause();flush();const sig=signature();projectBusy=true;projectUI();try{
 const original=packProject(),expected=snapshot(),bytes=await original.arrayBuffer(),blob=new Blob([bytes],{type:'application/octet-stream'}),size=await verifyProjectBlob(blob);const h=new DataView(bytes),n=h.getUint32(8,true),saved=JSON.parse(projectDecoder.decode(new Uint8Array(bytes,12,n)));if(JSON.stringify(saved.state)!==JSON.stringify(expected))throw Error('Project settings verification failed');
 const url=URL.createObjectURL(blob),link=$('projectDownload');if(link.dataset.url)URL.revokeObjectURL(link.dataset.url);link.dataset.url=url;link.href=url;link.download=projectName().replace(/\.scoremotion$/i,'')+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.scoremotion';link.hidden=false;link.textContent='Download again ('+size.toLocaleString()+' bytes)';link.dataset.signature=sig;
 link.click();status.textContent='Project download requested: '+Object.keys(saved.state.fields).length+' settings and '+saved.state.points.length+' sync points verified. Open the newest dated file.';
 }catch(e){status.textContent='Save failed: '+e.message}finally{projectBusy=false;projectUI()}}
function validateManifest(m,size,offset){if(!m||m.version!==1||!m.pdf||!Number.isSafeInteger(m.pdf.size)||m.pdf.size<1||typeof m.pdf.name!=='string'||(m.pdf.type&&!['application/pdf','image/png'].includes(m.pdf.type)))throw Error('Invalid project manifest');const a=m.audio;if(a&&(!Number.isSafeInteger(a.size)||a.size<1||typeof a.name!=='string'))throw Error('Invalid audio entry');if(offset+m.pdf.size+(a?a.size:0)!==size)throw Error('Incomplete project');const s=m.state;if(!s||!s.fields||!Array.isArray(s.points)||s.points.length>100000||s.points.some(p=>!p||!Number.isFinite(p.t)||p.t<=0||!Number.isFinite(p.x)||p.x<0||p.x>1)||!Number.isFinite(s.startX)||!Number.isFinite(s.endX)||s.startX<0||s.startX>1||s.endX<0||s.endX>1)throw Error('Invalid sync data');s.annotations??=[];if(!Array.isArray(s.annotations)||s.annotations.some(cue=>!ScoreAnnotations.valid(cue)))throw Error('Invalid score annotations');for(const [k,v] of Object.entries(exportDefaults))if(!(k in s.fields))s.fields[k]=v;for(const k of historyFields){const val=s.fields[k];if($(k).type==='checkbox'?typeof val!=='boolean':typeof val!=='string')throw Error('Invalid setting '+k)}const f=s.fields;for(const k of Object.keys(reelDefaults)){const el=$(k);if(el.type==='number'&&(!Number.isFinite(+f[k])||+f[k]<+el.min||+f[k]>+el.max))throw Error('Invalid Reel setting '+k);if(el.tagName==='SELECT'&&!Array.from(el.options).some(o=>o.value===f[k]))throw Error('Invalid Reel option '+k)}if(+f.reelLeft>=+f.reelRight||+f.reelTop>=+f.reelBottom)throw Error('Invalid Reel crop');for(const k of ['left','right','top','bottom','zoom','head'])if(!Number.isFinite(+f[k]))throw Error('Invalid crop or zoom');if(+f.left<0||+f.right>100||+f.left>=+f.right||+f.top<0||+f.bottom>100||+f.top>=+f.bottom||+f.zoom<15||+f.zoom>90||+f.head<5||+f.head>90||!Object.hasOwn(presets,f.format)||!['30','60'].includes(f.fps)||!['standard','max'].includes(f.quality)||!['mp4','webm'].includes(f.container)||['clipStart','clipEnd','fadeIn','fadeOut'].some(k=>!Number.isFinite(+f[k])||+f[k]<0)||+f.fadeIn>10||+f.fadeOut>10)throw Error('Invalid view settings');s.points.sort((a,b)=>a.t-b.t);if(s.points.some((p,i)=>i&&p.t<=s.points[i-1].t))throw Error('Duplicate sync times');return m}
async function openProjectFile(file,handle){projectBusy=true;projectUI();try{const head=new Uint8Array(await file.slice(0,12).arrayBuffer());if(head.length!==12||projectDecoder.decode(head.slice(0,8))!==projectMagic)throw Error('Not a ScoreMotion project');const len=new DataView(head.buffer).getUint32(8,true);if(len<2||len>16*1024*1024||12+len>file.size)throw Error('Invalid manifest length');const offset=12+len,m=validateManifest(JSON.parse(await file.slice(12,offset).text()),file.size,offset);const p=new File([file.slice(offset,offset+m.pdf.size)],m.pdf.name,{type:m.pdf.type||'application/pdf'}),a=m.audio?new File([file.slice(offset+m.pdf.size)],m.audio.name,{type:m.audio.type||''}):null;const next=await loadScore(p);audio.pause();gen++;tileCache.clear();doc=next.doc;page=next.page;scoreIsPNG=next.png;viewport=page.getViewport({scale:1});pdfFile=p;soundFile=a;mediaRevision++;if(blobURL)URL.revokeObjectURL(blobURL);blobURL=a?URL.createObjectURL(a):null;if(a){audio.src=blobURL;const t=Number.isFinite(m.time)?Math.max(0,m.time):0;audio.addEventListener('loadedmetadata',()=>{if(soundFile!==a)return;audio.currentTime=Math.min(t,audio.duration||0);internalAudioTime=audio.seeking?audio.currentTime:null;request()},{once:true})}else{audio.removeAttribute('src');audio.load()}$('pdf').value='';$('audioFile').value='';$('detect').disabled=$('visualCrop').disabled=false;restore(m.state);const restored=snapshot();for(const k of historyFields){if(restored.fields[k]!==m.state.fields[k])throw Error('Could not restore setting '+k)}manual=clamp(Number.isFinite(m.position)?m.position:0,0,1);following=false;$('position').value=Math.round(manual*100000);$('positionLabel').value=(manual*100).toFixed(3)+'%';resetHistory();projectHandle=handle||null;projectSaved=signature();request();status.textContent='Project opened: '+p.name+(a?' · '+a.name:'')+' · '+Object.keys(m.state.fields).length+' settings restored · '+points.length+' sync points'}catch(e){status.textContent='Open failed: '+e.message}finally{projectBusy=false;projectUI()}}
function chooseProject(){if(projectBusy||exporting)return;if(projectDirty()&&!confirm('Discard unsaved project changes?'))return;$('projectIn').value='';$('projectIn').click()}
$('openProject').onclick=chooseProject;$('projectIn').onchange=()=>{const f=$('projectIn').files[0];if(f)openProjectFile(f,null)};$('saveProject').onclick=saveProject;$('projectDownload').addEventListener('click',()=>{status.textContent='Project download requested. Check the downloaded file.';projectUI()});
const projectDrop=$('projectDrop');
function hasFiles(e){return Array.from(e.dataTransfer?.types||[]).includes('Files')}
for(const type of ['dragenter','dragover'])projectDrop.addEventListener(type,e=>{if(!hasFiles(e))return;e.preventDefault();e.dataTransfer.dropEffect=projectBusy||exporting?'none':'copy';projectDrop.classList.add('drop-active')});
projectDrop.addEventListener('dragleave',e=>{if(!projectDrop.contains(e.relatedTarget))projectDrop.classList.remove('drop-active')});
projectDrop.addEventListener('drop',e=>{e.preventDefault();projectDrop.classList.remove('drop-active');if(projectBusy||exporting)return;const f=e.dataTransfer.files[0];if(!f||!/\.scoremotion$/i.test(f.name)){status.textContent='Drop a .scoremotion project file here.';return}if(projectDirty()&&!confirm('Discard unsaved project changes?'))return;openProjectFile(f,null)});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&!cd.open){const key=e.key.toLowerCase();if(key==='s'){e.preventDefault();saveProject()}else if(key==='o'){e.preventDefault();chooseProject()}}});
window.addEventListener('beforeunload',e=>{if(projectDirty()){e.preventDefault();e.returnValue=''}});
function showAnnotation(cue){
 if(!page||exporting||projectBusy)return;
 const base=crop();
 if(!base)return;
 const time=clamp(cue.time,0,duration());
 if(duration())seekPreviewAudio(time);
 moveTo(cue.scoreX===undefined?position(time):(cue.scoreX-base.l)/base.w);
 cv.scrollIntoView({block:'nearest'});
}

function drawAnnotationControls(){
 const list=$('scoreAnnotationList');
 list.replaceChildren();
 scoreAnnotations.forEach((cue,index)=>{
  const row=document.createElement('div');
  row.className='score-annotation';
  const addField=(key,title,attributes,style)=>{
   const label=document.createElement('label'),input=document.createElement('input');
   label.className=style;
   label.append(title,input);
   Object.assign(input,attributes);
   if(input.type==='checkbox')input.checked=cue[key];
   else input.value=cue[key];
   input.oninput=()=>{
    const value=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value;
    const changed={...scoreAnnotations[index],[key]:value};
    if(key==='time'&&value!==scoreAnnotations[index].time)delete changed.scoreX;
    if(!ScoreAnnotations.valid(changed))return;
    scoreAnnotations[index]=changed;
    projectUI();
    request();
   };
   input.onchange=()=>{
    if(input.type!=='checkbox')input.value=scoreAnnotations[index][key];
    record();
   };
   row.append(label);
  };
  addField('time','Audio time (s)',{type:'number',min:0,step:.001},'annotation-time');
  addField('text','Annotation',{type:'text',placeholder:'e.g. Follow the rhythm',maxLength:ScoreAnnotations.maxTextLength},'annotation-text');
  addField('height','Height above score (%)',{type:'number',min:0,max:100,step:1},'annotation-height');
  addField('angle','Tilt (°)',{type:'number',min:-ScoreAnnotations.maxAngle,max:ScoreAnnotations.maxAngle,step:1},'annotation-angle');
  addField('italic','Italic',{type:'checkbox'},'annotation-italic reel-check');
  const show=document.createElement('button');
  show.type='button';
  show.className='crop-secondary annotation-show';
  show.title='Show annotation in preview';
  show.setAttribute('aria-label','Show annotation '+(index+1)+' in preview');
  show.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>';
  show.onclick=()=>showAnnotation(scoreAnnotations[index]);
  const remove=document.createElement('button');
  remove.type='button';
  remove.className='crop-secondary';
  remove.textContent='Remove';
  remove.setAttribute('aria-label','Remove annotation '+(index+1));
  remove.onclick=()=>{
   flush();
   scoreAnnotations.splice(index,1);
   drawAnnotationControls();
   record();
   request();
  };
  row.append(show,remove);
  list.append(row);
 });
}
$('addScoreAnnotation').onclick=()=>{
 const base=crop();
 if(!base)return;
 flush();
 const cue={time:Math.round(audio.currentTime*1000)/1000,text:'',height:50,angle:0,italic:false};
 if(!following)cue.scoreX=base.l+manual*base.w;
 scoreAnnotations.push(cue);
 drawAnnotationControls();
 $('scoreAnnotationList').lastElementChild.querySelector('[type=text]').focus();
 record();
 request();
};

applyReelStandard(true);resetHistory();projectUI();updateExportUI();updateReelUI();
function clearLivePreview(message){previewToken++;previewRun=null;$('livePreview').disabled=exporting;$('stopPreview').disabled=true;$('livePreviewStatus').textContent=message}
function stopLivePreview(message='Preview paused.'){
 const r=previewRun;
 if(!r)return;
 previewTime??=r.outroClock==null?audio.currentTime:r.end+(performance.now()-r.outroClock)/1000;
 audio.pause();clearLivePreview(message);request();
}

audio.addEventListener('loadstart',()=>{internalAudioTime=null;previewTime=null;request()});
audio.addEventListener('seeked',()=>{internalAudioTime=null});
audio.addEventListener('seeking',()=>{
 if(exporting||projectBusy||audio.currentTime===internalAudioTime)return;
 previewTime=null;
 following=true;
 const r=previewRun;
 if(r?.started&&(audio.paused||r.outroClock!=null||audio.currentTime<r.start||audio.currentTime>=r.end))clearLivePreview('');
 else if(!r)$('livePreviewStatus').textContent='';
 request();
});
function seekPreviewAudio(time){
 if(time===audio.currentTime)return;
 audio.currentTime=time;
 internalAudioTime=audio.seeking?audio.currentTime:null;
}

$('previewTimeline').oninput=()=>{
 const timing=previewTiming();
 if(!timing||exporting||projectBusy)return;
 const time=timing.start+num('previewTimeline');
 audio.pause();
 if(previewRun)clearLivePreview('');
 else $('livePreviewStatus').textContent='';
 following=true;
 previewTime=time;
 // The canvas can show the silent closing card beyond the last audio sample.
 seekPreviewAudio(Math.min(time,timing.end));
 request();
};
function finishLivePreview(r){
 previewTime=r.visualEnd;
 stopLivePreview('Preview finished.');
}
function checkLivePreview(){
 const r=previewRun;
 if(!r?.started)return;
 if(r.outroClock!=null){
  if(performance.now()-r.outroClock>=r.outro.extension*1000)finishLivePreview(r);
  else request();
  return;
 }
 if(audio.currentTime>=r.end||audio.ended){
  audio.pause();
  if(r.outro.extension>0){r.outroClock=performance.now();request()}
  else finishLivePreview(r);
 }else $('livePreviewStatus').textContent='Playing preview · '+Math.max(0,audio.currentTime-r.start).toFixed(1)+' / '+(r.visualEnd-r.start).toFixed(1)+' s';
}
$('livePreview').onclick=async()=>{
 if(exporting||projectBusy)return;
 if(previewRun)stopLivePreview();
 const out=$('livePreviewStatus');
 if(!page||!soundFile||!duration()){out.textContent='Load score and audio first.';return}
 const r=previewTiming();
 if(!r){out.textContent='Invalid audio selection.';return}
 const token=++previewToken;
 const current=previewTime??audio.currentTime;
 const from=current>=r.start&&current<r.visualEnd?current:r.start;
 previewTime=null;previewRun=r;$('livePreview').disabled=true;$('stopPreview').disabled=false;out.textContent='Starting preview…';
 try{
  audio.pause();following=true;
  if(from>=r.end){
   r.outroClock=performance.now()-(from-r.end)*1000;
   r.started=true;out.textContent='Playing closing card…';request();
   return;
  }
  audio.currentTime=from;await render(from);
  if(token!==previewToken)return;
  await audio.play();
  if(token!==previewToken)return;
  r.started=true;request();
 }catch(e){if(token===previewToken)stopLivePreview('Preview failed: '+e.message)}
};
$('stopPreview').onclick=()=>stopLivePreview();
})();
