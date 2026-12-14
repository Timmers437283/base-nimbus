const icons=document.getElementById('icons'),lock=document.getElementById('lock'),desk=document.getElementById('desk')
const dockel=document.getElementById('dock'),dapps=document.getElementById('dapps'),launch=document.getElementById('launch'),grip=document.getElementById('grip'),hint=document.getElementById('hint')
const allbox=document.getElementById('all'),find=document.getElementById('find'),allgrid=document.getElementById('allgrid')
const cw=84,ch=94,pad=12
const apps={}
const wins={}
const ins={l:0,t:0,r:0,b:0}
let topz=100,spawned=0

function recall(key,fallback){
  try{const raw=localStorage.getItem('nimbus.'+key);return raw===null?fallback:JSON.parse(raw)}catch(err){return fallback}
}
function keep(key,val){
  try{localStorage.setItem('nimbus.'+key,JSON.stringify(val))}catch(err){}
}

function applywall(item,silent){
  const pick=item||{link:'assets/Wallpapers/sequoia.jpg',kind:'still'}
  desk.querySelectorAll('.wl').forEach(n=>n.remove())
  if(!silent)keep('wall',item?item.link:null)
  let layer
  if(pick.kind==='still'){
    layer=new Image();layer.alt='';layer.className='wl'
    layer.onload=()=>layer.classList.add('in')
  }else{
    layer=document.createElement('video');layer.className='wl'
    layer.muted=true;layer.loop=true;layer.autoplay=true;layer.playsInline=true;layer.preload='auto'
    layer.setAttribute('playsinline','')
    layer.addEventListener('loadeddata',()=>layer.classList.add('in'))
  }
  layer.onerror=()=>{layer.remove();if(item)applywall(null,true)}
  layer.src=pick.link
  desk.insertBefore(layer,desk.firstChild)
  if(pick.kind!=='still')layer.play().catch(()=>{})
}
const wall=recall('wall',null)
applywall(wall?{link:wall,kind:/\.(mp4|webm)$/i.test(wall)?'live':'still'}:null,true)

let slots=recall('slots',null)
if(!slots||typeof slots!=='object')slots={}
let dock=recall('dock',null),side=recall('side','bottom'),dsize=recall('dsize',48)
if(!Array.isArray(dock))dock=null
if(!['bottom','left','right','top'].includes(side))side='bottom'
dsize=Math.min(72,Math.max(36,+dsize||48))

function gridsize(){
  return{cols:Math.max(1,Math.floor((icons.clientWidth-pad)/cw)),rows:Math.max(1,Math.floor((icons.clientHeight-pad)/ch))}
}
function occupied(c,r,skip){
  return [...icons.children].some(n=>n!==skip&&+n.dataset.c===c&&+n.dataset.r===r)
}
function freecell(c,r,skip){
  const g=gridsize();let best=null,bd=1e9
  for(let x=0;x<g.cols;x++)for(let y=0;y<g.rows;y++){
    if(occupied(x,y,skip))continue
    const d=(x-c)**2+(y-r)**2
    if(d<bd){bd=d;best=[x,y]}
  }
  return best||[0,0]
}
function put(el,c,r){
  el.style.left=pad+c*cw+'px';el.style.top=pad+r*ch+'px'
  el.dataset.c=c;el.dataset.r=r
}
function regrid(){
  [...icons.children].forEach(n=>{
    const g=gridsize(),c=Math.min(g.cols-1,+n.dataset.c),r=Math.min(g.rows-1,+n.dataset.r),s=freecell(c,r,n)
    put(n,s[0],s[1]);slots[n.dataset.id]=s
  })
  keep('slots',slots)
}
function layout(){
  const th=dsize+38
  ins.l=ins.t=ins.r=ins.b=0
  ins[{bottom:'b',top:'t',left:'l',right:'r'}[side]]=th
  const st=document.documentElement.style
  st.setProperty('--il',ins.l+'px');st.setProperty('--it',ins.t+'px')
  st.setProperty('--ir',ins.r+'px');st.setProperty('--ib',ins.b+'px')
  st.setProperty('--di',dsize+'px')
  dockel.dataset.side=side
  regrid()
}
function area(){
  return{x:ins.l,y:ins.t,w:innerWidth-ins.l-ins.r,h:innerHeight-ins.t-ins.b}
}

