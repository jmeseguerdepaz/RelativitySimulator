// ===== CONSTANTS =====
const C = 300, C2 = C*C, THRUST = 120, SHIP_X0 = 200, PDT = 1/60;
const PLANET_R = 22, SHIP_R = 20, TURN_RATE = 3; // radians/sec
// GR: Gravitational constant scaled so gravity is noticeable at sim distances
// Schwarzschild radius ~ 2GM/c². We want rs ~ a few px for Jupiter.
const G_GRAV = 80000; // tuned for visual effect at sim scale

// ===== PLANETS =====
const planets = [
  {x:0,    y:0,    r:26, mass:5,  name:'Home',    c1:'#5bd89a',c2:'#2a8a5a',c3:'#1a4a3a', glow:'rgba(60,180,255,0.15)', stroke:'rgba(80,220,140,0.4)', clock:'#44ff88'},
  {x:500,  y:-180, r:22, mass:3,  name:'Mars',     c1:'#e08050',c2:'#a04020',c3:'#602010', glow:'rgba(255,120,60,0.12)', stroke:'rgba(220,100,60,0.4)', clock:'#ff8844'},
  {x:-350, y:400,  r:36, mass:18, name:'Jupiter',  c1:'#d8b878',c2:'#a08040',c3:'#604820', glow:'rgba(220,180,100,0.12)',stroke:'rgba(200,160,80,0.4)', clock:'#ddbb66'},
  {x:900,  y:300,  r:17, mass:1.5,name:'Mercury',  c1:'#b0b0c0',c2:'#707088',c3:'#404058', glow:'rgba(160,160,200,0.12)',stroke:'rgba(140,140,180,0.4)',clock:'#9999cc'},
  {x:-600, y:-350, r:29, mass:10, name:'Neptune',  c1:'#4488dd',c2:'#2255aa',c3:'#113366', glow:'rgba(60,100,255,0.15)', stroke:'rgba(80,120,220,0.4)', clock:'#6699ff'},
  {x:0,    y:-3000,r:10, mass:150, name:'Black Hole',c1:'#000000',c2:'#000000',c3:'#000000', glow:'rgba(255,100,255,0.0)',stroke:'rgba(200,100,255,0.8)',clock:'#cc88ff', isBH:true},
];

// ===== STARS (tiled to fill screen) =====
const NUM_STARS = 4000;
const STAR_TILE = 2000; // tile size for wrapping
const stars = Array.from({length:NUM_STARS}, ()=>({
  tx:Math.random()*STAR_TILE, ty:Math.random()*STAR_TILE,
  sz:Math.random()*2+.4, br:Math.random()*.5+.5,
  ph:Math.random()*Math.PI*2, sp:Math.random()*2+.5,
  hue:210+Math.random()*50
}));

// ===== STATE =====
const S={IDLE:0,REC:1,REV:2,PP:3,PS:4};
let st=S.IDLE, ship={x:SHIP_X0,y:0,px:0,py:0,pt:0,ang:Math.PI,rotV:0}, cTime=0;
let rec=[], pIdx=0, pSpd=1, pTime=0, keys={}, aTime=0;
let cam={x:SHIP_X0/2,y:0,z:1,tx:0,ty:0,tz:1,zoomMult:1,panX:0,panY:0};
let isDragging=false, lastMouse={x:0,y:0};
const Config = { gridOpacity: 0.15, textScale: 1.0, showPhoton: true };
let userSeeking=false;
let frameMode='planet'; // 'planet' or 'ship' — tracked independently of play/pause
let autopilot=null; // null or {x, y, isPlanet:true/false}
let hoveredObj=null; // {type:'ship'|'planet', idx:number}
let pulses=[]; // Light pulses emitted
let optPulse=false, optSync=false, optGhost=false;
let pausedFromRec=false; // flag to distinguish resuming record vs resuming playback

// ===== DOM =====
const cv=document.getElementById('main'), cx=cv.getContext('2d');
const bRec=document.getElementById('btn-rec'), bStop=document.getElementById('btn-stop');
const bPP=document.getElementById('btn-pp'), bPS=document.getElementById('btn-ps');
const bPau=document.getElementById('btn-pause'), bRst=document.getElementById('btn-reset');
const sSl=document.getElementById('spd-sl'), sLb=document.getElementById('spd-lb');
const tl=document.getElementById('tl'), tlW=document.getElementById('tl-wrap');
const fLbl=document.getElementById('frame-lbl'), instrEl=document.getElementById('instruct');
const mkW=document.getElementById('mink-wrap');
const explainEl=document.getElementById('explain-panel');
const hSpd=document.getElementById('h-spd'), hGam=document.getElementById('h-gam');
const hSt=document.getElementById('h-st'), hPt=document.getElementById('h-pt');
const hVbar=document.getElementById('h-vbar'), navCompass=document.getElementById('nav-compass');
const tFront=document.getElementById('t-front'), tRear=document.getElementById('t-rear');
const tPort=document.getElementById('t-port'), tStbd=document.getElementById('t-stbd');
const btnEstop=document.getElementById('btn-estop'), apVel=document.getElementById('ap-vel'), apVelLbl=document.getElementById('ap-vel-lbl');
const bPulse=document.getElementById('btn-pulse');
const bSync=document.getElementById('btn-sync');
const bGhost=document.getElementById('btn-ghost');

const btnSettings = document.getElementById('btn-settings');
const settingsPanel = document.getElementById('settings-panel');
const setGrid = document.getElementById('set-grid');
const setText = document.getElementById('set-text');
const setPhoton = document.getElementById('set-photon');

window.addEventListener('resize', () => {
  const r=window.devicePixelRatio||1;
  const cw=cv.parentElement.clientWidth, ch=cv.parentElement.clientHeight;
  cv.width=cw*r; cv.height=ch*r;
  cx.setTransform(r,0,0,r,0,0);
  cv._w=cw; cv._h=ch;
});
window.dispatchEvent(new Event('resize'));
