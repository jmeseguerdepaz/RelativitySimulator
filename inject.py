import os

func = """
// ===== HUD UPDATE =====
function updHud(spd, g, shipT, planetT, ang, fx, fy, rotA) {
  hSpd.textContent=(spd/C).toFixed(3)+' c';
  hGam.textContent=g.toFixed(3);
  hSt.textContent=shipT.toFixed(2)+' s';
  hPt.textContent=planetT.toFixed(2)+' s';
  
  // Velocity Fill Bar
  const speedPerc = Math.min((spd/C)*100, 100);
  hVbar.style.width = speedPerc + '%';
  
  // Compass Rotation
  navCompass.style.transform = `rotate(${ang * 180 / Math.PI}deg)`;
  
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
"""

with open('js/ui.js', 'r', encoding='utf-8') as f:
    ui = f.read()

# Insert before "function updateExplanationPanel()"
ui = ui.replace('function updateExplanationPanel(){', func + '\nfunction updateExplanationPanel(){')

with open('js/ui.js', 'w', encoding='utf-8') as f:
    f.write(ui)
print("Injected updHud")
