// ===== CAMERA =====

function updCam(focusX,focusY,dist){
  const W=cv._w,H=cv._h;
  const margin=150, need=Math.max(dist+margin*2,400);
  const baseTz = Math.min(W,H)/need;
  cam.tx=focusX + cam.panX; cam.ty=focusY + cam.panY; 
  cam.tz=Math.min(Math.max(baseTz * cam.zoomMult, 0.05), 10.0);
  cam.x+=(cam.tx-cam.x)*.08; cam.y+=(cam.ty-cam.y)*.08; cam.z+=(cam.tz-cam.z)*.08;
}
function w2s(wx,wy){
  const W=cv._w,H=cv._h;
  return{x:(wx-cam.x)*cam.z+W/2, y:(wy-cam.y)*cam.z+H/2}
}

// ===== DRAW HELPERS =====
function drawStars(vx,vy){
  const W=cv._w,H=cv._h,spd=Math.sqrt(vx*vx+vy*vy),beta=spd/C;
  // Tile stars across the entire screen using modular wrapping
  const parallax=0.03;
  const offX=(cam.x*parallax)%STAR_TILE, offY=(cam.y*parallax)%STAR_TILE;
  for(const s of stars){
    // Wrap star position to always fill screen
    let sx=((s.tx-offX)%STAR_TILE+STAR_TILE)%STAR_TILE;
    let sy=((s.ty-offY)%STAR_TILE+STAR_TILE)%STAR_TILE;
    // Map to screen: tile covers the screen with some overflow
    sx=(sx/STAR_TILE)*( W+200)-100;
    sy=(sy/STAR_TILE)*(H+200)-100;

    // === GR: Gravitational lensing ===
    // Deflect star position away from planets (light bends toward mass)
    // Deflection angle ≈ 4GM/(rc²)
    let hidden = false;
    for(const pl of planets){
      const ps=w2s(pl.x,pl.y);
      const dxp=sx-ps.x, dyp=sy-ps.y;
      const rp=Math.sqrt(dxp*dxp+dyp*dyp);
      const rw=rp/cam.z; // True distance in world space

      const minR = pl.isBH ? 0 : pl.r*1.2; // BH lenses all the way to the center
      const maxR = pl.isBH ? 1200 : 300;
      
      if(rw>minR && rw<maxR){
        // Calculate true relativistic deflection in world space coordinates
        let deflWorld = (4*G_GRAV*pl.mass/C2) / (rw*0.8+10)*(pl.isBH?200:10);
        
        // Prevent stars from being drawn inside the Event Horizon (black circle)
        if(pl.isBH && rw < pl.r*2) {
          hidden = true;
          break;
        }

        // Apply scale-invariant deflection back into screen space
        const deflScreen = deflWorld * cam.z;
        sx+=dxp/rp*deflScreen;
        sy+=dyp/rp*deflScreen;
      }
    }
    
    if(hidden) continue;

    const tw=Math.sin(aTime*s.sp+s.ph)*.3+.7;
    let r=200,g=210,b=255;
    if(beta>.01){
      const dx=sx-W/2,dy=sy-H/2,dn=Math.sqrt(dx*dx+dy*dy)||1;
      const cosA=(dx*(vx)+dy*(vy))/(dn*spd+.001);
      const doppler=Math.sqrt((1+beta)/(1-beta+.001));
      const shift=cosA>0?doppler:1/doppler;
      if(shift>1){b=Math.min(255,b*shift);g=Math.max(150,g/shift)}
      else{r=Math.min(255,r/shift);g=Math.max(150,g*shift);b=Math.max(150,b*shift)}
    }
    cx.globalAlpha=s.br*tw;
    cx.fillStyle=`rgb(${r|0},${g|0},${b|0})`;
    cx.beginPath(); cx.arc(sx,sy,s.sz,0,Math.PI*2); cx.fill();
  }
  cx.globalAlpha=1;
}

