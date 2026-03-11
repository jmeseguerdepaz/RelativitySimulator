// ===== BUTTON HANDLERS =====
function updBtns(){
  bRec.disabled=(st!==S.IDLE && st!==S.REV);
  bRec.classList.toggle('active',st===S.REC);
  bStop.disabled=(st!==S.REC && !(st===S.REV && pausedFromRec));
  
  // Disable playback frames from bottom menu if actively recording, BUT allow if paused from recording
  bPP.disabled=(st===S.REC||st===S.IDLE||rec.length<2) && !(st===S.REV && pausedFromRec);
  bPS.disabled=(st===S.REC||st===S.IDLE||rec.length<2) && !(st===S.REV && pausedFromRec);
  
  bPau.disabled=(st===S.IDLE || (st!==S.REC && rec.length<2));
  bPau.textContent=(st===S.PP||st===S.PS||st===S.REC)?'⏸ Pause':'▶ Play'; // Show Pause while recording
  bRst.disabled=st===S.IDLE;
  
  tlW.classList.toggle('vis',st===S.PP||st===S.PS||st===S.REV);
  if(rec.length>1) tl.max=rec.length-1;
  instrEl.style.display=st===S.IDLE?'block':'none';
  fLbl.className='frame-lbl';fLbl.style.display='none';
  if(st===S.REC){fLbl.className='frame-lbl rec-f';fLbl.textContent='● Recording';fLbl.style.display='block'}
  else if(st===S.PP||(st===S.REV&&frameMode==='planet')){fLbl.className='frame-lbl planet-f';fLbl.textContent='◉ Planet Frame'+(st===S.REV?' (paused)':'');fLbl.style.display='block'}
  else if(st===S.PS||(st===S.REV&&frameMode==='ship')){fLbl.className='frame-lbl ship-f';fLbl.textContent='◉ Ship Frame'+(st===S.REV?' (paused)':'');fLbl.style.display='block'}
}
bRec.onclick=()=>{
  if (st===S.REV && pausedFromRec) {
    // Resume recording from pause
    st=S.REC; pausedFromRec=false;
  } else {
    // Brand new recording
    st=S.REC;ship={x:SHIP_X0,y:0,px:0,py:0,pt:0,ang:0,rotV:0,rotA:0};cTime=0;rec=[];pulses=[];cam.panX=0;cam.panY=0;
    rec.push({t:0,sx:SHIP_X0,sy:0,vx:0,vy:0,g:1,spt:0,ppt:0,ang:0,rotA:0,fx:0,fy:0,spx:0,spy:0});
    physAccum=0;
  }
  updBtns()
};
bStop.onclick=()=>{st=S.REV;pausedFromRec=false;pIdx=0;tl.value=0;pTime=0;updBtns()};
bPP.onclick=()=>{frameMode='planet';if(st===S.IDLE||st===S.REC)return;if(st===S.REV){/* stay paused */}else if(st===S.PS)st=S.PP; updBtns()};
bPS.onclick=()=>{frameMode='ship';if(st===S.IDLE||st===S.REC)return;if(st===S.REV){/* stay paused */}else if(st===S.PP)st=S.PS; updBtns()};
bPau.onclick=()=>{
  if (st===S.REC) {
    // Pause recording and drop into Review state
    st=S.REV; pausedFromRec=true; pIdx=rec.length-1; tl.value=pIdx;
  } else if(st===S.PP||st===S.PS){
    st=S.REV;
  } else if(st===S.REV&&rec.length>1){
    if (pausedFromRec) {
      // Resume recording if we paused out of it
      st=S.REC; pausedFromRec=false;
    } else {
      // Resume playback
      st=frameMode==='ship'?S.PS:S.PP;
      if(!pTime)pTime=pIdx<rec.length?rec[pIdx].t:0;
    }
  } 
  updBtns()
};
bRst.onclick=()=>{st=S.IDLE;pausedFromRec=false;ship={x:SHIP_X0,y:0,px:0,py:0,pt:0,ang:0,rotV:0,rotA:0};cTime=0;rec=[];pulses=[];pIdx=0;pTime=0;frameMode='planet';cam.panX=0;cam.panY=0;updBtns()};
sSl.oninput=()=>{const v=parseInt(sSl.value);pSpd=v>=0?Math.pow(2,v):1/Math.pow(2,-v);sLb.textContent=pSpd>=1?pSpd+'×':'1/'+Math.round(1/pSpd)+'×'};
tl.oninput=()=>{pIdx=parseInt(tl.value);userSeeking=true;pausedFromRec=false;updBtns()};
tl.onchange=()=>{userSeeking=false};

