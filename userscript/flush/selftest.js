// Self-check for flush.user.js: seek helpers, then the cpu tamer against a stub window/document.
// Run: node selftest.js
const assert = require('assert');

const rafQueue = [];
const listeners = {};
const win = {
    setTimeout, setInterval, clearTimeout, clearInterval,
    requestAnimationFrame: (cb) => rafQueue.push(cb)
};
global.document = {
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
    createElement: () => ({ getContext: () => ({}) })
};

const { frameTime, fpsOf, clampSeek, seekKeyDelta, tame, blockAv1, segmentAt, newer, cookieFile, parsePage, newPairs, planCleanup, editAction } = require('./flush.user.js');

// clampSeek: never leaves the [0, duration] range
assert.strictEqual(clampSeek(30, 10, 100), 40);
assert.strictEqual(clampSeek(30, -10, 100), 20);
assert.strictEqual(clampSeek(5, -10, 100), 0, 'must not seek before the start');
assert.strictEqual(clampSeek(95, 10, 100), 100, 'must not seek past the end');
assert.strictEqual(clampSeek(0, -10, 100), 0);
// Live streams report duration as Infinity or NaN; seeking should still work
assert.strictEqual(clampSeek(30, 10, Infinity), 40);
assert.strictEqual(clampSeek(30, 10, NaN), 40);

// frameTime: lands mid-frame, stepping is exact and reversible, stays in range
assert.strictEqual(frameTime(1, 30, 1, 100), 31.5 / 30);
assert.strictEqual(frameTime(31.5 / 30, 30, -1, 100), 30.5 / 30);
assert.strictEqual(frameTime(0, 30, -1, 100), 0.5 / 30, 'first frame holds');
assert.strictEqual(frameTime(100, 30, 1, 100), 100, 'last frame holds');
for (const fps of [24, 25, 30, 60]) { let t = 0; for (let i = 0; i < 5000; i++) t = frameTime(t, fps, 1, Infinity); assert.strictEqual(Math.floor(t * fps), 5000, 'no drift at ' + fps); }
assert.strictEqual(fpsOf('1920x1080@60 / 1920x1080@60'), 60);
assert.strictEqual(fpsOf(undefined), 30);

// seekKeyDelta: claims , and . only while playing, and never from the other bindings
const key = (over) => ({ key: '.', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, target: null, ...over });
assert.strictEqual(seekKeyDelta(key({}), 10, false), 10);
assert.strictEqual(seekKeyDelta(key({ key: ',' }), 10, false), -10);
assert.strictEqual(seekKeyDelta(key({}), 10, true), 0, 'paused stays YouTube frame-stepping');
assert.strictEqual(seekKeyDelta(key({ shiftKey: true }), 10, false), 0, 'shift stays YouTube speed control');
assert.strictEqual(seekKeyDelta(key({ ctrlKey: true }), 10, false), 0, 'must not eat browser shortcuts');
assert.strictEqual(seekKeyDelta(key({ key: 'k' }), 10, false), 0);
assert.strictEqual(seekKeyDelta(key({ target: { tagName: 'INPUT' } }), 10, false), 0, 'must not seek while typing in search');
assert.strictEqual(seekKeyDelta(key({ target: { tagName: 'DIV', isContentEditable: true } }), 10, false), 0, 'must not seek while typing a comment');
assert.strictEqual(seekKeyDelta(key({ target: { tagName: 'DIV' } }), 10, false), 10, 'plain page elements still seek');
console.log('seek: ok');

// blockAv1: every codec probe refuses AV1 and passes the rest through
{
    class Media { canPlayType() { return 'probably'; } }
    const w = { MediaSource: { isTypeSupported: () => true }, HTMLMediaElement: Media,
        navigator: { mediaCapabilities: { decodingInfo: async () => ({ supported: true }) } } };
    blockAv1(w);
    const av1 = 'video/mp4; codecs="av01.0.08M.08"', vp9 = 'video/webm; codecs="vp9"';
    assert.strictEqual(w.MediaSource.isTypeSupported(av1), false);
    assert.strictEqual(w.MediaSource.isTypeSupported(vp9), true);
    assert.strictEqual(new Media().canPlayType(av1), '');
    assert.strictEqual(new Media().canPlayType(vp9), 'probably');
    const probe = (contentType) => w.navigator.mediaCapabilities.decodingInfo({ video: { contentType } });
    Promise.all([probe(av1), probe(vp9)]).then(([a, v]) => {
        assert.strictEqual(a.supported, false);
        assert.strictEqual(v.supported, true);
        console.log('no av1: ok');
    });
}

