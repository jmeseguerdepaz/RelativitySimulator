import re

with open(r'C:\Users\Javier\AppData\Roaming\Antigravity\User\History\-6f2d20e4\KKER.html', 'r', encoding='utf-8') as f:
    html = f.read()

script_blob = html.split('<script>\n// ===== CAMERA =====')[1].split('</script>\n</body>')[0]
script_blob = '// ===== CAMERA =====\n' + script_blob

# Extract sections using regex to be extremely precise
# We will find the exact character indices of all markers.

def find_idx(marker):
    return script_blob.find(marker)

idx_camera = find_idx('// ===== CAMERA =====')
idx_buttons = find_idx('// ===== BUTTON HANDLERS =====')
idx_input = find_idx('// ===== INPUT =====')
idx_prediction = find_idx('// ===== PREDICTION =====')
idx_loop = find_idx('// ===== LOOP =====')

# The end of render() is right after updateExplanationPanel(); }
idx_end_render = script_blob.find('}\n\nfunction updateExplanationPanel()', idx_prediction) + 1 # include the '}'

render_part1 = script_blob[idx_camera:idx_buttons]
ui_part1 = script_blob[idx_buttons:idx_input]
input_part = script_blob[idx_input:idx_prediction]
render_part2 = script_blob[idx_prediction:idx_end_render+1] # +1 to include \n
ui_part2 = script_blob[idx_end_render+1:idx_loop]
main_part = script_blob[idx_loop:]

with open('js/render.js', 'w', encoding='utf-8') as f:
    f.write(render_part1.strip() + '\n\n' + render_part2.strip() + '\n')

with open('js/ui.js', 'w', encoding='utf-8') as f:
    f.write(ui_part1.strip() + '\n\n' + ui_part2.strip() + '\n')

with open('js/input.js', 'w', encoding='utf-8') as f:
    f.write(input_part.strip() + '\n')

with open('js/main.js', 'w', encoding='utf-8') as f:
    f.write(main_part.strip() + '\n')

print("Extraction complete!")
