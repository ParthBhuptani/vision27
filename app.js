"use strict";
const $=id=>document.getElementById(id),el=(tag,props,...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const PHONES=[["This phone"],["iPhone 17, 17 Pro, 16 Pro",1206,2622],["iPhone 17 Pro Max, 16 Pro Max",1320,2868],["iPhone 16, 15, 15 Pro, 14 Pro",1179,2556],["iPhone 16 Plus, 15 Plus, 15 Pro Max",1290,2796],["iPhone Air",1260,2736],["iPhone 14, 13, 12",1170,2532],["Samsung Galaxy S25, S24",1080,2340],["Samsung Galaxy S25 Ultra, S24 Ultra",1440,3120],["Google Pixel 9, 10",1080,2424],["Google Pixel 9 Pro, 10 Pro",1280,2856]];
const EX=[["Paris","12 Apr 2027","tower","cutout",.23,.34,.36,-2],["Mountain lake","Aug 2027","lake","print",.72,.32,.44,4],["Adopt a puppy","Jun 2027","puppy","cutout",.76,.535,.32,3],["Tokyo","5 Oct 2027","city","pass",.37,.71,.66,-3],["House deposit","Dec 2027","house","note",.36,.835,.66,2],["Marathon","3 Oct 2027","run","bib",.25,.56,.38,-5],["Read 24 books","Dec 2027","","",.78,.79,.36,3]];
const examples=()=>EX.map((e,i)=>({id:i+1,title:e[0],date:e[1],art:e[2],style:e[3],x:e[4],y:e[5],w:e[6],rot:e[7],example:true}));
let S={board:"cork",device:0,match:true,view:"lock",goals:examples()},nid=100,sel=null,hist=[],ver=0;

/* ---------- storage (this device only) ---------- */
const db=new Promise(res=>{try{const r=indexedDB.open("vision27",1);r.onupgradeneeded=()=>r.result.createObjectStore("s");r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}});
const idb=(mode,fn)=>db.then(d=>new Promise(res=>{if(!d)return res();try{const q=fn(d.transaction("s",mode).objectStore("s"));q.onsuccess=()=>res(q.result);q.onerror=()=>res()}catch(e){res()}}));
let saveT;const persist=()=>idb("readwrite",s=>s.put(S,"state"));const save=()=>{clearTimeout(saveT);saveT=setTimeout(persist,400)};
addEventListener("pagehide",persist);

/* ---------- images and sticker cache ---------- */
const imgs=new Map();
function load(url){let e=imgs.get(url);if(!e){const i=new Image();e={i,p:new Promise(r=>{i.onload=i.onerror=r})};i.src=url;imgs.set(url,e)}return e}
const ready=()=>Promise.all([{src:S.bg},...S.goals].flatMap(g=>[g.src,g.cut].filter(Boolean).map(u=>load(u).p)));
const has=g=>!!(g.src||g.art);
const source=(g,style)=>g.src?load(style==="cutout"&&g.cut&&!g.full?g.cut:g.src).i:g.art?art(g.art):null;
const stats=new WeakMap();
function mean(i){let m=stats.get(i);if(!m){const x=mk(16,16).getContext("2d");x.drawImage(i,0,0,16,16);const d=x.getImageData(0,0,16,16).data;let s=[0,0,0],n=0;for(let k=0;k<d.length;k+=4)if(d[k+3]>128){s[0]+=d[k];s[1]+=d[k+1];s[2]+=d[k+2];n++}stats.set(i,m=s.map(v=>v/(n||1)))}return m}
/* gently pull each uploaded photo towards the average of all uploads */
function toned(img,g){if(!S.match||!g.src)return img;const all=S.goals.filter(q=>q.src).map(q=>load(q.src).i).filter(i=>i.width);if(all.length<2)return img;
 const avg=[0,1,2].map(k=>all.reduce((a,i)=>a+mean(i)[k],0)/all.length),m=mean(load(g.src).i),gain=avg.map((v,k)=>Math.min(1.25,Math.max(.8,1+(v/(m[k]||1)-1)*.5)));
 const c=mk(img.width,img.height),x=c.getContext("2d");x.drawImage(img,0,0);const d=x.getImageData(0,0,c.width,c.height),p=d.data;for(let i=0;i<p.length;i+=4){p[i]*=gain[0];p[i+1]*=gain[1];p[i+2]*=gain[2]}x.putImageData(d,0,0);return c}
const stickers=new Map();
function piece(g,style=g.style){const img=has(g)?source(g,style):null;if(img&&!img.width)return mk(10,10);
 const key=[ver,style,g.id,g.title,g.date,g.art,g.rev,g.full,g.reached].join("|");let c=stickers.get(key);
 if(!c){c=sticker(style,img&&toned(img,g),g.title,g.date,COLORS[g.id%COLORS.length]);if(g.reached){const x=c.getContext("2d"),s=c.width/600;x.save();x.translate(c.width/2,c.height/2);x.rotate(-.25);x.strokeStyle="#15803d";x.lineWidth=14*s;rect(x,"#ffffffdd",-190*s,-65*s,380*s,130*s,18*s);x.strokeRect(-178*s,-53*s,356*s,106*s);text(x,"✓ REACHED",0,3,54*s,"#15803d",330*s,"Block","center");x.restore()}
  stickers.set(key,c);if(stickers.size>90)stickers.delete(stickers.keys().next().value)}
 return c}

/* ---------- composing the wallpaper, with lift and pin-drop motion ---------- */
const calm=matchMedia("(prefers-reduced-motion:reduce)");
const motion=new Map(); /* goal id -> {t:start time, fx, fy, fr: where it moves from} */
let lifted=null,bgCache={key:""};
const ease=t=>1-Math.pow(1-t,3),clamp=t=>Math.min(1,Math.max(0,t));
function size(){const d=PHONES[S.device]||PHONES[0];if(d[1])return[d[1],d[2]];const r=devicePixelRatio||1,w=Math.round(Math.min(screen.width,screen.height)*r),h=Math.round(Math.max(screen.width,screen.height)*r);return h/w>1.6&&w>=600?[Math.min(w,1440),Math.round(Math.min(w,1440)*h/w)]:[1080,2400]}
const box=(g,W)=>{const c=piece(g),w=g.w*W;return{c,w,h:w*c.height/c.width}};
function pin(x,a,b,r,color){x.save();x.shadowColor="#0007";x.shadowBlur=r*.8;x.shadowOffsetX=r*.45;x.shadowOffsetY=r*.6;dot(x,color,a,b,r);x.restore();dot(x,"#0003",a,b-r*.12,r*.66);dot(x,color,a,b-r*.24,r*.62);const g=x.createRadialGradient(a-r*.3,b-r*.5,r*.04,a,b-r*.2,r);g.addColorStop(0,"#ffffffdd");g.addColorStop(.35,"#fff0");g.addColorStop(1,"#0004");dot(x,g,a,b,r)}
function backdrop(W,H,pw){const photo=S.board==="photo"&&S.bg?load(S.bg).i:null,key=[S.board,pw,W,H,photo?S.bg.length+":"+photo.width:""].join("|");
 if(bgCache.key!==key){const c=mk(pw,pw*H/W),x=c.getContext("2d");x.scale(pw/W,pw/W);paintBoard(x,S.board,W,H,photo);bgCache={key,c}}return bgCache.c}
function compose(c,W,H,pw,ui){const ph=Math.round(pw*H/W);if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph}const x=c.getContext("2d");x.setTransform(1,0,0,1,0,0);x.drawImage(ui?backdrop(W,H,pw):exportBg(W,H),0,0,pw,ph);x.setTransform(pw/W,0,0,pw/W,0,0);
 const now=performance.now();let busy=false;
 for(const g of S.goals){const m=ui&&motion.get(g.id);let t=1,move=1;
  if(m){const e=now-m.t,md=m.fx===undefined?0:380;move=md?clamp(e/md):1;t=clamp((e-md)/520);if(move<1||t<1)busy=true;else motion.delete(g.id)}
  const up=ui&&lifted===g,{c:s,w,h}=box(g,W),k=ease(move);
  const px=m&&move<1?m.fx+(g.x-m.fx)*k:g.x,py=m&&move<1?m.fy+(g.y-m.fy)*k:g.y,pr=m&&move<1?m.fr+(g.rot-m.fr)*k:g.rot;
  const flying=up||move<1,settle=m&&move>=1?1+.07*(1-ease(clamp(t/.45))):1,scale=up?1.08:flying?1.05:settle;
  x.save();x.translate(px*W,py*H);x.rotate(pr*Math.PI/180);x.scale(scale,scale);x.shadowColor=flying?"#0008":"#0006";x.shadowBlur=W*(flying?.06:.025)*pw/W;x.shadowOffsetY=W*(flying?.045:.012)*pw/W;x.drawImage(s,-w/2,-h/2,w,h);x.shadowColor="transparent";
  if(!flying&&g.style!=="magnet"&&g.style!=="badge"){const r=W*.025,ax=0,ay=-h/2+W*.024,color=["#d9a82e","#2f62c9","#d8382c","#238a4d"][g.id%4];
   if(!m||t>=1)pin(x,ax,ay,r,color);
   else if(t>.08){const fall=clamp((t-.08)/.47),drop=1-fall*fall;if(fall>=1){const q=(t-.55)/.45;x.strokeStyle=`rgba(255,255,255,${.85*(1-q)})`;x.lineWidth=W*.008*(1-q);x.beginPath();x.arc(ax,ay,r*(1.2+q*2.6),0,7);x.stroke()}
    x.globalAlpha=clamp(fall*3);pin(x,ax+drop*r*1.5,ay-drop*r*5,r*(1+drop*.9),color);x.globalAlpha=1}}
  if(ui&&sel===g.id&&!flying){x.strokeStyle="#fff";x.lineWidth=W*.012;x.strokeRect(-w/2-10,-h/2-10,w+20,h+20);x.strokeStyle="#14533f";x.lineWidth=W*.006;x.setLineDash([W*.025,W*.014]);x.strokeRect(-w/2-10,-h/2-10,w+20,h+20)}
  x.restore()}
 if(ui){phoneUI(x,W,H,c.id==="mini"?"lock":S.view);if(busy)paint()}}