// ===== INTUITION BUILDER HANDLERS =====
bPulse.onchange = (e) => {
  optPulse = e.target.checked;
  if(optPulse && (st===S.IDLE || st===S.REC)){
    // Emit immediate pulse when toggling on
    const N=180; const rays=[];
    for(let i=0;i<N;i++){ const a=i*Math.PI*2/N; rays.push({vx:C*Math.cos(a), vy:C*Math.sin(a)}); }
    const ox=st===S.REC?ship.x:SHIP_X0, oy=st===S.REC?ship.y:0, ot=st===S.REC?cTime:0;
    pulses.push({x:ox, y:oy, t:ot, rays});
  }
};
bSync.onchange = (e) => { optSync = e.target.checked; };
bGhost.onchange = (e) => { optGhost = e.target.checked; };

btnSettings.onclick = () => { 
  const isVis = settingsPanel.style.display === 'block';
  settingsPanel.style.display = isVis ? 'none' : 'block';
  btnSettings.classList.toggle('active', !isVis);
};
setGrid.oninput = e => { Config.gridOpacity = parseFloat(e.target.value); };
setText.oninput = e => { 
  Config.textScale = parseFloat(e.target.value); 
  document.getElementById('hud').style.transform = `scale(${Config.textScale})`;
  document.getElementById('hud').style.transformOrigin = 'bottom left';
  document.getElementById('explain-panel').style.transform = `scale(${Config.textScale})`;
  document.getElementById('explain-panel').style.transformOrigin = 'top left';
};
setPhoton.onchange = e => { Config.showPhoton = e.target.checked; };

btnEstop.onclick = () => {
  autopilot = null;
  ship.rotV = 0;
  keys.ArrowUp=keys.w=keys.W=false;
  keys.ArrowDown=keys.s=keys.S=false;
  keys.ArrowLeft=keys.a=keys.A=false;
  keys.ArrowRight=keys.d=keys.D=false;
};
apVel.oninput = e => {
  apVelLbl.textContent = parseFloat(e.target.value).toFixed(2) + ' c';
};


// ===== HUD UPDATE =====
function updHud(spd, g, shipT, planetT, ang, fx, fy, rotA) {
  hSpd.textContent=(spd/C).toFixed(3)+' c';
  hGam.textContent=g.toFixed(3);
  hSt.textContent=shipT.toFixed(2)+' s';
  hPt.textContent=planetT.toFixed(2)+' s';
  
  // Velocity Fill Bar
  const speedPerc = Math.min((spd/C)*100, 100);
  hVbar.style.width = speedPerc + '%';
  
  // Compass Rotation (Canvas 0 is right, SVG needs +90 to align 'up' to Canvas right)
  navCompass.style.transform = `rotate(${ang * 180 / Math.PI + 90}deg)`;
  
  // Thruster Bars (calculated from actual physical forces)
  let thrustAxis = 0;
  if (fx || fy) {
    thrustAxis = fx * Math.cos(ang) + fy * Math.sin(ang);
  }
  tFront.style.width = thrustAxis < -10 ? '100%' : '0%';
  tRear.style.width = thrustAxis > 10 ? '100%' : '0%';
  tPort.style.height = rotA < -0.1 ? '100%' : '0%';
  tStbd.style.height = rotA > 0.1 ? '100%' : '0%';
}

