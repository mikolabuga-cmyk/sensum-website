"""Render a case-study video from an HTML scene.

The scene is an HTML page that sets `window.ready = true` once its images and
fonts are loaded and exposes `window.render(t)`, which draws the frame at `t`
seconds. Each frame is screenshotted at 2x and encoded to H.264 at 1600 px wide,
with a webp poster from the first frame.

  python3 tools/case-video/render.py scene.html 15.2            # -> scene.mp4, scene-poster.webp
  python3 tools/case-video/render.py scene.html 15.2 1.0 4.6    # only snapshots at 1.0 s and 4.6 s

Needs Playwright for Python (`pip install playwright && playwright install chromium`)
and ffmpeg. Set CHROME to use a system Chrome, VH for a viewport taller than 900.
"""
import os
import shutil
import subprocess
import sys

from playwright.sync_api import sync_playwright

scene, duration, fps = sys.argv[1], float(sys.argv[2]), 30
snapshots = [float(x) for x in sys.argv[3:]]
name = os.path.splitext(os.path.abspath(scene))[0]
frames = name + '-frames'
shutil.rmtree(frames, ignore_errors=True)
os.makedirs(frames)

with sync_playwright() as p:
    launch = {'args': ['--allow-file-access-from-files']}
    if os.environ.get('CHROME'):
        launch['executable_path'] = os.environ['CHROME']
    browser = p.chromium.launch(**launch)
    page = browser.new_page(viewport={'width': 1440, 'height': int(os.environ.get('VH', '900'))}, device_scale_factor=2)
    page.goto('file://' + os.path.abspath(scene))
    page.wait_for_function('window.ready === true')
    page.wait_for_timeout(200)
    times = snapshots or [i / fps for i in range(int(duration * fps))]
    for i, t in enumerate(times):
        page.evaluate(f'render({t})')
        page.screenshot(path=f'{frames}/{i:04d}.jpg', type='jpeg', quality=94)
    browser.close()

if snapshots:
    print('Snapshots in', frames)
    sys.exit()

subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(fps), '-i', f'{frames}/%04d.jpg',
                '-vf', 'scale=1600:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
                '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', name + '.mp4'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{frames}/0000.jpg',
                '-vf', 'scale=1600:-2:flags=lanczos', '-quality', '86', name + '-poster.webp'], check=True)
shutil.rmtree(frames)
print(name + '.mp4', os.path.getsize(name + '.mp4'), 'bytes')