function drawGrid(vx,vy,g,gravSources){
  const spacing=C/2; // grid every c/2 px
  const W=cv._w,H=cv._h;
  const worldL=cam.x-W/2/cam.z, worldR=cam.x+W/2/cam.z;
  const worldT=cam.y-H/2/cam.z, worldB=cam.y+H/2/cam.z;

  // Apply contraction to grid spacing along velocity
  const v2=vx*vx+vy*vy;
  let sX=spacing, sY=spacing;
  if(v2>1){
    const vn=Math.sqrt(v2);
    const fracX=Math.abs(vx)/vn, fracY=Math.abs(vy)/vn;
    sX=spacing*(1-(1-1/g)*fracX*fracX);
    sY=spacing*(1-(1-1/g)*fracY*fracY);
  }

  // === GR: Warp grid points toward massive planets ===
  const GRID_SAMPLES=600;
  // Use provided gravity source positions, or default to planet positions
  const sources=gravSources||planets.map(pl=>({x:pl.x,y:pl.y,mass:pl.mass,r:pl.r, isBH:pl.isBH}));

  function warpPoint(wx,wy, tPhase){
    let ox=0, oy=0;
    for(const src of sources){
      const dx=src.x-wx, dy=src.y-wy;
      const r=Math.sqrt(dx*dx+dy*dy);
      // Don't warp points inside the strict core
      if(r > (src.isBH ? src.r*0.2 : src.r*0.5)){
        let warp = G_GRAV*src.mass/(r*r);
        warp *= src.isBH ? 120 : 15; // Visually amplify static grid warp
        
        // Dual Grid River: Flow exactly at the Newtonian Escape Velocity 
        // Space flows inward at v = sqrt(2GM/r) for ALL massive bodies.
        // Because gravity is non-linear, evaluating velocity purely at `r` underestimates 
        // the average speed over the 2-second cycle. Evaluating at slightly inner radius 
        // (r * 0.8) approximates the integrated fall distance over acceleration.
        const v_esc = Math.sqrt(2 * G_GRAV * src.mass / (r * 0.8));
        const cycle = 2.0; // Match cycle duration below
        const flowDist = v_esc * cycle * tPhase; 
        
        ox += (dx/r) * warp + (dx/r) * flowDist;
        oy += (dy/r) * warp + (dy/r) * flowDist;
      }
    }
    return w2s(wx+ox,wy+oy);
  }

  function renderGridLines(tPhase, alpha) {
    cx.strokeStyle=`rgba(80,100,180,${0.35 * alpha * (Config.gridOpacity / 0.15)})`; // scale by user opacity setting
    cx.lineWidth=1;
    // Vertical lines
    const startX=Math.floor(worldL/sX)*sX;
    for(let x=startX;x<=worldR;x+=sX){
      cx.beginPath();
      for(let i=0;i<=GRID_SAMPLES;i++){
        const y=worldT+(worldB-worldT)*i/GRID_SAMPLES;
        const p=warpPoint(x,y,tPhase);
        if(i===0) cx.moveTo(p.x,p.y); else cx.lineTo(p.x,p.y);
      }
      cx.stroke();
    }
    // Horizontal lines
    const startY=Math.floor(worldT/sY)*sY;
    for(let y=startY;y<=worldB;y+=sY){
      cx.beginPath();
      for(let i=0;i<=GRID_SAMPLES;i++){
        const x=worldL+(worldR-worldL)*i/GRID_SAMPLES;
        const p=warpPoint(x,y,tPhase);
        if(i===0) cx.moveTo(p.x,p.y); else cx.lineTo(p.x,p.y);
      }
      cx.stroke();
    }
  }

  const cycle = 2.0; // Seconds per flow cycle
  const t1 = (cTime % cycle) / cycle;
  const t2 = ((cTime + cycle/2) % cycle) / cycle;

  const alpha1 = t1 < 0.2 ? t1/0.2 : (t1 > 0.8 ? (1-t1)/0.2 : 1.0);
  const alpha2 = t2 < 0.2 ? t2/0.2 : (t2 > 0.8 ? (1-t2)/0.2 : 1.0);

  renderGridLines(t1, alpha1);
  renderGridLines(t2, alpha2);
}

