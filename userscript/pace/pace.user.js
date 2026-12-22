// ==UserScript==
// @name         pace
// @namespace    https://github.com/SolRaze/extentions/tree/main/userscript/pace
// @version      1.35
// @description  one pace player: every arc and episode in one list on onepace.net, automatic intro and outro skip, autonext, watched marks
// @author       SolRaze
// @homepageURL  https://github.com/SolRaze/extentions
// @supportURL   https://github.com/SolRaze/extentions/issues
// @license      MIT
// @match        https://onepace.net/*
// @match        https://pixeldrain.net/pace
// @run-at       document-start
// @grant        GM_addStyle
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @grant        GM_info
// @connect      greasyfork.org
// @connect      onepace.net
// @connect      pixeldrain.net
// @downloadURL https://update.greasyfork.org/scripts/598867/pace.user.js
// @updateURL https://update.greasyfork.org/scripts/598867/pace.meta.js
// ==/UserScript==

// Chapter titles skipped. About 1 in 4 One Pace files carry chapters, newer releases mostly.
const SKIP = /^(opening|intro|op|ending|ed|outro|credits|preview|next episode)\b/i;
// Bytes read from the end of a file. One Pace muxes moov last with udta/chpl at its tail.
const TAIL = 16384;
const RES = ['1080p', '720p', '480p'];
// Skip spans per episode key, " alt" suffixed for the extended or alternate cut: [start, end] seconds,
// an end left out runs to the file's end. Read from the chptr marks in One Pace's subtitle files,
// which hold for every variant and resolution. Regenerate with `python3 skips.py`, which rewrites this line.
const SKIPS = {"alabasta-01":[[0.0,109.9],[1404.3]],"alabasta-02":[[0.0,109.9],[1555.7]],"alabasta-03":[[0.0,109.9],[1442.7]],"alabasta-04":[[0.0,109.9]],"alabasta-10":[[0.0,109.9]],"alabasta-11":[[0.0,109.9]],"alabasta-12":[[0.0,109.9]],"alabasta-13":[[87.2,197.1]],"alabasta-14":[[0.0,109.9]],"alabasta-15":[[0.0,109.9]],"alabasta-16":[[0.0,109.9]],"alabasta-17":[[0.0,109.9]],"alabasta-18":[[0.0,109.9]],"alabasta-19":[[0.0,109.9]],"alabasta-20":[[0.0,109.9]],"alabasta-21":[[0.0,109.9]],"arlong-park-01":[[0.0,110.0],[1777.6]],"arlong-park-02":[[0.0,110.0],[1252.6]],"arlong-park-03":[[0.0,110.0],[1405.3]],"arlong-park-04":[[0.0,110.0]],"arlong-park-05":[[0.0,110.0],[1772.2]],"arlong-park-05 alt":[[0.0,110.0],[1814.3]],"arlong-park-06":[[0.0,110.0],[1489.5]],"arlong-park-07":[[0.0,110.0],[1549.1]],"arlong-park-08":[[135.0,245.1],[1730.9]],"arlong-park-09":[[0.0,110.0],[1169.9]],"arlong-park-10":[[0.0,110.0],[1265.8]],"arlong-park-10 alt":[[0.0,110.0],[1478.3]],"baratie-01":[[0.0,110.0],[1748.1]],"baratie-02":[[0.0,110.0],[1820.7]],"baratie-03":[[0.0,110.0],[2208.1]],"baratie-04":[[0.0,110.0],[1151.9]],"baratie-05":[[0.0,110.0],[1235.3]],"baratie-06":[[0.0,110.0],[1609.6]],"baratie-07":[[0.0,110.0],[1597.9]],"baratie-08":[[0.0,110.0],[1053.2]],"drum-island-01":[[0.0,109.9],[1697.0]],"drum-island-02":[[0.0,109.9],[1849.5]],"drum-island-03":[[22.5,132.4],[2002.4]],"drum-island-04":[[0.0,109.9],[1244.2]],"drum-island-05":[[0.0,109.9],[2315.3]],"drum-island-06":[[0.0,109.9]],"drum-island-07":[[0.0,109.9],[1995.5]],"drum-island-08":[[0.0,109.9],[1770.6]],"egghead-01":[[1403.3]],"egghead-02":[[1348.6]],"egghead-03":[[0.0,90.1],[1740.0]],"egghead-04":[[0.0,90.1],[1823.1]],"egghead-05":[[0.0,90.1],[1956.3]],"egghead-06":[[0.0,90.1],[1174.9]],"egghead-07":[[0.0,90.1],[1914.9]],"egghead-08":[[119.6,209.7],[2013.7]],"egghead-08 alt":[[119.6,209.7],[2237.7]],"egghead-09":[[31.1,121.1],[2087.8]],"egghead-10":[[0.0,90.1],[2077.9]],"egghead-11":[[39.8,129.9],[1807.9]],"egghead-12":[[0.0,90.1],[1629.8]],"egghead-13":[[0.0,90.1],[863.9]],"egghead-13 alt":[[36.9,127.0],[969.3]],"egghead-14":[[0.0,90.1],[2266.8]],"egghead-14 alt":[[186.9,277.0],[2453.8]],"egghead-15":[[0.0,90.1],[1818.0]],"egghead-16":[[0.0,90.1],[1399.5]],"egghead-17":[[302.6,392.7],[1131.0]],"egghead-18":[[53.9,144.0],[1986.0]],"egghead-19":[[0.0,90.1],[1768.8]],"egghead-19 alt":[[91.4,181.4],[1876.2]],"egghead-20":[[0.0,90.1],[1735.3]],"egghead-21":[[0.0,90.1],[1634.4]],"egghead-21 alt":[[0.0,90.1],[1995.7]],"egghead-22":[[0.0,90.0],[1946.2]],"enies-lobby-01":[[0.0,109.9],[1515.3]],"enies-lobby-02":[[0.0,109.9],[1184.5]],"enies-lobby-03":[[0.0,110.0],[1318.3]],"enies-lobby-04":[[0.0,110.0],[1460.1]],"enies-lobby-05":[[25.0,135.0],[1866.4]],"enies-lobby-06":[[0.0,110.0],[1267.7]],"enies-lobby-07":[[0.0,109.5],[1689.1]],"enies-lobby-08":[[0.0,110.0],[1863.6]],"enies-lobby-09":[[0.0,110.0],[1868.8]],"enies-lobby-10":[[0.0,109.9],[1269.0]],"enies-lobby-11":[[0.0,110.0]],"enies-lobby-12":[[0.0,109.8]],"enies-lobby-13":[[191.6,301.2]],"enies-lobby-14":[[0.0,109.9]],"enies-lobby-15":[[0.0,109.8]],"enies-lobby-16":[[0.0,109.9]],"enies-lobby-17":[[0.0,109.9]],"enies-lobby-18":[[0.0,109.9]],"fishman-island-01":[[0.0,113.2],[1775.1]],"fishman-island-02":[[0.0,113.2],[1640.8]],"fishman-island-03":[[0.0,113.2],[1566.2]],"fishman-island-04":[[0.0,113.2],[1862.4]],"gaimon-01":[[0.0,110.0],[1222.1]],"if-you-could-go-anywhere-the-adventures-of-the-straw-hats-01":[[0.0,98.8]],"jaya-01":[[34.3,143.6]],"jaya-02":[[0.0,109.7]],"jaya-03":[[0.0,109.7]],"jaya-04":[[0.0,109.7]],"jaya-05":[[0.0,109.7]],"jaya-06":[[0.0,109.7]],"jaya-07":[[0.0,109.7]],"jaya-08":[[0.0,109.7]],"little-garden-01":[[0.0,109.9],[1736.0]],"little-garden-02":[[0.0,109.9],[1594.5]],"little-garden-03":[[0.0,109.9],[1681.2]],"little-garden-04":[[0.0,109.9],[1989.4]],"little-garden-05":[[0.0,109.9],[1547.0]],"loguetown-01":[[0.0,110.2],[1658.4]],"loguetown-01 alt":[[0.0,110.2],[2280.3]],"loguetown-01.5":[[0.0,110.2],[1242.8]],"loguetown-02":[[0.0,110.0],[1128.9]],"loguetown-03":[[28.9,138.9],[1094.6]],"one-piece-fan-letter-01":[[1352.2]],"orange-town-01":[[0.0,110.0],[1647.0]],"orange-town-02":[[0.0,110.0],[2145.6]],"orange-town-03":[[0.0,110.0],[1292.7]],"post-war-01":[[0.0,151.0]],"post-war-02":[[0.0,151.0]],"post-war-03":[[0.0,151.0]],"post-war-04":[[0.0,151.0]],"post-war-05":[[0.0,416.0]],"post-war-06":[[0.0,151.0]],"post-war-07":[[0.0,151.0]],"post-war-08":[[0.0,151.0]],"return-to-sabaody-01":[[142.3,255.5]],"return-to-sabaody-02":[[0.0,113.2]],"return-to-sabaody-03":[[0.0,122.9]],"reverse-mountain-01":[[0.0,109.9],[1212.2]],"reverse-mountain-02":[[0.0,109.9],[1956.3]],"reverse-mountain-02 alt":[[0.0,109.9],[1988.5]],"romance-dawn-01 alt":[[0.0,110.2]],"romance-dawn-02":[[0.0,110.2],[1189.5]],"romance-dawn-03":[[57.6,167.8],[1650.1]],"romance-dawn-04":[[0.0,110.0],[1012.7]],"skypiea-01":[[0.0,109.7]],"skypiea-02":[[0.0,109.7]],"skypiea-03":[[0.0,109.7]],"skypiea-04":[[0.0,109.7]],"skypiea-05":[[0.0,109.7]],"skypiea-06":[[0.0,109.7]],"skypiea-07":[[0.0,109.7]],"skypiea-08":[[0.0,109.6]],"skypiea-09":[[0.0,110.3]],"skypiea-10":[[0.0,110.7]],"skypiea-11":[[103.7,210.7]],"skypiea-12":[[0.0,109.8]],"skypiea-13":[[0.0,110.0]],"skypiea-14":[[0.0,110.0]],"skypiea-15":[[83.2,193.2]],"skypiea-16":[[0.0,109.6]],"skypiea-17":[[0.0,110.0],[1825.0]],"skypiea-18":[[0.0,110.0],[1953.0]],"skypiea-19":[[0.0,110.0],[1631.7]],"skypiea-20":[[0.0,110.0],[1355.0]],"skypiea-21":[[0.0,110.0],[1693.7]],"skypiea-22":[[0.0,110.0],[1904.3]],"skypiea-23":[[0.0,110.0],[1142.0]],"skypiea-24":[[0.0,110.0],[1122.7]],"skypiea-25":[[0.0,110.0],[1177.7]],"skypiea-25 alt":[[0.0,110.0],[1378.2]],"syrup-village-01":[[0.0,110.0],[1721.5]],"syrup-village-02":[[0.0,110.0],[1268.2]],"syrup-village-03":[[0.0,110.0],[1471.3]],"syrup-village-04":[[0.0,110.0],[1830.9]],"syrup-village-05":[[0.0,110.0],[1354.8]],"syrup-village-06":[[0.0,110.0],[974.2]],"syrup-village-07":[[0.0,110.0],[1087.3]],"the-adventures-of-buggys-crew-01":[[0.0,110.0],[1345.7]],"wano-02":[[0.0,101.5]],"wano-02 alt":[[0.0,101.5]],"wano-03":[[0.0,101.5]],"wano-04":[[0.0,101.5]],"wano-05":[[0.0,101.9]],"wano-06":[[0.0,101.9]],"wano-07":[[0.0,101.9]],"wano-08":[[0.0,101.9]],"wano-09":[[0.0,101.9]],"wano-10":[[0.0,101.9]],"wano-11":[[0.0,101.9]],"wano-12":[[0.0,101.9]],"wano-13":[[0.0,101.9]],"wano-14":[[225.0,326.6]],"wano-15":[[128.1,229.1]],"wano-16":[[100.9,202.0]],"wano-17":[[0.0,101.9]],"wano-18":[[30.3,131.4]],"wano-19":[[0.0,101.9]],"wano-20":[[0.0,101.9]],"wano-21":[[0.0,101.9]],"wano-22":[[0.0,101.9]],"wano-23":[[0.0,101.9]],"wano-24":[[0.0,102.1]],"wano-25":[[0.0,101.9]],"wano-26":[[0.0,101.9]],"wano-27":[[114.0,215.1]],"wano-28":[[0.0,101.9]],"wano-29":[[0.0,101.9]],"wano-30":[[56.7,158.6]],"wano-33":[[310.9,402.8]],"wano-34":[[0.0,91.9]],"wano-35":[[439.0,530.8]],"wano-36":[[0.0,91.9]],"wano-37":[[0.0,91.9]],"wano-38":[[0.0,91.9]],"wano-39":[[0.0,91.9]],"wano-40":[[0.0,91.9]],"wano-41":[[119.3,211.4]],"wano-42":[[0.0,91.9]],"wano-43":[[0.0,91.9]],"wano-44":[[142.9,234.6]],"wano-45":[[33.9,125.7]],"wano-46":[[0.0,91.9]],"wano-47":[[0.0,91.9]],"wano-48":[[0.0,91.9]],"wano-49":[[0.0,91.9]],"wano-49 alt":[[0.0,91.9]],"wano-50":[[0.0,91.9]],"wano-51":[[0.0,91.9]],"wano-52":[[0.0,91.9]],"wano-53":[[108.8,200.7]],"wano-54":[[0.0,91.9]],"wano-55":[[0.0,111.0]],"wano-55 alt":[[0.0,111.0]],"wano-56":[[0.0,90.0]],"wano-57":[[0.0,90.0]],"wano-58":[[0.0,90.0]],"wano-59":[[0.0,90.0]],"wano-60":[[217.0,307.1]],"wano-61":[[89.5,179.6]],"wano-62":[[219.7,309.8]],"wano-62 alt":[[219.7,309.8]],"wano-63":[[56.6,146.7]],"water-seven-01":[[0.0,110.1]],"water-seven-02":[[0.0,110.1]],"water-seven-03":[[0.0,110.1]],"water-seven-04":[[0.0,110.1]],"water-seven-05":[[0.0,234.4]],"water-seven-06":[[0.0,110.1]],"water-seven-07":[[0.0,110.1]],"water-seven-08":[[0.0,110.1]],"water-seven-09":[[0.0,91.6]],"water-seven-10":[[0.0,110.1]],"water-seven-11":[[0.0,110.1]],"water-seven-12":[[0.0,110.1]],"water-seven-13":[[0.0,110.1]],"water-seven-14":[[44.3,154.4]],"water-seven-15":[[0.0,110.1]],"water-seven-16":[[0.0,110.1]],"water-seven-17":[[0.0,110.1]],"water-seven-18":[[0.0,72.3]],"water-seven-19":[[0.0,110.1]],"water-seven-20":[[0.0,110.1]],"whisky-peak-01":[[0.0,109.9]],"whisky-peak-02":[[0.0,109.9]]};
// Opening fingerprints by name, base64 of 16-bit frame codes (see fingerprint). Files with no chapters and
// no SKIPS spans are matched against these as they play. Add one with `node intros.js`, which rewrites this line.
const INTROS = {};

