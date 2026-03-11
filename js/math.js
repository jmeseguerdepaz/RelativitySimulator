// ===== MATH =====
function gamV(vx,vy){const v2=vx*vx+vy*vy; return v2>=C2?1e3:1/Math.sqrt(1-v2/C2)}
function velFromP(px,py){const p2=px*px+py*py,g=Math.sqrt(1+p2/C2); return {vx:px/g,vy:py/g,g}}
function lContract(dx,dy,vx,vy,g){
  const v2=vx*vx+vy*vy; if(v2<.01) return {x:dx,y:dy};
  const vn=Math.sqrt(v2),hx=vx/vn,hy=vy/vn;
  const dp=dx*hx+dy*hy, ppx=dx-dp*hx, ppy=dy-dp*hy;
  const dc=dp/g; return {x:dc*hx+ppx, y:dc*hy+ppy}
}

// ===== GR: GRAVITATIONAL HELPERS =====
// Gravitational potential at position (x,y) from all planets: Φ = -Σ GM/r
function gravPotential(x,y){
  let phi=0;
  for(const pl of planets){
    const dx=x-pl.x, dy=y-pl.y;
    const r=Math.sqrt(dx*dx+dy*dy);
    // Cap the potential at the surface of normal planets, but allow singularity for Black Holes.
    const effR = pl.isBH ? Math.max(r, 0.001) : Math.max(r, pl.r);
    phi -= G_GRAV*pl.mass/effR;
  }
  return phi;
}
// Gravitational time dilation factor: sqrt(1 + 2Φ/c²)  (≈ sqrt(1 - 2GM/(rc²)) )
function gravTimeFactor(x,y){
  const phi=gravPotential(x,y);
  const f=1+2*phi/C2;
  return f>0 ? Math.sqrt(f) : 0; // Exactly 0 at and inside the event horizon
}
// Gravitational acceleration at (x,y) with velocity (vix,viy) for an object i
// Using the full Einstein-Infeld-Hoffmann (EIH) 1st-order Post-Newtonian (1PN) approximation
// Test particle approximation: m_i = 0, so self-interactions drop out
function gravAccel(x, y, vix=0, viy=0) {
  let ax = 0, ay = 0;
  const vi2 = vix*vix + viy*viy;

  for (const pl of planets) {
    const rx = pl.x - x;
    const ry = pl.y - y;
    const r2 = rx*rx + ry*ry;
    const r = Math.sqrt(r2);
    
    // Plummer softening (0 for Black Holes)
    const soft = pl.isBH ? 0 : pl.r * 2.5;
    const r2eff = r2 + soft*soft;
    const reff = Math.sqrt(r2eff);
    
    // Newtonian baseline magnitude
    const aNewt = G_GRAV * pl.mass / r2eff;
    
    // Unit vector n_ij pointing FROM ship TO planet
    const nx = rx / reff;
    const ny = ry / reff;

    // For EIH, we also need the potential sum from all *other* planets k onto our ship
    let phi_i = 0;
    for (const pl_k of planets) {
      if (pl_k === pl) continue; // Don't self-interact in the 1PN modifying sum
      const dx_k = pl_k.x - x;
      const dy_k = pl_k.y - y;
      const r_ik = Math.sqrt(dx_k*dx_k + dy_k*dy_k);
      phi_i += G_GRAV * pl_k.mass / r_ik;
    }

    // In a full N-body system, pl (body j) would have velocity vj and self-potential phi_j
    // Since our planets are stationary: 
    // vj = 0
    // phi_j (potential of all k on j) is treated as 0 for stationary isolated bodies
    const vj2 = 0; 
    const vI_dot_vJ = 0; 
    const vJ_dot_nIJ = 0;

    // 1PN Scalar Modification Term
    // [ 1 - 4/c2*sum(phi_i) - 1/c2*sum(phi_j) + vi2/c2 + 2vj2/c2 - 4/c2(vi*vj) - 1.5/c2(vj*nij)^2 ... ]
    const term1 = 1.0 - (4.0/C2)*phi_i + (vi2/C2);

    // 1PN Vector Drag Term
    // + r_ij_hat * [ 4/c2*vi - 3/c2*vj ] * (vi - vj)
    const dot_vi_nij = vix*nx + viy*ny; // (vi \cdot n_ij)
    // Since vj = 0, (vi - vj) = vi, and we just dot (4/c2*vi) with (vi)
    // Wait, the formula is: n_ij \cdot [ (4/c2)vi - (3/c2)vj ] (vi - vj)
    // Actually, it's: sum( G Mj/r_ij^2 * [ 4/c^2 vi \cdot (vi - vj) * r_ij_hat - ... ] )
    // A clearer EIH test mass reduction:
    // a = aNewt * n_hat * [ 1 + v^2/c^2 - 4 U/c^2 ] - aNewt * ( 4 v / c^2 ) * (v \cdot n_hat)
    // Where U is the Newtonian potential of the central mass.
    // So the drag vector component is: - (4 * aNewt / c^2) * (v \cdot n_hat) * \vec{v}
    
    const dragScalar = - (4.0 * aNewt / C2) * dot_vi_nij;

    // Complete acceleration vector for this planet
    ax += (aNewt * term1 * nx) + (dragScalar * vix);
    ay += (aNewt * term1 * ny) + (dragScalar * viy);
  }
  
  return {ax, ay};
}