function drawPlanet(wx,wy,vx,vy,g,clockTime,pl,isGhost,isFlashing){
  // pl is planet config; default to planets[0]
  if(!pl) pl=planets[0];
  const sc=w2s(wx,wy), r=pl.r*cam.z;
  cx.save(); cx.translate(sc.x,sc.y);
  if(isGhost) cx.globalAlpha=0.2;

  const v2=vx*vx+vy*vy;
  if(v2>1){
    const vn=Math.sqrt(v2),ang=Math.atan2(vy,vx);
    cx.rotate(ang); cx.scale(1/g,1); cx.rotate(-ang);
  }
  // Halo for synchronized flashing
  if(isFlashing && !isGhost){
    cx.shadowColor = '#88ffaa'; cx.shadowBlur = 40;
    cx.fillStyle = 'rgba(136, 255, 170, 0.4)';
    cx.strokeStyle = '#88ffaa'; cx.lineWidth = 4;
    cx.beginPath();cx.arc(0,0,r+8,0,Math.PI*2);
    cx.fill(); cx.stroke();
    cx.shadowBlur = 0;
  }
  
  // Atmosphere glow or Accretion Disk
  if(pl.isBH) {
    // Accretion Disk (Photon Ring)
    cx.save();
    // Simulate Doppler beaming: brighter on one side (let's say left due to spin)
    const ag=cx.createRadialGradient(-r*0.5,0,r, 0,0,r*5);
    ag.addColorStop(0,'rgba(255,255,255,0.9)');
    ag.addColorStop(0.1,'rgba(255,150,50,0.8)');
    ag.addColorStop(0.4,'rgba(100,20,150,0.3)');
    ag.addColorStop(1,'rgba(0,0,0,0)');
    cx.fillStyle=ag;
    cx.beginPath();
    cx.ellipse(0,0,r*5,r*1.5,Math.PI*0.1,0,Math.PI*2);
    cx.fill();
    cx.restore();
  } else {
    // Standard atmosphere
    const ag=cx.createRadialGradient(0,0,r*.8,0,0,r*2);
    ag.addColorStop(0,pl.glow);ag.addColorStop(1,'rgba(0,0,0,0)');
    cx.fillStyle=ag;cx.beginPath();cx.arc(0,0,r*2,0,Math.PI*2);cx.fill();
  }
  
  // Planet body
  const pg=cx.createRadialGradient(-r*.3,-r*.3,r*.1,0,0,r);
  pg.addColorStop(0,pl.c1);pg.addColorStop(.5,pl.c2);pg.addColorStop(1,pl.c3);
  cx.fillStyle=pg;cx.beginPath();cx.arc(0,0,r,0,Math.PI*2);cx.fill();
  
  // Event Horizon distinct stroke
  cx.strokeStyle=pl.stroke;cx.lineWidth=pl.isBH ? 3 : 1.5;cx.stroke();
  cx.restore();

  if(pl.isBH && !isGhost) {
    cx.save(); cx.translate(sc.x,sc.y);
    // Schwarzschild radius: R_s = 2GM/c^2
    const rs = (2 * G_GRAV * pl.mass / C2) * cam.z;
    // Event Horizon radius marker (Red)
    cx.strokeStyle='rgba(255, 50, 50, 0.6)'; cx.lineWidth=1; cx.setLineDash([4,4]);
    cx.beginPath(); cx.arc(0,0,rs,0,Math.PI*2); cx.stroke();
    // Photon Sphere orbit marker (Orange, r = 1.5 * R_s)
    cx.strokeStyle='rgba(255, 150, 50, 0.4)'; cx.beginPath(); cx.arc(0,0,rs*1.5,0,Math.PI*2); cx.stroke();
    cx.setLineDash([]);
    cx.restore();
  }

  if(isGhost) return; // Don't draw text/clock for uncontracted ghosts

  // Name label
  cx.fillStyle=pl.clock;cx.font=`${Math.max(13,r*.6)}px Orbitron`;cx.textAlign='center';
  cx.fillText(pl.name,sc.x,sc.y+r+10*cam.z);
  // Clock
  drawClock(sc.x,sc.y-r-20*cam.z,clockTime,pl.clock,r*.6);
}

