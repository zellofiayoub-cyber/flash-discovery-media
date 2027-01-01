# WQ01 - What If You Fell Into Jupiter? (owner 12-31 question format, loop, 32.2 s)
First Short under the owner's 12-31 rules D1-D9: question hook spoken in the first second and on screen from frame 0,
a what-if about the viewer, escalation every ~3 s, biggest reveal ("no ground at all") in the last 5 s, loops into the
question. Our own recurring hero: a kid astronaut (blue suit, yellow bolt badge, bubble helmet) who never holds a pose.
Topic: BACKLOG WHAT-IF W1. Publish 21:00 America/New_York (02:00 UTC).

## Facts and sources (2 per fact)
NASAp = science.nasa.gov/mission/galileo-jupiter-atmospheric-probe | NASA65 = science.nasa.gov/solar-system/sixty-five-amazing-galileo-facts |
NSSDC = nssdc.gsfc.nasa.gov/planetary/text/gal_probe_conf.txt (NASA release, Jan 1996) | MUNI = astro.sci.muni.cz/pub/galileo/first_science_summary.html
(NASA Galileo Probe "quick-look" summary, 1996) | NASAj = science.nasa.gov/jupiter/facts | SP = spaceplace.nasa.gov/jupiter |
JUNO = missionjuno.swri.edu/jupiter/the-interior | SPC = space.com "How can Jupiter have no surface?"
- falling in from far away you'd hit at over 100,000 mph: the Galileo probe entered at about 106,000 mph / 170,600 km/h (NASAp, NASA65, MUNI)
- the top clouds are frozen ammonia ("ammonia ice") (NASAj, JUNO)
- winds about 300+ mph: probe measured ~330 mph below the clouds (MUNI, NSSDC); NASAj up to 335 mph at the equator
- 1995: the probe entered on Dec 7, 1995 (NASAp, MUNI, NSSDC); it returned data for about 58 minutes ("about an hour")
  (NASAp 58 min, MUNI 57.6 min, NSSDC 57 min); the signal ended at ~23 bar, ~152 C, the transmitter failing "evidently
  due to the enormous pressure" (NASAp 22.7 atm, MUNI 23 bar / 152 C) -> "the heat and pressure silenced it"
- deeper, hydrogen becomes a liquid and even a metal (SP, NASAj, JUNO)
- deeper still it is hotter than the surface of the Sun: core ~20,000-24,000 C (JUNO "more than three and a half times
  hotter than the surface of the sun", SP 24,000 C, SPC "three times hotter")
- Jupiter has no solid surface / ground (NASAj, JUNO, SP, SPC)
Family-safe: no body harm shown; the hero gets squashed comic-style and pops back; the probe "goes quiet".

## Narration (ElevenLabs eleven_v4, Alvin 3IiMCW5qjo1cwfL6MO6Q, 1 take, 277 credits, flow z6V20SPBtcFrbFFlWRxB; no atempo)
[excited] What if you fell into Jupiter? You'd hit it at over a hundred thousand miles an hour! You rip through clouds
of frozen ammonia! Then three-hundred-mile-an-hour winds throw you sideways! [amused] In 1995, a NASA probe actually did
this. It lasted about an hour, before the heat and pressure silenced it. [excited] And it gets worse! The air is
squeezed so hard, hydrogen turns into liquid metal! Deeper down, it's hotter than the surface of the Sun! [curious] But
the strangest part? You'd never land. Jupiter has no ground at all! So, really... (-> loop: "What if you fell into Jupiter?")
voicecheck: first word 0.08 s, hook 3.51 w/s +2.8 dB, HOOK OK. 31.76 s.

## Shots (studio/src/videos/jupiter/Film.tsx SHOTS; 20 shots, a new action every 1-1.5 s)
J1 space close (hook) | J1 dive | J7 whole planet | J2 ammonia cloud decks x2 | J3 storm vortex x2 | J2 probe + wave x2 |
J4 deep rust haze (probe glows, dies; sweat; "worse") x3 | J5 liquid-metal sea x2 | J6 core glow x2 | J4 look down + shrug |
J7 pull-out | J1 loop tail.

## Assets
Poly Haven HDRIs (CC0): industrial_sunset_puresky (J2, J3, tinted ochre/rust), belfast_sunset_puresky (J5 reflections,
tinted). Everything else procedural in Blender Cycles (banded Jupiter shader with a red spot, cloud decks, vortex,
metal sea, core glow). The probe is our simplified drawing of Galileo's probe (not a replica).
Music: assets/music/youtube-audio-library/ still empty -> tools/score.py + drum build (rule C fallback). SFX synthesized
+ sfx-kit (CC0) whooshes, spin, spring, splash, bass rumble.
