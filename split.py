import os

with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# The JS code starts after <script src="js/math.js"></script>
# We will split the remaining `<script>` block.

start_tag = '<script>\n// ===== CAMERA ====='
end_tag = '</script>\n</body>'

if start_tag not in html:
    print("Could not find start_tag")
    exit(1)

pre_html = html.split(start_tag)[0]
js_blob = html.split(start_tag)[1].split(end_tag)[0]

# Now we slice the js_blob based on headers
def extract_section(blob, start_marker, end_marker):
    if start_marker not in blob: return ""
    s = blob.split(start_marker)[1]
    if end_marker and end_marker in s:
        s = s.split(end_marker)[0]
    return start_marker + s

render_part1 = extract_section(js_blob, '// ===== CAMERA =====', '// ===== BUTTON HANDLERS =====')
ui_part1 = extract_section(js_blob, '// ===== BUTTON HANDLERS =====', '// ===== INPUT =====')
input_part = extract_section(js_blob, '// ===== INPUT =====', '// ===== PREDICTION =====')
render_part2 = extract_section(js_blob, '// ===== PREDICTION =====', '// ===== EXPLANATION PANEL =====')
# Warning: line 955 is // ===== EXPLANATION PANEL =====, but let's check exact strings
ui_part2 = extract_section(js_blob, '// ===== EXPLANATION PANEL =====', '// ===== LOOP =====')
main_part = extract_section(js_blob, '// ===== LOOP =====', None)

with open('js/render.js', 'w', encoding='utf-8') as f:
    f.write(render_part1.strip() + '\n\n' + render_part2.strip() + '\n')

with open('js/ui.js', 'w', encoding='utf-8') as f:
    f.write(ui_part1.strip() + '\n\n' + ui_part2.strip() + '\n')

with open('js/input.js', 'w', encoding='utf-8') as f:
    f.write(input_part.strip() + '\n')

with open('js/main.js', 'w', encoding='utf-8') as f:
    f.write(main_part.strip() + '\n')

new_html = pre_html + """<script src="js/render.js"></script>
<script src="js/ui.js"></script>
<script src="js/input.js"></script>
<script src="js/main.js"></script>
</body>
</html>
"""

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(new_html)

print("Successfully split the codebase.")
