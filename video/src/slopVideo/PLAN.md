# "It's Only AI Slop If You Stop": the plan for the pictures

A video of about five minutes, 1920x1080. The text is in script.json. The times are those of the draft voice
(`node tools/draftVoice.mjs src/slopVideo/script.json public/voice/slop-video-draft.wav`); every picture hangs on the id of a line,
so it moves along when the real voice-over is recorded.

## Rules for the pictures
- What you see is what you hear, at that word. One idea per picture.
- "Version 1" is always real: an old drawing, an old map or the old game, from git. Nothing is made uglier than it was.
- Every old version gets the same small label with its date, so the viewer learns to read it: `Version 1 · Dec 12`.
- The running joke and thread: a stamp **AI SLOP** comes down on a first version, and fades away while it gets better.
- No slop of other people: only our own.

## Line by line

| Time | Line | Picture | Made from |
|---|---|---|---|
| 0:00 | hook1 | The old shipwreck fills the screen. On "where it broke" a fast zoom to the ribs that curl out of the break | scenery/sea.ts at 85afff5 |
| 0:07 | hook2 | On "a whole boat first" a whole ship is drawn plank by plank. On "break it" it cracks and the halves drift apart | scenery/sea.ts now |
| 0:12 | hook3 | A slider wipes from the old wreck to the new one, on the same beach | both |
| 0:17 | hook4 | The stamp AI SLOP lands on the old wreck; on "stop" the title stands next to it. Hold for a second | new |
| 0:20 | rep1 | The screen fills with first versions of our own, faster and faster, each with the stamp | old maps, old roofs, old figures |
| 0:27 | rep2 | All of them drop away except one house: the very first roof, a brown rectangle | townTexture.ts at 3448cd4 |
| 0:33 | rep3 | On "work out what's wrong" a red circle. Every "again" is a real next version of the same roofs, and on "actually good" the town of now | roof pictures of 13f5f71, c192fef, 801bfef and now |
| 0:42 | way1 | An empty code editor, and a line of eight years that fills | new |
| 0:46 | way2 | One method, with a check mark behind every line. Then the window grows to a whole class and the check marks cannot keep up | code of the game |
| 0:54 | way3 | One line turns red, a pointer taps it, it is replaced by a good one | new |
| 0:59 | way4 | Zoom out: hundreds of files scroll by. On "barely look" the editor is minimised, and the game is behind it | file list, game |
| 1:04 | way5 | A character walks into the fog at the edge of the explored map. On "dive in" the editor opens again | world map of Frelyord |
| 1:16 | town1 | A chat bubble of "somebody on the internet" on black | new |
| 1:19 | town2 | The first town builds itself. On the word "square" the square, the walls and all houses light up: everything is a square | town.png at b062cc0 |
| 1:29 | town3 | The stamp AI SLOP | |
| 1:33 | town4 | Three changes at their own words: the square turns round, the houses get shapes, the wall bends | b062cc0 to d6f2d32 |
| 1:41 | town5 | The paths draw themselves to the doors, then the gates open | d6f2d32 to 13f5f71 |
| 1:45 | town6 | Forest edge, roads and square: each is circled in red and then repaired | 3f9b263 to 87100c0 |
| 1:52 | town7 | On "today" the flat map turns into the real town of now, seen from above, with players on the square | game now |
| 1:59 | town8 | Zoom out from the town to the whole world: the map grows through its versions, from 100 tiles wide to 1960 | 10 versions of town.png |
| 2:03 | work1 | Three blocks: plan, build, check. "Build" shrinks to almost nothing, "check" grows | new |
| 2:11 | work2 | Twelve months, of which eleven are torn off. On "not actually done" the last one gets more pages | new |
| 2:23 | work3 | The chat of the game: the question of Akra at 17:05 (who said that the name may be shown), the answer at 17:11 | the chat of the game, redrawn |
| 2:33 | work4 | The clock spins from 17:11 to 17:28: "actually I've already added it" | same |
| 2:36 | work5 | "A month of hard work", then every version of the map in a fast time-lapse, with the real commit messages and a counter to 724 next to it | 64 versions of town.png, and 5 sketches |
| 2:44 | work6 | The time-lapse goes on to the map of now; on "more than a hundred" the words CHECK, IMPROVE, 100+ TIMES | same |
| 2:51 | work7 | The bag icon, five versions in a row, with the real times 19:12, 19:14, 19:17, 19:28 and 19:35 | 9ae6aff to 136d29d |
| 2:54 | work8 | The quest log with the ten steps of The Drowned Bell, Dec 13 | quest at 725fbcc |
| 2:59 | work9 | Steps are crossed out and written over, then FUNDAMENTALLY WRONG, and on "threw" the whole log flies off the screen. On "from scratch" an empty one: Forty Paces, Dec 16 | ee09c03 |
| 3:07 | fun1 | A fight in the game, in full swing | game now |
| 3:12 | fun2 | A boss; then a player that grows stronger. On "number go up" a big number counts up next to a player that hits the same dummy, and nods off | game now |
| 3:23 | fun3 | Split screen: on the left the Wizard wins at once, on the right a player beats him without moving | game now |
| 3:31 | fun4 | A dial with "too easy" and "too hard" that swings and never settles | new |
| 3:39 | art1 | The town on an empty canvas on an easel. The brush is replaced by a keyboard | game now |
| 3:50 | art2 | On "day one" the real first game: a white field and a brown ball with a name | game at dc72e25, Nov 19 |
| 4:01 | art3 | The same spot three times: ball on flat grey (Nov 21), the first real ground (Dec 9), now. On "drawn in code" a creature falls apart into circles and ovals and comes together again | c4f6beb, 1739fd6, now |
| 4:09 | art4 | Everything stands still for a moment | |
| 4:13 | jobs1 | A commit with "Co-Authored-By: Claude". The name of the maker fades, that of Claude stays | git log |
| 4:20 | jobs2 | The town at dusk, with its workers: smith, cook, brewer, miner. Quiet, no jokes here | job NPCs |
| 4:28 | jobs3 | Their lights go out one by one. On "here to stay" one lamp on the square stays on | same |
| 4:39 | end1 | The old and the new wreck once more, next to each other | as hook |
| 4:47 | end2 | The title, with "version 1" written in by hand | |
| 4:50 | end3 | Fast pictures of the game as it is now: bosses, lands, players together | game now |
| 4:59 | end4 | The end card, with the click on "Play as guest" | shorts/EndCard.tsx |

If the maker is filmed: way5, art1, jobs2 and jobs3 are the places for it, because those lines are an opinion and not an example.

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

## The first version
The whole video is the composition SlopVideo: start.ts (hook1 to way5), town.ts, work.ts and rest.ts (fun1 to end4), with look.ts for what comes back.
It is rough on purpose: it shows the plan. The times come from times.json, a copy of what draftVoice.mjs writes next to the voice: copy it again after
every new voice. The pictures are in public/slop, which is not in git: old versions of the game drawn with their own code, the maps and sketches from git,
and boss.mp4, 14 seconds of a recording of the maker (names of other players are in it: ask them, or draw the fight).

Still to do: the real voice-over, music and sounds, and the details of every scene.