function exportBg(W,H){const c=mk(W,H);paintBoard(c.getContext("2d"),S.board,W,H,S.board==="photo"&&S.bg?load(S.bg).i:null);return c}
function drop(g,delay=0,from){if(calm.matches)return;motion.set(g.id,{t:performance.now()+delay,...from});paint()}
function arrange(random){const n=S.goals.length;if(!n)return;const cols=n<3?1:n>8?3:2,rows=Math.ceil(n/cols),top=.24,bot=.89,ch=(bot-top)/rows,[W,H]=size(),order=S.goals.map((_,i)=>i);
 if(random)order.sort(()=>Math.random()-.5);
 order.forEach((gi,i)=>{const g=S.goals[gi],row=Math.floor(i/cols),inRow=Math.min(cols,n-row*cols),c=piece(g),ratio=c.height/c.width;
  g.w=Math.max(.2,Math.min(.98/cols,ch*H*1.08/ratio/W,.8));g.x=.5+(i%cols-(inRow-1)/2)*(.96/cols);g.y=top+ch*(row+.5);g.rot=random?Math.round(Math.random()*12-6):[-3,3,2,-2][i%4]})}

/* ---------- painting, batched per frame ---------- */
let queued=false,miniSeen=true;
function paint(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;const[W,H]=size();
 if(!$("arrange").hidden){$("stage").style.aspectRatio=W+"/"+H;compose($("stage"),W,H,Math.min(720,W),true)}
 else if(miniSeen){$("mini").style.aspectRatio=W+"/"+H;compose($("mini"),W,H,540,true)}})}
