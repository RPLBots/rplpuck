(() => {
  const style = document.createElement('style');
  style.textContent = `
    #rpl-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:30}
    .rpl-garland{height:13px;position:relative;display:flex;justify-content:space-around;align-items:flex-start;max-width:900px;margin:-2px auto 0;pointer-events:none;z-index:2}
    .rpl-garland:before{content:"";position:absolute;left:2%;right:2%;top:0;height:12px;border-top:2px solid #456b45;border-radius:50%}
    .rpl-bulb{width:7px;height:10px;border-radius:50% 50% 45% 45%;position:relative;top:3px;background:#e8c86b;box-shadow:0 0 9px currentColor;animation:rplGlow 2.4s infinite alternate}
    .rpl-bulb:nth-child(3n){background:#e94b58;color:#e94b58;animation-delay:.7s}
    .rpl-bulb:nth-child(3n+1){background:#78bd83;color:#78bd83;animation-delay:1.3s}
    .rpl-bulb:nth-child(3n+2){color:#e8c86b}
    .rpl-holiday-note{color:#d9bd79;font:600 10px Inter,Arial,sans-serif;letter-spacing:1.4px;text-align:center;padding:5px 10px 8px}
    @keyframes rplGlow{from{opacity:.55;filter:brightness(.8)}to{opacity:1;filter:brightness(1.45)}}
    @media(prefers-reduced-motion:reduce){.rpl-bulb{animation:none}#rpl-snow{display:none}}
  `;
  document.head.appendChild(style);
  const canvas=document.createElement('canvas');canvas.id='rpl-snow';document.body.appendChild(canvas);
  const ctx=canvas.getContext('2d');let flakes=[];
  function resize(){const dpr=Math.min(devicePixelRatio||1,2);canvas.width=innerWidth*dpr;canvas.height=innerHeight*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);flakes=Array.from({length:Math.min(95,Math.floor(innerWidth/13))},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*2.2,v:.45+Math.random()*1.1,s:(Math.random()-.5)*.5,o:.35+Math.random()*.55}));}
  function draw(){ctx.clearRect(0,0,innerWidth,innerHeight);for(const f of flakes){ctx.beginPath();ctx.fillStyle=`rgba(255,255,255,${f.o})`;ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();f.y+=f.v;f.x+=f.s;if(f.y>innerHeight+5){f.y=-5;f.x=Math.random()*innerWidth;}if(f.x>innerWidth+5)f.x=-5;if(f.x< -5)f.x=innerWidth+5;}requestAnimationFrame(draw);}
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){resize();addEventListener('resize',resize);draw();}
  const header=document.querySelector('header');
  if(header){const garland=document.createElement('div');garland.className='rpl-garland';garland.setAttribute('aria-hidden','true');garland.innerHTML=Array.from({length:25},()=>'<i class="rpl-bulb"></i>').join('');header.appendChild(garland);}
})();