function updateExplanationPanel(){
  // Only show during playback/review
  if(st!==S.PP && st!==S.PS && st!==S.REV){ explainEl.classList.remove('vis'); hoveredObj=null; return; }
  if(rec.length<2){ explainEl.classList.remove('vis'); return; }
  if(!hoveredObj){ explainEl.classList.remove('vis'); return; }

  const f=rec[Math.min(pIdx,rec.length-1)];
  const isShipFrame=(st===S.PS||(st===S.REV&&frameMode==='ship'));
  const spd=Math.sqrt(f.vx*f.vx+f.vy*f.vy);
  const beta=(spd/C);

  explainEl.classList.add('vis');

  // Close button
  let html=`<div style="position:absolute;top:12px;right:16px;cursor:pointer;color:rgba(255,100,100,0.8);font-size:16px;font-weight:bold" onclick="hoveredObj=null;document.getElementById('explain-panel').classList.remove('vis');">✕</div>`;

  if(hoveredObj.type==='ship'){
    html+=buildShipExplanation(f,isShipFrame,beta,spd);
  } else {
    html+=buildPlanetExplanation(f,isShipFrame,beta,spd,hoveredObj.idx);
  }
  explainEl.innerHTML=html;
}

function buildShipExplanation(f,isShipFrame,beta,spd){
  const fmt=n=>n.toFixed(3);
  const fmt2=n=>n.toFixed(2);
  const gtfShip=gravTimeFactor(f.sx,f.sy);
  let html=`<div class="ep-title" style="color:#44ccff">🚀 Ship</div>`;

  // --- Velocity ---
  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label">Velocity</div>`;
  html+=`<div class="ep-math">v = ${fmt(beta)} c</div><br>`;
  if(beta>0.01){
    html+=`Moving at ${(beta*100).toFixed(1)}% the speed of light.`;
  } else {
    html+=`Nearly at rest.`;
  }
  html+=`</div>`;

  // --- SR Time Dilation ---
  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label"><span class="ep-sr">Special Relativity</span> — Time Dilation</div>`;
  html+=`<div class="ep-math">γ = 1/√(1 − v²/c²) = ${fmt(f.g)}</div><br>`;
  html+=`<div class="ep-math">dt_ship = dt/γ = dt × ${fmt(1/f.g)}</div><br>`;
  if(f.g>1.01){
    html+=`The ship's clock ticks <span class="ep-highlight">${fmt(f.g)}× slower</span> than coordinate time due to its velocity. `;
    html+=`For every second passing on a stationary clock, only ${fmt2(1/f.g)}s passes on the ship.`;
  } else {
    html+=`At this low speed, SR time dilation is negligible.`;
  }
  html+=`</div>`;

  // --- GR Time Dilation ---
  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label"><span class="ep-gr">General Relativity</span> — Gravitational Dilation</div>`;
  html+=`<div class="ep-math">√(1 + 2Φ/c²) = ${fmt(gtfShip)}</div><br>`;
  if(gtfShip < 0.001) {
    html+=`<span style="color:#ff6666; font-weight:bold;">Event Horizon Crossed!</span><br>`;
    html+=`At the Schwarzschild radius, time dilation reaches infinity (factor drops to 0). `;
    html+=`From the outside universe's perspective, your ship's clock <span class="ep-highlight">freezes completely</span>. `;
    html+=`However, from your ship's perspective (proper time), you fall right through normally—but looking back, you would see the outside universe's clock tick infinitely fast!`;
  } else if(Math.abs(gtfShip-1)>0.001){
    if(gtfShip<1){
      html+=`The ship is in a gravitational well — its clock ticks <span class="ep-highlight">${fmt(1/gtfShip)}× slower</span> than a clock in flat space. `;
      html+=`Spacetime itself is curved here, stretching time.`;
    } else {
      html+=`The ship is far from massive bodies — minimal gravitational dilation.`;
    }
  } else {
    html+=`At this position, gravitational time dilation is negligible.`;
  }
  html+=`</div>`;

  // --- Combined ---
  const combined=1/f.g*gtfShip;
  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label">Combined Effect</div>`;
  html+=`<div class="ep-math">dt_proper = dt × (1/γ) × √(1+2Φ/c²)</div><br>`;
  html+=`<div class="ep-math">         = dt × ${fmt(1/f.g)} × ${fmt(gtfShip)} = dt × ${fmt(combined)}</div><br>`;
  html+=`Ship proper time: <span class="ep-highlight">${fmt2(f.spt)}s</span> vs coordinate time: <span class="ep-highlight">${fmt2(f.t)}s</span>`;
  if(f.t>0.1){
    const ratio=f.spt/f.t;
    html+=`<br><span class="ep-note">The ship has aged ${fmt2(f.spt)}s while ${fmt2(f.t)}s passed in the universe — ${ratio<0.99?'it aged slower!':'about the same.'}</span>`;
  }
  html+=`</div>`;

  // --- Without Relativity ---
  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label">Without Relativity</div>`;
  html+=`<span class="ep-note">Without SR+GR, the ship's clock would simply read ${fmt2(f.t)}s (coordinate time). `;
  if(f.t>0.1 && Math.abs(f.spt-f.t)>0.05){
    html+=`The difference of ${fmt2(Math.abs(f.t-f.spt))}s is entirely due to relativistic effects.`;
  }
  html+=`</span></div>`;

  // --- Length Contraction (in planet frame) ---
  if(!isShipFrame && beta>0.01){
    html+=`<div class="ep-section">`;
    html+=`<div class="ep-label"><span class="ep-sr">SR</span> — Length Contraction</div>`;
    html+=`<div class="ep-math">L = L₀/γ = L₀ × ${fmt(1/f.g)}</div><br>`;
    html+=`From the planet frame, the ship appears <span class="ep-highlight">compressed to ${(100/f.g).toFixed(1)}%</span> of its rest length along its direction of motion.`;
    html+=`</div>`;
  }

  return html;
}

