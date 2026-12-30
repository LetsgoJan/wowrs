---
name: promo-short
description: How to make promotion material for Prymoris (YouTube Shorts and other videos, their voice-over, thumbnail, title and description), from the first idea to the upload. Use for every request about promotion, a short, a trailer, a video, a voice-over or a thumbnail of the game. Not for work on the game itself.
---

# Making a short about Prymoris

Work through the steps in this order. Steps 1, 2 and 3 each end with something for the user to approve or deliver: wait for it.
Chat in Dutch; the script, the text in the video and the code are in English.

## What counts most
- Flow and expression come before precision. The message of a short is simple: there is something cool in this game, come and try it.
- What is said does not have to be 100% how the game works in detail. Simplifying, exaggerating and leaving out conditions (a chance, an
  exception, which part of a fight) is fine. Do not correct the user's script on such details, and do not make a line longer or flatter for them.
- The limit: what the short shows off must really be in the game (the boss, the trick, the item).
- In a script of the user, correct the English, and do propose improvements: lines that run better when spoken, or that appeal more to viewers.
  Never propose a change because it would be "more true". Show each one next to the user's own line, so they can choose.

## 1. Rough plan and hook
- One promise per short, not one theme. Test: can you sum it up without "and also"? Two themes only when together they are that one promise.
- Propose the hook (the first sentence and the first picture), the main moment and the end. The oddest or strongest picture is there from the
  first second: no logo, no intro. Build on the user's own words and say what you would sharpen.
- Use names the viewer already knows (RuneScape, Pokémon) when they are true. Never claim to be the first or only one without checking.
- Look up in docs/DESIGN.md what the short is about, to find the best moments and to be sure they exist (see What counts most). Give nothing away that players must find out themselves:
  the bones and skeletons (see Patch notes in CLAUDE.md), and The Stopped Hour only as a teaser.
- Aim for 15 to 35 seconds. End with: free, in your browser, no account needed.
- Every video has the same end: EndCard of video/src/shorts/, the title screen with "Log in" and "Play as guest" below each other, and a mouse that clicks on
  "Play as guest" while the voice says that no account is needed (clickAt in endTimes.ts, also for the sound of the click). Leave about a second after the click.
- A question to the viewer only if it is really interesting and people would give different answers. Otherwise leave it out.

## 2. Detailed plan with the script
- The full voice-over text, line by line, short spoken sentences.
- A table: time, voice-over, picture, text on screen. Take numbers from the code where that is easy; they do not have to be exact.
- A list of the shots, and for each one which figures, weapons, places and creatures of the game it needs.

## 3. Voice-over
The user records their own voice (an AI voice was tried and turned down), often with several takes and other wordings in one long recording.
The picture of the recording does not matter. In video/:
1. `node tools/voiceTakes.mjs "<recording>"`: lists every spoken piece with its times and what is said.
2. Choose the best take per line: the right words and numbers first, then the clearest and shortest one. Join half takes when that is better.
   Compare every number and name with the script. Transcribe a doubtful piece again on its own.
3. Write the choice in `out/voice/<short>/cuts.json` and run `node tools/voiceCut.mjs <cuts.json> public/voice/<short>.wav`. It shortens the
   pauses, makes the lines equally loud and prints when each line starts.
4. Run voiceTakes on the result as a check. Tell the user which takes you chose, where they left the script, and what must be recorded again.
   You cannot hear intonation: ask the user to listen to it.
The times of the final voice-over decide the times of the pictures, so do this before animating.

The tools need Whisper in video/.cache/whisper (whisper-cli.exe with its DLLs from the ggml-org/whisper.cpp releases, and small.en.bin, which
is ggml-small.en.bin from ggerganov/whisper.cpp on Hugging Face). If it is gone, ask the user before downloading it again (about 500 MB).

## 4. Pictures: made of the game itself
- Rebuild the scenes in Remotion with the game's own drawing code (packages/client/src) and rules (packages/shared): its players, weapons, shots,
  bosses, scenery, icons and colors. Do not generate new images, and do not ask for screen recordings: they show name labels and
  buttons and cannot be zoomed in on.
- Draw something new only when the game has nothing for it (a title, two diagrams that merge) or when it is too coarse from close by.
- Numbers like damage are about what the game shows. What makes the story clearer or the picture stronger may be invented or exaggerated.
- video/src/shorts/ has what every short can use: draw.ts (texts, light, sparks), fighters.ts (players and shots), arena.ts, EndCard.tsx. Move what a second short needs there.
- The examples: video/src/combatShort/ (duel.ts: a scripted fight; wireFight.ts: a boss) and video/src/hourShort/ (hall.ts: a boss in its arena;
  flight.ts: shots that hang still or fly back; captions.ts: the words of the voice, big, to read along). Each has timing.ts: the times of the voice-over.
- Sounds and music: `node tools/soundtrack.mjs <folder> <out.wav>` mixes the voice with what sound.ts of the short tells, with the sounds of the game. Check with
  voiceTakes that every word is still heard.
- Every short is a composition of 1080x1920 at 60 fps in Root.tsx, drawn only from the time, so every render is the same.
- Zoom in far: figures must be readable on a phone. Fighters above each other, not side by side. Keep the bottom fifth and the right
  edge free of anything important: the buttons of Shorts are there.

## 5. Check and render
- `node tools/stills.mjs <Composition> <seconds> <seconds> ...` puts moments next to each other in out/stills/<Composition>.png (up to about 20 at once). Look at every scene
  and every switch: overlapping text, figures that are hard to see, grey glows, things that fall off the screen. Improve until it is right.
- `npm run typecheck`, then `npx remotion render src/index.ts <Composition> out/<short>.mp4 --concurrency=6 --log=error`, in the background.
- Check the size, the length and that there is sound. Send the video, say that you saw stills but no motion and heard nothing, and what the
  user should look at. Then commit the code (videos and sound stay out of git).

## 6. Thumbnail, title and description
- Thumbnail: a Still of 1080x1920 next to the composition, with the game's figures very large, at most about four words, and everything that counts
  in the middle 4:5. Also look at it at 160 pixels wide.
- Title: one recommendation and two alternatives. The promise of the hook, in the words of the maker ("I ...") where that fits.
- Description: two or three sentences, the address of the game and about three hashtags. Links in Shorts are not clickable, so the address must also be in the video.
- The user uploads it.
