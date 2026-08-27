(()=>{
let overlay,player,raf=0,last=0,animClock=0;
const keys=new Set();
const p={x:0,y:0,speed:230,dir:'down',moving:false,frame:0};
const FRAME_COUNT=4;
function open(){overlay.classList.add('open');p.x=innerWidth/2;p.y=innerHeight/2;p.dir='down';p.frame=0;keys.clear();last=performance.now();draw();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)}
function close(){overlay.classList.remove('open');keys.clear();cancelAnimationFrame(raf)}
function pressed(...v){return v.some(k=>keys.has(k))}
function loop(t){if(!overlay.classList.contains('open'))return;const dt=Math.min((t-last)/1000,.035);last=t;let dx=(pressed('ArrowRight','d','D')?1:0)-(pressed('ArrowLeft','a','A')?1:0),dy=(pressed('ArrowDown','s','S')?1:0)-(pressed('ArrowUp','w','W')?1:0);p.moving=!!(dx||dy);if(p.moving){const len=Math.hypot(dx,dy);dx/=len;dy/=len;p.x+=dx*p.speed*dt;p.y+=dy*p.speed*dt;if(Math.abs(dy)>=Math.abs(dx))p.dir=dy>0?'down':'up';else p.dir=dx>0?'right':'left';if(p.dir==='down'){animClock+=dt;if(animClock>=.12){animClock=0;p.frame=(p.frame+1)%FRAME_COUNT}}else{p.frame=0;animClock=0}}else{p.frame=0;animClock=0}p.x=Math.max(60,Math.min(innerWidth-60,p.x));p.y=Math.max(80,Math.min(innerHeight-80,p.y));draw();raf=requestAnimationFrame(loop)}
function draw(){player.style.left=p.x+'px';player.style.top=p.y+'px';const step=innerWidth<=700?88:110;player.style.backgroundPosition=(-p.frame*step)+'px 0';let rot=0;if(p.dir==='up')rot=180;else if(p.dir==='left')rot=90;else if(p.dir==='right')rot=-90;player.style.transform=`translate(-50%,-50%) rotate(${rot}deg)`}
function key(e,on){if(!overlay.classList.contains('open'))return;const m=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D'];if(m.includes(e.key)){e.preventDefault();on?keys.add(e.key):keys.delete(e.key)}if(on&&e.key==='Escape')close()}
document.addEventListener('DOMContentLoaded',()=>{overlay=document.getElementById('bulb-overlay');player=document.getElementById('bulb-player');document.getElementById('bulb-launcher').onclick=open;document.getElementById('bulb-close').onclick=close;document.addEventListener('keydown',e=>key(e,true));document.addEventListener('keyup',e=>key(e,false));addEventListener('resize',()=>{if(overlay.classList.contains('open'))draw()})});
})();