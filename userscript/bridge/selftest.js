// Self-check for the pure helpers in bridge.user.js. Run: node selftest.js
const assert = require('assert');
const { extOf, isSliceable, modelUrl, deepLink, greyCss } = require('./bridge.user.js');

// The exact pattern OrcaSlicer validates a deep link against (Downloader.cpp).
const ORCA_RE = /^(orcaslicer|prusaslicer|bambustudio|cura):\/\/open\/?\?file=/i;
const payload = (link) => decodeURIComponent(link.replace(ORCA_RE, ''));

// deepLink: builds a link Orca accepts, and survives one unescape back to the original URL
const plain = 'https://cdn.thingiverse.com/assets/ab/cd/benchy.stl';
assert.ok(ORCA_RE.test(deepLink(plain)), 'must match the URL pattern Orca accepts');
assert.strictEqual(payload(deepLink(plain)), plain);

const spaced = 'https://cdn.thingiverse.com/assets/ab/cd/3D Benchy v2.stl';
assert.strictEqual(deepLink(spaced).includes('+'), false, 'spaces are %20, not + — this is a path, not a form field');
assert.strictEqual(payload(deepLink(spaced)), spaced);

const query = 'https://cdn.thingiverse.com/assets/ab/cd/part.stl?token=a1&expires=2';
assert.strictEqual(payload(deepLink(query)), query, 'a signed URL must not lose its query string');

const percent = 'https://cdn.thingiverse.com/assets/ab/cd/100%25 scale.stl';
assert.strictEqual(payload(deepLink(percent)), percent, 'Orca unescapes once, so a literal % must be encoded');

// extOf: last dotted segment, lowercased
assert.strictEqual(extOf('benchy.stl'), 'stl');
assert.strictEqual(extOf('BENCHY.STL'), 'stl');
assert.strictEqual(extOf('plate.v2.3mf'), '3mf');
assert.strictEqual(extOf('readme'), 'readme', 'no dot means the whole name, which no whitelist matches');

// isSliceable: a printable file that actually has a URL to hand Orca
const file = (over) => ({ name: 'benchy.stl', public_url: 'https://cdn.thingiverse.com/x/benchy.stl', ...over });
assert.strictEqual(isSliceable(file()), true);
assert.strictEqual(isSliceable(file({ name: 'plate.3mf' })), true);
assert.strictEqual(isSliceable(file({ name: 'mesh.obj' })), true);
assert.strictEqual(isSliceable(file({ name: 'notes.pdf' })), false);
assert.strictEqual(isSliceable(file({ name: 'sliced.gcode' })), false, 'gcode is not something to open for slicing');
assert.strictEqual(isSliceable(file({ public_url: '' })), false, 'no URL means nothing to hand over');
assert.strictEqual(isSliceable(file({ name: '' })), false);
assert.strictEqual(isSliceable(undefined), false, 'a Download button naming no known file must be skipped');

// modelUrl: which links on an arbitrary page are worth putting a chip next to
assert.strictEqual(modelUrl('https://example.com/parts/bracket.stl'), 'https://example.com/parts/bracket.stl');
assert.strictEqual(modelUrl('http://example.com/a.STEP'), 'http://example.com/a.STEP', 'extension match is case insensitive');
assert.strictEqual(modelUrl('https://example.com/dl?file=a.stl&id=2'), null, 'the extension has to be in the path, not a parameter');
assert.strictEqual(modelUrl('https://example.com/a.stl?dl=1'), 'https://example.com/a.stl?dl=1', 'but a query string after it is fine');
assert.strictEqual(modelUrl('https://example.com/a.stl#preview'), 'https://example.com/a.stl#preview');
// github file pages are html, the raw path is the file
assert.strictEqual(modelUrl('https://github.com/a/b/blob/main/stl/part%201.stl?plain=1#L3'), 'https://github.com/a/b/raw/main/stl/part%201.stl');
assert.strictEqual(modelUrl('https://github.com/a/b/raw/main/x.stl'), 'https://github.com/a/b/raw/main/x.stl');
// the substring selector that feeds this casts a wider net than the extension list does
assert.strictEqual(modelUrl('https://example.com/page.object'), null);
assert.strictEqual(modelUrl('https://example.com/file.stpx'), null);
assert.strictEqual(modelUrl('https://example.com/steps'), null);
assert.strictEqual(modelUrl('https://example.com/a.stl.zip'), null, 'an archive is not something Orca can open');
// Orca fetches the URL itself, with no browser session and no access to the page
assert.strictEqual(modelUrl('blob:https://example.com/9f2c-4b1a'), null);
assert.strictEqual(modelUrl('data:model/stl;base64,c29saWQ='), null);
assert.strictEqual(modelUrl('file:///Users/sol/a.stl'), null);
assert.strictEqual(modelUrl('javascript:void(0)'), null);

// greyCss: colours lose hue, alpha and everything that is not a colour survive
assert.strictEqual(greyCss('rgb(255, 0, 0)'), 'rgb(54, 54, 54)');
assert.strictEqual(greyCss('rgba(0, 174, 66, 0.5)'), 'rgba(129, 129, 129, 0.5)');
assert.strictEqual(greyCss('rgb(0 174 66 / 50%)'), 'rgba(129, 129, 129, 50%)');
assert.strictEqual(greyCss('rgb(68.1036798281%, 46.6693526726%, 97.4482943862%)'), 'rgb(140, 140, 140)', 'percent channels');
assert.strictEqual(greyCss('#f00'), '#363636');
assert.strictEqual(greyCss('#00ae4280'), '#81818180');
assert.strictEqual(greyCss('hsl(120, 50%, 40%)'), 'hsl(120, 0%, 40%)');
assert.strictEqual(greyCss('oklch(0.7 0.2 150)'), 'oklch(0.7 0 150)');
assert.strictEqual(greyCss('1px solid #2b52fe'), '1px solid #565656');
assert.strictEqual(greyCss('url(a.svg#ff0000) no-repeat'), 'url(a.svg#ff0000) no-repeat', 'a url fragment is not a colour');
assert.strictEqual(greyCss('#abcde'), '#abcde', 'five digits is not a colour');
assert.strictEqual(greyCss('var(--tv-brand-main)'), 'var(--tv-brand-main)');
assert.strictEqual(greyCss(greyCss('#2b52fe')), greyCss('#2b52fe'), 'a rerun must change nothing');

console.log('ok');