function makeicon(id,fresh){
  const a=apps[id],el=document.createElement('div')
  el.className='app'+(fresh?' fresh':'');el.dataset.id=id
  el.innerHTML='<img alt=""><span></span>'
  el.firstChild.src=a.icon;el.lastChild.textContent=a.name
  const s=slots[id]||[0,0],c=freecell(s[0],s[1],el)
  icons.appendChild(el);put(el,c[0],c[1]);slots[id]=c
  el.addEventListener('dblclick',()=>openapp(id))
  el.addEventListener('pointerdown',e=>grab(e,el))
}
function grab(e,el){
  if(e.button)return
  const sl=el.offsetLeft,st=el.offsetTop,sx=e.clientX,sy=e.clientY
  let moved=false
  el.setPointerCapture(e.pointerId)
  const mv=ev=>{
    if(!moved&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<5)return
    moved=true;el.classList.remove('snap');el.classList.add('lift')
    el.style.left=sl+ev.clientX-sx+'px';el.style.top=st+ev.clientY-sy+'px'
    dockel.classList.toggle('catch',overdock(ev.clientX,ev.clientY))
  }
  const up=ev=>{
    el.removeEventListener('pointermove',mv);el.removeEventListener('pointerup',up)
    dockel.classList.remove('catch')
    if(!moved)return
    el.classList.remove('lift')
    if(overdock(ev.clientX,ev.clientY)){todock(el.dataset.id,dockslot(ev.clientX,ev.clientY,el.dataset.id));return}
    const g=gridsize()
    let c=Math.round((el.offsetLeft-pad)/cw),r=Math.round((el.offsetTop-pad)/ch)
    c=Math.min(g.cols-1,Math.max(0,c));r=Math.min(g.rows-1,Math.max(0,r))
    const spot=freecell(c,r,el)
    el.classList.add('snap')
    put(el,spot[0],spot[1]);slots[el.dataset.id]=spot;keep('slots',slots)
  }
  el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up)
}

