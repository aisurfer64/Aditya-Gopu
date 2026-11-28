#!/usr/bin/env python3
"""Convert raw Hobbies media from media-inbox/ into web versions under static/assets/hobbies/.

  python3 -I scripts/hobby-media.py            # convert, keep the originals
  python3 -I scripts/hobby-media.py --delete   # convert, then delete each original whose outputs verified

Drop zone: media-inbox/<slug>/ with slug = viola | gym | tennis. Files are taken in name order and numbered
after anything already in static/assets/hobbies/<slug>/ (so later drops append).

Photos (jpg jpeg png heic heif webp tif tiff) -> <slug>-NN-800.webp and <slug>-NN-1600.webp
    EXIF orientation applied, every metadata block dropped (no GPS), never upscaled.
Clips  (mov mp4 m4v) -> <slug>-NN.mp4 (H.264, video only, no metadata, fast start, long side <= --long-side,
                        0.6-2 Mbps, <= --max-seconds)
                        and <slug>-NN-poster.webp (first frame)
    Done by scripts/clip.swift (AVFoundation), compiled once into media-inbox/.cache/.

  --start <file>=<seconds>   take a long clip's --max-seconds from that point instead of from 0 (repeatable)
  --still <file>=<seconds>   turn a clip into a photo: the frame at that time, converted like any photo
                             (for a "photo" that arrived as a short video, e.g. a Live Photo)

Optional media-inbox/<slug>/captions.txt: "<filename> | <alt text>" per line; the alt text is passed through
to the summary. Prints a JSON summary (paths, sizes, dimensions) to wire into src/App/utils/content.js.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
INBOX = ROOT / 'media-inbox'
OUT = ROOT / 'static' / 'assets' / 'hobbies'
PUBLIC = 'assets/hobbies'  # URL path on the site (static/ is the Vite public dir)
CACHE = INBOX / '.cache'
SLUGS = ('viola', 'gym', 'tennis')
PHOTO_EXT = {'.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp', '.tif', '.tiff'}
CLIP_EXT = {'.mov', '.mp4', '.m4v'}
WIDTHS = (800, 1600)
QUALITY = 82


def next_number(slug):
	dest = OUT / slug
	nums = [int(p.name.split('-')[1]) for p in dest.glob(f'{slug}-*') if p.name.split('-')[1].isdigit()]
	return max(nums, default=0) + 1


def captions(folder):
	f = folder / 'captions.txt'
	if not f.exists():
		return {}
	out = {}
	for line in f.read_text().splitlines():
		if '|' in line:
			name, alt = line.split('|', 1)
			out[name.strip()] = alt.strip()
	return out


def open_photo(path):
	if path.suffix.lower() in {'.heic', '.heif'}:
		# Pillow cannot read HEIC here; sips converts it (keeping EXIF orientation for exif_transpose).
		tmp = Path(tempfile.mkdtemp()) / (path.stem + '.jpg')
		subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '100', str(path), '--out', str(tmp)],
			check=True, capture_output=True)
		path = tmp
	im = Image.open(path)
	im = ImageOps.exif_transpose(im)
	return im.convert('RGB')


def photo(path, slug, n):
	im = open_photo(path)
	w0, h0 = im.size
	files = []
	for w in WIDTHS:
		tw = min(w, w0)
		th = round(h0 * tw / w0)
		dst = OUT / slug / f'{slug}-{n:02d}-{w}.webp'
		im.resize((tw, th), Image.LANCZOS).save(dst, 'WEBP', quality=QUALITY, method=6)  # no exif= : metadata dropped
		files.append({'path': f'{PUBLIC}/{slug}/{dst.name}', 'w': tw, 'h': th, 'bytes': dst.stat().st_size})
	big = files[-1]
	return {
		'type': 'photo',
		'src': big['path'],
		'srcset': ', '.join(f"{f['path']} {f['w']}w" for f in files),
		'w': big['w'],
		'h': big['h'],
		'bytes': sum(f['bytes'] for f in files),
		'outputs': [OUT / slug / Path(f['path']).name for f in files],
	}


def clip_tool():
	CACHE.mkdir(parents=True, exist_ok=True)
	src = ROOT / 'scripts' / 'clip.swift'
	binary = CACHE / 'clip'
	if not binary.exists() or binary.stat().st_mtime < src.stat().st_mtime:
		subprocess.run(['swiftc', '-O', str(src), '-o', str(binary)], check=True)
	return binary


def still(path, slug, n, tool, at):
	png = Path(tempfile.mkdtemp()) / (path.stem + '.png')
	subprocess.run([str(tool), str(path), '-', str(png), '0', '0', str(at)], check=True, capture_output=True, text=True)
	return photo(png, slug, n)


def clip(path, slug, n, tool, max_seconds, long_side, start=0):
	mp4 = OUT / slug / f'{slug}-{n:02d}.mp4'
	png = Path(tempfile.mkdtemp()) / 'poster.png'
	res = subprocess.run([str(tool), str(path), str(mp4), str(png), str(max_seconds), str(long_side), str(start)],
		check=True, capture_output=True, text=True)
	info = json.loads(res.stdout.strip().splitlines()[-1])
	for junk in mp4.parent.glob(mp4.name + '.sb-*'):  # AVAssetWriter's fast-start scratch copy, sometimes left behind
		junk.unlink()
	poster = OUT / slug / f'{slug}-{n:02d}-poster.webp'
	im = Image.open(png).convert('RGB')
	if im.width > info['width']:  # the poster never needs to be larger than the clip itself
		im = im.resize((info['width'], round(im.height * info['width'] / im.width)), Image.LANCZOS)
	im.save(poster, 'WEBP', quality=QUALITY, method=6)
	return {
		'type': 'clip',
		'src': f'{PUBLIC}/{slug}/{mp4.name}',
		'poster': f'{PUBLIC}/{slug}/{poster.name}',
		'duration': info['duration'],
		'kbps': info['kbps'],
		'w': info['width'],
		'h': info['height'],
		'bytes': mp4.stat().st_size + poster.stat().st_size,
		'outputs': [mp4, poster],
	}


def main():
	ap = argparse.ArgumentParser()
	ap.add_argument('--delete', action='store_true', help='delete each original after its outputs verify')
	ap.add_argument('--max-seconds', type=float, default=10)
	ap.add_argument('--long-side', type=int, default=1080, help='max pixels on the long side of a clip')
	ap.add_argument('--inbox', type=Path, help='override media-inbox (for testing)')
	ap.add_argument('--out', type=Path, help='override static/assets/hobbies (for testing)')
	ap.add_argument('--start', action='append', default=[], metavar='FILE=SECONDS', help='start a long clip here')
	ap.add_argument('--still', action='append', default=[], metavar='FILE=SECONDS', help='use this frame of a clip as a photo')
	a = ap.parse_args()

	def times(pairs, flag):
		out = {}
		for p in pairs:
			name, sep, sec = p.rpartition('=')
			try:
				out[name] = float(sec)
			except ValueError:
				sep = ''
			if not sep or not name:
				ap.error(f'{flag} expects FILE=SECONDS, got {p!r}')
		return out

	starts, stills = times(a.start, '--start'), times(a.still, '--still')
	global INBOX, OUT, CACHE
	if a.inbox:
		INBOX, CACHE = a.inbox, a.inbox / '.cache'
	if a.out:
		OUT = a.out

	summary = {}
	tool = None
	for slug in SLUGS:
		folder = INBOX / slug
		if not folder.is_dir():
			continue
		files = sorted(p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in PHOTO_EXT | CLIP_EXT)
		if not files:
			continue
		(OUT / slug).mkdir(parents=True, exist_ok=True)
		alts = captions(folder)
		n = next_number(slug)
		for f in files:
			try:
				if f.suffix.lower() in CLIP_EXT and f.name in stills:
					tool = tool or clip_tool()
					item = still(f, slug, n, tool, stills[f.name])
				elif f.suffix.lower() in CLIP_EXT:
					tool = tool or clip_tool()
					item = clip(f, slug, n, tool, a.max_seconds, a.long_side, starts.get(f.name, 0))
				else:
					item = photo(f, slug, n)
			except Exception as e:  # keep going; the original stays in the inbox
				print(f'FAILED {f.name}: {e}', file=sys.stderr)
				continue
			ok = all(p.exists() and p.stat().st_size > 0 for p in item.pop('outputs'))
			item.update({'n': f'{n:02d}', 'original': f.name, 'alt': alts.get(f.name, ''), 'verified': ok})
			summary.setdefault(slug, []).append(item)
			if ok and a.delete:
				f.unlink()
			n += 1
		if a.delete and not any(p.suffix.lower() in PHOTO_EXT | CLIP_EXT for p in folder.iterdir()):
			(folder / 'captions.txt').unlink(missing_ok=True)
	print(json.dumps(summary, indent=1))


if __name__ == '__main__':
	main()
