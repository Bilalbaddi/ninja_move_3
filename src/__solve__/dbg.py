p = 'src/components/games/shared/instruction-scene/__tests__/stapu-champion-l2-physical-rules.test.ts'
s = open(p, encoding='utf8', newline='').read()
pairs = [
    # Where the palm gap is worst, and the first sample whose crossing is not in front.
    ("""    const rows: [string, boolean, string][] = [""",
     """    const worstGap = samples.reduce((a, s) => (s.palmGap[1] > a.palmGap[1] ? s : a));
    const notFront = samples.filter((s) => !s.front);
    const rows: [string, boolean, string][] = ["""),
    ("""cross path in front of the standing leg: ${crossing.every((s) => s.front)}`],""",
     """cross path in front of the standing leg: ${crossing.every((s) => s.front)}${notFront.length ? ` (not at ${notFront.slice(0, 6).map((s) => `${s.t} ms #${s.tap?.n} ${s.tap?.box} ${s.phase}`).join(', ')})` : ''}`],"""),
    ("""deepest hand/forearm point ${cm(min(samples.map((s) => s.handPen)))} cm (no penetration, 0.2 tolerance)`],""",
     """deepest hand/forearm point ${cm(min(samples.map((s) => s.handPen)))} cm (no penetration, 0.2 tolerance); widest gap at ${worstGap.t} ms (${worstGap.phase}${worstGap.tap ? ` #${worstGap.tap.n} ${worstGap.tap.box} ${worstGap.tap.distance}` : ''})`],"""),
    # Per miss: how long the engine reads the free foot at floor level (strict) outside home and box.
    ("""      if (machine.inAttempt) { hipMax = Math.max(hipMax, hipTow); wristMax = Math.max(wristMax, wl, wr); gFar = Math.max(gFar, Math.abs(g)); }""",
     """      if (machine.inAttempt) { hipMax = Math.max(hipMax, hipTow); wristMax = Math.max(wristMax, wl, wr); gFar = Math.max(gFar, Math.abs(g)); }
      if (machine.inAttempt && freeDown && !freeHome && !freeInBox) lowMs.set(queue[0], (lowMs.get(queue[0]) ?? 0) + STEP_MS);"""),
    ("""    const closings: string[] = [];""", """    const closings: string[] = [];
    /** Per attempt: ms the engine read the free foot at floor level (strict test) outside home and box. */
    const lowMs = new Map<StapuL2Attempt | undefined, number>();"""),
    ("""+ `${o.ctrl ? `; control: knee wobble ${o.ctrl.kneeWobblePct}%, hip drop ${o.ctrl.hipDropPct}%, trunk lean ${o.ctrl.trunkLeanPct}%` : ''}`);""",
     """+ `${o.ctrl ? `; control: knee wobble ${o.ctrl.kneeWobblePct}%, hip drop ${o.ctrl.hipDropPct}%, trunk lean ${o.ctrl.trunkLeanPct}%` : ''}`
        + `; foot read at floor level outside home and box ${lowMs.get(o.a) ?? 0} ms (a slip at ${300} ms still)`);"""),
]
for a, b in pairs:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b)
open(p, 'w', encoding='utf8', newline='\n').write(s)
print('ok')