function overdock(x,y){
  const r=dockel.getBoundingClientRect()
  return x>r.left-14&&x<r.right+14&&y>r.top-14&&y<r.bottom+14
}
function dockslot(x,y,skip){
  const vert=side==='left'||side==='right'
  let n=0
  dapps.querySelectorAll('.di').forEach(b=>{
    if(b.dataset.id===skip)return
    const r=b.getBoundingClientRect(),mid=vert?r.top+r.height/2:r.left+r.width/2
    if(mid<(vert?y:x))n++
  })
  return n
}
function todock(id,index){
  dock=dock.filter(i=>i!==id)
  dock.splice(index===undefined?dock.length:index,0,id)
  if(slots[id]){
    delete slots[id]
    ;[...icons.children].forEach(n=>{if(n.dataset.id===id)n.remove()})
    keep('slots',slots)
  }
  keep('dock',dock);renderdock()
}
function todesk(id,c,r){
  dock=dock.filter(i=>i!==id)
  keep('dock',dock);renderdock()
  slots[id]=[c,r];makeicon(id,true);keep('slots',slots)
}
function renderdock(){
  dapps.textContent=''
  dock.forEach(id=>{
    const a=apps[id];if(!a)return
    const b=document.createElement('button'),im=document.createElement('img')
    b.className='di';b.dataset.id=id;b.dataset.name=a.title
    im.src=a.icon;im.alt='';b.appendChild(im)
    b.addEventListener('pointerdown',e=>dragdock(e,id,b))
    dapps.appendChild(b)
  })
  markrun()
}
function markrun(){
  dapps.querySelectorAll('.di').forEach(b=>b.classList.toggle('run',!!wins[b.dataset.id]))
}
function dragdock(e,id,src){
  if(e.button)return
  const sx=e.clientX,sy=e.clientY
  let ghost=null
  src.setPointerCapture(e.pointerId)
  const mv=ev=>{
    if(!ghost){
      if(Math.hypot(ev.clientX-sx,ev.clientY-sy)<6)return
      ghost=document.createElement('img');ghost.src=apps[id].icon;ghost.className='ghost'
      document.body.appendChild(ghost);src.classList.add('away')
    }
    ghost.style.left=ev.clientX+'px';ghost.style.top=ev.clientY+'px'
    dockel.classList.toggle('catch',overdock(ev.clientX,ev.clientY))
  }
  const up=ev=>{
    src.removeEventListener('pointermove',mv);src.removeEventListener('pointerup',up);src.removeEventListener('pointercancel',up)
    dockel.classList.remove('catch');src.classList.remove('away')
    if(!ghost){if(ev.type==='pointerup')openapp(id);return}
    ghost.remove()
    if(overdock(ev.clientX,ev.clientY)){todock(id,dockslot(ev.clientX,ev.clientY,id));return}
    const rc=icons.getBoundingClientRect(),g=gridsize()
    let c=Math.round((ev.clientX-rc.left-pad-cw/2)/cw),r=Math.round((ev.clientY-rc.top-pad-ch/2)/ch)
    c=Math.min(g.cols-1,Math.max(0,c));r=Math.min(g.rows-1,Math.max(0,r))
    todesk(id,c,r)
  }
  src.addEventListener('pointermove',mv);src.addEventListener('pointerup',up);src.addEventListener('pointercancel',up)
}
function nearestedge(x,y){
  const d={left:x,right:innerWidth-x,top:y,bottom:innerHeight-y}
  return Object.keys(d).reduce((a,b)=>d[b]<d[a]?b:a)
}
grip.addEventListener('pointerdown',e=>{
  if(e.button)return
  grip.setPointerCapture(e.pointerId)
  const w=dockel.offsetWidth,h=dockel.offsetHeight
  let pick=side
  dockel.classList.add('carry')
  const mv=ev=>{
    dockel.style.left=ev.clientX-w/2+'px';dockel.style.top=ev.clientY-h/2+'px'
    pick=nearestedge(ev.clientX,ev.clientY)
    hint.dataset.side=pick;hint.hidden=false
  }
  const up=()=>{
    grip.removeEventListener('pointermove',mv);grip.removeEventListener('pointerup',up);grip.removeEventListener('pointercancel',up)
    dockel.classList.remove('carry');dockel.style.left='';dockel.style.top='';hint.hidden=true
    side=pick;keep('side',side);layout()
  }
  grip.addEventListener('pointermove',mv);grip.addEventListener('pointerup',up);grip.addEventListener('pointercancel',up)
})

