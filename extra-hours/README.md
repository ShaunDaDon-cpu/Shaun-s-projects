# Extra Hours — "In My Town" #6

A ~79-second vertical (1080×1920, 60 fps) animated short in a blocky, R6-style look, with burned-in captions and an original synthesized soundtrack. Built on the same code-only pipeline as `../winter-sleep`.

**Logline:** In my town, you can buy extra hours. Rich kids get thirty-hour days; we get eighteen. Mom sells hers to pay rent — and I finally find out who's been buying them.

## Script (one line per shot · side characters marked)

1. In my town, you can buy extra hours.
2. Rich kids get thirty-hour days.
3. **RICH KID:** "I took a nap. It was still Tuesday."
4. We get eighteen.
5. Our sun sets during lunch.
6. Mom sells her hours to pay rent.
7. **CLERK:** "Four hours? Same as yesterday?"
8. Every hour she sells, she gets a little older.
9. Grey hair at thirty-five.
10. She falls asleep standing up.
11. **MOM:** "I'm fine, baby. Just resting my eyes."
12. Weird thing is, I'm never tired.
13. I do homework at 3 a.m. For fun.
14. So I made a plan.
15. Every dollar I earned, I saved.
16. For one whole year.
17. Enough to buy Mom back a whole week.
18. I marched into the Hour Bank.
19. "Who's been buying my mom's hours?"
20. **CLERK:** "That's private, kid."
21. So I didn't leave.
22. She turned the screen around.
23. Every hour Mom sold since the day I was born...
24. ...went into one account.
25. Mine.
26. That's why I'm never tired.
27. She's been living short days so I could have long ones.
28. So I asked one question.
29. "Can you send them back?"
30. **CLERK:** "All of them? That's eleven years."
31. I said yes.
32. Next morning, Mom woke up before me.
33. **MOM:** "Why do I feel... amazing?"
34. And for the first time in my life... I yawned.

## Files

| Part | File |
|---|---|
| Characters, faces (incl. tired/yawn), aging hair, props | `src/lib.js` |
| Sets: poor street, Rich Hill, Hour Bank exterior/interior, clock tower, kitchen, bedroom, living room | `src/sets.js` |
| Cast, 34 shots, captions, compositing, end card | `src/main.js` |
| Original score + SFX (tick-tock motif → waltz → suspense → swell → sunny reprise) | `tools/score.py` |
| Frame renderer / stills | `tools/render.js`, `tools/stills.js` |

## Rebuild

```bash
npm install
python3 -m http.server 8124 &
node tools/render.js 0 1187 build/seg0.mp4 & node tools/render.js 1187 2374 build/seg1.mp4 &
node tools/render.js 2374 3560 build/seg2.mp4 & node tools/render.js 3560 4746 build/seg3.mp4 & wait
pip install numpy scipy && python3 tools/score.py build/score.wav
printf "file 'seg%d.mp4'\n" 0 1 2 3 > build/list.txt
ffmpeg -f concat -safe 0 -i build/list.txt -i build/score.wav -map 0:v -map 1:a -c:v copy \
  -af "highpass=f=30,loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart extra-hours.mp4
```