function drawShip(wx,wy,vx,vy,g,properTime,fx,fy,isContracted,heading,rotA){
  const sc=w2s(wx,wy), r=SHIP_R*cam.z;
  const ang=heading!==undefined?heading:0;
  cx.save(); cx.translate(sc.x,sc.y);
  // Apply length contraction if this is the moving object
  const v2=vx*vx+vy*vy;
  if(isContracted&&v2>1){
    cx.rotate(ang); cx.scale(1/g,1); cx.rotate(-ang);
  }
  // Engine flame (large and prominent)
  if(fx*fx+fy*fy>1){
    const fa=Math.atan2(fy,fx);
    cx.save();cx.rotate(fa+Math.PI);
    // Outer flame
    const fl2=r*2.5+Math.random()*r*1.5;
    const fg2=cx.createLinearGradient(0,0,fl2,0);
    fg2.addColorStop(0,'rgba(255,180,40,0.7)');fg2.addColorStop(.3,'rgba(255,80,10,0.4)');fg2.addColorStop(1,'rgba(255,30,5,0)');
    cx.fillStyle=fg2;cx.beginPath();cx.moveTo(0,-r*.55);cx.lineTo(fl2,0);cx.lineTo(0,r*.55);cx.fill();
    // Inner flame (brighter core)
    const fl1=r*1.8+Math.random()*r;
    const fg1=cx.createLinearGradient(0,0,fl1,0);
    fg1.addColorStop(0,'rgba(255,255,200,0.95)');fg1.addColorStop(.3,'rgba(255,200,50,0.7)');fg1.addColorStop(1,'rgba(255,100,20,0)');
    cx.fillStyle=fg1;cx.beginPath();cx.moveTo(0,-r*.25);cx.lineTo(fl1,0);cx.lineTo(0,r*.25);cx.fill();
    cx.restore();
  }
  // Ship body
  cx.rotate(ang);
  cx.fillStyle='#c0d8ff';cx.strokeStyle='rgba(100,180,255,0.6)';cx.lineWidth=2;
  cx.beginPath();cx.moveTo(r*1.4,0);cx.lineTo(-r*.7,-r*.65);cx.lineTo(-r*.3,0);cx.lineTo(-r*.7,r*.65);cx.closePath();
  cx.fill();cx.stroke();
  cx.fillStyle='rgba(80,140,255,0.3)';
  cx.beginPath();cx.moveTo(r*.2,-r*.1);cx.lineTo(-r*.6,-r*.6);cx.lineTo(-r*.3,0);cx.closePath();cx.fill();
  cx.beginPath();cx.moveTo(r*.2,r*.1);cx.lineTo(-r*.6,r*.6);cx.lineTo(-r*.3,0);cx.closePath();cx.fill();
  
  // RCS Thrusters (Reaction Control System)
  const ra = rotA || 0;
  if(Math.abs(ra) > 0.5){
    const plLen = Math.min(Math.abs(ra)/8.0 * r * 1.5, r * 1.5);
    const rg = cx.createLinearGradient(0,0,0,plLen); 
    rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(1, 'rgba(100,200,255,0)');
    
    const drawPlume = (tx, ty, angle) => {
      cx.save(); cx.translate(tx,ty); cx.rotate(angle);
      cx.fillStyle = rg; cx.beginPath(); cx.moveTo(-r*0.1,0); cx.lineTo(r*0.1,0); cx.lineTo(0,plLen); cx.fill();
      cx.restore();
    };

    if(ra > 0) { // Clockwise: Nose down (+y), Tail up (-y)
      drawPlume(r*1.0, -r*0.3, Math.PI); // Front-Top flame UP
      drawPlume(-r*0.6, r*0.5, 0);       // Rear-Bottom flame DOWN
    } else { // Counter-Clockwise: Nose up (-y), Tail down (+y)
      drawPlume(r*1.0, r*0.3, 0);        // Front-Bottom flame DOWN
      drawPlume(-r*0.6, -r*0.5, Math.PI);// Rear-Top flame UP
    }
  }

  // Cockpit
  const cg=cx.createRadialGradient(r*.35,0,0,r*.35,0,r*.35);
  cg.addColorStop(0,'#aaddff');cg.addColorStop(1,'rgba(50,130,255,0.3)');
  cx.fillStyle=cg;cx.beginPath();cx.arc(r*.35,0,r*.3,0,Math.PI*2);cx.fill();
  cx.restore();
  // Glow
  cx.save();cx.translate(sc.x,sc.y);
  const sg=cx.createRadialGradient(0,0,r,0,0,r*2.5);
  sg.addColorStop(0,'rgba(80,160,255,0.1)');sg.addColorStop(1,'rgba(80,160,255,0)');
  cx.fillStyle=sg;cx.beginPath();cx.arc(0,0,r*2.5,0,Math.PI*2);cx.fill();
  cx.restore();

  // === SR: The Light Clock ===
  cx.save(); cx.translate(sc.x, sc.y);
  if(isContracted&&v2>1){
    const ang=Math.atan2(vy,vx);
    cx.rotate(ang); cx.scale(1/g,1); cx.rotate(-ang);
  }
  cx.translate(0, -r*1.6); // position above ship

  if(!Config.showPhoton) {
    cx.restore();
    return;
  }

  cx.fillStyle='rgba(200,200,200,0.5)';
  const lcD = r*1.2;
  cx.fillRect(-r*0.5, -2, r, 4); // top mirror
  cx.fillRect(-r*0.5, lcD-2, r, 4); // bottom mirror
  // Photon bouncing
  const cycle = (properTime * C / lcD) % 2; 
  const py = cycle < 1 ? cycle * lcD : lcD - (cycle - 1) * lcD;
  cx.fillStyle='#ffff00'; cx.shadowColor='#ffff00'; cx.shadowBlur=8;
  cx.beginPath(); cx.arc(0, py, 3, 0, Math.PI*2); cx.fill();
  cx.restore();

  // Clock
  drawClock(sc.x,sc.y-r-30*cam.z,properTime,'#44ccff',r*.6);
}