function renumber(){
  Object.values(wins).sort((a,b)=>a.style.zIndex-b.style.zIndex).forEach((w,i)=>w.style.zIndex=100+i)
  topz=100+Object.keys(wins).length
}
function focuswin(el){
  if(+el.style.zIndex===topz)return
  if(topz>880)renumber()
  el.style.zIndex=++topz
}
function mkwin(key,title,w,h,cls){
  if(wins[key]){focuswin(wins[key]);return null}
  const el=document.createElement('section'),ar=area()
  el.className='win '+(cls||'')
  const ww=Math.min(w,ar.w-24),hh=Math.min(h,ar.h-24)
  el.style.width=ww+'px';el.style.height=hh+'px'
  el.style.left=Math.max(ar.x+8,ar.x+(ar.w-ww)/2+(spawned%5)*26-52)+'px'
  el.style.top=Math.max(ar.y+8,ar.y+(ar.h-hh)/2+(spawned%5)*22-44)+'px'
  spawned++
  el.innerHTML='<header><button class="x" aria-label="Close"></button><button class="m" aria-label="Maximize"></button><b></b></header><div class="body"></div>'+
    ['n','s','e','w','ne','nw','se','sw'].map(d=>'<i class="rz rz-'+d+'" data-d="'+d+'"></i>').join('')
  el.querySelector('b').textContent=title
  el.querySelector('.x').onclick=()=>{if(fullwin===el)endfull();el.remove();delete wins[key];markrun();if(key==='airdrop')over.innerHTML=''}
  el.querySelector('.m').onclick=()=>{
    if(el.classList.contains('game')){if(fullwin===el)endfull();else startfull(el);return}
    if(el.dataset.pre)unsnap(el,0);else el.classList.toggle('max')
  }
  el.addEventListener('pointerdown',()=>focuswin(el),true)
  dragwin(el.querySelector('header'),el)
  sizewin(el)
  focuswin(el);document.body.appendChild(el);wins[key]=el;markrun()
  return el.querySelector('.body')
}
let fullwin=null
const hztop=document.createElement('div'),hzdock=document.createElement('div')
hztop.id='hztop';hzdock.id='hzdock'
document.body.append(hztop,hzdock)
function startfull(el){
  fullwin=el
  el.classList.add('full')
  hzdock.dataset.side=dockel.dataset.side
  document.body.classList.add('gamefull')
  el.querySelector('header').onmouseleave=e=>{if(e.relatedTarget!==hztop)document.body.classList.remove('showtop')}
  if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{})
}
function endfull(){
  if(!fullwin)return
  fullwin.classList.remove('full')
  fullwin=null
  document.body.classList.remove('gamefull','showtop','showdock')
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
}
hztop.onmouseenter=()=>document.body.classList.add('showtop')
hztop.onmouseleave=e=>{if(!fullwin||!fullwin.querySelector('header').contains(e.relatedTarget))document.body.classList.remove('showtop')}
hzdock.onmouseenter=()=>document.body.classList.add('showdock')
hzdock.onmouseleave=e=>{if(!dockel.contains(e.relatedTarget))document.body.classList.remove('showdock')}
dockel.addEventListener('mouseleave',e=>{if(e.relatedTarget!==hzdock)document.body.classList.remove('showdock')})
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)endfull()})
const snapbox=document.getElementById('snap')
function snapzone(x,y){
  if(y<=6)return'max'
  if(x<=6)return'left'
  if(x>=innerWidth-7)return'right'
  return null
}
function snaprect(z){
  const ar=area()
  if(z==='max')return{x:ar.x,y:ar.y,w:ar.w,h:ar.h}
  return{x:z==='left'?ar.x:ar.x+ar.w/2,y:ar.y,w:ar.w/2,h:ar.h}
}
function unsnap(el,x){
  const was=el.getBoundingClientRect()
  if(el.dataset.pre){
    const pre=JSON.parse(el.dataset.pre);delete el.dataset.pre
    el.style.width=pre.w+'px';el.style.height=pre.h+'px'
  }
  el.classList.remove('max')
  return el.offsetWidth*Math.min(1,Math.max(0,(x-was.left)/was.width))
}
function dragwin(grip,el){
  grip.addEventListener('dblclick',e=>{
    if(e.target.closest('button'))return
    if(el.dataset.pre)unsnap(el,0)
    else el.classList.toggle('max')
  })
  grip.addEventListener('pointerdown',e=>{
    if(e.button||e.target.closest('button'))return
    const big=el.classList.contains('max')||!!el.dataset.pre
    let bx=e.clientX-el.offsetLeft,by=e.clientY-el.offsetTop,started=false,zone=null
    grip.setPointerCapture(e.pointerId)
    const mv=ev=>{
      if(!started){
        if(Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<4)return
        started=true
        if(big){bx=unsnap(el,e.clientX);by=18}
      }
      el.style.left=Math.min(innerWidth-90,Math.max(120-el.offsetWidth,ev.clientX-bx))+'px'
      el.style.top=Math.min(innerHeight-90,Math.max(0,ev.clientY-by))+'px'
      zone=snapzone(ev.clientX,ev.clientY)
      if(zone){
        const r=snaprect(zone)
        snapbox.style.left=r.x+'px';snapbox.style.top=r.y+'px';snapbox.style.width=r.w+'px';snapbox.style.height=r.h+'px'
        snapbox.hidden=false
      }else snapbox.hidden=true
    }
    const up=()=>{
      grip.removeEventListener('pointermove',mv);grip.removeEventListener('pointerup',up);grip.removeEventListener('pointercancel',up)
      snapbox.hidden=true
      if(!started||!zone)return
      if(zone==='max')el.classList.add('max')
      else{
        const r=snaprect(zone)
        el.dataset.pre=JSON.stringify({w:el.offsetWidth,h:el.offsetHeight})
        el.style.left=r.x+'px';el.style.top=r.y+'px';el.style.width=r.w+'px';el.style.height=r.h+'px'
      }
    }
    grip.addEventListener('pointermove',mv);grip.addEventListener('pointerup',up);grip.addEventListener('pointercancel',up)
  })
}
function sizewin(el){
  el.querySelectorAll('.rz').forEach(h=>h.addEventListener('pointerdown',e=>{
    if(e.button||el.classList.contains('max'))return
    e.preventDefault()
    const d=h.dataset.d,r=el.getBoundingClientRect(),sx=e.clientX,sy=e.clientY,minw=320,minh=220
    h.setPointerCapture(e.pointerId)
    const mv=ev=>{
      const dx=ev.clientX-sx,dy=ev.clientY-sy
      let l=r.left,t=r.top,w=r.width,hh=r.height
      if(d.includes('e'))w=Math.max(minw,r.width+dx)
      if(d.includes('s'))hh=Math.max(minh,r.height+dy)
      if(d.includes('w')){w=Math.max(minw,r.width-dx);l=r.left+r.width-w}
      if(d.includes('n')){hh=Math.max(minh,r.height-dy);t=r.top+r.height-hh}
      if(t<0){hh+=t;t=0}
      el.style.left=l+'px';el.style.top=t+'px';el.style.width=w+'px';el.style.height=hh+'px'
    }
    const up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up)}
    h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up)
  }))
}

