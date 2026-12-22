"""Cut an airport's 30-second loading film from a folder of clips, and list its shots in src/loading.json.

    python3 tools/loading/films.py CLIPS [icao ...] [--by Mixkit] [--licence "Free License"]

CLIPS holds one folder per airport (CLIPS/egll/, CLIPS/kjfk/ ...). Each clip's file name is the caption shown on screen, with an
optional number for the order and an optional @seconds for where in the clip to start: "1 Tower Bridge.mp4", "2 The Shard @12.mp4".
Three to eight clips make a good film. They share the 30 seconds equally, cut to fill 1280x720, with no sound. Writes
loading/<icao>.mp4 (H.264, plays on every phone and browser) and its first frame, loading/<icao>.jpg. Then run build.py. Needs ffmpeg."""
import argparse, json, pathlib, re, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[2]
SECS, FPS = 30, 30
KINDS = {'.mp4', '.mov', '.webm', '.mkv', '.m4v'}

def run(*c): subprocess.run([str(x) for x in c], check=True)
def length(f): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)], capture_output=True, text=True, check=True).stdout)

def film(folder, by, licence):
    icao = folder.name.upper()
    clips = sorted((f for f in folder.iterdir() if f.suffix.lower() in KINDS), key=lambda f: [int(x) if x.isdigit() else x.lower() for x in re.split(r'(\d+)', f.stem)])
    if not clips: sys.exit(f'{folder}: no clips')
    total = SECS*FPS; edges = [round(total*i/len(clips)) for i in range(len(clips) + 1)]
    shots = []
    with tempfile.TemporaryDirectory() as tmp:
        parts = []
        for i, f in enumerate(clips):
            m = re.fullmatch(r'(?:\d+[\s._-]+)?(.*?)(?:\s*@(\d+(?:\.\d+)?))?', f.stem); n = edges[i+1] - edges[i]; need = n/FPS
            have = length(f); start = min(float(m[2] or 0), max(0, have - need))
            slow = max(1, need/(have - start))   # a clip that is too short is slowed to fill its share
            if slow > 2: sys.exit(f'{f.name}: {have:.1f} s is too short to fill {need:.1f} s; add more clips')
            p = pathlib.Path(tmp)/f'{i:02}.mp4'; parts.append(p)
            run('ffmpeg', '-v', 'error', '-y', '-ss', start, '-i', f, '-an', '-vf',
                f'setpts={slow:.4f}*(PTS-STARTPTS),scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,setsar=1,fps={FPS},tpad=stop_mode=clone:stop_duration=1,format=yuv420p',
                '-frames:v', n, '-c:v', 'libx264', '-crf', 16, '-preset', 'veryfast', p)
            shots.append(dict(at=round(edges[i]/FPS, 2), place=m[1].strip(), by=by, licence=licence))
        lst = pathlib.Path(tmp)/'list.txt'; lst.write_text(''.join(f"file '{p}'\n" for p in parts))
        out = ROOT/'loading'/f'{icao.lower()}.mp4'; out.parent.mkdir(exist_ok=True)
        run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', 0, '-i', lst, '-an', '-map_metadata', -1,
            '-c:v', 'libx264', '-profile:v', 'high', '-crf', 26, '-maxrate', '2000k', '-bufsize', '4000k', '-preset', 'slow', '-g', 60, '-movflags', '+faststart', out)
    run('ffmpeg', '-v', 'error', '-y', '-i', out, '-frames:v', 1, '-q:v', 4, out.with_suffix('.jpg'))   # the first frame: the loading screen's opening picture
    js = ROOT/'src'/'loading.json'; d = json.loads(js.read_text()); d[icao] = shots
    js.write_text(json.dumps(dict(sorted(d.items())), ensure_ascii=False, indent=1) + '\n')
    print(icao, len(clips), 'shots', f'{length(out):.2f} s', f'{out.stat().st_size/1e6:.1f} MB')

a = argparse.ArgumentParser(); a.add_argument('clips', type=pathlib.Path); a.add_argument('icao', nargs='*'); a.add_argument('--by', default='Mixkit'); a.add_argument('--licence', default='Free License')
a = a.parse_args(); want = {x.lower() for x in a.icao}
for d in sorted(p for p in a.clips.iterdir() if p.is_dir() and (not want or p.name.lower() in want)): film(d, a.by, a.licence)
