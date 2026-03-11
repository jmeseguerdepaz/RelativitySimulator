css = """
/* ===== CUSTOM TOGGLE SWITCH ===== */
.switch { position: relative; display: inline-block; width: 34px; height: 18px; margin-left: 10px; }
.switch input { opacity: 0; width: 0; height: 0; }
.slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: rgba(30,30,60,0.8); transition: .3s; border-radius: 18px; border: 1px solid rgba(100,100,255,0.3); }
.slider:before { position: absolute; content: ""; height: 12px; width: 12px; left: 2px; bottom: 2px; background-color: #88aaff; transition: .3s; border-radius: 50%; box-shadow: 0 0 5px rgba(100,140,255,0.5); }
input:checked + .slider { background-color: rgba(80,100,200,0.6); border-color: rgba(120,150,255,0.8); box-shadow: 0 0 10px rgba(100,140,255,0.4); }
input:checked + .slider:before { transform: translateX(16px); background-color: #ffffff; box-shadow: 0 0 8px #ffffff; }
input:focus + .slider { box-shadow: 0 0 12px rgba(100,140,255,0.6); }

/* Remove default appearance from check so we can style the custom switch */
.switch input[type=checkbox] { appearance: none; -webkit-appearance: none; }
"""

with open('css/style.css', 'a', encoding='utf-8') as f:
    f.write("\n" + css)

print("CSS appended")
