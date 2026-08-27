(()=>{
let canvas,ctx,overlay,img,raf=0,last=0,animClock=0,imgReady=false;
const p={x:0,y:0,speed:230,dir:'down',moving:false,frame:0};
const keys=new Set();
const FRAME_W=22,FRAME_H=32,FRAME_COUNT=4;

function resize(){
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.floor(innerWidth*dpr);
  canvas.height=Math.floor(innerHeight*dpr);
  canvas.style.width=innerWidth+'px';
  canvas.style.height=innerHeight+'px';
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.imageSmoothingEnabled=false;
  p.x=Math.max(60,Math.min(innerWidth-60,p.x||innerWidth/2));
  p.y=Math.max(75,Math.min(innerHeight-75,p.y||innerHeight/2));
}
function open(){
  overlay.classList.add('open');
  p.x=innerWidth/2;p.y=innerHeight/2;p.dir='down';p.frame=0;
  keys.clear();resize();last=performance.now();
  cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
}
function close(){overlay.classList.remove('open');keys.clear();cancelAnimationFrame(raf)}
function pressed(...v){return v.some(k=>keys.has(k))}
function loop(t){
  if(!overlay.classList.contains('open'))return;
  const dt=Math.min((t-last)/1000,.035);last=t;
  let dx=(pressed('ArrowRight','d','D')?1:0)-(pressed('ArrowLeft','a','A')?1:0);
  let dy=(pressed('ArrowDown','s','S')?1:0)-(pressed('ArrowUp','w','W')?1:0);
  p.moving=!!(dx||dy);
  if(p.moving){
    const len=Math.hypot(dx,dy);dx/=len;dy/=len;
    p.x+=dx*p.speed*dt;p.y+=dy*p.speed*dt;
    if(Math.abs(dy)>=Math.abs(dx))p.dir=dy>0?'down':'up';else p.dir=dx>0?'right':'left';
    if(p.dir==='down'){
      animClock+=dt;
      if(animClock>=.12){animClock=0;p.frame=(p.frame+1)%FRAME_COUNT}
    } else {p.frame=0;animClock=0}
  } else {p.frame=0;animClock=0}
  p.x=Math.max(60,Math.min(innerWidth-60,p.x));
  p.y=Math.max(75,Math.min(innerHeight-75,p.y));
  draw();raf=requestAnimationFrame(loop);
}
function draw(){
  ctx.fillStyle='#fff';ctx.fillRect(0,0,innerWidth,innerHeight);
  if(!imgReady){
    ctx.fillStyle='#111827';ctx.font='600 16px Arial';ctx.textAlign='center';
    ctx.fillText('Loading Lightbulb Guy...',innerWidth/2,innerHeight/2);return;
  }
  const scale=5,dw=FRAME_W*scale,dh=FRAME_H*scale;
  const f=(p.dir==='down'&&p.moving)?p.frame:0;
  ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));
  if(p.dir==='up')ctx.rotate(Math.PI);
  else if(p.dir==='left')ctx.rotate(Math.PI/2);
  else if(p.dir==='right')ctx.rotate(-Math.PI/2);
  ctx.drawImage(img,f*FRAME_W,0,FRAME_W,FRAME_H,-dw/2,-dh/2,dw,dh);
  ctx.restore();
}
function key(e,on){
  if(!overlay.classList.contains('open'))return;
  const movement=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D'];
  if(movement.includes(e.key)){e.preventDefault();on?keys.add(e.key):keys.delete(e.key)}
  if(on&&e.key==='Escape')close();
}
document.addEventListener('DOMContentLoaded',()=>{
  canvas=document.getElementById('bulb-canvas');ctx=canvas.getContext('2d');overlay=document.getElementById('bulb-overlay');
  img=new Image();
  img.onload=()=>{imgReady=true;if(overlay.classList.contains('open'))draw()};
  img.onerror=()=>{imgReady=false;console.error('Could not load lightbulb sprite')};
  img.src='./images/lightbulb-walk-down.png?v=4';
  document.getElementById('bulb-launcher').onclick=open;
  document.getElementById('bulb-close').onclick=close;
  addEventListener('resize',()=>{if(overlay.classList.contains('open'))resize()});
  document.addEventListener('keydown',e=>key(e,true));
  document.addEventListener('keyup',e=>key(e,false));
});
})();