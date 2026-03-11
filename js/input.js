// ===== INPUT =====
window.addEventListener('keydown',e=>{
  keys[e.key]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','W','a','A','s','S','d','D'].includes(e.key)){
    e.preventDefault();
    if(autopilot) autopilot=null; // cancel autopilot on manual input
    cam.panX=0; cam.panY=0; // snap camera back to ship
  }
  if(e.key===' '||e.code==='Space'){
    e.preventDefault();
    if(st===S.IDLE) bRec.onclick();
    else if(st===S.REC || st===S.PP || st===S.PS || st===S.REV) bPau.onclick();
  }
  if(e.key==='p'||e.key==='P'){
    e.preventDefault();
    bPulse.onclick();
  }
  if(e.key==='x'||e.key==='X'){
    e.preventDefault();
    autopilot=null;
    // Visually release thrust keys if held
    keys.ArrowUp=keys.w=keys.W=false;
    keys.ArrowDown=keys.s=keys.S=false;
    keys.ArrowLeft=keys.a=keys.A=false;
    keys.ArrowRight=keys.d=keys.D=false;
  }
});
window.addEventListener('keyup',e=>{keys[e.key]=false});

cv.addEventListener('click',e=>{
  // Prevent click-through from the instructions panel or HUD if they overlap without capturing
  if(e.target !== cv) return;

  const rect=cv.getBoundingClientRect();
  const mx=e.clientX-rect.left, my=e.clientY-rect.top;
  const wx=(mx-cv._w/2)/cam.z+cam.x;
  const wy=(my-cv._h/2)/cam.z+cam.y;
  
  if(st===S.IDLE || st===S.REC){
    // Fly to click (planet or arbitrary space)
    let bestIdx=-1, bestD=Infinity;
    for(let i=0;i<planets.length;i++){
      const pl=planets[i];
      const d=Math.sqrt((wx-pl.x)**2+(wy-pl.y)**2);
      if(d<bestD && d<pl.r + 15/cam.z){bestD=d;bestIdx=i}
    }
    if(st===S.IDLE) bRec.onclick();
    if(st!==S.REC) return; // Wait to catch the newly created state
    
    // Snap camera back to ship when clicking to fly
    cam.panX=0; cam.panY=0;

    if(bestIdx>=0){
      autopilot={x:planets[bestIdx].x, y:planets[bestIdx].y, isPlanet:true};
    } else {
      autopilot={x:wx, y:wy, isPlanet:false}; // Arbitrary click-to-fly
    }
  } else if(st===S.PP || st===S.PS || st===S.REV){
    // Select object for explanation panel
    if(rec.length<2) return;
    const f=rec[Math.min(pIdx,rec.length-1)];
    const isShipFrame=(st===S.PS||(st===S.REV&&frameMode==='ship'));
    let bestObj=null, bestDist=Infinity;
    const hitR=60; // pixel radius

    // Check ship
    let shipSx,shipSy;
    if(isShipFrame){
      const ss=w2s(0,0); shipSx=ss.x; shipSy=ss.y;
    } else {
      const ss=w2s(f.sx,f.sy); shipSx=ss.x; shipSy=ss.y;
    }
    const shipDist=Math.sqrt((mx-shipSx)**2+(my-shipSy)**2);
    if(shipDist<hitR && shipDist<bestDist){ bestDist=shipDist; bestObj={type:'ship'}; }

    // Check planets
    for(let i=0;i<planets.length;i++){
      const pl=planets[i];
      let ps;
      if(isShipFrame){
        const relX=pl.x-f.sx, relY=pl.y-f.sy;
        const cp=lContract(relX,relY,f.vx,f.vy,f.g);
        ps=w2s(cp.x,cp.y);
      } else {
        ps=w2s(pl.x,pl.y);
      }
      const d=Math.sqrt((mx-ps.x)**2+(my-ps.y)**2);
      if(d<hitR && d<bestDist){ bestDist=d; bestObj={type:'planet',idx:i}; }
    }
    
    hoveredObj = bestObj;
  }
});

cv.addEventListener('wheel', e => {
  e.preventDefault();
  const zoomFactor = 1.1;
  if(e.deltaY < 0){
    cam.zoomMult *= zoomFactor;
  } else {
    cam.zoomMult /= zoomFactor;
  }
  if(cam.zoomMult > 10.0) cam.zoomMult = 10.0;
  if(cam.zoomMult < 0.1) cam.zoomMult = 0.1;
}, { passive: false });

cv.addEventListener('mousedown', e => {
  if (e.button === 1 || e.button === 2) { // Middle or Right click to pan
    e.preventDefault();
    isDragging = true;
    lastMouse = {x: e.clientX, y: e.clientY};
  }
});
window.addEventListener('mousemove', e => {
  if (isDragging) {
    const dx = e.clientX - lastMouse.x;
    const dy = e.clientY - lastMouse.y;
    // Scale screen drag by the camera zoom to get world coordinates
    cam.panX -= dx / cam.z;
    cam.panY -= dy / cam.z;
    lastMouse = {x: e.clientX, y: e.clientY};
  }
});
window.addEventListener('mouseup', e => {
  if (e.button === 1 || e.button === 2) {
    isDragging = false;
  }
});

// Avoid context menu on right click since we allow panning with right click too
cv.addEventListener('contextmenu', e => e.preventDefault());