function drawClock(sx,sy,t,color,r){
  r=Math.max(r,14);
  cx.save();cx.translate(sx,sy);
  // Face
  cx.fillStyle='rgba(0,0,10,0.6)';cx.strokeStyle=color;cx.lineWidth=1.5;
  cx.beginPath();cx.arc(0,0,r,0,Math.PI*2);cx.fill();cx.stroke();
  // Ticks
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    cx.strokeStyle=color;cx.lineWidth=1;cx.globalAlpha=.5;
    cx.beginPath();cx.moveTo(Math.cos(a)*r*.7,Math.sin(a)*r*.7);
    cx.lineTo(Math.cos(a)*r*.9,Math.sin(a)*r*.9);cx.stroke();
  }
  cx.globalAlpha=1;
  // Hand (one revolution = 5s of proper time)
  const ha=-Math.PI/2+t*(Math.PI*2/5);
  cx.strokeStyle=color;cx.lineWidth=2;cx.lineCap='round';
  cx.beginPath();cx.moveTo(0,0);cx.lineTo(Math.cos(ha)*r*.75,Math.sin(ha)*r*.75);cx.stroke();
  // Center dot
  cx.fillStyle=color;cx.beginPath();cx.arc(0,0,2,0,Math.PI*2);cx.fill();
  // Digital readout
  cx.fillStyle=color;cx.font=`${Math.max(12,r*.9)}px Orbitron`;cx.textAlign='center';
  cx.fillText(t.toFixed(1)+'s',0,r+12);
  cx.restore();
}

function drawTrail(frames,getPos,color){
  if(frames.length<2) return;
  cx.strokeStyle=color; cx.lineWidth=1.5*cam.z; cx.lineCap='round';
  const maxI=Math.min(frames.length, pIdx!==undefined?pIdx+1:frames.length);
  cx.beginPath();
  for(let i=0;i<maxI;i++){
    const p=getPos(frames[i]);
    const s=w2s(p.x,p.y);
    cx.globalAlpha=.1+.4*(i/maxI);
    if(i===0) cx.moveTo(s.x,s.y); else cx.lineTo(s.x,s.y);
  }
  cx.stroke();cx.globalAlpha=1;
}





// ===== LIGHT PULSES =====
function drawPulsesPlanet(currT){
  if(!pulses.length) return;
  cx.strokeStyle = 'rgba(255, 255, 100, 0.7)'; cx.lineWidth = 1.5;
  for(const p of pulses){
    if(currT < p.t) continue;
    const r = C * (currT - p.t);
    if(r > 4000) continue; // cull large spheres
    const sc = w2s(p.x, p.y);
    cx.beginPath(); cx.arc(sc.x, sc.y, r*cam.z, 0, Math.PI*2); cx.stroke();
  }
}

