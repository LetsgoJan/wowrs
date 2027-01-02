# "It's Only AI Slop If You Stop": the plan for the pictures

A video of about five minutes, 1920x1080. The text is in script.json. The times are those of the draft voice
(`node tools/draftVoice.mjs src/slopVideo/script.json public/voice/slop-video-draft.wav`); every picture hangs on the id of a line,
so it moves along when the real voice-over is recorded.

## Rules for the pictures
- What you see is what you hear, at that word. One idea per picture.
- "Version 1" is always real: an old drawing, an old map or the old game, from git. Nothing is made uglier than it was.
- Every old version gets the same small label with its date, so the viewer learns to read it: `Version 1 · Dec 12`.
- The running joke and thread: a stamp **AI SLOP** comes down on a first version, and fades away while it gets better.
- When it is about AI in general, the pictures are not from the game, and the letters are Anton. Pirata One is for the game, Permanent Marker for what is written by hand.
- No religious pictures as slop.

## Line by line

| Time | Line | Picture | Made from |
|---|---|---|---|
| 0:00 | hook1 | The old shipwreck. On "look at the part" the two halves on sand: their torn edges light up red, they slide together, and they do not fit | scenery/sea.ts at 85afff5 |
| 0:06 | hook2 | On "a whole boat first" a whole ship is drawn plank by plank. On "break it" it cracks and the halves drift apart | scenery/sea.ts now |
| 0:11 | hook3 | A slider wipes from the old wreck to the new one, on the same beach | both |
| 0:17 | hook4 | The stamp AI SLOP lands on the old wreck; on "stop" the title stands next to it. Hold for a second | new |
| 0:20 | rep1 | The screen fills with AI pictures of the internet: mostly thumbnails that are too much, each with the stamp. One of the twenty is our own first roof | Wikimedia Commons, see below |
| 0:27 | rep2 | All of them drop away except one house: the very first roof, a brown rectangle | townTexture.ts at 3448cd4 |
| 0:32 | rep3 | On "work out what's wrong" a red circle. Every "again" is a real next version of the same roofs, and on "actually good" the town of now | roof pictures of 13f5f71, c192fef, 801bfef and now |
| 0:41 | way1 | A desk from above in the style of the game, with a mug for each of the eight years. Later perhaps a shot of the maker | props.ts |
| 0:46 | way2 | One method, with a check mark behind every line. Then the window grows to a whole class and the check marks cannot keep up | code of the game |
| 0:53 | way3 | One line turns red, a pointer taps it, it is replaced by a good one | new |
| 0:58 | way4 | Nine files scroll by. On "barely look" they shrink away, and people walk over the streets of the town | game now |
| 1:04 | way5 | AI says "Fixed it!" three times and the test still fails. On "dive in" the maker gets angry at his desk and fixes it himself | props.ts |
| 1:15 | town1 | A chat bubble of "somebody on the internet" on black | new |
| 1:19 | town2 | The first town, drawn by the game of that day. On the word "square" everything that is square lights up | game at b062cc0 |
| 1:28 | town3 | The stamp AI SLOP | |
| 1:33 | town4 | A circle grows over the town at the words: the square, the houses, the wall | game at d6f2d32 |
| 1:40 | town5 | The paths and then the gates; the roofs of an hour later fade in | 13f5f71, c192fef |
| 1:44 | town6 | Forest, roads and square are circled in red and repaired | 3f9b263 to 87100c0 |
| 1:52 | town7 | The town of Dec 23, and on "today" the town of now on the same spot | game at version 42 and now |
| 1:58 | town8 | Zoom out from the town to the whole world | town.png |
| 2:02 | work1 | Side by side: BEFORE lays one house piece by piece, NOW goes from a bad house to a good one. Both end as the same house | roofs of 3448cd4 to 801bfef |
| 2:11 | work2 | Twelve months, of which eleven are torn off. On "not actually done" the last one gets more pages | new |
| 2:23 | work3 | The chat of the game: the question of Akra at 17:05 (who said that the name may be shown), the answer at 17:11 | the chat of the game, redrawn |
| 2:30 | work4 | The clock spins from 17:11 to 17:28: "actually I've already added it" | same |
| 2:33 | work5 | "A month of hard work", then every version of the map in a fast time-lapse, with the real commit messages and a counter to 724 next to it | 64 versions of town.png, and 5 sketches |
| 2:41 | work6 | The time-lapse goes on to the map of now; on "more than a hundred" the words CHECK, IMPROVE, 100+ TIMES | same |
| 2:48 | work7 | The bag icon, five versions in a row, with the real times 19:12, 19:14, 19:17, 19:28 and 19:35 | 9ae6aff to 136d29d |
| 2:51 | work8 | The quest log with the ten steps of The Drowned Bell, Dec 13 | quest at 725fbcc |
| 2:56 | work9 | Steps are crossed out and written over, then FUNDAMENTALLY WRONG, and on "threw" the whole log flies off the screen. On "from scratch" an empty one: Forty Paces, Dec 16 | ee09c03 |
| 3:07 | fun1 | Somebody types "make the game fun", and AI raises the fun by 10%. The other idea is the composition SlopBored: a player on his 4,213th crab | new |
| 3:12 | fun2 | The Stopped Hour; then a dragon with almost no health left that still wins; then hits from 12 to 3,200; then "number go up" | hourShort/fight.ts, game now |
| 3:23 | fun3 | Left: both dodge, and the player loses while trying. Right: both stand still, and the player wins | game now |
| 3:31 | fun4 | A dial with "too easy" and "too hard" that swings and never settles | new |
| 3:39 | art1 | His code next to his drawing of a horse. On "this game would look" back to the game, in the light of a painter for a moment | new, game now |
| 3:51 | art2 | On "basic shapes" the first day of the game: balls that fight balls. On "diep.io" that game itself | 98df764; Commons, later a piece of film |
| 4:01 | art3 | The same spot on Nov 21, Dec 9 and now. On "drawn in code" the pirate ship falls apart into its shapes | c4f6beb, 1739fd6, ship.ts |
| 4:09 | art4 | Everything stands still for a moment | |
| 4:13 | jobs1 | The list of commits. On "my own" every "Jan" turns into "AI". Later perhaps with the maker, arms crossed | history.ts |
| 4:20 | jobs2 | One drawing is made slowly by hand, while AI fills a wall next to it | props.ts |
| 4:28 | jobs3 | On "trained on" the pictures turn over: on their backs are drawings. On "here to stay" the wall is back, and the hand still draws | props.ts |
| 4:39 | end1 | The old and the new wreck once more, next to each other | as hook |
| 4:47 | end2 | The title, with "version 1" written in by hand | |
| 4:50 | end3 | Places of the game, with players that walk around what stands there | game now |
| 4:59 | end4 | The end card, with the click on "Play as guest" | shorts/EndCard.tsx |

