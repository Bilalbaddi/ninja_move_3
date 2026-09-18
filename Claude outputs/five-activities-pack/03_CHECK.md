# Step 3: Build and walk-through

Do not change any code in this step unless a check fails. If one fails, fix only that one thing and say what you changed.

## Commands

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Report pass or fail for each. For failures, give the first 10 error lines.

## Manual walk (for the user; list it back to them as a checklist)

Run `npm run dev` and use Chrome DevTools device mode at 375×812, then a normal desktop window.

1. `/` shows **"The five"**. The capsules read: All 5 · Balance 2 · Reflex 1 · Flexibility 2 · Mobility soon · Posture soon · Strength soon. Filtering animates. Each card opens its activity.
2. Poster → briefing → **Continue** leads to the intro screen: placeholder video, "Reflex · One run" (or the activity's own parameter), the title, and one line under it. The button ring counts down from 10. Touching the screen stops the countdown.
3. **First time:** a glass card asks age, gender and "Does anything hurt?". Answering **Yes** shows the stop screen, where "I tapped that by mistake" returns to the card. Answering **No** continues.
4. The instruction cards swipe and auto-advance. The only number on them is 30.
5. The camera screen appears while the browser asks for permission. Blocking the camera shows the blocked screen; allowing it starts the activity's own calibration.
6. During the round the new HUD shows a ring timer, streak dots, a count chip, and a bonus chip once earned. A pause button is visible.
7. **Pause** freezes the ring. **Resume** continues from the same second. **Read the instructions again** opens the cards, then "Checking your frame", then the same round. **Exit** goes to `/`. **Esc** also toggles pause.
8. Walking out of frame for 5 s pauses the round automatically. Coming back resumes it.
9. At the end, the score card shows the score out of 100, what you did, one tip, Muscle Age, **View Detailed Report** (the existing report) and **Next: <activity>** counting down from 10. Bhangra is last, so it has no Next.
10. Next opens the next activity's poster. After Continue and the intro, the glass card is **skipped**, because age, gender and today's answer are remembered.
11. Standing still for a whole round shows **"No reading taken"** with "Try again", never a score of 0.
12. Other games still look and behave as before. Check `/app/games/cat-stance` and `/app/games/fish-tap-l1`.