function frame(body,url){
  const fr=document.createElement('iframe')
  fr.allow='autoplay; fullscreen; gamepad; web-share; clipboard-write';fr.allowFullscreen=true;fr.src=url
  fr.addEventListener('load',()=>{
    try{
      fr.contentDocument.addEventListener('pointerdown',()=>focuswin(body.parentNode),true)
      fr.contentDocument.addEventListener('keydown',frames)
    }catch(err){}
  })
  body.appendChild(fr)
}
function openapp(id){
  const a=apps[id];if(!a)return
  const size=a.size||[860,560]
  const body=mkwin(id,a.title,size[0],size[1],a.theme||'dk')
  if(body)frame(body,a.code)
}
function install(id){
  if(!apps[id]||slots[id]||dock.includes(id))return
  slots[id]=[0,0];makeicon(id,true);keep('slots',slots)
}
function playgame(g){
  const body=mkwin('game:'+g.url,g.title,940,620,'dk game')
  if(body)frame(body,g.url)
}

const gl=document.getElementById('gl'),gr=document.getElementById('gr')
let glasstxt=''
function paintglass(){
  const fs=Math.min(150,Math.max(70,innerWidth*.13)),dpr=window.devicePixelRatio||1
  const font='600 '+fs+'px -apple-system,"SF Pro Display","Segoe UI",Roboto,sans-serif'
  const probe=document.createElement('canvas').getContext('2d')
  probe.font=font
  const w=Math.ceil(probe.measureText(glasstxt).width)+24,h=Math.ceil(fs*1.3)
  const c=document.createElement('canvas');c.width=w*dpr;c.height=h*dpr
  const x=c.getContext('2d');x.scale(dpr,dpr);x.font=font;x.textAlign='center';x.textBaseline='middle'
  x.fillStyle='#000';x.fillText(glasstxt,w/2,h/2)
  const fill='url('+c.toDataURL()+')'
  x.clearRect(0,0,w,h);x.lineWidth=2;x.strokeStyle='#000';x.strokeText(glasstxt,w/2,h/2)
  const edge='url('+c.toDataURL()+')'
  ;[gl,gr].forEach(n=>{n.style.width=w+'px';n.style.height=h+'px'})
  gl.style.webkitMaskImage=gl.style.maskImage=fill
  gr.style.webkitMaskImage=gr.style.maskImage=edge
}
const ct=document.getElementById('ct'),cd=document.getElementById('cd'),bigtime=document.getElementById('bigtime')
function tick(){
  const d=new Date(),hm=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')
  bigtime.textContent=hm;ct.textContent=hm
  if(glasstxt!==hm){glasstxt=hm;paintglass()}
  cd.textContent=d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})
}
tick();setInterval(tick,1000)

