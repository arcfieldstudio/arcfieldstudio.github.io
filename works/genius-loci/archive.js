const $ = id => document.getElementById(id);
const projects = [
 ['01','Skarn','Gezeitenharfe im Watt · 33 Rippenbögen und 297 Saiten','skarn'],
 ['02','Corona Salis','Kupferkrone über einer Salzwüste · 216 hängende Lamellen','corona-salis'],
 ['03','Limes Umbrae','Eine Schattenschleuse zwischen Kalksteinstadt und Basaltklippen','limes-umbrae'],
 ['04','Spaltzeit','Ein hängendes Gezeitenheiligtum in einer Basaltspalte','spaltzeit'],
 ['05','Begehbarer Vulkan','Eine terrassierte Insel mit einem See im Krater','begehbarer-vulkan'],
 ['06','Tidenkante','Eine bewohnte Staumauer zwischen Watt und Lagune','tidenkante'],
 ['07.1','Brutalismus-Megastruktur','Beton im Nebel · Dichte, Sonnenstand und Kamerafahrt'],
 ['07.2','Orbital-Terminal','Raumstation im Drahtmodell · Drei Kamerapositionen'],
 ['07.3','Topografie-Synthesizer','Bewegtes Höhenfeld · Die Oberfläche reagiert auf Berührung'],
 ['07.4','Tadao-Ando-Lichtraum','Lichtschlitze im Sichtbeton · Sonnenlauf von 6 bis 20 Uhr'],
 ['07.5','Kinetischer Pavillon','Eine bewegliche Lamellenhülle über spiegelndem Wasser'],
 ['07.6','LiDAR-Kathedrale','Ein Gewölbe aus 172.000 Lichtpunkten · Schnitt durch den Laserscan']
];
const frame=$('frame'), stage=$('stage'), images=$('images'), controls=$('controls');
const modes=[...document.querySelectorAll('[data-mode]')];
const params=new Map();
let index=-1, mode, renderer, instance, generation=0, raf, last, elapsed, ready;
const current=()=>projects[index];
const live=()=>mode==='model';
function link(id,label) {
 const a=document.createElement('a');
 a.href='#'+id;
 const n=document.createElement('span');
 n.textContent=id;
 a.append(n,label);
 return a;
}
projects.forEach(([id,label],i)=>{
 if(i===0||i===6){
  const h=document.createElement('h3');
  h.textContent=i?'Echtzeitstudien':'Architekturmodelle';
  $('list').append(h);
 }
 $('list').append(link(id,label));
 $('pick').add(new Option(id+'　'+label,id));
});
$('pick').onchange=e=>location.hash=e.target.value;
const menu=document.querySelector('details');
document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.open=false});
$('expand').onclick=()=>frame.requestFullscreen();
function stop(){
 cancelAnimationFrame(raf);
 generation++;
 instance?.dispose();
 instance=null;
 renderer?.renderLists.dispose();
 stage.replaceChildren();
 controls.replaceChildren();
 delete stage.dataset.ready;
}
function resize(){
 if(!instance||!live())return;
 const w=stage.clientWidth,h=stage.clientHeight;
 if(!w||!h)return;
 renderer.setSize(w,h,false);
 instance.resize(w,h);
}
new ResizeObserver(resize).observe(stage);
function draw(now){
 if(!live()||!instance)return;
 const dt=Math.max(0,Math.min(.05,(now-last)/1000));
 elapsed+=dt;
 last=now;
 instance.update(dt,elapsed,params.get(index));
 if(instance.render)instance.render(renderer);
 else renderer.render(instance.scene,instance.camera);
 if(ready)stage.dataset.ready=current()[0];
 raf=requestAnimationFrame(draw);
}
function makeControls(defs,values){
 const sync={};
 for(const c of defs){
  const row=document.createElement('label');
  row.append(c.label);
  const set=v=>{
   values[c.key]=v;
   instance.setParam?.(c.key,v);
   sync[c.key](v);
  };
  if(c.options){
   const buttons=c.options.map(opt=>{
    const button=document.createElement('button');
    button.textContent=opt.label;
    button.onclick=()=>set(opt.value);
    row.append(button);
    return button;
   });
   sync[c.key]=v=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',c.options[i].value===v));
  }else{
   const input=document.createElement('input'),out=document.createElement('output');
   const check=c.type==='checkbox';
   input.type=check?'checkbox':'range';
   if(!check)Object.assign(input,{min:c.min,max:c.max,step:c.step||1});
   input.oninput=()=>set(check?input.checked:input.valueAsNumber);
   sync[c.key]=v=>{if(check)input.checked=v;else{input.value=v;out.value=v}};
   row.append(input,out);
  }
  sync[c.key](values[c.key]);
  controls.append(row);
 }
 return (key,v)=>{values[key]=v;sync[key]?.(v)};
}
async function mount(){
 const token=++generation;
 const [id,title,,slug]=current();
 const [T,mod]=await Promise.all([import('three'),slug?import('./normalizedViewer.js'):import('./scenes/scene0'+(index-5)+'.js')]);
 if(token!==generation||!live())return;
 renderer??=new T.WebGLRenderer({antialias:true,alpha:false});
 stage.append(renderer.domElement);
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 const width=stage.clientWidth,height=stage.clientHeight;
 renderer.setSize(width,height,false);
 renderer.setClearColor(0,1);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1;
 renderer.outputColorSpace=T.SRGBColorSpace;
 const def=slug?null:mod.default||mod['scene0'+(index-5)];
 ready=!slug;
 instance=slug?mod.createNormalizedGltfScene({
  glbUrl:'assets/'+id+'_'+slug+'.glb',title,compressed:id!=='06',
  ready:()=>{if(token===generation)ready=true}
 }):def.create();
 const defs=def?.controls||[
  {label:'Sonnenwinkel',key:'sunAngle',min:8,max:82,defaultValue:36},
  {label:'Drahtmodell',key:'wireframe',type:'checkbox',defaultValue:false}
 ];
 if(!params.has(index))params.set(index,Object.fromEntries(defs.map(c=>[c.key,c.defaultValue])));
 const values=params.get(index);
 const syncParam=makeControls(defs,values);
 instance.init({renderer,container:stage,width,height,params:values,syncParam});
 last=performance.now();elapsed=0;
 raf=requestAnimationFrame(draw);
}
function view(next){
 if(mode===next)return;
 mode=next;
 const [id,,,slug]=current();
 modes.forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 images.hidden=live();
 stage.hidden=controls.hidden=!live();
 images.classList.toggle('raw',mode==='base');
 frame.classList.toggle('live',live());
 frame.classList.toggle('tall',!live()&&['04','05'].includes(id));
 $('note').textContent=live()?(slug?'Ziehen zum Drehen · Scrollen oder Spreizen zum Zoomen':'Echtzeit · Three.js'):(mode==='base'?'Blender · Cycles · 1600 × 900':'Konzeptvisualisierung · KI');
 cancelAnimationFrame(raf);
 if(!live())return;
 if(instance){resize();last=performance.now();raf=requestAnimationFrame(draw)}
 else {
  const start=()=>mount().catch(err=>{console.error(err);$('note').textContent='3D konnte nicht gestartet werden.'});
  if(slug) return start(); // explicit 3D tab
  const selected=index;
  if(matchMedia('(pointer:coarse),(max-width:760px),(prefers-reduced-motion:reduce)').matches){
   const button=document.createElement('button');
   button.className='af-start3d';
   button.innerHTML='<span>3D-Szene laden</span>';
   button.onclick=()=>{button.remove();start()};
   stage.replaceChildren(button);
  } else {
   const observer=new IntersectionObserver(([entry])=>{
    if(index!==selected || entry.isIntersecting)observer.disconnect();
    if(index===selected && entry.isIntersecting)start();
   });
   observer.observe(stage);
  }
 }
}
function select(){
 const i=Math.max(0,projects.findIndex(p=>p[0]===location.hash.slice(1)));
 if(index===i)return;
 stop();index=i;mode=null;
 const [id,title,caption,slug]=current();
 document.title=title+' · Genius Loci · Arcfield Studio';
 $('title').textContent=title;
 $('number').textContent='Studie '+id;
 $('caption').textContent=caption;
 $('engine').textContent=i<5?'RHINO 9.1':i===5?'SCULTA':'THREE.JS';
 $('pick').value=id;
 $('prev').href='#'+projects[(i+11)%12][0];
 $('next').href='#'+projects[(i+1)%12][0];
 document.querySelectorAll('#list a').forEach((a,k)=>k===i?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 images.replaceChildren();
 const pair=[0,1,2,5].includes(i);
 $('modes').hidden=!slug;
 modes[1].hidden=!pair;
 if(slug){
  for(const kind of pair?['base','concept']:['concept']){
   const img=new Image();
   img.alt=title+' · '+(kind==='base'?'Rohmodell':'Konzept');
   img.decoding='async';
   if(kind==='base')img.loading='lazy';
   img.fetchPriority=kind==='base'?'low':'high';
   img.src='assets/'+id+'_'+kind+'.webp';
   images.append(img);
  }
 }
 view(slug?'concept':'model');
}
modes.forEach(b=>b.onclick=()=>view(b.dataset.mode));
window.addEventListener('hashchange',select);
select();