// Nero chapter box: 'chpl', version, flags, 4 reserved (v1 only), u8 count,
// then per chapter a u64 start in 100 ns units, u8 title length, utf-8 title.
function parseChpl(bytes) {
    for (let i = bytes.length - 4; i >= 0; i--) {
        if (bytes[i] !== 0x63 || bytes[i + 1] !== 0x68 || bytes[i + 2] !== 0x70 || bytes[i + 3] !== 0x6c) continue;
        const v = new DataView(bytes.buffer, bytes.byteOffset);
        let o = i + 4;
        const version = bytes[o];
        o += 4 + (version === 1 ? 4 : 0);
        const count = bytes[o++];
        const out = [];
        for (let n = 0; n < count && o + 9 <= bytes.length; n++) {
            const start = (v.getUint32(o) * 2 ** 32 + v.getUint32(o + 4)) / 1e7;
            const len = bytes[o + 8];
            const title = new TextDecoder().decode(bytes.subarray(o + 9, o + 9 + len));
            out.push({ start, title });
            o += 9 + len;
        }
        return out;
    }
    return [];
}

// Chapters to skip as [start, end) ranges; the last chapter runs to the file's end.
// A file without chapters takes its episode's spans from SKIPS. An episode missing there gets a manual
// zone over the first INTRO seconds: the skip intro button only, never auto skipped, never shaded.
const INTRO = 110;
function skipRanges(chapters, duration, spans = []) {
    if (!chapters.length) {
        if (!duration) return [];
        if (!spans.length) return [{ title: 'intro', start: 0, end: Math.min(INTRO, duration), manual: true }];
        return spans.map(([start, end = duration]) => ({ title: 'skip', start, end: Math.min(end, duration) }));
    }
    return chapters
        .map((c, i) => ({ title: c.title, start: c.start, end: i + 1 < chapters.length ? chapters[i + 1].start : duration }))
        .filter((c) => SKIP.test(c.title.trim()));
}