function drawPulsesShip(f){
  if(!pulses.length) return;
  cx.strokeStyle = 'rgba(255, 255, 100, 0.7)'; cx.lineWidth = 1.5;
  for(const p of pulses){
    cx.beginPath(); let first=true;
    // Connect the 64 simulated photons on the simultaneity slice
    for(let i=0; i<=p.rays.length; i++){
      const ray = p.rays[i%p.rays.length]; // wrap around to close path
      const dx = p.x - f.sx - ray.vx*p.t;
      const dy = p.y - f.sy - ray.vy*p.t;
      const den = C2 - f.vx*ray.vx - f.vy*ray.vy;
      const tE = (C2*f.t + f.vx*dx + f.vy*dy)/den;
      
      if(tE < p.t) continue; // Photon hasn't been emitted yet in this simultaneity slice!
      
      const xE = p.x + ray.vx*(tE - p.t);
      const yE = p.y + ray.vy*(tE - p.t);
      const cp = lContract(xE - f.sx, yE - f.sy, f.vx, f.vy, f.g);
      const sc = w2s(cp.x, cp.y);
      if(first){ cx.moveTo(sc.x, sc.y); first=false; } else { cx.lineTo(sc.x, sc.y); }
    }
    if(!first) cx.stroke();
  }
}

// ===== PREDICTION =====
function drawPredictedTrajectory(){
  if(st!==S.REC) return;
  const steps=150, pdt=0.2; // 30 seconds total prediction
  let s_x=ship.x, s_y=ship.y, s_px=ship.px, s_py=ship.py, s_ang=ship.ang, s_rotV=ship.rotV;
  const traj = [{x:s_x,y:s_y}];

  for(let i=0; i<steps; i++){
    let fx=0, fy=0, rotA=0;
    
    // Pure ballistic prediction: no thrusters or RCS, just coasting under gravity
    rotA = -s_rotV * 0.5; // Apply minor damping to spin just to stabilize the visual

    
    s_rotV+=rotA*pdt; s_ang+=s_rotV*pdt;
    const {vx:prevVx, vy:prevVy} = velFromP(s_px, s_py);
    const grav=gravAccel(s_x,s_y,prevVx,prevVy);
    fx+=grav.ax; fy+=grav.ay;
    s_px+=fx*pdt; s_py+=fy*pdt;
    for(const pl of planets){
      if(!pl.isBH) continue;
      const dx=pl.x-s_x, dy=pl.y-s_y;
      const r=Math.sqrt(dx*dx+dy*dy);
      const rs = 2 * G_GRAV * pl.mass / C2;
      if(r <= rs){
        const pMag = Math.sqrt(s_px*s_px + s_py*s_py);
        s_px = (dx/r) * pMag;
        s_py = (dy/r) * pMag;
      }
      if(r < 1.0){
        s_x = pl.x; s_y = pl.y;
        s_px = 0; s_py = 0;
        s_rotV = 0; rotA = 0;
      }
    }

    const {vx,vy}=velFromP(s_px,s_py);
    s_x+=vx*pdt; s_y+=vy*pdt;

    traj.push({x:s_x,y:s_y});
  }

  cx.strokeStyle = 'rgba(255, 100, 50, 0.45)';
  cx.lineWidth = 1.5;
  cx.setLineDash([5, 5]);
  cx.beginPath();
  for(let i=0; i<traj.length; i++){
    const sc = w2s(traj[i].x, traj[i].y);
    if(i===0) cx.moveTo(sc.x, sc.y); else cx.lineTo(sc.x, sc.y);
  }
  cx.stroke();
  cx.setLineDash([]);
}