new IntersectionObserver(([e])=>{miniSeen=e.isIntersecting;if(miniSeen)paint()}).observe($("mini"));
function fit(canvas,src,w,h){canvas.width=w;canvas.height=h;const k=Math.min(w/src.width,h/src.height)*.94;canvas.getContext("2d").drawImage(src,(w-src.width*k)/2,(h-src.height*k)/2,src.width*k,src.height*k)}

/* ---------- goal cards (drawn only when near the screen) ---------- */
const lazy=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.draw();lazy.unobserve(e.target)}}),{rootMargin:"300px"});
function card(g){const d=el("article",{className:"goal"});let timer;
 const thumb=el("canvas"),photo=el("button",{className:"thumb",ariaLabel:"Choose photo"},thumb,el("span",{innerHTML:'<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0"/></svg>'}));
 const styles=el("div",{className:"styles"});
 const thumbs=()=>fit(thumb,piece(g),160,192);
 const drawStyles=()=>{[...styles.children].forEach(b=>{fit(b.firstChild,piece(g,b.dataset.s),152,152);b.setAttribute("aria-pressed",g.style===b.dataset.s)})};
 if(has(g))for(const[k,name]of STYLES){const b=el("button",{},el("canvas"),name);b.dataset.s=k;b.onclick=()=>{g.style=k;if(k==="cutout"&&g.src&&!g.cut){g.cut=autoCut(load(g.src).i);load(g.cut).p.then(()=>{g.rev=Date.now();refresh()})}else refresh()};styles.append(b)}
 d.draw=()=>{thumbs();drawStyles()};
 const refresh=()=>{d.draw();paint();save();if(g.src)tools()};
 const field=(key,ph,label)=>el("input",{className:"field",value:g[key],placeholder:ph,maxLength:key==="title"?40:20,ariaLabel:label,oninput:e=>{g[key]=e.target.value;g.example=false;clearTimeout(timer);timer=setTimeout(refresh,250)}});
 photo.onclick=()=>{$("one").onchange=async e=>{const f=e.target.files[0];e.target.value="";const u=f&&await read(f);if(!u)return;Object.assign(g,{src:u,art:"",cut:null,example:false,rev:Date.now()});if(!g.style)g.style="print";await load(u).p;ver++;renderGoals();paint();save()};$("one").click()};
 const opts=el("div",{className:"opts"}),toolBox=el("span");
 function tools(){toolBox.textContent="";toolBox.style.cssText="display:contents";if(!g.src||g.style!=="cutout")return;
  const seg=el("div",{className:"seg"});[["Cut out",false],["Full photo",true]].forEach(([n,v])=>{const b=el("button",{textContent:n,onclick:()=>{g.full=v;refresh()}});b.setAttribute("aria-pressed",!!g.full===v);seg.append(b)});
  toolBox.append(seg,el("button",{className:"link",textContent:"Touch up",onclick:()=>openTouch(g,refresh)}))}
 const reached=el("input",{type:"checkbox",checked:!!g.reached,onchange:e=>{g.reached=e.target.checked;refresh()}});
 opts.append(toolBox,el("label",{},reached," Goal reached"));
 d.append(el("div",{className:"head"},photo,el("div",{},field("title","Your goal","Goal"),field("date","By when?","Target date")),el("button",{className:"x",textContent:"✕",ariaLabel:"Remove goal",onclick:()=>{S.goals=S.goals.filter(q=>q!==g);ver++;renderGoals();paint();save()}})),styles,opts);
 tools();lazy.observe(d);return d}
