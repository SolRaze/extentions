pace

one pace player userscript | onepace.net watch page as one list and player | intro, outro skip | autonext | watched marks

onepace.net/en/watch | mounts on in-page navigation too
page hidden behind the player | tab title one piece, held against the router | settings show the page | pace pill right edge, slot below mark's, on the page brings the player back, none in the player
header | ☰ far left hides the list | watched of all episodes | up next, click plays it | pace far right opens settings
list | arcs only, watched count right of each arc | one arc open at a time | playing arc opens at the top, white bar | ✓ right of a watched episode, click or right-click toggles, hover shows it on the rest | rows are buttons, tab reaches them
player | streams the episode's pixeldrain file from a pixeldrain.net/pace frame over the page | prev, -10s, +10s, next centred under it, tooltips name the episode | download far right, on the cdn.pixeldrain.eu.cc mirror once the daily cap is spent
status | spinner after 0.4 s of buffering | an error or 8 s stall reloads at the position, three tries | then a message and retry
controls | own seek bar, play, time, mute, pip, fullscreen | under the video, overlaid only in fullscreen, hide there after 1.5 s idle | click plays, double-click fullscreen
seek bar | shaded skip zones | white ticks chapter starts | a click or drag into a zone plays it | focus it with tab, arrows move 5 s
skip intro | button over the video when auto skip did not take it, zone with skip off or replayed, or the first 110 s of an episode with no skip data | fades with idle
resume | each episode reopens where it stopped | dropped once watched
info | episode number and title | description
gestures | wheel over left 30% brightness | right 30% volume to 200% | readout over the video
focus | a mouse click leaves no ring | keyboard focus shows a white outline
settings | pace top right | variant, resolution, cuts, skip, autonext | esc or click outside closes
update | settings button | checks greasyfork meta | installs through tampermonkey | pace shows • when newer
variant | english subtitles, dub, dub with closed captions | alternate cuts toggle picks extended or g-8 cut where one exists
resolution | 1080p, 720p, 480p | nearest carried one when missing
skip | opening, ending, credits, preview chapters | once per file | seek back replays
skip | no chapters: the episode's spans in `skips.json`, from One Pace's subtitle chapter marks | none listed, skip intro button only | waits for the chapter read
skip by ear | no chapters, no spans: first 5 min heard against opening fingerprints in `INTROS` | a match about 9 s into the song replaces the button with a skip zone | no fingerprints, nothing runs
autonext | on skipped last chapter or end | toggle
watched | past 90% or finished | first unwatched opens, or the last played
narrow | under 800 px the list overlays and starts closed | picking an episode closes it
keys | , back 10s | . forward 10s | n next | p previous | k or space play | f fullscreen | m mute
all choices kept in tampermonkey storage

gotchas
free files 403 `hotlink_detected` on any request marked `Sec-Fetch-Site: cross-site` | player lives on pixeldrain.net, framed by onepace, arcs passed by postMessage
daily cap 6 GB per IP | `/api/misc/rate_limits` | mirrors forward the header, so they serve downloads only, not the player
episodes, titles, `/go/` links scraped from the watch page | file id from the link's redirect to pixeldrain, at play time | no list api calls | a page redesign breaks the scrape
links without a resolution are all-in-one files | skipped
chapters from the mp4 `chpl` box | last 16 KB of the file | info call for the size, then a range request
suffix range `bytes=-N` triggers a cors preflight pixeldrain fails | explicit start-end range only
about 1 in 4 files carry chapters | every "Opening" chapter runs 110 s | few carry an ending
volume past 100% routes through web audio | needs the video loaded with crossorigin, pixeldrain sends cors *
subtitle repo one-pace/one-pace-public-subtitles marks chapters as `chptr` comments | timed to the video, so every variant and resolution | english first, then any language, then Release/Final Subs
no marks in any subtitle, skip intro button only | thriller bark to whole cake island, long ring long land, post-enies lobby
skips.json | `python3 skips.py` rewrites it and the SKIPS line in pace.user.js | rerun after new releases
intros | `node intros.js <name> <file> <start> <end>` adds one opening to the INTROS line in pace.user.js | ffmpeg decodes | clip from an episode with chapters or spans
by ear | analyser in the volume boost graph, sound passes unchanged | wired after a user activation, from a running context | playing stream only, no extra reads

selftest node selftest.js