tame(win);
const { setTimeout: tamedTimeout, clearTimeout: tamedClear } = win;
const playing = () => listeners.timeupdate.forEach(fn => fn());
const frame = () => rafQueue.splice(0).forEach(fn => fn());
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const settle = async () => { await wait(10); await Promise.resolve(); await Promise.resolve(); };

(async () => {
    // No playback: nothing to tame, callbacks run on their own schedule.
    let idle = 0;
    tamedTimeout(() => idle++, 0);
    await settle();
    assert.strictEqual(idle, 1, 'must run normally when no video is playing');

    // Playback: callbacks wait for a frame, then all fire together.
    playing();
    let held = 0;
    tamedTimeout(() => held++, 0);
    tamedTimeout(() => held++, 0);
    await settle();
    assert.strictEqual(held, 0, 'must defer until the next animation frame while playing');
    frame();
    await settle();
    assert.strictEqual(held, 2, 'must release every waiting callback on one frame');

    // Clearing a callback that is already waiting on a frame must cancel it.
    playing();
    let cleared = 0;
    const cid = tamedTimeout(() => cleared++, 0);
    await settle();
    tamedClear(cid);
    frame();
    await settle();
    assert.strictEqual(cleared, 0, 'clearTimeout must cancel a callback waiting on a frame');

    // Hidden tab: requestAnimationFrame never fires, the watchdog has to flush.
    playing();
    let stalled = 0;
    tamedTimeout(() => stalled++, 0);
    await wait(400);
    assert.strictEqual(stalled, 1, 'watchdog must flush when requestAnimationFrame stalls');

    console.log('cpu tamer: ok');
    process.exit(0);
})();

// segmentAt: enabled categories only, once per segment, never in the last 0.5s
const segs = [{ UUID: 'a', category: 'sponsor', segment: [10, 20] }, { UUID: 'b', category: 'intro', segment: [0, 5] }];
const on = (c) => c === 'sponsor';
assert.strictEqual(segmentAt(segs, 12, on, new Set())?.UUID, 'a');
assert.strictEqual(segmentAt(segs, 2, on, new Set()), undefined, 'disabled category');
assert.strictEqual(segmentAt(segs, 12, on, new Set(['a'])), undefined, 'already skipped');
assert.strictEqual(segmentAt(segs, 19.7, on, new Set()), undefined, 'too close to the end');
assert.strictEqual(segmentAt(segs, 20, on, new Set()), undefined);
console.log('sponsorblock: ok');

assert.ok(newer('1.10', '1.9') && !newer('1.4', '1.4') && !newer('1.0', '1.0.1'));
console.log('update: ok');

// cookieFile: subdomain flag follows the leading dot, httpOnly prefixed, session cookies expire at 0
assert.strictEqual(cookieFile([
    { domain: '.youtube.com', path: '/', secure: true, httpOnly: true, expirationDate: 1800000000.7, name: 'SID', value: 'a=b' },
    { domain: 'www.youtube.com', path: '/', secure: false, httpOnly: false, name: 'PREF', value: 'x' },
]), '# Netscape HTTP Cookie File\n#HttpOnly_.youtube.com\tTRUE\t/\tTRUE\t1800000000\tSID\ta=b\nwww.youtube.com\tFALSE\t/\tFALSE\t0\tPREF\tx\n');
console.log('cookies: ok');

// parsePage: lockups by type, setVideoId from inside the lockup, dead titles, first continuation token
const lockup = (id, type, title, extra = {}) => ({ lockupViewModel: { contentId: id, contentType: type, metadata: { lockupMetadataViewModel: { title: { content: title },
    metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { content: 'chan' } }] }] } } } }, contentImage: { thumbnailBadgeViewModel: { text: '1:00' } }, ...extra } });