function renderGoals(){$("goals").replaceChildren(...S.goals.map(card));$("count").textContent=S.goals.length+" of 12";$("exNote").hidden=!S.goals.some(g=>g.example);$("addGoal").disabled=$("addPhotos").disabled=S.goals.length>=12}

/* ---------- adding goals ---------- */
async function read(file,max=1100){const url=URL.createObjectURL(file);try{const i=new Image();i.src=url;await i.decode();const k=Math.min(1,max/Math.max(i.width,i.height)),c=mk(i.width*k,i.height*k);c.getContext("2d").drawImage(i,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.86)}catch(e){alertLine("That file couldn’t be opened. Try a JPG or PNG.");return null}finally{URL.revokeObjectURL(url)}}
function alertLine(m){$("count").textContent=m}
async function addFiles(list){let added=0;for(const f of list){if(S.goals.length>=12&&!S.goals.some(g=>g.example))break;const u=await read(f);if(!u)continue;
  if(!added&&S.goals.every(g=>g.example))S.goals=[];if(S.goals.length>=12)break;S.goals.push({id:++nid,title:"",date:"",src:u,style:"print",x:.5,y:.5,w:.4,rot:0});added++}
 if(!added)return;await ready();ver++;arrange();renderGoals();paint();save()}
$("addPhotos").onclick=()=>$("files").click();
$("files").onchange=e=>{const l=[...e.target.files];e.target.value="";addFiles(l)};
addEventListener("dragover",e=>e.preventDefault());addEventListener("drop",e=>{e.preventDefault();addFiles([...e.dataTransfer.files].filter(f=>f.type.startsWith("image/")))});
$("addGoal").onclick=()=>{if(S.goals.length>=12)return;S.goals.push({id:++nid,title:"",date:"",style:"",x:.5,y:.6,w:.38,rot:-3});arrange();renderGoals();paint();save();$("goals").lastChild.querySelector("input.field").focus()};
$("empty").onclick=()=>{S.goals=[];renderGoals();paint();save()};