// Openings by ear. Audio is polled every POLL seconds as WIN samples, and each poll's power is summed in
// BANDS log-spaced bands from 300 to 3000 Hz. Polls are averaged per HOP-second bucket, and a frame is
// the last FRAME buckets. Each bucket's 16-bit code holds the signs of how each step in log energy
// between neighbouring bands changed from the frame LAG buckets before. The signs do not move with
// volume. A frame quieter than a -70 dBFS sine, or one across a gap or seek, gives no code.
const HOP = 0.2;
const POLL = 0.04;
const WIN = 2048;
const BANDS = 17;
const FRAME = 4;
const LAG = 2;
const FIRST = FRAME - 1 + LAG; // first bucket with a code
const EDGES = Array.from({ length: BANDS + 1 }, (_, i) => 300 * 10 ** (i / BANDS));
const QUIET = 1.5 * (WIN / 4) ** 2 * 1e-7;
const HANN = Float64Array.from({ length: WIN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WIN));
const REV = Uint16Array.from({ length: WIN }, (_, i) => {
    let r = 0;
    for (let b = 1; b < WIN; b <<= 1, i >>= 1) r = (r << 1) | (i & 1);
    return r;
});
const COS = Float64Array.from({ length: WIN / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / WIN));
const SIN = Float64Array.from({ length: WIN / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / WIN));
const ONES = Uint8Array.from({ length: 65536 }, (_, i) => { let n = 0; for (; i; i &= i - 1) n++; return n; });

// Band powers of one poll's WIN samples: Hann window, radix-2 FFT.
function bands(x, rate) {
    const re = new Float64Array(WIN), im = new Float64Array(WIN);
    for (let i = 0; i < WIN; i++) re[REV[i]] = x[i] * HANN[i];
    for (let size = 2; size <= WIN; size <<= 1) {
        const half = size >> 1, step = WIN / size;
        for (let i = 0; i < WIN; i += size) {
            for (let j = 0; j < half; j++) {
                const k = i + j, l = k + half, c = COS[j * step], s = SIN[j * step];
                const tr = re[l] * c - im[l] * s, ti = re[l] * s + im[l] * c;
                re[l] = re[k] - tr; im[l] = im[k] - ti;
                re[k] += tr; im[k] += ti;
            }
        }
    }
    const e = new Float64Array(BANDS);
    for (let b = 0; b < BANDS; b++) {
        for (let k = Math.ceil((EDGES[b] * WIN) / rate); k < (EDGES[b + 1] * WIN) / rate; k++) e[b] += re[k] ** 2 + im[k] ** 2;
    }
    return e;
}

// Bucket codes from polls: the returned function takes one poll's band powers at media time t and gives
// { k, code } for bucket k once a poll lands in the bucket after it, else null.
function framer() {
    let k = NaN, sum = null, n = 0, buckets = [], frames = [];
    return (t, e) => {
        const j = Math.floor(t / HOP);
        let out = null;
        if (j !== k) {
            if (n) {
                buckets.push(sum.map((v) => v / n));
                if (buckets.length > FRAME) buckets.shift();
                let f = null;
                if (buckets.length === FRAME) {
                    const tot = Array.from({ length: BANDS }, (_, b) => buckets.reduce((a, m) => a + m[b], 0));
                    if (tot.reduce((a, v) => a + v, 0) / FRAME >= QUIET) f = tot.map(Math.log);
                }
                frames.push(f);
                if (frames.length > LAG + 1) frames.shift();
                const a = frames.length === LAG + 1 && frames[0];
                if (a && f) {
                    let code = 0;
                    for (let i = 0; i < BANDS - 1; i++) if (f[i] - f[i + 1] > a[i] - a[i + 1]) code |= 1 << i;
                    out = { k, code };
                }
            }
            if (j !== k + 1) { buckets = []; frames = []; }
            k = j;
            sum = new Float64Array(BANDS);
            n = 0;
        }
        for (let b = 0; b < BANDS; b++) sum[b] += e[b];
        n++;
        return out;
    };
}

// Codes of a clip polled on the POLL grid from its start: code i belongs to bucket i + FIRST, 0 where
// that bucket has none.
function fingerprint(pcm, rate) {
    const poll = framer(), out = [];
    for (let i = 0; (i + 0.5) * POLL * rate <= pcm.length; i++) {
        const t = (i + 0.5) * POLL, end = Math.round(t * rate);
        if (end < WIN) continue;
        const f = poll(t, bands(pcm.subarray(end - WIN, end), rate));
        if (f) out[f.k - FIRST] = f.code;
    }
    return Uint16Array.from(out, (c) => c || 0);
}

// Opening finder over the playing stream: the returned function takes polls of samples and, once the
// last SPAN codes in a row differ from one place in one fingerprint in at most BER of their bits, and
// do so at the same place for AGREE codes running, gives that opening's { start, end } in media seconds,
// else null. A false skip costs more than a missed one.
const SPAN = 40;
const BER = 0.3;
const AGREE = 3;
function matcher(refs) {
    const poll = framer(), win = [];
    let last = NaN, hit = null, agree = 0;
    return (t, x, rate) => {
        const f = poll(t, bands(x, rate));
        if (!f) return null;
        if (f.k !== last + 1) win.length = 0;
        last = f.k;
        win.push(f.code);
        if (win.length > SPAN) win.shift();
        if (win.length < SPAN) return null;
        let best = { bits: Math.floor(BER * 16 * SPAN) + 1 };
        for (const ref of refs) {
            for (let p = SPAN - 1; p < ref.length; p++) {
                let bits = 0;
                for (let i = 0, o = p - SPAN + 1; i < SPAN && bits < best.bits; i++) bits += ONES[win[i] ^ ref[o + i]];
                if (bits < best.bits) best = { bits, ref, p };
            }
        }
        if (!best.ref) { agree = 0; return null; }
        const start = (f.k - best.p - FIRST) * HOP;
        agree = hit && hit.ref === best.ref && Math.abs(hit.start - start) < HOP ? agree + 1 : 1;
        hit = { ref: best.ref, start };
        return agree >= AGREE ? { start: Math.max(start, 0), end: start + (best.ref.length + FIRST) * HOP } : null;
    };
}

// Source for one episode. src maps a variant label ("English Dub, Extended Cut") to { res: /go/ link }.
// Labels with the picked base variant win, a cut label only when alt is on; resolution falls back
// to the nearest one carried.
function pickSource(src, variant, res, alt) {
    const labels = Object.keys(src);
    const base = (l) => l.split(',')[0].trim();
    const own = labels.filter((l) => base(l) === variant);
    const pool = own.length ? own : labels;
    const label = pool.find((l) => l.includes(',') === alt) || pool[0];
    if (!label) return null;
    const have = src[label];
    const want = parseInt(res, 10);
    const r = have[res] ? res : Object.keys(have).sort((a, b) => Math.abs(parseInt(a, 10) - want) - Math.abs(parseInt(b, 10) - want))[0];
    return { label, res: r, link: have[r] };
}