// ===== RETARDED TIME (light travel delay) =====
// Ship clock as SEEN from planet: find when light left the ship to arrive at planet at time t
function seenShipClock(arrivalTime){
  // Find frame where frame.t + light_travel_time <= arrivalTime
  // (light emitted at frame.t from frame.pos, arrives at origin at frame.t + delay)
  let best=0;
  for(let i=rec.length-1;i>=0;i--){
    const f=rec[i];
    const dist=Math.sqrt(f.sx*f.sx+f.sy*f.sy);
    
    // GR: Shapiro Time Delay. Light slows down as it climbs out of a gravity well.
    // Time dilation factor = sqrt(1 - 2GM/rc^2). If gtf is 0 (at Event Horizon), 
    // it takes infinite coordinate time for light to escape to the observer.
    const gtf = gravTimeFactor(f.sx, f.sy);
    let lightArrival = f.t + dist/C; // Euclidean base
    
    if(gtf <= 0.001) {
      lightArrival = Infinity; // Light from the Event Horizon never reaches the observer
    } else {
      // Approximate the integral of c*gtf along the path by scaling the delay
      // The deeper the well, the slower the coordinate speed of light c' = c * gtf^2
      lightArrival += (dist/C) * ((1/(gtf*gtf)) - 1.0); 
    }
    
    if(lightArrival<=arrivalTime){best=i;break}
  }
  return rec[best].spt; // ship proper time when light was emitted
}
// Planet clock as SEEN from ship at recording frame i
function seenPlanetClock(idx){
  const f=rec[idx];
  const dist=Math.sqrt(f.sx*f.sx+f.sy*f.sy);
  return Math.max(0, f.t - dist/C); // light left planet at t - dist/c, planet clock reads that
}
// Light-delayed clock for an object at position (px,py) as seen from (ox,oy) at coord time t
// All objects are at rest in planet frame, so their clocks = coordinate time
function seenClockAt(t,px,py,ox,oy){
  const dx=px-ox,dy=py-oy;
  const dist=Math.sqrt(dx*dx+dy*dy);
  return Math.max(0, t - dist/C);
}