// ===== MAIN RENDER =====
function render(){
  const W=cv._w, H=cv._h;
  cx.fillStyle='#050510';cx.fillRect(0,0,W,H);

  let curVx=0,curVy=0,curG=1,shipPT=0,planetPT=0;
  let shipWx=SHIP_X0,shipWy=0,planetWx=0,planetWy=0;
  let thrFx=0,thrFy=0;
  let viewVx=0,viewVy=0; // velocity of "observer" for star doppler

  if(st===S.IDLE){
    updCam(0,0,1200);
    drawStars(0,0);drawGrid(0,0,1);
    for(const pl of planets){ const gtfPl=gravTimeFactor(pl.x,pl.y); drawPlanet(pl.x,pl.y,0,0,1,0,pl); }
    drawShip(SHIP_X0,0,0,0,1,0,0,0,false,0);
    updHud(0,1,0,0, ship.ang, 0, 0, 0);
  }
  else if(st===S.REC){
    const f=rec[rec.length-1];
    shipWx=f.sx;shipWy=f.sy;curVx=f.vx;curVy=f.vy;curG=f.g;
    thrFx=f.fx;thrFy=f.fy;
    planetPT=f.ppt;
    shipPT=f.spt; // ship proper time (omniscient, no light delay)
    // Camera: fit ship + nearest planet
    let maxD=Math.sqrt(shipWx*shipWx+shipWy*shipWy);
    for(const pl of planets){const dx=shipWx-pl.x,dy=shipWy-pl.y;maxD=Math.max(maxD,Math.sqrt(dx*dx+dy*dy))}
    // As zoom increases from 1x to 3x, lerp focus from system-midpoint to the ship itself
    const lerp = Math.min(Math.max((cam.zoomMult - 1.0) / 2.0, 0), 1);
    const focusX = (shipWx/2) * (1-lerp) + shipWx * lerp;
    const focusY = (shipWy/2) * (1-lerp) + shipWy * lerp;
    updCam(focusX, focusY, maxD+200);
    drawStars(0,0);drawGrid(0,0,1);
    drawTrail(rec,f=>({x:f.sx,y:f.sy}),'rgba(80,180,255,0.3)');
    // Draw all planets — GR: each planet clock adjusted for gravitational time dilation
    for(const pl of planets){
      const gtfPl=gravTimeFactor(pl.x,pl.y);
      const isFlashing=optSync && (cTime%5 < 0.2); // flash every 5s of coordinate time
      drawPlanet(pl.x,pl.y,0,0,1,f.t*gtfPl,pl,false,isFlashing);
    }
    drawPulsesPlanet(cTime);
    drawShip(shipWx,shipWy,curVx,curVy,curG,cTime,thrFx,thrFy,true,f.ang,f.rotA);
    // Autopilot guidance line
    if(autopilot){
      const tx=autopilot.x, ty=autopilot.y;
      const ss=w2s(shipWx,shipWy), ts=w2s(tx,ty);
      cx.strokeStyle='rgba(255,220,80,0.35)';cx.lineWidth=1.5;cx.setLineDash([8,6]);
      cx.beginPath();cx.moveTo(ss.x,ss.y);cx.lineTo(ts.x,ts.y);cx.stroke();cx.setLineDash([]);
      // Target highlight ring
      cx.strokeStyle='rgba(255,220,80,0.5)';cx.lineWidth=2;
      cx.beginPath();cx.arc(ts.x,ts.y,autopilot.isPlanet?60:15,0,Math.PI*2);cx.stroke();
    }
    
    drawPredictedTrajectory();
    updHud(Math.sqrt(curVx*curVx+curVy*curVy),curG,shipPT,planetPT, f.ang, f.fx, f.fy, f.rotA);
  }
  else if(st===S.PP||st===S.PS||(st===S.REV&&rec.length>1)){
    // Advance playback
    if((st===S.PP||st===S.PS)&&!userSeeking){
      pTime+=PDT*pSpd;
      // Advance index based on coordinate time
      while(pIdx<rec.length-1&&rec[pIdx].t<pTime) pIdx++;
      tl.value=pIdx;
      if(pIdx>=rec.length-1){pIdx=rec.length-1}
    }
    const f=rec[Math.min(pIdx,rec.length-1)];

    if(st===S.PP||(st===S.REV&&frameMode==='planet')){
      // === PLANET FRAME: observer on home planet ===
      shipWx=f.sx;shipWy=f.sy;curVx=f.vx;curVy=f.vy;curG=f.g;
      thrFx=f.fx;thrFy=f.fy;
      planetPT=f.ppt;
      shipPT=seenShipClock(f.t); // visually delayed ship clock as seen from outside
      let maxD=Math.sqrt(shipWx*shipWx+shipWy*shipWy);
      for(const pl of planets){const dx=shipWx-pl.x,dy=shipWy-pl.y;maxD=Math.max(maxD,Math.sqrt(dx*dx+dy*dy))}
      const lerp = Math.min(Math.max((cam.zoomMult - 1.0) / 2.0, 0), 1);
      const focusX = (shipWx/2) * (1-lerp) + shipWx * lerp;
      const focusY = (shipWy/2) * (1-lerp) + shipWy * lerp;
      updCam(focusX, focusY, maxD+200);
      drawStars(0,0);drawGrid(0,0,1);
      drawTrail(rec,fr=>({x:fr.sx,y:fr.sy}),'rgba(80,180,255,0.3)');
      for(const pl of planets){
        const gtfPl=gravTimeFactor(pl.x,pl.y);
        const isFlashing=optSync && (f.t%5 < 0.2); // flash every 5s of coordinate time
        drawPlanet(pl.x,pl.y,0,0,1,f.t*gtfPl,pl,false,isFlashing);
      }
      drawPulsesPlanet(f.t);
      drawShip(shipWx,shipWy,curVx,curVy,curG,shipPT,thrFx,thrFy,true,f.ang,f.rotA);
      updHud(Math.sqrt(curVx*curVx+curVy*curVy),curG,shipPT,planetPT, f.ang, f.fx, f.fy, f.rotA);
    }
    else if(st===S.PS||(st===S.REV&&frameMode==='ship')){
      // === SHIP FRAME: observer on ship ===
      curVx=f.vx;curVy=f.vy;curG=f.g;
      thrFx=f.fx;thrFy=f.fy;
      shipPT=f.spt;
      drawStars(-curVx,-curVy);
      // Compute planet positions in ship frame for grid warping
      const shipGravSources=[];
      for(const pl of planets){
        const relX=pl.x-f.sx, relY=pl.y-f.sy;
        const cp=lContract(relX,relY,curVx,curVy,curG);
        shipGravSources.push({x:cp.x,y:cp.y,mass:pl.mass,r:pl.r});
      }
      drawGrid(-curVx,-curVy,curG,shipGravSources);
      // Planet trail in ship frame
      drawTrail(rec,fr=>{
        const rx=-fr.sx,ry=-fr.sy;
        return lContract(rx,ry,fr.vx,fr.vy,fr.g);
      },'rgba(80,255,140,0.3)');
      // Draw all planets in ship frame with simultaneity-corrected clocks
      let maxD=0;
      for(const pl of planets){
        const relX=pl.x-f.sx, relY=pl.y-f.sy;
        if(optGhost){
          drawPlanet(relX,relY,curVx,curVy,1,0,pl,true,false); // Draw the un-contracted "ghost"
        }
        const cp=lContract(relX,relY,curVx,curVy,curG);
        // Simultaneity: t_simul = t - (v · r_planet_rel) / c²
        const tSimul=f.t-(curVx*(pl.x-f.sx)+curVy*(pl.y-f.sy))/C2;
        // GR: gravitational time dilation on this planet's clock
        const gtfPl=gravTimeFactor(pl.x,pl.y);
        const isFlashing=optSync && (tSimul%5 < 0.2); // depends on local simultaneity slice
        drawPlanet(cp.x,cp.y,-curVx,-curVy,curG,Math.max(0,tSimul*gtfPl),pl,false,isFlashing);
        maxD=Math.max(maxD,Math.sqrt(cp.x*cp.x+cp.y*cp.y));
      }
      
      drawPulsesShip(f);
      // HUD shows Home planet's simultaneity-corrected time
      const homeSimul=f.t-(curVx*(-f.sx)+curVy*(-f.sy))/C2;
      planetPT=Math.max(0,homeSimul);
      updCam(0,0,maxD+200);
      drawShip(0,0,0,0,1,shipPT,thrFx,thrFy,false,f.ang);
      updHud(Math.sqrt(curVx*curVx+curVy*curVy),curG,shipPT,planetPT, f.ang, f.fx, f.fy, f.rotA);
    }
  }

  // Removed Minkowski Diagram call

  // ===== EXPLANATION PANEL =====
  updateExplanationPanel();
}