/* ---------- board and phone ---------- */
function swatch(c,id){const x=c.getContext("2d");x.clearRect(0,0,150,150);
 if(id==="photo"&&!(S.bg&&load(S.bg).i.width)){x.fillStyle="#e8efe9";x.fillRect(0,0,150,150);x.strokeStyle="#14533f";x.lineWidth=7;x.lineCap="round";x.beginPath();x.moveTo(75,50);x.lineTo(75,100);x.moveTo(50,75);x.lineTo(100,75);x.stroke();return}
 paintBoard(x,id,id==="photo"?150:430,id==="photo"?150:430,S.bg&&load(S.bg).i)}
for(const[id,name]of[["photo","Your photo"],...BOARDS]){const c=mk(150,150),b=el("button",{type:"button",role:"radio"},c,name);b.dataset.id=id;
 b.onclick=()=>{if(id==="photo"&&(!S.bg||S.board==="photo"))return $("bgFile").click();S.board=id;marks();paint();save()};b.draw=()=>swatch(c,id);$("boards").append(b);lazy.observe(b)}
$("bgFile").onchange=async e=>{const f=e.target.files[0];e.target.value="";const u=f&&await read(f,2400);if(!u)return;await load(u).p;S.bg=u;S.board="photo";$("boards").firstChild.draw();marks();paint();save()};
const marks=()=>{[...$("boards").children].forEach(b=>b.setAttribute("aria-checked",b.dataset.id===S.board));$("bgNote").hidden=S.board!=="photo"};
$("changeBg").onclick=()=>$("bgFile").click();
const isIOS=/iPhone|iPad/.test(navigator.userAgent);
const sized=()=>{document.documentElement.classList.toggle("ios",S.device?PHONES[S.device][0].startsWith("iPhone"):isIOS);const[W,H]=size();$("sized").textContent=(S.device?"Sized for "+PHONES[S.device][0]:"Sized for this phone")+` · ${W} × ${H}`;$("devName").textContent=PHONES[S.device][0]};
PHONES.forEach((p,i)=>$("devList").append(el("label",{},el("span",{textContent:p[0]}),el("input",{type:"radio",name:"dev",value:i,onclick:()=>{S.device=i;sized();paint();save();$("devices").close()}}))));
$("device").onclick=()=>{$("devList").querySelectorAll("input")[S.device].checked=true;$("devices").showModal()};
$("devices").onclick=e=>{if(e.target===$("devices"))$("devices").close()};
$("match").onchange=e=>{S.match=e.target.checked;ver++;renderGoals();paint();save()};
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>$(b.dataset.go).scrollIntoView());