// Dotted versions compared numerically: 2.10 is newer than 2.9.
const newer = (a, b) => {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
};
// Latest version from greasyfork's meta file; installing goes through tampermonkey's own page.
const META_URL = 'https://update.greasyfork.org/scripts/598867/pace.meta.js';
const latest = () => new Promise((ok, fail) => GM_xmlhttpRequest({
    method: 'GET', url: META_URL + '?t=' + Date.now(), timeout: 15000,
    onload: (r) => { const v = /@version\s+(\S+)/.exec(r.responseText); v ? ok(v[1]) : fail(new Error('no version in meta')); },
    onerror: () => fail(new Error('greasyfork unreachable')), ontimeout: () => fail(new Error('greasyfork timed out')),
}));

// File id behind a /go/ link, which redirects to pixeldrain.net/u/<id>. Resolved links are kept for the page's life.
const ids = new Map();
const resolve = async (link) => ids.get(link) || new Promise((ok, fail) => GM_xmlhttpRequest({
    method: 'HEAD', url: ONEPACE + link, timeout: 15000,
    onload: (r) => { const id = fileId(r.finalUrl); if (!id) return fail(new Error('no file behind the link')); ids.set(link, id); ok(id); },
    onerror: () => fail(new Error('onepace unreachable')), ontimeout: () => fail(new Error('onepace timed out')),
}));
const fileId = (url) => /^https:\/\/pixeldrain\.net\/u\/([\w-]+)/.exec(url || '')?.[1];

// An explicit start-end range: a suffix range (bytes=-N) is not CORS-safelisted, and pixeldrain
// fails the preflight it triggers from onepace.net.
async function loadChapters(id) {
    try {
        const { size } = await (await fetch(`https://pixeldrain.net/api/file/${id}/info`)).json();
        const res = await fetch(`https://pixeldrain.net/api/file/${id}`, { headers: { Range: `bytes=${Math.max(size - TAIL, 0)}-${size - 1}` } });
        return parseChpl(new Uint8Array(await res.arrayBuffer()));
    } catch (_) {
        return [];
    }
}

// pixeldrain serves free files only to its own pages: a request marked cross-site gets 403
// hotlink_detected, so the player runs in a pixeldrain.net frame. Its mirrors forward that header
// and fail the same way, so past the daily per-IP transfer cap only downloads move to a mirror:
// a tab opened by the extension is not cross-site.
const ONEPACE = 'https://onepace.net';
const PLAYER = 'https://pixeldrain.net/pace';
const MIRROR = 'https://cdn.pixeldrain.eu.cc/';
const overCap = () => fetch('https://pixeldrain.net/api/misc/rate_limits').then((r) => r.json())
    .then((q) => q.transfer_limit_used >= q.transfer_limit, () => false);

// Arcs and episodes from the watch page, in page order. Each episode block is the parent of a
// ul[aria-label="Watch and download options"] holding /go/<episode key> links; an arc's own
// ul holds /go/<arc> links and is no episode. Links without a resolution label are All-in-One files.
function scrape(doc) {
    const arcs = [];
    for (const node of doc.querySelectorAll('h2[id$="-title"], ul[aria-label="Watch and download options"]')) {
        if (node.tagName === 'H2') {
            arcs.push({ slug: node.id.replace(/-title$/, ''), title: node.textContent.trim(), eps: [] });
            continue;
        }
        const arc = arcs[arcs.length - 1];
        const a = node.parentElement.querySelector('h3 a');
        if (!arc || !a) continue;
        const key = a.getAttribute('href').slice(1);
        const src = {};
        for (const li of node.querySelectorAll(':scope > li[aria-labelledby]')) {
            const label = li.querySelector(':scope > span')?.textContent.trim().replace(/\s*·\s*/, ', '); // "English Dub · Extended Cut"
            for (const link of li.querySelectorAll(`a[href^="/go/${key}?"]`)) {
                const res = [...link.querySelectorAll('span')].pop()?.textContent.trim();
                if (!label || !/^\d+p$/.test(res)) continue;
                (src[label] = src[label] || {})[res] = link.getAttribute('href');
            }
        }
        if (!Object.keys(src).length) continue;
        const [num, ...rest] = a.textContent.split(':');
        arc.eps.push({
            key,
            arc: arc.slug,
            num: num.trim(),
            title: rest.join(':').trim(),
            desc: node.parentElement.querySelector('p')?.textContent.trim() || '',
            src,
        });
    }
    return arcs.filter((a) => a.eps.length);
}

if (typeof module !== 'undefined') module.exports = { parseChpl, skipRanges, pickSource, scrape, fileId, newer, fingerprint, matcher, POLL, WIN, SPAN };