If the maker is filmed: way1 and jobs1 are the places for it.

## What changed often: found in the commits

| Subject | What happened | Used in |
|---|---|---|
| The map of the town | 64 versions of the image, from 100x100 to 1960x1250 tiles. Of the big map, five sketches are in git before version 43: docs/sketches/map-update.svg at ac347c1, 8e19b51, e65db6c, 2959b0c and 96c143c | town2 to town8, work5, work6 |
| The shipwreck | Built anew on Dec 27, and again the same day | hook1 to hook3 |
| The figures | A ball (Nov 19), a little man (Dec 9), with weapons in hand (Dec 30) | art2, art3 |
| The roofs | Four versions on Dec 12, at 12:49, 13:10, 14:11 and 14:23 | rep3 |
| The bag icon | Five commits in 23 minutes, Dec 25 | work7 |
| The Drowned Bell | Ten steps on Dec 13, a new story on Dec 14, replaced on Dec 16 | work8 |
| The tutorial boss | 600 health and 8 attack, later 6, then 500 health and 5, then 3 | fun4, without numbers: some changes were never committed |
| The grass tufts | Three commits in 14 minutes: fewer, larger, five times larger | spare |
| Woodcutting | Two repairs, because pressing E fast or in a fixed rhythm always worked | spare, good for "fun" |
| Fire spitters | 15, then 9, then 6.3 bullets per second, within 10 minutes | spare, good for "fun" |
| The big map | Put back to the old one and restored two minutes later: an old server was running | spare, a good joke |

## The second version
The whole video is the composition SlopVideo: start.ts (hook1 to way5), town.ts, work.ts and rest.ts (fun1 to end4), with look.ts for what comes back,
props.ts (people that walk, the desk, the drawings) and ship.ts. The times come from times.json, a copy of what draftVoice.mjs writes next to the voice:
copy it again after every new voice. The pictures are in public/slop and the letters in public/fonts, which are not in git.

The AI pictures (ai-*) and the pictures of diep.io (diep-*) are from Wikimedia Commons, where they are marked as public domain. The cats are cut out of
"AI Catverse YouTube March 2025.jpg": never show the name of that channel.

Still to do: ten seconds of film of diep.io, the real voice-over, music and sounds, and the details of every scene.