/* ---------- full-screen arranger ---------- */
const snap=()=>{hist.push(S.goals.map(g=>[g,g.x,g.y,g.w,g.rot]));if(hist.length>40)hist.shift()};
function lock(on){document.body.style.overflow=on?"hidden":""}
function openArrange(){$("arrange").hidden=false;lock(true);sel=null;hist=[];controls();S.goals.forEach((g,i)=>drop(g,120+i*90));paint();$("done").focus()}
$("openArrange").onclick=openArrange;document.querySelector("[data-arrange]").onclick=openArrange;
$("done").onclick=()=>{$("arrange").hidden=true;lock(false);sel=null;lifted=null;motion.clear();paint();save()};
addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("arrange").hidden)$("done").click();if(!$("ready").hidden)$("closeReady").click()}});
let base=null;
function controls(){const g=S.goals.find(g=>g.id===sel);$("tools").hidden=!g;$("hint").hidden=!!g;if(g){if(base?.g!==g)base={g,w:g.w,rot:g.rot};$("itemName").textContent=g.title||"Your goal";$("itemReset").style.visibility=g.w===base.w&&g.rot===base.rot?"hidden":"visible"}else base=null;[...$("views").querySelectorAll("button")].forEach((b,i)=>{const on=b.dataset.v===S.view;b.setAttribute("aria-pressed",on);if(on)$("views").style.setProperty("--i",i)})}
const nudge=fn=>{const g=S.goals.find(g=>g.id===sel);if(!g)return;snap();fn(g);controls();paint();save()};
$("smaller").onclick=()=>nudge(g=>g.w=Math.max(.18,g.w/1.08));$("bigger").onclick=()=>nudge(g=>g.w=Math.min(1,g.w*1.08));
$("left").onclick=()=>nudge(g=>g.rot-=4);$("right").onclick=()=>nudge(g=>g.rot+=4);
$("itemReset").onclick=()=>nudge(g=>Object.assign(g,{w:base.w,rot:base.rot}));
for(const[v,n]of[["lock","Lock screen"],["home","Home screen"],["board","Board only"]]){const b=el("button",{textContent:n,onclick:()=>{S.view=v;controls();paint();save()}});b.dataset.v=v;$("views").append(b)}
$("undo").onclick=()=>{const h=hist.pop();if(!h)return;h.forEach(([g,x,y,w,rot])=>Object.assign(g,{x,y,w,rot}));controls();paint();save()};
const rearrange=random=>{snap();const was=S.goals.map(g=>({fx:g.x,fy:g.y,fr:g.rot}));arrange(random);S.goals.forEach((g,i)=>drop(g,i*45,was[i]));controls();paint();save()};
$("reset").onclick=()=>rearrange(false);$("shuffle").onclick=()=>rearrange(true);
const stage=$("stage"),fingers=new Map();let drag=null,pinch=null;
const point=e=>{const r=stage.getBoundingClientRect(),[W,H]=size();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H,W,H}};
stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);const p=point(e);fingers.set(e.pointerId,p);
 if(fingers.size===2){const g=S.goals.find(g=>g.id===sel);if(g){const[a,b]=[...fingers.values()];if(!drag?.moved)snap();lifted=g;pinch={g,d:Math.hypot(a.x-b.x,a.y-b.y),a:Math.atan2(b.y-a.y,b.x-a.x),w:g.w,rot:g.rot};drag=null}return}
 const g=[...S.goals].reverse().find(g=>{const{w,h}=box(g,p.W),a=-g.rot*Math.PI/180,dx=p.x-g.x*p.W,dy=p.y-g.y*p.H;return Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<w/2&&Math.abs(dx*Math.sin(a)+dy*Math.cos(a))<h/2});
 sel=g?g.id:null;drag=g?{g,dx:g.x-p.x/p.W,dy:g.y-p.y/p.H,x:p.x,y:p.y,moved:false}:null;controls();paint()};
