mark

tag users, posts, videos, communities and links | colours | notes | per-tag hide, dim or star | tags page | shared tags for flush and hoard
every site | link rules for x | reddit | github | youtube | instagram | hacker news | soundcloud | pinterest

usage
hover a link | tag button beside it | or press t
editor | applied tags on top | every known tag as a pill, sized by use | click toggles
typing filters the pills | enter adds typed tag, existing casing reused | tab picks first pill, prefix matches first | ⌫ removes last | esc closes
note field per entry | shown as ✎ chip and chip tooltip
chips after every tagged link | click opens the editor | hover shows × | × removes that tag
menus and popups never carry chips
youtube | chips under clamped titles | the watch page title and channel header carry their own tags
off-site links tag as plain links | same-site links without a rule never

tags page
mark pill right edge, middle slot | alt+shift+t | or tampermonkey menu `mark` | full-tab overlay
tag cloud sized by use | search narrows it | tab completes the last word to a tag, again cycles, shift+tab back | click tags to filter | several tags = entries carrying all
one tag picked | rename | renaming onto an existing tag merges | colour slider | effect | delete tag
compact rows | type icon, title, chips | url and note on hover | edit | delete
bulk | row checkboxes | shift-click extends | select all shown | add tag | remove tag | delete
undo | one step back for rename, delete and bulk
tag this page | show hidden | export | import
update | checks greasyfork when the page opens, label shows the new version | click opens tampermonkey's install page | reload after

effects
set per tag on the tags page | label | star | dim | hide
default by name | star ★ | dim ignore clickbait promotion sb | hide block
star | yellow edge on the list entry
dim | entry at 35% until hover
hide | entry gone | show hidden brings it back faint
a post inherits effects from its user or community | reddit sub | github repo and owner | x user | soundcloud user

keys
user, community and repo keys lowercase | post and video ids keep case
youtube watch, shorts, youtu.be share one video key | twitter.com folds into x.com
regional pinterest into pinterest.com
m. old. new. mobile. hosts fold on sites with rules only | ports and `#/` routes stay in the key
tracking params dropped | utm_* fbclid gclid si igsh ref_src
tags from one site show on links to it from another | a github repo on hacker news

bridge
other scripts on the page talk to mark through dom events | json string detail
mark:add {<url>: {tags, title?, type?}} | unions tags, never removes | the entry's own title wins
mark:remove {<url>: {tags}} | drops those tags
mark:get {id, prefix} | answered by mark:tags {id, tags: {<url>: [tags]}} | every key starting with prefix
flush uses it | youtube playlists become tags
hoard uses it | instagram collections and own tags

store
tampermonkey storage `mark.store` | utags shape | a utags export imports here
import | newer entry wins whole | removed tags and utags deletions carry over | undo reverts it
meta.colors tag to hue | meta.effects tag to effect | meta.note per entry
entries kept while they carry a tag or a note | open tabs sync on save

couch mirror
tampermonkey menu `mark couch` | couchdb database url, no login, the db open to the tailnet only | empty turns it off
instagram posts as ig:<code> | youtube videos as yt:<id> | field `mark` only, `tags` left to hoard
sent 2 s after a save | only changed docs | failed ones retried on the next save

gotchas
shadow root stays open | vimium and page hotkeys read the focused field through it | closed swallows typed letters
only real clicks and keys count | a page faking them gets nothing | neither do vimium link hints on mark's own buttons | an open tags page stays readable to the page
text links only | avatars and thumbnails skipped | pinterest also takes image links | reddit author links with an avatar count
youtube chapter links of the same video carry no chips
x users tagged from @handle links only
item selectors are each site's markup | a redesign breaks effects there, chips keep working

selftest node selftest.js

github http://github.com/SolRaze/extentions/tree/main/userscript/mark | greasyfork https://greasyfork.org/en/scripts/598296-mark

license mit