function buildPlanetExplanation(f,isShipFrame,beta,spd,plIdx){
  const fmt=n=>n.toFixed(3);
  const fmt2=n=>n.toFixed(2);
  const pl=planets[plIdx];
  const gtfPl=gravTimeFactor(pl.x,pl.y);
  const gtfShip=gravTimeFactor(f.sx,f.sy);

  let html=`<div class="ep-title" style="color:${pl.clock}">${pl.name}</div>`;

  // --- Clock time ---
  let clockTime;
  if(isShipFrame){
    const tSimul=f.t-(f.vx*(pl.x-f.sx)+f.vy*(pl.y-f.sy))/C2;
    clockTime=Math.max(0,tSimul*gtfPl);
  } else {
    clockTime=f.t*gtfPl;
  }

  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label">Clock Reading</div>`;
  html+=`<span class="ep-highlight">${fmt2(clockTime)}s</span> (proper time on ${pl.name})`;
  html+=`</div>`;

  // --- GR Time Dilation ---
  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label"><span class="ep-gr">General Relativity</span> — Gravitational Dilation</div>`;
  html+=`<div class="ep-math">√(1 + 2Φ/c²) = ${fmt(gtfPl)}</div><br>`;
  if(gtfPl < 0.999){
    html+=`${pl.name} sits in a gravitational well. Its clock ticks <span class="ep-highlight">${fmt(1/gtfPl)}× slower</span> than a clock in flat space. `;
    html+=`Mass ${pl.mass.toFixed(1)} curves spacetime here.`;
  } else {
    html+=`${pl.name} is far from strong gravity — its clock is mostly unaffected.`;
  }
  html+=`</div>`;

  // --- SR: Time dilation of the ship ---
  if(beta>0.01){
    html+=`<div class="ep-section">`;
    html+=`<div class="ep-label"><span class="ep-sr">Special Relativity</span> — Ship's Time Dilation</div>`;
    html+=`<div class="ep-math">γ = 1/√(1 − v²/c²) = ${fmt(f.g)}</div><br>`;
    if(!isShipFrame){
      html+=`From ${pl.name}'s perspective, the ship moves at <span class="ep-highlight">${(beta*100).toFixed(1)}% of c</span>. `;
      html+=`The ship's onboard clock ticks <span class="ep-highlight">${fmt(f.g)}× slower</span> — `;
      html+=`for every ${fmt2(f.g)}s passing on ${pl.name}, only 1s passes on the ship. `;
      html+=`<br><span class="ep-note">This is <em>time dilation</em>: moving clocks run slow. It's not an illusion — `;
      html+=`if the ship returns, its crew will genuinely be younger.</span>`;
    } else {
      html+=`In the ship's frame, ${pl.name} moves at ${(beta*100).toFixed(1)}% of c. `;
      html+=`From the ship, <em>${pl.name}'s</em> clock appears to tick ${fmt(f.g)}× slower. `;
      html+=`<br><span class="ep-note">This seems paradoxical — each frame sees the other's clock as slow! `;
      html+=`The resolution is that the ship accelerated (changed frames), breaking the symmetry. `;
      html+=`This is the <em>twin paradox</em>.</span>`;
    }
    html+=`</div>`;

    // --- SR: Length contraction of the ship ---
    html+=`<div class="ep-section">`;
    html+=`<div class="ep-label"><span class="ep-sr">SR</span> — Length Contraction</div>`;
    html+=`<div class="ep-math">L = L₀/γ = L₀ × ${fmt(1/f.g)}</div><br>`;
    if(!isShipFrame){
      html+=`From ${pl.name}, the ship appears <span class="ep-highlight">squished to ${(100/f.g).toFixed(1)}%</span> of its rest length along its direction of motion. `;
      html+=`<span class="ep-note">Space itself contracts along the velocity direction — this is real, not optical.</span>`;
    } else {
      html+=`From the ship's frame, ${pl.name} and all distances in its direction appear <span class="ep-highlight">compressed to ${(100/f.g).toFixed(1)}%</span>. `;
      html+=`<span class="ep-note">A journey of 100 light-years at this speed would only be ${fmt2(100/f.g)} light-years as measured on the ship.</span>`;
    }
    html+=`</div>`;

    // --- Doppler shift ---
    html+=`<div class="ep-section">`;
    html+=`<div class="ep-label"><span class="ep-sr">SR</span> — Relativistic Doppler</div>`;
    // Compute approach/recede from this planet
    const dx=f.sx-pl.x, dy=f.sy-pl.y;
    const dist=Math.sqrt(dx*dx+dy*dy);
    if(dist>1){
      const cosAngle=(f.vx*dx+f.vy*dy)/(spd*dist+0.001);
      const dopplerFactor=1/(f.g*(1-beta*cosAngle));
      html+=`<div class="ep-math">f_obs/f_src = 1/(γ(1 − β·cos θ)) = ${fmt(dopplerFactor)}</div><br>`;
      if(cosAngle>0.1){
        html+=`Ship is moving <span class="ep-highlight">away</span> from ${pl.name} → signals are <span style="color:#ff6666">redshifted</span> (${fmt(dopplerFactor)}× frequency). `;
        html+=`<span class="ep-note">Light stretches to longer wavelengths as the source recedes.</span>`;
      } else if(cosAngle<-0.1){
        html+=`Ship is moving <span class="ep-highlight">toward</span> ${pl.name} → signals are <span style="color:#6666ff">blueshifted</span> (${fmt(dopplerFactor)}× frequency). `;
        html+=`<span class="ep-note">Light compresses to shorter wavelengths as the source approaches.</span>`;
      } else {
        html+=`Ship is moving roughly <span class="ep-highlight">transversely</span> to ${pl.name} → mostly <em>transverse Doppler</em> (${fmt(dopplerFactor)}× frequency). `;
        html+=`<span class="ep-note">Even at 90°, there's a redshift of 1/γ due to time dilation — a purely relativistic effect with no classical analog.</span>`;
      }
    }
    html+=`</div>`;
  } else {
    html+=`<div class="ep-section">`;
    html+=`<div class="ep-label"><span class="ep-sr">Special Relativity</span></div>`;
    html+=`The ship is nearly at rest — SR effects (time dilation, length contraction, Doppler) are negligible.`;
    html+=`</div>`;
  }

  // --- Comparison with other planets ---
  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label"><span class="ep-compare">Clock Comparisons</span></div>`;
  for(let j=0;j<planets.length;j++){
    if(j===plIdx) continue;
    const other=planets[j];
    const gtfOther=gravTimeFactor(other.x,other.y);
    let otherClock;
    if(isShipFrame){
      const tS=f.t-(f.vx*(other.x-f.sx)+f.vy*(other.y-f.sy))/C2;
      otherClock=Math.max(0,tS*gtfOther);
    } else {
      otherClock=f.t*gtfOther;
    }
    const diff=clockTime-otherClock;
    if(Math.abs(diff)>0.01){
      const ahead=diff>0?'ahead of':'behind';
      html+=`<span style="color:${other.clock}">${other.name}</span>: ${fmt2(Math.abs(diff))}s ${ahead} `;
      if(gtfPl>gtfOther+0.001){
        html+=`<span class="ep-note">(${other.name} is in a deeper gravity well)</span>`;
      } else if(gtfPl<gtfOther-0.001){
        html+=`<span class="ep-note">(${pl.name} is in a deeper gravity well)</span>`;
      }
      html+=`<br>`;
    } else {
      html+=`<span style="color:${other.clock}">${other.name}</span>: in sync<br>`;
    }
  }
  // Compare with ship
  const diff=clockTime-f.spt;
  if(Math.abs(diff)>0.01){
    const ahead=diff>0?'ahead of':'behind';
    html+=`<span class="ep-sr">Ship</span>: ${fmt2(Math.abs(diff))}s ${ahead} `;
    if(f.g>1.01){
      html+=`<span class="ep-note">(velocity γ=${fmt(f.g)}`;
      if(Math.abs(gtfPl-gtfShip)>0.001) html+=` + gravity difference`;
      html+=`)</span>`;
    }
  }
  html+=`</div>`;

  // --- Ship frame specific: simultaneity & contraction ---
  if(isShipFrame && beta>0.01){
    html+=`<div class="ep-section">`;
    html+=`<div class="ep-label"><span class="ep-sr">SR</span> — Simultaneity Shift</div>`;
    const simShift=(f.vx*(pl.x-f.sx)+f.vy*(pl.y-f.sy))/C2;
    html+=`<div class="ep-math">Δt = −(v⃗·r⃗)/c² = ${fmt2(-simShift)}s</div><br>`;
    if(Math.abs(simShift)>0.05){
      html+=`Events "now" on ${pl.name} correspond to a ${simShift>0?'past':'future'} coordinate time. `;
      html+=`<span class="ep-note">This is the relativity of simultaneity — moving observers disagree on what is "now" at distant locations.</span>`;
    } else {
      html+=`Simultaneity shift is small at this velocity/distance.`;
    }
    html+=`</div>`;

    html+=`<div class="ep-section">`;
    html+=`<div class="ep-label"><span class="ep-sr">SR</span> — Length Contraction</div>`;
    html+=`<div class="ep-math">L = L₀/γ = L₀ × ${fmt(1/f.g)}</div><br>`;
    html+=`From the ship's frame, ${pl.name} and the space around it appear <span class="ep-highlight">compressed to ${(100/f.g).toFixed(1)}%</span> along the direction of motion.`;
    html+=`</div>`;
  }

  // --- Without Relativity ---
  html+=`<div class="ep-section">`;
  html+=`<div class="ep-label">Without Relativity</div>`;
  html+=`<span class="ep-note">Without SR+GR, ${pl.name}'s clock would simply read ${fmt2(f.t)}s (same as all other clocks). `;
  if(Math.abs(clockTime-f.t)>0.05){
    html+=`The ${fmt2(Math.abs(clockTime-f.t))}s difference is due to `;
    const reasons=[];
    if(Math.abs(gtfPl-1)>0.001) reasons.push('gravitational time dilation');
    if(isShipFrame && beta>0.01) reasons.push('simultaneity shift');
    html+=reasons.join(' and ')+'.';
  }
  html+=`</span></div>`;

  return html;
}