stage.onpointermove=e=>{if(!fingers.has(e.pointerId))return;const p=point(e);fingers.set(e.pointerId,p);
 if(pinch&&fingers.size===2){const[a,b]=[...fingers.values()];pinch.g.w=Math.min(1,Math.max(.18,pinch.w*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d));pinch.g.rot=pinch.rot+(Math.atan2(b.y-a.y,b.x-a.x)-pinch.a)*180/Math.PI;controls();paint()}
 else if(drag){if(!drag.moved){if(Math.hypot(p.x-drag.x,p.y-drag.y)<p.W*.012)return;snap();drag.moved=true;lifted=drag.g;motion.delete(drag.g.id);S.goals=S.goals.filter(q=>q!==drag.g).concat(drag.g);navigator.vibrate?.(8)}drag.g.x=Math.min(1,Math.max(0,p.x/p.W+drag.dx));drag.g.y=Math.min(1,Math.max(0,p.y/p.H+drag.dy));paint()}};
stage.onpointerup=stage.onpointercancel=e=>{fingers.delete(e.pointerId);if(fingers.size<2)pinch=null;if(!fingers.size){drag=null;if(lifted){drop(lifted);lifted=null;navigator.vibrate?.(14)}paint()}save()};

/* ---------- cut-out: colour based, with brush touch up ---------- */
function mask(img,tol){const w=img.width,h=img.height,c=mk(w,h).getContext("2d");c.drawImage(img,0,0);const p=c.getImageData(0,0,w,h).data,m=new ImageData(w,h),seen=new Uint8Array(w*h),q=new Int32Array(w*h);let head=0,tail=0;
 const border=[];for(let x=0;x<w;x+=4)border.push(x,(h-1)*w+x);for(let y=0;y<h;y+=4)border.push(y*w,y*w+w-1);
 const t2=tol*tol,add=(n,ref)=>{if(seen[n])return;const a=n*4,b=ref*4,d=(p[a]-p[b])**2+(p[a+1]-p[b+1])**2+(p[a+2]-p[b+2])**2;if(d<t2){seen[n]=1;origin[n]=ref;q[tail++]=n;m.data[a+2]=255;m.data[a+3]=255}};
 const origin=new Int32Array(w*h);border.forEach(n=>add(n,n));
 while(head<tail){const n=q[head++],x=n%w,o=origin[n];if(x>0)add(n-1,o);if(x<w-1)add(n+1,o);if(n>=w)add(n-w,o);if(n<w*(h-1))add(n+w,o)}
 const out=mk(w,h);out.getContext("2d").putImageData(m,0,0);return out}
function apply(img,m){const c=mk(img.width,img.height),x=c.getContext("2d");x.drawImage(img,0,0);x.globalCompositeOperation="destination-out";x.drawImage(m,0,0,c.width,c.height);return c.toDataURL("image/png")}
const autoCut=img=>apply(img,mask(img,42));
let T=null;const ec=$("ec");
const redraw=()=>{const x=ec.getContext("2d");x.clearRect(0,0,ec.width,ec.height);x.drawImage(T.img,0,0);x.globalAlpha=.6;x.drawImage(T.m,0,0);x.globalAlpha=1};
async function openTouch(g,done){const img=load(g.src).i,m=mk(img.width,img.height),x=m.getContext("2d");
 if(g.cut){const c=load(g.cut);await c.p;x.fillStyle="#00f";x.fillRect(0,0,m.width,m.height);x.globalCompositeOperation="destination-out";x.drawImage(c.i,0,0);x.globalCompositeOperation="source-over"}else x.drawImage(mask(img,42),0,0);
 T={g,img,m,done,undo:[],keep:false};ec.width=img.width;ec.height=img.height;$("touch").hidden=false;lock(true);mode(false);redraw()}