const bb=document.getElementById('bb')
if(navigator.getBattery){
  navigator.getBattery().then(bat=>{
    function show(){
      const pct=Math.round(bat.level*100)
      bb.hidden=false;bb.classList.toggle('chg',bat.charging)
      bb.querySelector('b').style.setProperty('--lv',pct+'%')
      bb.querySelector('span').textContent=pct+'%'
    }
    show();bat.addEventListener('levelchange',show);bat.addEventListener('chargingchange',show)
  }).catch(()=>{})
}

const tune=new Audio(),dim=document.getElementById('dim')
let songs=[],si=0,muted=recall('muted',false),vv=+recall('vol',40),ll=+recall('lum',100)
function applyaudio(){tune.volume=vv/100;tune.muted=muted||vv===0}
function applylum(){dim.style.opacity=(100-ll)/100}
function playsong(){
  if(!songs.length)return
  tune.src=songs[si%songs.length].link
  tune.play().catch(()=>{})
}
tune.addEventListener('ended',()=>{si++;playsong()})
applyaudio();applylum()
fetch('lists/music.json').then(r=>r.json()).then(d=>{songs=d.music||[]}).catch(()=>{})

function everyapp(){
  return Object.values(apps).filter(a=>dock.includes(a.id)||slots[a.id]).sort((a,b)=>a.title.localeCompare(b.title))
}
function paintall(){
  const q=find.value.trim().toLowerCase()
  allgrid.textContent=''
  const list=everyapp().filter(a=>a.title.toLowerCase().includes(q))
  list.forEach(a=>{
    const t=document.createElement('button'),im=document.createElement('img'),nm=document.createElement('span')
    t.className='tile2';im.src=a.icon;im.alt='';nm.textContent=a.title
    t.append(im,nm)
    t.onclick=()=>{showall(false);openapp(a.id)}
    allgrid.appendChild(t)
  })
  if(!list.length)allgrid.textContent='No apps found'
}
function showall(on){
  const open=on===undefined?allbox.hidden:on
  allbox.hidden=!open;launch.classList.toggle('on',open)
  if(open){find.value='';paintall();find.focus()}
}
launch.onclick=()=>showall()
find.oninput=paintall
find.addEventListener('keydown',e=>{
  if(e.key==='Enter'){const f=allgrid.querySelector('.tile2');if(f)f.click()}
})
allbox.addEventListener('pointerdown',e=>{if(e.target===allbox||e.target===allgrid)showall(false)})

let panic=recall('panic','`'),confirmexit=recall('confirm',false)
function panicgo(e){
  const t=e.target&&e.target.tagName
  if(t==='INPUT'||t==='TEXTAREA'||(e.target&&e.target.isContentEditable))return
  if(e.key===panic)location.replace('https://classroom.google.com')
}
addEventListener('beforeunload',e=>{if(confirmexit){e.preventDefault();e.returnValue=''}})