// ===== PHYSICS =====
function physics(dt){
  if(st!==S.REC) return;
  let fx=0, fy=0;
  let targetAng = ship.ang;
  let rotA = 0; // Angular acceleration generated by RCS torque
  const MAX_ROT_A = 8.0; 
  const kD_rot = 5.0; // Derivative damping

  if(autopilot){
    // Autopilot: fly to arbitrary target coordinate
    const tx = autopilot.x, ty = autopilot.y;
    const dx=tx-ship.x, dy=ty-ship.y;
    const dist=Math.sqrt(dx*dx+dy*dy);
    const {vx:curVx,vy:curVy,g:curG}=velFromP(ship.px,ship.py);
    const speed=Math.sqrt(curVx*curVx+curVy*curVy);
    const targetVc = parseFloat(apVel.value);

    // Stop navigating if arrived and speed matches target profile
    if(dist<1.5 && Math.abs(speed/C - targetVc) < 0.05){
      // Arrived exactly. Snap to center.
      ship.x=tx; ship.y=ty;
      if (targetVc === 0) {
        ship.px=0; ship.py=0;
      }
      autopilot=null;
    } else {
      // Proportional Square-Root Momentum Controller
      // 1. We allocate 80% of our thrust for targeting, leaving 20% for steering/gravity cancellation
      const safeDecel = THRUST * 0.8; 
      
      // 2. Relativistic Work-Energy Theorem: K = (γ - 1)mc² = F * d
      // The maximum gamma we can have and still achieve target velocity safely:
      const targetGammaF = targetVc >= 0.99 ? 7.08 : 1 / Math.sqrt(1 - targetVc*targetVc); 
      const targetGamma = targetGammaF + (safeDecel * dist) / C2;
      
      // 3. Convert target gamma to target momentum P (p = sqrt(γ² - 1) * mc)
      let targetP = Math.sqrt(Math.max(0, targetGamma*targetGamma - 1)) * C;
      
      // Terminal Guidance: smoothly ramp to final P linearly when very close
      if(dist < 200){
        const finalP = Math.sqrt(Math.max(0, targetGammaF*targetGammaF - 1)) * C;
        targetP = finalP + (targetP - finalP) * (dist / 200.0);
      }
      
      // 4. Create the target momentum vector pointing exactly at the destination
      const reqPx = (dx/dist) * targetP;
      const reqPy = (dy/dist) * targetP;
      
      // 5. P-Controller on Momentum Error (massively restorative against lateral drift)
      const kp = 2.5; // Aggressiveness of correction
      let reqFx = (reqPx - ship.px) * kp;
      let reqFy = (reqPy - ship.py) * kp;
      
      // 6. Feed-forward: Cancel out the gravitational pull of the planets
      const grav=gravAccel(ship.x,ship.y,curVx,curVy);
      reqFx -= grav.ax * curG; // F = m*a (using relativistic transverse mass ~ γ)
      reqFy -= grav.ay * curG;

      // Main engine pointing and thrusting logic:
      // We calculate the angle of the requested force vector
      targetAng = (reqFx===0 && reqFy===0) ? ship.ang : Math.atan2(reqFy, reqFx);
      
      // We only apply main thruster force along our actual current heading
      const angErrRaw = targetAng - ship.ang;
      const angErr = Math.atan2(Math.sin(angErrRaw), Math.cos(angErrRaw));
      
      // The better we are aligned, the more thrust we apply. 
      // If we are facing more than 90 deg away, we don't fire main engine at all.
      const alignment = Math.cos(angErr);
      const reqMag = Math.sqrt(reqFx*reqFx + reqFy*reqFy);
      const thrustMag = (alignment > 0) ? reqMag * alignment : 0;
      
      if(thrustMag > THRUST){
        fx = Math.cos(ship.ang)*THRUST;
        fy = Math.sin(ship.ang)*THRUST;
      } else {
        fx = Math.cos(ship.ang)*thrustMag;
        fy = Math.sin(ship.ang)*thrustMag;
      }
    }
  } else {
    // Manual: Rotation + Thrust
    if(keys.ArrowLeft||keys.a||keys.A) rotA = -MAX_ROT_A;
    else if(keys.ArrowRight||keys.d||keys.D) rotA = MAX_ROT_A;
    // (If neither pressed, damping will stop spin later)
    
    let thrustMag=0;
    if(keys.ArrowUp||keys.w||keys.W) thrustMag=THRUST;
    if(keys.ArrowDown||keys.s||keys.S) {
      // Retrothrusters
      fx = -Math.cos(ship.ang)*THRUST*0.5;
      fy = -Math.sin(ship.ang)*THRUST*0.5;
    }
    if(thrustMag > 0){
      fx = Math.cos(ship.ang)*thrustMag;
      fy = Math.sin(ship.ang)*thrustMag;
    }
  }

  // --- Rotational Physics (PD Controller) ---
  if(autopilot){
    const angErrRaw = targetAng - ship.ang;
    const angErr = Math.atan2(Math.sin(angErrRaw), Math.cos(angErrRaw));
    const kp_rot = 15.0; // Proportional
    rotA = angErr * kp_rot - ship.rotV * kD_rot;
  } else if(!keys.ArrowLeft && !keys.a && !keys.A && !keys.ArrowRight && !keys.d && !keys.D) {
    rotA = -ship.rotV * kD_rot; // Damping when manual spin released
  }
  
  // Cap angular acceleration (hardware limit of RCS thrusters)
  if(rotA > MAX_ROT_A) rotA = MAX_ROT_A;
  if(rotA < -MAX_ROT_A) rotA = -MAX_ROT_A;

  // Integrate rigid body kinetics
  ship.rotV += rotA * dt;
  ship.ang += ship.rotV * dt;

  // Store thrust-only force for flame visual (before adding gravity)
  const tfx=fx, tfy=fy;

  // Add true General Relativistic acceleration from all planets
  const {vx:currVx, vy:currVy} = velFromP(ship.px, ship.py);
  const grav=gravAccel(ship.x,ship.y,currVx,currVy);
  fx+=grav.ax; fy+=grav.ay;

  ship.px+=fx*dt; ship.py+=fy*dt;
  // Event Horizon Trap: Inside R_s, all paths lead strictly inward. Outward momentum is impossible.
  for(const pl of planets){
    if(!pl.isBH) continue;
    const dx=pl.x-ship.x, dy=pl.y-ship.y;
    const r=Math.sqrt(dx*dx+dy*dy);
    const rs = 2 * G_GRAV * pl.mass / C2; // True Schwarzschild Radius
    if(r <= rs){
      // Force all momentum to point inward
      const pMag = Math.sqrt(ship.px*ship.px + ship.py*ship.py);
      if (r > 0) { // Avoid division by zero if exactly at the center
        ship.px = (dx/r) * pMag;
        ship.py = (dy/r) * pMag;
      } else { // If exactly at the center, momentum should be zero
        ship.px = 0;
        ship.py = 0;
      }
    }
    // Singularity Overshoot Protection
    // If we mathematically hit perfectly $r=0$, the $1/r^2$ gravity in the next frame
    // will be infinite in the reverse direction, violently slingshotting us out at c.
    // This clamps the ship to the dead center if we cross the true singularity.
    if(r < 1.0){ // Using r < 1.0 as a small epsilon for "at the center"
      ship.x = pl.x; ship.y = pl.y;
      ship.px = 0; ship.py = 0;
      ship.rotV = 0; rotA = 0;
      if(autopilot) autopilot = null;
    }
  }

  const{vx,vy,g}=velFromP(ship.px,ship.py);
  ship.x+=vx*dt; ship.y+=vy*dt;
  
  // Combined time dilation: SR (1/γ) × GR (gravitational)
  const gtf=gravTimeFactor(ship.x,ship.y);
  const prevTime = cTime;
  ship.pt+=dt/g*gtf; cTime+=dt;

  if(optPulse && Math.floor(cTime/2) > Math.floor(prevTime/2)){
    const N=180; const rays=[];
    for(let i=0;i<N;i++){ const a=i*Math.PI*2/N; rays.push({vx:C*Math.cos(a), vy:C*Math.sin(a)}); }
    pulses.push({x:ship.x, y:ship.y, t:cTime, rays});
  }

  rec.push({t:cTime,sx:ship.x,sy:ship.y,vx,vy,g,spt:ship.pt,ppt:cTime,
    ang:ship.ang,rotA:rotA,fx:tfx,fy:tfy,spx:ship.px,spy:ship.py});
}
