#!/usr/bin/env node
// Add one opening's fingerprint to the INTROS line in pace.user.js.
//
// The clip from start to end seconds of an audio or video file is decoded by ffmpeg to mono 48 kHz and
// fingerprinted by the player's own code, so the codes are the ones the player hears. Take the clip from
// an episode whose opening is known, from its chapters or its skips.json span. A name already present is
// replaced. The player matches every opening listed against files with no chapters and no spans.
//
// Run: node intros.js <name> <file> <start> <end>
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { fingerprint, SPAN } = require('./pace.user.js');

const [name, file, start, end] = process.argv.slice(2);
if (!(Number(end) > Number(start))) {
    console.error('usage: node intros.js <name> <file> <start> <end>');
    process.exit(1);
}
const RATE = 48000;
const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', start, '-to', end, '-i', file, '-vn', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 30 });
const codes = fingerprint(new Float32Array(new Uint8Array(raw).buffer), RATE);
if (codes.length <= SPAN) {
    console.error(`clip gives ${codes.length} codes, the player needs more than ${SPAN}`);
    process.exit(1);
}
const js = path.join(__dirname, 'pace.user.js');
const line = /^const INTROS = (.*);$/m;
let src = fs.readFileSync(js, 'utf8');
const intros = JSON.parse(line.exec(src)[1]);
intros[name] = Buffer.from(codes.buffer).toString('base64');
src = src.replace(line, () => `const INTROS = ${JSON.stringify(intros)};`);
fs.writeFileSync(js, src);
console.log(`${name}: ${codes.length} codes | ${Object.keys(intros).length} openings`);