let locked=true
function frames(e){
  if(!locked&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();showall()}
  if(e.key==='Escape')showall(false)
  panicgo(e)
}
function unlock(){
  if(!locked)return
  locked=false;document.body.classList.remove('locked')
  lock.classList.remove('drag');lock.style.transform='translateY(-100%)'
  setTimeout(()=>lock.classList.add('gone'),720)
  playsong()
}
document.addEventListener('keydown',e=>{
  if(locked&&e.key==='Enter')unlock()
  if(e.key==='Escape')showall(false)
  if(!locked&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();showall()}
  panicgo(e)
})
lock.addEventListener('pointerdown',e=>{
  const sy=e.clientY,t0=performance.now();let dy=0
  lock.setPointerCapture(e.pointerId);lock.classList.add('drag')
  const mv=ev=>{dy=Math.max(0,sy-ev.clientY);lock.style.transform='translateY('+-dy+'px)'}
  const up=()=>{
    lock.removeEventListener('pointermove',mv);lock.removeEventListener('pointerup',up)
    const fast=dy/(performance.now()-t0)>0.5
    if(dy>innerHeight*.22||(fast&&dy>40))unlock()
    else{lock.classList.remove('drag');lock.style.transform=''}
  }
  lock.addEventListener('pointermove',mv);lock.addEventListener('pointerup',up)
})

addEventListener('resize',()=>{regrid();paintglass()})

window.Nimbus={apps,open:openapp,install,installed:id=>!!slots[id]||dock.includes(id),play:playgame,recall,
  setWall:applywall,
  setVolume(v){vv=+v;muted=false;applyaudio();keep('vol',vv);keep('muted',false)},
  setBrightness(v){ll=+v;applylum();keep('lum',ll)},
  setMuted(m){muted=!!m;applyaudio();keep('muted',muted)},
  volume:()=>vv,brightness:()=>ll,muted:()=>muted,
  dockside:()=>side,
  setDock(s){if(!['bottom','left','right','top'].includes(s))return;side=s;keep('side',side);layout()},
  docksize:()=>dsize,
  setDockSize(n){dsize=Math.min(72,Math.max(36,+n||48));keep('dsize',dsize);layout()},
  where:id=>dock.includes(id)?'dock':slots[id]?'desk':null,
  send(id,to){
    if(!apps[id])return
    if(to==='dock')todock(id)
    else if(dock.includes(id))todesk(id,0,0)
  },
  cloaks,cloak:()=>recall('cloak','none'),
  setCloak(id){keep('cloak',id);applycloak(id)},
  panic:()=>panic,setPanic(k){panic=k;keep('panic',k)},
  confirmexit:()=>confirmexit,setConfirmExit(v){confirmexit=!!v;keep('confirm',confirmexit)},
  reset(){['slots','wall','vol','lum','muted','dock','side','dsize','cloak','panic','confirm'].forEach(k=>localStorage.removeItem('nimbus.'+k));location.reload()}}

layout()

fetch('lists/apps.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(d=>{
  d.apps.forEach(a=>{
    const id=a.code.split('/').slice(-2)[0].toLowerCase()
    apps[id]={...a,id,name:a.title}
  })
  if(dock===null){
    dock=Object.values(apps).filter(a=>a.preinstalled).map(a=>a.id)
  }
  if(apps.settings){apps.settings.size=[800,540];apps.settings.theme='dk'}
  dock=dock.filter(id=>apps[id])
  dock.forEach(id=>{delete slots[id]})
  for(const id in slots)if(apps[id])makeicon(id,false)
  keep('slots',slots);keep('dock',dock)
  renderdock()
}).catch(()=>{icons.textContent='Could not load lists/apps.json. Run the folder from a web server, and check the file for typos.'})

const over=document.body.appendChild(document.createElement('div'))
addEventListener('message',e=>{
  const fr=wins.airdrop&&wins.airdrop.querySelector('iframe'),d=e.data||{}
  if(d.type==='CANCEL_VIA_OVERLAY'&&e.source===window){if(fr)fr.contentWindow.postMessage(d,location.origin);return}
  if(!fr||e.source!==fr.contentWindow||e.origin!==location.origin)return
  if(d.type==='DISPLAYOVER')over.innerHTML=d.html
  if(d.type==='ISLAND_ERROR')over.innerHTML=''
  if(d.type==='NOTI'){
    const n=document.body.appendChild(document.createElement('div'))
    n.className='noti';n.textContent=d.title+': '+d.body
    setTimeout(()=>n.remove(),4000)
  }
})
