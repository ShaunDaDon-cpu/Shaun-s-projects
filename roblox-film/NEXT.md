# Next up (saved for later)

## Main character: Sean (locked in)
- Look is defined once in `roblox-film/src/cast.js` (`SEAN`) and reused in every video.
- Coily black hair, black rectangular glasses with silver hinges, toon face (signature: unimpressed side-eye + grimace), black knit tee,
  white shoes. Outfits (`SEAN_OUTFITS` in cast.js): `sweats` = outfit 1, heather-grey sweatpants + black "SEAN" waistband
  (default); `jeans` = outfit 2, navy washed zip-up jacket half-zipped over a white tee + baggy dark-green washed jeans
  with distressed SEAN prints, rips, S-logo back pockets; `tee` = outfit 3, wrinkled white tee (plain forearms; tattoos: true turns the sleeve tattoos back on) +
  grey sweat shorts over red/navy plaid boxers, dark shoes. Sheets: `sean/sean-outfit-3-tee.png` (`jeans.html?o=tee&n=3`).
  Sheets: `sean/sean-character-sheet.png`, `sean/sean-outfit-2-jeans.png` (render: `roblox-film/jeans.html`).
- Art: `sean/` (character sheet + 3 profile pics).

## Side character: Bob
- Original lovable street guy (not based on any real person): wild white hair, scruffy grey stubble, long patched coat,
  red/yellow striped scarf, coffee cup, bindle over his right shoulder (stick + plaid bag; right arm defaults to holding it), bare feet. Defined in `roblox-film/src/cast.js` (`BOB`). Art: `bob/`.
- Personality: the town's wild-eyed doomsday guy with a cardboard "THE END IS NEAR!" sign (text is `sign` in cast.js,
  change per video). Running gag: everyone ignores him, but his crazy predictions keep coming true.
  Faces: `crazy` (default, mismatched bulging eyes) and `rant` (yelling). Keep jokes about his craziness, not about being homeless.

## Open decisions
- **Leo's new look:** not picked yet. Options are on `leo-looks-black.png` (A Fade, B Afro, C Twists,
  D Curls, E Fade + Gamer, F Afro + Star). All characters now have square heads.
- **The current film (`pay-with-your-hours.mp4`) still has the old Leo and round heads.** It needs one full
  re-render (~30 min) once the look is picked, plus matching profile pics.

## Next two videos
- You have two new "In my town…" ideas to share. Not written down yet; tell me when you're ready.
- Plan for each: a hook in the first 2 seconds, one line per shot, side-character lines marked, and a funny or brutal twist.
  Same pipeline as this film: script, your CapCut voice, sync, render.

## How to pick this back up
Open this repo branch (`claude/cool-carson-60ftfd`) in a new session and say "read roblox-film/NEXT.md".

## Saved idea: "One Block" (blocky voxel style, not Roblox)
- Hook: "In my server, everybody spawns with ONE block."
- Rule: rich kid = gold block ("Built different"), Amara = shiny gem block, kid = TNT (sweating), Sean: "Me?" ... "Dirt."
- Bob lands on a "?" mystery block: "I traded my block for THIS." / "What does it do?" / "Nobody knows. That's the fun part." / licks it: "Tastes like Tuesday."
- Flood hits; gold sinks, gem slides off, TNT fizzles, Sean's one dirt block isn't enough. Bob's block pops into a floating trash-can boat: "Need a ride, kid?"
- Twist: everybody clings to the trash can. Rich kid: "Is that... a TRASH CAN?!" Bob: "It's a YACHT." Sean: "Best block in the server." Bob: "Worth it."
- Optional stinger: water drains, the trash can is stuck on top of the rich kid's gold mansion.
- End card: "What's YOUR block? Comment it". Voxel look test: `voxel-duo.html` -> `covers/sean-bob-voxel.png` (original pixel art, no real game assets).