const page = parsePage({ contents: [lockup('aaaaaaaaaaa', 'LOCKUP_CONTENT_TYPE_VIDEO', 'one', { menu: { removeCommand: { setVideoId: 'S1' } } }),
    lockup('bbbbbbbbbbb', 'LOCKUP_CONTENT_TYPE_VIDEO', '[Deleted video]'), lockup('PLx', 'LOCKUP_CONTENT_TYPE_PLAYLIST', 'mix'),
    { continuationItemViewModel: { continuationCommand: { innertubeCommand: { continuationCommand: { token: 'T1' } } } } },
    { continuationItemViewModel: { continuationCommand: { innertubeCommand: { continuationCommand: { token: 'T2' } } } } }] });
assert.deepStrictEqual(page.videos[0], { id: 'aaaaaaaaaaa', title: 'one', channel: 'chan', len: '1:00', set: 'S1' });
assert.ok(page.videos[1].dead);
assert.deepStrictEqual(page.playlists, [{ id: 'PLx', title: 'mix' }]);
assert.strictEqual(page.next, 'T1');

// newPairs: only pairs not sent before, watch later and unavailable videos never tagged
const lib = { playlists: [
    { id: 'P1', title: 'music', videos: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'b', title: 'B', set: 'S2' }, { id: 'd', title: '[Private video]', dead: true }] },
    { id: 'WL', title: 'Watch later', videos: [{ id: 'a', title: 'A' }] },
    { id: 'LL', title: 'Liked videos', videos: [{ id: 'z', title: 'Z', dead: true }] }] };
const first = newPairs(lib, { P1: ['a'] });
assert.deepStrictEqual(Object.keys(first.entries), ['https://youtube.com/watch?v=b'], 'unavailable videos never tagged');
assert.deepStrictEqual(first.entries['https://youtube.com/watch?v=b'].tags, ['music'], 'a duplicate tags once');
assert.ok(!first.sent.WL && first.sent.P1.length === 2);
assert.deepStrictEqual(Object.keys(newPairs(lib, first.sent).entries), [], 'nothing new on the next refresh');

// planCleanup: dead, duplicate with setVideoId, untagged only when sent and the tag still exists, adds from mark, liked skipped
const k = (id) => 'https://youtube.com/watch?v=' + id;
const plan = planCleanup(lib, { [k('b')]: ['music'], [k('c')]: ['music', 'other'] }, first.sent);
assert.deepStrictEqual(plan.map(o => `${o.pl} ${o.op} ${o.id} ${o.why}`), ['P1 remove a untagged in mark', 'P1 remove b duplicate', 'P1 remove d unavailable', 'P1 add c tagged in mark']);
assert.deepStrictEqual(planCleanup(lib, {}, first.sent).map(o => o.why), ['duplicate', 'unavailable'], 'no music tag in mark, no tag removals');
assert.deepStrictEqual(planCleanup({ playlists: [{ ...lib.playlists[0], ro: true }] }, {}, {}), [], 'refused playlists skipped');
assert.deepStrictEqual(editAction(plan[1]), { action: 'ACTION_REMOVE_VIDEO', setVideoId: 'S2' });
assert.deepStrictEqual(editAction(plan[0]), { action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: 'a' });
assert.deepStrictEqual(editAction(plan[3]), { action: 'ACTION_ADD_VIDEO', addedVideoId: 'c' });
console.log('playlists: ok');

// sites: hostnames resolve to their SITES entry, rules switch off per group and per selector
{
    const { SITES, siteOf, hideCss } = require('./flush.user.js');
    assert.strictEqual(siteOf('www.youtube.com'), 'youtube.com');
    assert.strictEqual(siteOf('www.instagram.com'), null, 'youtube only');
    assert.strictEqual(siteOf('notyoutube.com'), null, 'a suffix that is not a subdomain');
    for (const [site, { groups }] of Object.entries(SITES)) {
        const keys = groups.map(([k]) => k);
        assert.strictEqual(new Set(keys).size, keys.length, `${site} group keys unique`);
        for (const [, label, sels] of groups) assert.ok(label && sels.length, `${site} groups carry a label and rules`);
    }
    const g = [['a', 'A', ['.x', '.y']], ['b', 'B', ['.z']]];
    assert.strictEqual(hideCss(g, k => k === 'a', { '.y': 1 }), '.x { display: none !important; }');
    assert.strictEqual(hideCss(g, () => true, {}, '.z'), '.x { display: none !important; }\n.y { display: none !important; }', 'the shown rule is left out');
    console.log('sites: ok');
}
