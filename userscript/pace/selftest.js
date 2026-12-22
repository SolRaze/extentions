// Self-check for pace.user.js: chapter parsing, skip ranges, source picking and version compare.
// Run: node selftest.js
const assert = require('assert');
const { parseChpl, skipRanges, pickSource, fileId, newer } = require('./pace.user.js');

// chpl v1 as muxed in One Pace files, behind padding as in a file tail
const title = (s) => [s.length, ...Buffer.from(s)];
const time = (sec) => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(Math.round(sec * 1e7))); return [...b]; };
const box = [
    ...Buffer.from('chpl'), 1, 0, 0, 0, 0, 0, 0, 0, 3,
    ...time(0), ...title("Ace's Despair"),
    ...time(80.35), ...title('Opening'),
    ...time(231.33), ...title('Episode'),
];
const bytes = new Uint8Array([...Buffer.alloc(100, 7), ...box]);

const ch = parseChpl(bytes);
assert.deepStrictEqual(ch.map((c) => c.title), ["Ace's Despair", 'Opening', 'Episode']);
assert.strictEqual(ch[1].start, 80.35);

// only the opening is skipped, and it ends where the episode starts
assert.deepStrictEqual(skipRanges(ch, 2058.7), [{ title: 'Opening', start: 80.35, end: 231.33 }]);
// an ending as the last chapter runs to the file's end
assert.deepStrictEqual(skipRanges([{ start: 0, title: 'Episode' }, { start: 1200, title: 'Ending' }], 1290), [{ title: 'Ending', start: 1200, end: 1290 }]);
// "Episode" and "Opener Arc"-like titles are not skipped
assert.deepStrictEqual(skipRanges([{ start: 0, title: 'Openers' }], 10), []);
// no chpl box, no chapters
assert.deepStrictEqual(parseChpl(new Uint8Array(64)), []);

// no chapters: the episode's spans, an open end runs to the file's end, kept inside the file
assert.deepStrictEqual(skipRanges([], 1200, [[57.6, 167.8], [1150]]), [{ title: 'skip', start: 57.6, end: 167.8 }, { title: 'skip', start: 1150, end: 1200 }]);
assert.deepStrictEqual(skipRanges([], 100, [[0, 110]]), [{ title: 'skip', start: 0, end: 100 }]);
// no chapters, no spans: a manual intro zone; no duration yet: nothing
assert.deepStrictEqual(skipRanges([], 1200), [{ title: 'intro', start: 0, end: 110, manual: true }]);
assert.deepStrictEqual(skipRanges([], NaN, [[0, 110]]), []);
// chapters win over spans
assert.deepStrictEqual(skipRanges([{ start: 0, title: 'Opening' }, { start: 110, title: 'Episode' }], 1200, [[5, 9]]), [{ title: 'Opening', start: 0, end: 110 }]);
// chapters without an opening skip nothing
assert.deepStrictEqual(skipRanges([{ start: 0, title: 'Part A' }, { start: 90, title: 'Part B' }], 1200), []);

// pickSource: variant base and cut, then nearest resolution
const src = {
    'English Subtitles': { '480p': 'a', '1080p': 'b' },
    'English Subtitles, Extended Cut': { '720p': 'c' },
    'English Dub': { '720p': 'd' },
};
assert.deepStrictEqual(pickSource(src, 'English Subtitles', '1080p', false), { label: 'English Subtitles', res: '1080p', link: 'b' });
assert.strictEqual(pickSource(src, 'English Subtitles', '720p', false).link, 'a', '720p missing: 480p is nearer than 1080p');
assert.strictEqual(pickSource(src, 'English Subtitles', '480p', true).link, 'c', 'alternate cut preferred when on');
assert.strictEqual(pickSource(src, 'English Dub', '1080p', true).link, 'd', 'no cut for this variant: plain one');
assert.strictEqual(pickSource(src, 'English Dub with Closed Captions', '480p', false).label, 'English Subtitles', 'variant missing: first label');
assert.strictEqual(pickSource({}, 'English Dub', '720p', false), null);

// fileId: only a pixeldrain file page counts
assert.strictEqual(fileId('https://pixeldrain.net/u/cbjgKSRu'), 'cbjgKSRu');
assert.strictEqual(fileId('https://onepace.net/go/romance-dawn-01?res=720'), undefined);
assert.strictEqual(fileId(undefined), undefined);