// onepace.net watch page: the page hidden behind a list and player built from its own links.
function onepace(arcs) {
    const eps = arcs.flatMap((a) => a.eps);
    if (!eps.length) return;

    const get = (k, d) => GM_getValue(k, d);
    const set = (k, v) => GM_setValue(k, v);
    const opt = { variant: get('variant', 'English Subtitles'), res: get('res', '1080p'), alt: get('alt', false), skip: get('skip', true), auto: get('auto', true), list: get('list', true),
    };
    const watched = get('watched', {}); // episode key -> 1
    const pos = get('pos', {}); // episode key -> resume seconds, dropped once watched
    const refs = Object.values(INTROS).map((b64) => new Uint16Array(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer)); // opening fingerprints
    const variants = [...new Set(eps.flatMap((e) => Object.keys(e.src).map((l) => l.split(',')[0].trim())))];

    GM_addStyle(`
        html.pace-on { overflow: hidden !important; }
        html.pace-on body > :not(#pace) { display: none !important; }
    `);
    const host = document.createElement('div');
    host.id = 'pace';
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
        :host { all: initial; }
        * { box-sizing: border-box; }
        .app { position: fixed; inset: 0; z-index: 2147483646; --side: 300px; display: grid; grid-template-columns: var(--side) 1fr; grid-template-rows: auto minmax(0, 1fr); background: #0b0d10; color: #d8dde3; font: 500 14px/1.45 'Avenir Next', 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif; }
        .app[hidden] { display: none; }
        .app.nolist { grid-template-columns: 1fr; }
        .app.nolist aside { display: none; }
        aside { position: relative; overflow-y: auto; border-right: 1px solid #1d2229; scrollbar-width: thin; scrollbar-color: #2a313a transparent; }
        header { position: relative; grid-column: 1 / -1; display: flex; align-items: center; gap: 16px; height: 44px; border-bottom: 1px solid #1d2229; background: #12161b; }
        .brand { width: var(--side); align-self: stretch; display: flex; align-items: center; gap: 6px; padding: 0 12px 0 6px; border-right: 1px solid #1d2229; }
        .app.nolist .brand { width: auto; border-right: 0; }
        header button { background: none; border: 0; padding: 4px 6px; color: #8a939e; }
        header button:hover { color: #fff; }
        header .side { font-size: 18px; line-height: 1; padding: 6px 8px; }
        header .side:hover { background: #1b2128; }
        header .gear { flex: none; margin-right: 8px; }
        header .next { min-width: 0; overflow: hidden; text-overflow: ellipsis; text-align: left; }
        header .next[hidden] { display: none; }
        .total { flex: none; margin-left: auto; color: #8a939e; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .stage.idle .skipi:not(:focus-visible) { opacity: 0; }
        .arc { position: sticky; top: 0; z-index: 1; width: 100%; display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 9px 12px; background: #12161b; border: 0; border-bottom: 1px solid #1d2229; border-radius: 0; text-align: left; white-space: normal; font-weight: 600; user-select: none; }
        .arc small { color: #8a939e; font-weight: 400; font-size: 12px; font-variant-numeric: tabular-nums; }
        .arc:hover { background: #171c22; border-color: #1d2229; }
        .arc.open { color: #fff; }
        .arc.cur { color: #fff; background: #1b2128; box-shadow: inset 3px 0 #fff; }
        .ep { position: relative; display: flex; }
        .ep .go { flex: 1; min-width: 0; display: flex; gap: 10px; padding: 6px 12px; background: none; border: 0; border-radius: 0; text-align: left; white-space: normal; }
        .ep .mk { flex: none; padding: 6px 12px 6px 10px; background: inherit; border: 0; border-radius: 0; color: #8a939e; opacity: 0; }
        .ep:not(.seen) .mk { position: absolute; right: 0; top: 0; }
        .ep:hover .mk, .ep .mk:focus-visible, .ep.seen .mk { opacity: 1; }
        .ep.seen .mk { color: #d8dde3; }
        .ep.seen .go { padding-right: 0; }
        @media (hover: none) { .ep .mk { opacity: 1; } }
        .ep:hover { background: #151a20; }
        .ep.cur { background: #242b33; color: #fff; }
        .ep .n { color: #8a939e; min-width: 22px; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .ep .t { flex: 1; min-width: 0; }
        .ep.seen .t { color: #8a939e; }
        .eps[hidden] { display: none; }
        main { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
        .stage { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: #000; }
        video { flex: 1; min-height: 0; width: 100%; display: block; cursor: pointer; }
        .stage.idle, .stage.idle video { cursor: none; }
        /* Controls sit under the video, never over it: an overlay at a fractional bottom edge lets a pixel row of video show beneath it. */
        .ctl { padding: 10px 12px; background: #000; user-select: none; }
        .stage:fullscreen .ctl { position: absolute; left: 0; right: 0; bottom: 0; padding-top: 28px; background: linear-gradient(transparent, #000d 60%, #000); transition: opacity 0.2s; }
        .stage:fullscreen.idle .ctl { opacity: 0; }
        .track { position: relative; height: 6px; margin-bottom: 10px; background: #fff3; border-radius: 3px; cursor: pointer; outline-offset: 4px; }
        .track::before { content: ''; position: absolute; inset: -11px 0; }
        .fill { position: absolute; left: 0; top: 0; bottom: 0; background: #fff; border-radius: 3px; pointer-events: none; }
        .zone { position: absolute; top: 0; bottom: 0; background: #fff5; pointer-events: none; }
        .tick { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: #fff; box-shadow: 0 0 0 1px #000a; pointer-events: none; }
        .crow { display: flex; gap: 8px; align-items: center; color: #fff; }
        .crow .time { margin-right: auto; font-variant-numeric: tabular-nums; }
        .crow button, .skipi { background: #0009; border-color: #fff3; color: #fff; }
        button:disabled { opacity: 0.4; cursor: default; }
        .skipi { position: absolute; right: 16px; bottom: 84px; padding: 8px 14px; transition: opacity 0.2s; }
        .skipi[hidden], .crow [hidden] { display: none; }
        :focus:not(:focus-visible) { outline: none; }
        :focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
        .fail { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); display: grid; gap: 8px; justify-items: center; padding: 16px 20px; background: #12161b; border: 1px solid #2a313a; border-radius: 8px; color: #fff; }
        .fail[hidden], .spin[hidden] { display: none; }
        .spin { position: absolute; left: 50%; top: 40%; width: 40px; height: 40px; margin: -20px; border: 3px solid #fff3; border-top-color: #fff; border-radius: 50%; pointer-events: none; opacity: 0; animation: pace-show 0s 0.4s forwards, pace-spin 0.8s linear infinite; }
        @keyframes pace-show { to { opacity: 1; } }
        @keyframes pace-spin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { .spin { animation: pace-show 0s 0.4s forwards; } .skipi { transition: none; } }
        .ov { position: absolute; left: 50%; top: 5%; transform: translateX(-50%); background: #000b; color: #fff; font-size: 2rem; padding: 0.4em 1.4em; border-radius: 1em; pointer-events: none; }
        .ov[hidden] { display: none; }
        .info { padding: 10px 16px; border-top: 1px solid #1d2229; }
        .bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; margin-bottom: 8px; user-select: none; }
        .bar .mid { grid-column: 2; display: flex; gap: 8px; }
        .bar .dl { grid-column: 3; justify-self: end; text-decoration: none; }
        .title { font-size: 16px; font-weight: 600; color: #fff; }
        .desc { color: #8a939e; margin-top: 4px; max-width: 90ch; }
        button, select, .dl { font: inherit; color: inherit; background: #1a1f26; border: 1px solid #2a313a; border-radius: 6px; padding: 4px 8px; cursor: pointer; white-space: nowrap; }
        button:hover, select:hover, .dl:hover { border-color: #3d4752; }
        label { display: flex; gap: 4px; align-items: center; cursor: pointer; }
        .note { color: #8a939e; }
        .settings { position: absolute; right: 12px; top: 48px; z-index: 1; display: grid; gap: 8px; padding: 12px; background: #12161b; border: 1px solid #2a313a; border-radius: 8px; box-shadow: 0 8px 24px #0008; }
        .settings[hidden] { display: none; }
        .settings .row { display: flex; gap: 8px; }
        .settings .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; }
        @media (max-width: 800px) {
            .app, .app.nolist { grid-template-columns: minmax(0, 1fr); }
            aside { position: absolute; left: 0; top: 44px; bottom: 0; z-index: 2; width: min(300px, 85vw); background: #0b0d10; }
            .brand { width: auto; border-right: 0; }
            video { min-height: 180px; }
            .skipi { top: 8px; bottom: auto; right: 8px; }
            .info { max-height: 45%; overflow: auto; }
            .bar { grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 8px; }
            .bar .mid { grid-column: 1; flex-wrap: wrap; justify-content: center; }
            .bar .dl { grid-column: 1; justify-self: center; }
            .settings { left: 8px; right: 8px; max-height: calc(100% - 56px); overflow: auto; }
            .settings .row { flex-wrap: wrap; }
        }
    `;
    root.append(style);

    const el = (tag, props = {}, ...kids) => {
        const n = Object.assign(document.createElement(tag), props);
        n.append(...kids);
        return n;
    };

    const video = el('video', { playsInline: true, crossOrigin: 'anonymous' });
    const ov = el('div', { className: 'ov', hidden: true });
    const dl = el('a', { className: 'dl', textContent: '↓ download', title: 'download this file' });
    let over = false; // daily transfer cap spent: downloads open on the mirror
    dl.onclick = (e) => {
        if (!over || !dl.dataset.id) return;
        e.preventDefault();
        GM_openInTab(MIRROR + dl.dataset.id, { active: true });
    };
    const title = el('div', { className: 'title' });
    const desc = el('div', { className: 'desc' });
    const note = el('span', { className: 'note' });
    const select = (key, values, label) => {
        const s = el('select', { title: label }, ...values.map((v) => el('option', { value: v, textContent: v, selected: v === opt[key] })));
        s.setAttribute('aria-label', label);
        s.onchange = () => { opt[key] = s.value; set(key, s.value); play(cur, here()); };
        return s;
    };
    const check = (key, text, live) => {
        const c = el('input', { type: 'checkbox', checked: opt[key] });
        c.onchange = () => { opt[key] = c.checked; set(key, c.checked); if (live) play(cur, here()); else progress(); };
        return el('label', {}, c, text);
    };
    // mousedown default would move focus onto the button and leave a ring after the click.
    const noFocus = (e) => e.preventDefault();
    const button = (text, fn) => el('button', { textContent: text, onclick: fn, onmousedown: noFocus });
    // A glyph or short word with a full name for the tooltip and screen readers.
    const named = (text, label, fn) => {
        const b = button(text, fn);
        b.title = label;
        b.setAttribute('aria-label', label);
        return b;
    };

    const fill = el('div', { className: 'fill' });
    const ticks = el('div');
    const track = el('div', { className: 'track', tabIndex: 0 }, fill, ticks);
    track.setAttribute('role', 'slider');
    track.setAttribute('aria-label', 'seek');
    track.setAttribute('aria-valuemin', 0);
    const time = el('span', { className: 'time' });
    const playBtn = named('▶', 'play or pause (k)', () => (video.paused ? video.play() : video.pause()));
    const volBtn = named('vol 100%', 'mute (m)', () => { video.muted = !video.muted; });
    const pipBtn = named('pip', 'picture in picture', () => (document.pictureInPictureElement ? document.exitPictureInPicture() : video.requestPictureInPicture()).catch(() => {}));
    pipBtn.hidden = !document.pictureInPictureEnabled;
    const fullBtn = named('full', 'fullscreen (f)', () => full());
    const skipi = button('skip intro', () => { const z = zoneAt(); if (z) { done.add(z); video.currentTime = z.end; } });
    skipi.className = 'skipi';
    skipi.hidden = true;
    const fail = el('div', { className: 'fail', hidden: true }, 'this file did not load', button('retry', () => { if (cur >= 0) play(cur, pos[eps[cur].key] || 0); }));
    const spin = el('div', { className: 'spin', hidden: true });
    const side = named('☰', 'episode list', () => {
        const off = app.classList.toggle('nolist');
        if (!narrow.matches) { opt.list = !off; set('list', opt.list); }
    });
    side.className = 'side';
    const gear = named('pace', 'settings', () => { settings.hidden = !settings.hidden; });
    gear.className = 'gear';
    const stage = el('div', { className: 'stage' }, video, ov, spin, fail, skipi,
        el('div', { className: 'ctl' }, track, el('div', { className: 'crow' }, playBtn, named('−10s', 'back 10 seconds (,)', () => seek(-10)), named('+10s', 'forward 10 seconds (.)', () => seek(10)), time, volBtn, pipBtn, fullBtn)));
    const full = () => (document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen()).catch(() => {});

    const narrow = matchMedia('(max-width: 800px)');
    const list = el('aside');
    const rows = new Map(); // episode key -> row
    const heads = new Map(); // arc slug -> { head, box, count, arc }
    // One arc open at a time; the list reads as arcs only.
    const openArc = (slug, on) => {
        for (const [k, h] of heads) {
            h.box.hidden = !(on && k === slug);
            h.head.classList.toggle('open', !h.box.hidden);
            h.head.setAttribute('aria-expanded', !h.box.hidden);
        }
    };
    for (const arc of arcs) {
        const box = el('div', { className: 'eps', hidden: true });
        const count = el('small');
        const head = el('button', { className: 'arc', textContent: arc.title, onmousedown: noFocus }, count);
        head.onclick = () => openArc(arc.slug, box.hidden);
        heads.set(arc.slug, { head, box, count, arc });
        for (const ep of arc.eps) {
            const toggle = () => {
                if (watched[ep.key]) delete watched[ep.key];
                else watched[ep.key] = 1;
                set('watched', watched);
                paint();
            };
            const go = el('button', { className: 'go', onmousedown: noFocus, onclick: () => { if (narrow.matches) app.classList.add('nolist'); play(eps.indexOf(ep)); } },
                el('span', { className: 'n', textContent: ep.num }), el('span', { className: 't', textContent: ep.title }));
            const mk = named('✓', `watched: ${ep.title}`, toggle);
            mk.className = 'mk';
            const row = el('div', { className: 'ep' }, go, mk);
            row.oncontextmenu = (e) => { e.preventDefault(); toggle(); };
            rows.set(ep.key, row);
            box.append(row);
        }
        list.append(head, box);
    }

    const status = el('span', { className: 'note' });
    const updateBtn = button('update', async () => {
        const mine = GM_info.script.version;
        try {
            const v = await latest();
            if (!newer(v, mine)) { updateBtn.textContent = 'update'; status.textContent = `${mine} is the latest`; return; }
            status.textContent = `installing ${v} | reload the page after`;
            GM_openInTab(GM_info.script.downloadURL || META_URL.replace('.meta.js', '.user.js'), { active: true });
        } catch (e) { status.textContent = 'update check failed: ' + e.message; }
    });
    updateBtn.title = 'check greasyfork for a new version';
    latest().then((v) => { if (newer(v, GM_info.script.version)) { updateBtn.textContent = `update ${v}`; gear.textContent = 'pace •'; } }).catch(() => {});
    const seek = (d) => { video.currentTime = Math.min(Math.max(video.currentTime + d, 0), video.duration || 0); };
    const settings = el('div', { className: 'settings', hidden: true },
        el('div', { className: 'row' }, select('variant', variants, 'subtitles or dub'), select('res', RES, 'resolution')),
        el('div', { className: 'opts' },
            check('alt', 'alternate cuts', true),
            check('skip', 'skip intro/outro'),
            check('auto', 'autonext')),
        note,
        el('div', { className: 'row' }, updateBtn, button('show onepace page', () => page())),
        status);
    const next = button('', () => play(cur + 1));
    next.className = 'next';
    const total = el('span', { className: 'total' });
    const prevBtn = named('⏮ prev', 'previous episode', () => play(cur - 1));
    const nextBtn = named('next ⏭', 'next episode', () => play(cur + 1));
    const app = el('div', { className: 'app' + (opt.list && !narrow.matches ? '' : ' nolist') },
        el('header', {}, el('div', { className: 'brand' }, side), total, next, gear),
        list,
        el('main', {},
            settings,
            stage,
            el('div', { className: 'info' },
                el('div', { className: 'bar' },
                    el('div', { className: 'mid' },
                        prevBtn,
                        nextBtn),
                    dl),
                title,
                desc)));
    root.addEventListener('click', (e) => {
        if (!settings.hidden && !e.composedPath().some((n) => n === settings || n === gear)) settings.hidden = true;
    });
    root.append(app);
    document.documentElement.classList.add('pace-on');
    // The onepace page frame holds the player; showing its page hides the frame.
    const page = () => {
        video.pause();
        parent.postMessage('pace:page', ONEPACE);
    };

    let cur = -1;
    let run = 0; // counts play() calls: an awaited step of an older call stops
    let start = 0; // position the playing file opens at, until its metadata is in
    const here = () => (video.readyState ? video.currentTime : start);
    let ranges = null; // skip zones of the playing file, null until its chapters are read
    let chapters = [];
    let done = new Set(); // skip zones taken in the playing file
    let hear = null; // opening matcher of the playing file while it has only the manual intro zone

    const paint = () => {
        for (const ep of eps) {
            const row = rows.get(ep.key);
            row.classList.toggle('seen', !!watched[ep.key]);
            row.lastChild.setAttribute('aria-pressed', !!watched[ep.key]);
        }
        for (const h of heads.values()) h.count.textContent = `${h.arc.eps.filter((e) => watched[e.key]).length}/${h.arc.eps.length}`;
        total.textContent = `${eps.filter((e) => watched[e.key]).length}/${eps.length} watched`;
        drawTicks();
        note.textContent = chapters.length ? `chapters: ${chapters.map((c) => c.title).join(', ')}` : '';
    };

    async function play(i, at = 0, go = true) {
        if (i < 0 || i >= eps.length) return;
        const ep = eps[i];
        const s = pickSource(ep.src, opt.variant, opt.res, opt.alt);
        if (!s) return;
        if (i !== cur) at = pos[ep.key] || 0;
        const mine = ++run;
        start = at;
        rows.get(eps[cur]?.key)?.classList.remove('cur');
        rows.get(eps[cur]?.key)?.firstChild.removeAttribute('aria-current');
        heads.get(eps[cur]?.arc)?.head.classList.remove('cur');
        heads.get(ep.arc).head.classList.add('cur');
        cur = i;
        set('last', ep.key);
        const row = rows.get(ep.key);
        row.classList.add('cur');
        row.firstChild.setAttribute('aria-current', 'true');
        openArc(ep.arc, true);
        // The playing arc's header sits at the top of the list; a row further down scrolls into view under it.
        const h = heads.get(ep.arc);
        list.scrollTop = h.box.offsetTop - h.head.offsetHeight;
        row.scrollIntoView({ block: 'nearest' });
        title.textContent = `${ep.num} · ${ep.title}`;
        prevBtn.disabled = i === 0;
        nextBtn.disabled = i === eps.length - 1;
        if (eps[i + 1]) nextBtn.title = `${eps[i + 1].num} · ${eps[i + 1].title} (n)`;
        if (eps[i - 1]) prevBtn.title = `${eps[i - 1].num} · ${eps[i - 1].title} (p)`;
        const up = eps[i + 1];
        next.hidden = !up;
        if (up) next.textContent = `next: ${up.arc === ep.arc ? '' : arcs.find((a) => a.slug === up.arc).title + ' '}${up.num} · ${up.title}`;
        fail.hidden = true;
        tries = 0;
        desc.textContent = `${ep.desc}  [${s.label} · ${s.res}]`;
        ranges = null;
        chapters = [];
        done = new Set();
        hear = null;
        dl.removeAttribute('href');
        delete dl.dataset.id;
        // The old file is dropped before the link resolves, so its time is not written to this episode.
        video.removeAttribute('src');
        video.load();
        spin.hidden = false;
        paint();
        const id = await resolve(s.link).catch(() => null);
        if (run !== mine) return;
        if (!id) { spin.hidden = true; fail.hidden = false; return; }
        dl.href = `https://pixeldrain.net/api/file/${id}?download`;
        dl.dataset.id = id;
        overCap().then((o) => { over = o; });
        const wanted = go || !video.paused; // play pressed while the link resolved
        video.src = `https://pixeldrain.net/api/file/${id}`;
        video.currentTime = at;
        if (wanted) video.play().catch(() => {});
        const chaps = await loadChapters(id);
        if (run !== mine) return;
        chapters = chaps;
        const spans = SKIPS[ep.key + (s.label.includes(',') ? ' alt' : '')];
        const apply = () => {
            if (run !== mine) return;
            ranges = skipRanges(chapters, video.duration, spans);
            hear = refs.length && ranges[0]?.manual ? matcher(refs) : null;
            paint();
        };
        if (video.duration) apply();
        else video.addEventListener('loadedmetadata', apply, { once: true });
    }

    const finish = () => {
        const key = eps[cur].key;
        if (pos[key]) { delete pos[key]; set('pos', pos); }
        if (!watched[key]) { watched[key] = 1; set('watched', watched); paint(); }
    };

    // Each zone skips once per file, so seeking back into skipped time plays it.
    video.addEventListener('timeupdate', () => {
        const t = video.currentTime;
        const d = video.duration;
        if (!d) return;
        const key = eps[cur].key;
        if (t > d * 0.9) finish();
        else if (Math.abs(t - (pos[key] || 0)) >= 5) { pos[key] = Math.floor(t); set('pos', pos); }
        if (!opt.skip) return;
        const z = (ranges || []).find((x) => t >= x.start && t < x.end && !done.has(x) && !x.manual);
        if (!z) return;
        done.add(z);
        if (z.end >= d - 1) { finish(); if (opt.auto) play(cur + 1); }
        else video.currentTime = z.end;
    });
    video.addEventListener('ended', () => { finish(); if (opt.auto) play(cur + 1); });

    // Wheel over the video's outer 30% bands: left brightness, right volume up to 200%.
    // Gain above 100% routes the element through Web Audio, wired once boost or the opening match asks for it:
    // element, analyser, gain, speakers. The analyser passes the sound through unchanged.
    let audio, analyser, gain, ovTimer;
    const wire = (a) => {
        audio = a;
        analyser = a.createAnalyser();
        analyser.fftSize = WIN;
        gain = a.createGain();
        a.createMediaElementSource(video).connect(analyser).connect(gain).connect(a.destination);
    };
    const overlay = (text) => {
        ov.textContent = text;
        ov.hidden = false;
        clearTimeout(ovTimer);
        ovTimer = setTimeout(() => { ov.hidden = true; }, 800);
    };
    video.addEventListener('wheel', (e) => {
        if (e.ctrlKey) return;
        const r = video.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        if (x > 0.3 && x < 0.7) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 5 : -5;
        if (x < 0.3) {
            const b = parseFloat(video.style.filter.match(/brightness\(([^)]+)\)/)?.[1] || 1);
            const next = Math.max(0.1, Math.min(1, b + delta / 100));
            video.style.filter = next < 1 ? `brightness(${next})` : '';
            return overlay(`Brightness ${Math.round(next * 100)}%`);
        }
        const now = video.muted ? 0 : video.volume * 100 * (gain ? gain.gain.value : 1);
        const next = Math.max(0, Math.min(200, Math.round(now + delta)));
        setVol(next);
        overlay(`Volume ${next}%`);
    }, { passive: false });
    const setVol = (next) => {
        video.volume = Math.min(100, next) / 100;
        if (next > 0) video.muted = false;
        if (next > 100 && !gain) wire(new AudioContext());
        if (gain) { gain.gain.value = Math.max(1, next / 100); audio.resume(); }
        volText();
    };
    // A context created outside a user activation starts suspended and silences the element.
    video.addEventListener('play', () => audio?.resume());

    // Openings by ear: while a file has only the manual intro zone and plays within its first LISTEN seconds,
    // the analyser is polled and the matcher's zone replaces the manual one, so it auto skips like a chapter.
    // The graph is wired for this only after a user activation, from a context that is already running, so
    // the element is never routed into a suspended one. With no INTROS nothing here runs.
    const LISTEN = 300;
    const buf = new Float32Array(WIN);
    let tried = false;
    if (refs.length) setInterval(() => {
        if (!hear || video.paused || video.currentTime > LISTEN) return;
        if (!analyser) {
            if (tried || !navigator.userActivation?.hasBeenActive) return;
            tried = true;
            const a = new AudioContext();
            a.resume().then(() => (a.state === 'running' && !gain ? wire(a) : a.close()));
            return;
        }
        analyser.getFloatTimeDomainData(buf);
        const m = hear(video.currentTime, buf, audio.sampleRate);
        if (!m) return;
        hear = null;
        ranges = [{ title: 'intro', start: m.start, end: Math.min(m.end, video.duration) }];
        paint();
    }, POLL * 1000);

    const volText = () => { volBtn.textContent = video.muted ? 'muted' : `vol ${Math.round(video.volume * 100 * (gain ? gain.gain.value : 1))}%`; };
    video.addEventListener('volumechange', volText);
    volText();
    for (const ev of ['waiting', 'seeking', 'loadstart']) video.addEventListener(ev, () => { spin.hidden = false; });
    for (const ev of ['playing', 'seeked', 'canplay', 'loadeddata', 'error']) video.addEventListener(ev, () => { spin.hidden = true; });
    // A stalled or failed stream reloads at its position: on error, or 8 s waiting while playing. Three tries, then the retry message.
    let stall = 0, tries = 0;
    const reload = () => {
        if (!video.hasAttribute('src')) return;
        const t = video.currentTime;
        tries++;
        video.load();
        video.currentTime = t;
        video.play().catch(() => {});
    };
    video.addEventListener('waiting', () => {
        clearTimeout(stall);
        stall = setTimeout(() => { if (!video.paused && video.readyState < 3 && tries < 3) reload(); }, 8000);
    });
    for (const ev of ['playing', 'pause', 'emptied']) video.addEventListener(ev, () => clearTimeout(stall));
    video.addEventListener('playing', () => { tries = 0; });
    video.addEventListener('error', () => {
        clearTimeout(stall);
        if (cur < 0) return;
        if (tries < 3) setTimeout(reload, 1000 * (tries + 1));
        else fail.hidden = false;
    });
    video.addEventListener('loadeddata', () => { fail.hidden = true; });
    const fmt = (sec) => {
        const n = Math.floor(sec || 0);
        const m = Math.floor(n / 60) % 60;
        const ss = String(n % 60).padStart(2, '0');
        return n >= 3600 ? `${Math.floor(n / 3600)}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
    };
    // Shown over intro time the auto skip did not take: skip off, a zone replayed, or a manual zone.
    const zoneAt = () => {
        const t = video.currentTime;
        return (ranges || []).find((x) => t >= x.start && t < x.end && x.end < video.duration - 1);
    };
    const progress = () => {
        fill.style.width = `${(video.currentTime / video.duration || 0) * 100}%`;
        time.textContent = `${fmt(video.currentTime)} / ${fmt(video.duration)}`;
        skipi.hidden = !zoneAt();
        track.setAttribute('aria-valuemax', Math.floor(video.duration || 0));
        track.setAttribute('aria-valuenow', Math.floor(video.currentTime));
        track.setAttribute('aria-valuetext', time.textContent);
    };
    for (const ev of ['timeupdate', 'durationchange', 'seeking', 'emptied']) video.addEventListener(ev, progress);
    video.addEventListener('loadedmetadata', drawTicks);
    // Shaded zones are skip zones, white ticks chapter starts.
    function drawTicks() {
        ticks.replaceChildren();
        const d = video.duration;
        if (!d || cur < 0) return;
        const at = (cls, a, b) => ticks.append(el('div', { className: cls, style: `left:${(a / d) * 100}%` + (b == null ? '' : `;width:${((b - a) / d) * 100}%`) }));
        for (const c of chapters) if (c.start > 0) at('tick', c.start);
        for (const z of ranges || []) if (!z.manual) at('zone', z.start, z.end);
    }
    // A seek on the bar into a skip zone plays it: the zone counts as taken for this file.
    const seekAt = (t) => {
        for (const z of ranges || []) if (t >= z.start && t < z.end) done.add(z);
        video.currentTime = t;
    };
    const seekTo = (e) => {
        const r = track.getBoundingClientRect();
        seekAt(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * (video.duration || 0));
    };
    track.onkeydown = (e) => {
        const d = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
        if (!d) return;
        e.preventDefault();
        seekAt(Math.min(Math.max(video.currentTime + d, 0), video.duration || 0));
    };
    track.onpointerdown = (e) => { track.setPointerCapture(e.pointerId); seekTo(e); track.onpointermove = seekTo; };
    track.onpointerup = () => { track.onpointermove = null; };
    video.onclick = () => (video.paused ? video.play() : video.pause());
    video.ondblclick = full;
    video.addEventListener('play', () => { playBtn.textContent = '❚❚'; });
    video.addEventListener('pause', () => { playBtn.textContent = '▶'; });
    // Controls and cursor hide after idle while playing; fullscreen controls cover the bottom subtitle line, so sooner there.
    let idle;
    const wake = () => {
        stage.classList.remove('idle');
        clearTimeout(idle);
        idle = setTimeout(() => { if (!video.paused) stage.classList.add('idle'); }, document.fullscreenElement ? 1500 : 2500);
    };
    stage.addEventListener('pointermove', wake);
    video.addEventListener('play', wake);
    video.addEventListener('pause', wake);

    document.addEventListener('keydown', (e) => {
        const t = e.composedPath()[0];
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.key === ' ' && /^(BUTTON|A)$/.test(t.tagName)) return; // space presses the focused control
        if (e.key === ',') seek(-10);
        else if (e.key === '.') seek(10);
        else if (e.key === 'Escape') settings.hidden = true;
        else if (e.key === 'n') play(cur + 1);
        else if (e.key === 'p') play(cur - 1);
        else if (e.key === 'k' || e.key === ' ') { e.preventDefault(); video.paused ? video.play() : video.pause(); }
        else if (e.key === 'f') full();
        else if (e.key === 'm') video.muted = !video.muted;
    });

    const last = eps.findIndex((e) => e.key === get('last', ''));
    const first = eps.findIndex((e) => !watched[e.key]);
    play(last >= 0 ? last : Math.max(first, 0), 0, false);
}

// Side pill: a tab on the right edge that opens this script's panel, in a closed shadow root so site css cannot reach it.
// Identical copies in mark, flush, hoard, pace and lance: change all five together.
// Slots, 64px apart around the middle: flush -1 | mark 0, on every site | hoard, pace, lance 1, never on one site together.
// mark shares youtube with flush and instagram with hoard; pace and lance run where no other pill does.
// Mounted on <html>, outside any fullscreen element, so fullscreen hides it.
const SIDE_PILL_CSS = `
:host { all: initial; }
button { position: fixed; right: 0; top: calc(50% - 28px + var(--slot) * 64px); z-index: 2147482999; box-sizing: border-box;
    width: 24px; height: 56px; margin: 0; padding: 0; display: grid; place-items: center; writing-mode: vertical-rl;
    background: #1a1a1d; color: #d4d4d8; border: 1px solid #ffffff24; border-right: 0; border-radius: 8px 0 0 8px;
    font: 500 11px/1 system-ui, sans-serif; letter-spacing: .04em; cursor: pointer;
    opacity: .7; transform: translateX(6px); transition: transform .15s cubic-bezier(.23, 1, .32, 1), opacity .15s; }
button:hover, button:focus-visible, button[aria-expanded="true"] { opacity: 1; transform: none; }
button:focus-visible { outline: 2px solid #4b6bfb; outline-offset: 2px; }
button[aria-expanded="true"] { color: #fff; box-shadow: inset 2px 0 #4b6bfb; }
button:active { transform: scale(.97); }
@media (prefers-reduced-motion: reduce) { button { transition: none; } }
`;
function sidePill(id, label, slot, title, onclick) {
    const host = document.createElement('div');
    host.id = id;
    const root = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = SIDE_PILL_CSS;
    const btn = Object.assign(document.createElement('button'), { type: 'button', textContent: label, title, onclick });
    btn.setAttribute('aria-label', title);
    btn.setAttribute('aria-expanded', 'false');
    btn.style.setProperty('--slot', slot);
    root.append(style, btn);
    document.documentElement.append(host);
    return { host, root, btn, open: (on) => btn.setAttribute('aria-expanded', String(!!on)) };
}

// onepace.net watch page: the page hidden behind a full-window frame of the player, fed the scraped arcs.
// Returns the function that takes it all down again, or null while the page holds no episodes.
const onWatch = () => /\/watch\b/.test(location.pathname);
function frame() {
    const arcs = scrape(document);
    if (!arcs.length) return null;
    const css = GM_addStyle(`
        html.pace-on { overflow: hidden !important; }
        html.pace-on body > :not(#pace) { display: none !important; }
        #pace { position: fixed; inset: 0; width: 100vw; height: 100vh; border: 0; z-index: 2147483646; background: #0b0d10; }
        #pace[hidden] { display: none; }
    `);
    const player = Object.assign(document.createElement('iframe'), { id: 'pace', src: PLAYER, allow: 'autoplay; fullscreen; picture-in-picture' });
    document.body.append(player);
    const pill = sidePill('pace-pill', 'pace', 1, 'back to the player', () => show(true));

    // The page's router rewrites <title> after load, so the tab title is held while the player shows.
    const TITLE = 'One Piece';
    const pageTitle = document.title;
    const held = new MutationObserver(() => {
        if (onWatch() && !player.hidden && document.title !== TITLE) document.title = TITLE;
    });
    held.observe(document.head, { childList: true, subtree: true, characterData: true });
    const show = (on) => {
        document.title = on ? TITLE : pageTitle;
        player.hidden = !on;
        pill.host.style.display = on ? 'none' : ''; // the player covers the page, the pill only shows on the page
        document.documentElement.classList.toggle('pace-on', on);
        if (on) player.focus();
    };
    const onMessage = (e) => {
        if (e.origin !== new URL(PLAYER).origin || e.source !== player.contentWindow) return;
        if (e.data === 'pace:ready') player.contentWindow.postMessage({ arcs }, e.origin);
        else if (e.data === 'pace:page') show(false);
    };
    addEventListener('message', onMessage);
    show(true);
    return () => {
        held.disconnect();
        removeEventListener('message', onMessage);
        document.documentElement.classList.remove('pace-on');
        for (const n of [player, pill.host, css]) n?.remove();
    };
}

// The site's links change pages without a load, so the url is polled: the player mounts on the watch page
// and goes with it.
function follow() {
    let drop = null;
    const tick = () => {
        if (onWatch()) drop = drop || frame();
        else if (drop) { drop(); drop = null; }
    };
    tick();
    setInterval(tick, 500);
}

// pixeldrain.net/pace inside the onepace frame: asks the parent for its arcs, then runs the player.
function framed() {
    let started = false;
    addEventListener('message', (e) => {
        if (started || e.origin !== ONEPACE || e.source !== parent || !Array.isArray(e.data?.arcs)) return;
        started = true;
        onepace(e.data.arcs);
    });
    parent.postMessage('pace:ready', ONEPACE);
}

const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
if (typeof GM_addStyle !== 'undefined') {
    if (location.hostname === 'onepace.net') ready(follow);
    else if (parent !== window) ready(framed);
}