const step=()=>{T.undo.push(T.m.getContext("2d").getImageData(0,0,T.m.width,T.m.height));if(T.undo.length>10)T.undo.shift()};
function mode(k){T.keep=k;$("mKeep").setAttribute("aria-pressed",k);$("mRem").setAttribute("aria-pressed",!k)}
$("mKeep").onclick=()=>mode(true);$("mRem").onclick=()=>mode(false);
$("eUndo").onclick=()=>{const d=T.undo.pop();if(d){T.m.getContext("2d").putImageData(d,0,0);redraw()}};
$("tol").onchange=e=>{step();const x=T.m.getContext("2d");x.clearRect(0,0,T.m.width,T.m.height);x.drawImage(mask(T.img,+e.target.value),0,0);redraw()};
let last=null;function stroke(e){const r=ec.getBoundingClientRect(),k=ec.width/r.width,p=[(e.clientX-r.left)*k,(e.clientY-r.top)*k],x=T.m.getContext("2d");x.globalCompositeOperation=T.keep?"destination-out":"source-over";x.strokeStyle="#00f";x.lineCap="round";x.lineWidth=$("brush").value*2*k;x.beginPath();x.moveTo(...(last||p));x.lineTo(p[0]+.1,p[1]);x.stroke();x.globalCompositeOperation="source-over";last=p;redraw()}
ec.onpointerdown=e=>{step();last=null;ec.setPointerCapture(e.pointerId);stroke(e)};ec.onpointermove=e=>{if(e.buttons)stroke(e)};
const closeTouch=()=>{$("touch").hidden=true;lock(false);T=null};
$("eCancel").onclick=closeTouch;
$("eUse").onclick=async()=>{const{g,done}=T;g.cut=apply(T.img,T.m);g.full=false;await load(g.cut).p;g.rev=Date.now();closeTouch();done()};

/* ---------- download ---------- */
let cap=null,blob=null,outURL="";window.claude?.use?.("downloads").then(d=>cap=d);
async function deliver(){try{if(cap){await cap.save({filename:"vision27-wallpaper.png",data:blob});$("status").textContent="Saved. Open it in your gallery and choose Set as wallpaper."}
  else if(!window.claude){el("a",{href:outURL,download:"vision27-wallpaper.png"}).click();$("status").textContent="It’s in your Downloads. Open it and choose Set as wallpaper."}
  else $("status").textContent="Press and hold the picture to save it."}catch(e){$("status").textContent="Not saved. Press and hold the picture to save it."}}
document.querySelector("[data-download]").onclick=async e=>{const b=e.currentTarget,label=b.innerHTML;b.disabled=true;b.textContent="Making your wallpaper…";
 try{await Promise.all([ready(),document.fonts.ready]);const[W,H]=size(),c=mk(1,1);compose(c,W,H,W,false);blob=await new Promise(r=>c.toBlob(r,"image/png"));if(outURL)URL.revokeObjectURL(outURL);outURL=URL.createObjectURL(blob);$("out").src=outURL;$("ready").hidden=false;lock(true);await deliver()}
 finally{b.disabled=false;b.innerHTML=label}};
$("again").onclick=deliver;
$("closeReady").onclick=()=>{$("ready").hidden=true;lock(false)};
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$("status").textContent="Link copied."}catch(e){$("status").textContent="Copy the address from your browser bar."}};

/* ---------- start ---------- */
(async()=>{const old=await Promise.race([idb("readonly",s=>s.get("state")),new Promise(r=>setTimeout(r,1200))]);if(old?.goals){S={...S,...old};if(S.board!=="photo"&&!BOARDS.some(b=>b[0]===S.board))S.board="cork";if(!PHONES[S.device])S.device=0;nid=Math.max(100,...S.goals.map(g=>g.id))}
 if(!window.claude&&location.protocol==="https:")$("share").href+="&url="+encodeURIComponent(location.origin);
 $("match").checked=S.match;marks();sized();
 await Promise.race([Promise.all(["800 40px Block","800 40px Cond","40px Hand","500 40px SG","700 40px SG"].map(f=>document.fonts.load(f))).catch(()=>{}),new Promise(r=>setTimeout(r,2500))]);
 await ready();ver++;$("boards").firstChild.draw();renderGoals();paint();
 const sample=[["pass",3],["bib",5],["cutout",2],["print",1],["note",4],["",6]],all=examples();
 for(const[style,i]of sample){const meta=STYLES.find(s=>s[0]===style)||["","Sticky note","For a goal without a photo"],c=el("canvas"),d=el("div",{},c,el("b",{textContent:meta[1]}),el("span",{textContent:meta[2]}));d.draw=()=>fit(c,piece({...all[i],id:all[i].id+50},style),360,360);lazy.observe(d);$("gallery").append(d)}
})();