// newer: numeric per dotted part
assert.strictEqual(newer('1.10', '1.9'), true);
assert.strictEqual(newer('1.2', '1.2'), false);
assert.strictEqual(newer('1.2', '1.2.1'), false);

// Openings by ear, on generated music: a song is notes every 0.25 s with harmonics, a bass line and noise hits
// on the beat, from a seed. The fingerprint is taken clean at 48 kHz, the stream plays at 44.1 kHz with white
// noise 10 dB under the music, volume down to 30% and halved again partway, polled at jittered times.
const { fingerprint, matcher, POLL, WIN, SPAN } = require('./pace.user.js');
const rng = (seed) => () => { // mulberry32
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const song = (seed) => {
    const r = rng(seed), notes = Array.from({ length: 400 }, () => [220 * 2 ** (Math.floor(r() * 24) / 12), 55 * 2 ** (Math.floor(r() * 12) / 12), r()]);
    return (t) => {
        const [f, , hit] = notes[Math.floor(t * 4) % 400], bass = notes[Math.floor(t) % 400][1], u = (t * 4) % 1, beat = (t * 2) % 1;
        let v = 0;
        for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * f * h * t) / h;
        v = 0.3 * Math.exp(-3 * u) * v + 0.2 * Math.sin(2 * Math.PI * bass * t);
        return beat < 0.05 ? v + 0.3 * (hit * 2 - 1) * Math.sin(t * 9999) * (1 - beat / 0.05) : v;
    };
};
// parts: [song, seconds, gain], played one after another
const render = (rate, parts, snr = Infinity, seed = 1) => {
    const r = rng(seed), out = new Float32Array(Math.round(parts.reduce((a, p) => a + p[1], 0) * rate));
    let i = 0, power = 0;
    for (const [fn, secs, g] of parts) for (let n = 0; n < Math.round(secs * rate); n++, i++) out[i] = g * fn(n / rate);
    for (const v of out) power += v * v;
    const noise = Math.sqrt((3 * power) / out.length / 10 ** (snr / 10));
    for (let n = 0; n < out.length; n++) out[n] += noise * (r() * 2 - 1);
    return out;
};
// first match while playing pcm from the start, polled every POLL seconds give or take half
const listen = (refs, pcm, rate, seed) => {
    const hear = matcher(refs), r = rng(seed);
    for (let t = 0.05; t * rate < pcm.length; t += POLL * (0.5 + r())) {
        const end = Math.round(t * rate);
        const m = end >= WIN && hear(t, pcm.subarray(end - WIN, end), rate);
        if (m) return { at: t, ...m };
    }
    return null;
};
const opening = song(1), other = song(2), third = song(3);
const ref = fingerprint(render(48000, [[opening, 30, 1]]), 48000);
assert.ok(ref.length > SPAN && ref.length < 150, `30 s gives ${ref.length} codes`);
for (const seed of [11, 12, 13]) {
    const at = 5 + rng(seed)() * 20; // random offset, off the bucket grid
    const pcm = render(44100, [[other, at, 0.3], [opening, 12, 0.3], [(t) => opening(t + 12), 18, 0.15], [third, 10, 0.15]], 10, seed);
    const m = listen([ref], pcm, 44100, seed);
    assert.ok(m, `opening at ${at.toFixed(2)} s matched`);
    assert.ok(Math.abs(m.start - at) <= 0.3, `start ${m.start.toFixed(2)} for ${at.toFixed(2)}`);
    assert.ok(m.end <= at + 30 + 0.1 && m.end >= at + 30 - 0.5, `end ${m.end.toFixed(2)} for ${(at + 30).toFixed(2)}`);
    assert.ok(m.at < at + 12, `matched ${(m.at - at).toFixed(1)} s into the opening`);
}
// other music, noise alone and silence never match
assert.strictEqual(listen([ref], render(44100, [[other, 40, 0.3], [third, 40, 1]], 10, 7), 44100, 7), null);
assert.strictEqual(listen([ref], render(44100, [[() => 0, 20, 1]], 0, 8), 44100, 8), null);
assert.strictEqual(listen([ref], new Float32Array(44100 * 20), 44100, 9), null);
// no fingerprints, no match
assert.strictEqual(listen([], render(44100, [[opening, 30, 1]]), 44100, 10), null);

console.log('ok');
