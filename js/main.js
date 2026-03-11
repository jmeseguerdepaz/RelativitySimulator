// ===== LOOP =====
let lastT=performance.now();
let physAccum = 0; // Accumulator for sub-stepping physics independently of render fps

function loop(now){
  const dt=Math.min((now-lastT)/1000,.05); lastT=now; aTime+=dt;
  
  if (st === S.REC) {
    // Math decoupling: apply speed slider to live recording simulation time
    physAccum += dt * pSpd;
    while(physAccum >= PDT){
      physics(PDT);
      physAccum -= PDT;
    }
  } else {
    // Only playback logic is handled via pTime
    physics(PDT); // safe to call, it returns early if not S.REC
  }
  
  render();
  requestAnimationFrame(loop);
}
updBtns();
requestAnimationFrame(loop);
