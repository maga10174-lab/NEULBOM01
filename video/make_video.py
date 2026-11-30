#!/usr/bin/env python3
"""
scenes.json + assets/ 폴더의 이미지·영상·음성을 모아 세로형 쇼츠(mp4)와 자막(srt)을 만든다.

사용법:
    python3 video/make_video.py                  # 기본 scenes.json 사용
    python3 video/make_video.py my_scenes.json   # 다른 구성표 사용

assets/ 폴더에 파일을 넣으면 자동으로 사용한다 (없으면 임시 화면을 만든다):
    scene1.png / .jpg / .webp       장면 이미지 (천천히 확대·축소되는 효과 적용)
    scene1.mp4 / .mov / .webm       장면 영상 클립 (이미지보다 우선)
    scene1.mp3 / .wav / .m4a        장면 내레이션 (길면 장면 길이가 자동으로 늘어남)
    bgm.mp3 / .wav / .m4a           배경음악 (없으면 잔잔한 패드 음을 합성)

필요한 것: ffmpeg, Python 3, Pillow (pip install pillow)
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

BASE = Path(__file__).resolve().parent
ASSETS = BASE / "assets"
BUILD = BASE / "build"
FONTS = BASE / "fonts"
FONT_BOLD = FONTS / "Pretendard-ExtraBold.otf"
FONT_MED = FONTS / "Pretendard-Medium.otf"

IMAGE_EXT = [".png", ".jpg", ".jpeg", ".webp"]
VIDEO_EXT = [".mp4", ".mov", ".webm", ".mkv"]
AUDIO_EXT = [".mp3", ".wav", ".m4a", ".aac", ".ogg"]
FADE = 0.25  # 장면 사이 검은 화면 전환 시간(초)


def run(cmd):
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(result.stderr[-3000:])
        raise SystemExit(f"명령 실패: {' '.join(map(str, cmd[:6]))} ...")
    return result.stdout


def probe_duration(path):
    out = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
               "-of", "default=nw=1:nk=1", str(path)])
    return float(out.strip())


def find_asset(name, exts):
    for ext in exts:
        for p in (ASSETS / f"{name}{ext}", ASSETS / f"{name}{ext.upper()}"):
            if p.exists():
                return p
    return None


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def font(path, size):
    return ImageFont.truetype(str(path), size)


def make_placeholder(scene, w, h, out):
    """AI 이미지가 아직 없을 때 쓰는 그라데이션 임시 화면."""
    c1, c2 = (hex_rgb(c) for c in scene.get("colors", ["#1f2937", "#4b5563"]))
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        row = tuple(int(c1[i] * (1 - t) + c2[i] * t) for i in range(3))
        for x in range(w):
            px[x, y] = row
    # 부드러운 빛 번짐
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse((-w * 0.3, h * 0.05, w * 0.9, h * 0.5), fill=(255, 255, 255, 40))
    g.ellipse((w * 0.4, h * 0.55, w * 1.4, h * 1.1), fill=(255, 255, 255, 28))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img = Image.alpha_composite(img.convert("RGBA"), glow)

    d = ImageDraw.Draw(img)
    tag = f"AI 이미지 자리 · {scene.get('label', scene['id'])}"
    f_tag = font(FONT_MED, 40)
    tw = d.textlength(tag, font=f_tag)
    bx, by = (w - tw) / 2 - 32, h * 0.16
    d.rounded_rectangle((bx, by, bx + tw + 64, by + 76), radius=38,
                        fill=(0, 0, 0, 90), outline=(255, 255, 255, 120), width=2)
    d.text((w / 2, by + 38), tag, font=f_tag, fill=(255, 255, 255, 230), anchor="mm")
    d.multiline_text((w / 2, h * 0.30), wrap(scene.get("visual", ""), 16),
                     font=font(FONT_MED, 48), fill=(255, 255, 255, 170),
                     anchor="ma", align="center", spacing=18)
    img.convert("RGB").save(out)


def wrap(text, n):
    words, lines, cur = text.split(" "), [], ""
    for word in words:
        if len(cur) + len(word) + 1 > n and cur:
            lines.append(cur)
            cur = word
        else:
            cur = f"{cur} {word}".strip()
    lines.append(cur)
    return "\n".join(lines)


def make_subtitle_overlay(scene, w, h, out):
    """자막을 투명 PNG로 그린다 (테두리 + 그림자로 어떤 배경에서도 잘 보이게)."""
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ending = scene.get("style") == "ending"
    text = scene.get("subtitle", "")
    size = 104 if ending else 84
    f = font(FONT_BOLD, size)
    cy = h * (0.46 if ending else 0.66)

    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).multiline_text(
        (w / 2, cy + 8), text, font=f, fill=(0, 0, 0, 170), anchor="mm",
        align="center", spacing=int(size * 0.35))
    img = Image.alpha_composite(img, shadow.filter(ImageFilter.GaussianBlur(14)))

    d = ImageDraw.Draw(img)
    d.multiline_text((w / 2, cy), text, font=f, fill="white", anchor="mm",
                     align="center", spacing=int(size * 0.35),
                     stroke_width=7, stroke_fill=(0, 0, 0, 235))

    caption = scene.get("caption")
    if caption:
        fc = font(FONT_BOLD, 58)
        tw = d.textlength(caption, font=fc)
        y0 = cy + size * 1.6
        d.rounded_rectangle((w / 2 - tw / 2 - 56, y0, w / 2 + tw / 2 + 56, y0 + 112),
                            radius=56, fill=(34, 197, 94, 255))
        d.text((w / 2, y0 + 56), caption, font=fc, fill="white", anchor="mm")
    img.save(out)


def render_scene(i, scene, cfg, dur, media, sub_png, out):
    w, h, fps = cfg["width"], cfg["height"], cfg["fps"]
    frames = int(round(dur * fps))
    cover = f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}"

    if media.suffix.lower() in VIDEO_EXT:
        inputs = ["-stream_loop", "-1", "-i", str(media)]
        base = f"[0:v]{cover},fps={fps},setsar=1"
    else:
        inputs = ["-loop", "1", "-framerate", str(fps), "-i", str(media)]
        # 장면마다 확대 / 축소를 번갈아 적용 (켄 번스 효과)
        zoom = f"1+0.08*on/{frames}" if i % 2 == 0 else f"1.08-0.08*on/{frames}"
        sw, sh = int(w * 1.5), int(h * 1.5)
        base = (f"[0:v]scale={sw}:{sh}:force_original_aspect_ratio=increase,"
                f"crop={sw}:{sh},zoompan=z='{zoom}':x='iw/2-(iw/zoom/2)':"
                f"y='ih/2-(ih/zoom/2)':d=1:s={w}x{h}:fps={fps},setsar=1")

    filt = (f"{base}[bg];"
            f"[1:v]format=rgba,fade=in:st=0.15:d=0.4:alpha=1[sub];"
            f"[bg][sub]overlay=0:0:shortest=1,"
            f"fade=in:st=0:d={FADE},fade=out:st={dur - FADE:.3f}:d={FADE},"
            f"format=yuv420p[v]")
    run(["ffmpeg", "-y", "-v", "error", *inputs,
         "-loop", "1", "-framerate", str(fps), "-i", str(sub_png),
         "-filter_complex", filt, "-map", "[v]", "-frames:v", str(frames),
         "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-r", str(fps),
         str(out)])


def synth_bgm(total, out):
    """배경음악 파일이 없을 때 쓰는 잔잔한 코드 패드 (C → Am → F → G 반복)."""
    chords = [(261.63, 329.63, 392.00), (220.00, 261.63, 329.63),
              (174.61, 220.00, 261.63), (196.00, 246.94, 293.66)]
    seg = 4.0
    parts = []
    for k, ch in enumerate(chords):
        tone = "+".join(f"sin(2*PI*{f}*t)+0.5*sin(2*PI*{f * 2}*t)" for f in ch)
        parts.append(f"between(mod(t,{seg * 4}),{k * seg},{(k + 1) * seg})*({tone})")
    expr = f"0.05*(0.75+0.25*sin(2*PI*0.25*t))*({'+'.join(parts)})"
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi",
         "-i", f"aevalsrc='{expr}':s=44100:d={total:.2f}",
         "-af", "lowpass=f=1800,aecho=0.8:0.7:120:0.35,volume=1.0",
         "-ac", "2", str(out)])


def fmt_srt(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


def main():
    cfg_path = Path(sys.argv[1]) if len(sys.argv) > 1 else BASE / "scenes.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    w, h = cfg["width"], cfg["height"]
    if BUILD.exists():
        shutil.rmtree(BUILD)
    BUILD.mkdir(parents=True)
    ASSETS.mkdir(exist_ok=True)

    clips, timeline, t = [], [], 0.0
    for i, scene in enumerate(cfg["scenes"]):
        sid = scene["id"]
        voice = find_asset(sid, AUDIO_EXT)
        dur = float(scene.get("duration", 4))
        if voice:
            dur = max(dur, probe_duration(voice) + 0.6)

        media = find_asset(sid, VIDEO_EXT) or find_asset(sid, IMAGE_EXT)
        source = media.name if media else "임시 화면"
        if not media:
            media = BUILD / f"{sid}_placeholder.png"
            make_placeholder(scene, w, h, media)

        sub_png = BUILD / f"{sid}_sub.png"
        make_subtitle_overlay(scene, w, h, sub_png)
        clip = BUILD / f"{sid}.mp4"
        print(f"[{i + 1}/{len(cfg['scenes'])}] {sid} {dur:.1f}초  화면={source}"
              f"  음성={voice.name if voice else '없음'}")
        render_scene(i, scene, cfg, dur, media, sub_png, clip)
        clips.append(clip)
        timeline.append((scene, t, dur, voice))
        t += dur
    total = t

    # 1) 영상 이어붙이기
    concat = BUILD / "concat.txt"
    concat.write_text("".join(f"file '{c.name}'\n" for c in clips), encoding="utf-8")
    silent = BUILD / "video_only.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0",
         "-i", str(concat), "-c", "copy", str(silent)])

    # 2) 오디오: 내레이션 + 배경음악
    bgm = find_asset("bgm", AUDIO_EXT)
    if not bgm:
        bgm = BUILD / "bgm_synth.wav"
        synth_bgm(total, bgm)
    voices = [(s, st, v) for s, st, d, v in timeline if v]
    bgm_vol = cfg.get("bgm_volume", 0.18) if voices else 0.6

    inputs = ["-i", str(silent), "-stream_loop", "-1", "-i", str(bgm)]
    filt = [f"[1:a]atrim=0:{total:.3f},volume={bgm_vol},"
            f"afade=t=in:d=0.8,afade=t=out:st={total - 1.5:.3f}:d=1.5[bgm]"]
    mix = ["[bgm]"]
    for k, (scene, st, v) in enumerate(voices):
        inputs += ["-i", str(v)]
        delay = int((st + 0.3) * 1000)
        filt.append(f"[{k + 2}:a]aresample=44100,adelay={delay}|{delay}[v{k}]")
        mix.append(f"[v{k}]")
    filt.append(f"{''.join(mix)}amix=inputs={len(mix)}:normalize=0:duration=first,"
                f"loudnorm=I=-14:TP=-1.5:LRA=11[a]")

    out = BASE / cfg.get("output", "output/video.mp4")
    out.parent.mkdir(parents=True, exist_ok=True)
    run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(filt),
         "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
         "-ar", "44100", "-movflags", "+faststart", "-t", f"{total:.3f}", str(out)])

    # 3) 유튜브 업로드용 자막 파일
    srt = out.with_suffix(".srt")
    lines = []
    for n, (scene, st, dur, _) in enumerate(timeline, 1):
        text = scene.get("subtitle", "").replace("\n", " ")
        if scene.get("caption"):
            text += f" {scene['caption']}"
        lines.append(f"{n}\n{fmt_srt(st + 0.2)} --> {fmt_srt(st + dur - 0.2)}\n{text}\n")
    srt.write_text("\n".join(lines), encoding="utf-8")

    print(f"\n완성: {out}  ({total:.1f}초, {w}x{h})\n자막: {srt}")


if __name__ == "__main__":
    main()
