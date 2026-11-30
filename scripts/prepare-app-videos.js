// Run locally with ffmpeg and cwebp to prepare the mobile versions of app demos.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const pages = JSON.parse(fs.readFileSync(path.join(root, 'apps.json'), 'utf8'));
const sources = new Set();
for (const page of pages) {
    if (!page.mobileAutoplay) continue;
    for (const slide of page.media || []) {
        const source = String(slide.src || '').trim().split(/[?#]/)[0].replace(/^\//, '');
        if (/^assets\/apps\/[a-f0-9]{64}\.webm$/i.test(source)) sources.add(source);
    }
}

const pending = [];
for (const source of sources) {
    for (const extension of ['.mp4', '.webp']) {
        const target = source.replace(/\.webm$/i, extension);
        if (!fs.existsSync(path.join(root, target))) pending.push({ source, target });
    }
}
// A failed encode must not leave a file that a later build mistakes for a completed one.
for (const { source, target } of pending) {
    const output = path.join(root, target);
    const scratch = fs.mkdtempSync(path.join(path.dirname(output), '.encode-'));
    try {
        const temp = path.join(scratch, path.basename(output));
        const args = ['-nostdin', '-v', 'error', '-xerror', '-i', path.join(root, source), '-map', '0:v:0',
            '-vf', 'scale=w=min(1280\\,iw):h=min(1280\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1'];
        if (target.endsWith('.mp4')) {
            execFileSync('ffmpeg', [...args, '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22',
                '-pix_fmt', 'yuv420p', '-fpsmax', '30', '-movflags', '+faststart', temp], { stdio: 'inherit' });
        } else {
            const png = path.join(scratch, 'frame.png');
            execFileSync('ffmpeg', [...args, '-frames:v', '1', '-update', '1', png], { stdio: 'inherit' });
            execFileSync('cwebp', ['-quiet', '-q', '90', '-sharp_yuv', png, '-o', temp], { stdio: 'inherit' });
        }
        fs.renameSync(temp, output);
        console.log('Prepared ' + target);
    } finally {
        fs.rmSync(scratch, { recursive: true, force: true });
    }
}
