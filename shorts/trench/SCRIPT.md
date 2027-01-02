# WQ02 - What If You Fell Into the Mariana Trench? (owner 12-31 question format, loop, 30.2 s)
Second Short under rules D1-D9. ONE LEVER CHANGED vs WQ01 (D9): topic type SPACE -> OCEAN (same hero, same falling
pattern, same 9 PM NY slot). Closing line alternates (rule 19): WQ01 = binary comment question, WQ02 = share prompt
"Send this to someone who fears the ocean". Topic: BACKLOG WHAT-IF W6. Publish 21:00 America/New_York (02:00 UTC 01-02).

## Facts and sources (2 per fact)
RMG = rmg.co.uk/stories/ocean/challenger-deep-deepest-point-ocean | LS = livescience.com/how-deep-is-the-mariana-trench |
ED = earthdate.org/episodes/the-deepest-deep | UCL = ucl.ac.uk/culture-online/case-studies/2021/apr/how-much-pressure-builds-deepest-point-ocean |
WHOI = whoi.edu/know-your-ocean/ocean-topics/how-the-ocean-works/ocean-zones (twilight zone 200-1,000 m, midnight zone below 1,000 m) |
NOAA-OE = oceanexplorer.noaa.gov "Journey into Midnight: Light and Life Below the Twilight Zone"
- ~200 m: sunlight starts to fade (twilight zone begins) (WHOI twilight zone, NOAA-OE)
- ~1,000 m: no sunlight, pitch black; light only from bioluminescent animals (WHOI midnight zone, NOAA-OE; ED "absolute darkness" at the bottom)
- anglerfish hunt with a glowing lure on the head (WHOI midnight zone, NOAA-OE)
- bottom water near freezing, 1-4 C (RMG "between 1C and 4C", ED "near freezing")
- depth ~10,935 m = "almost eleven kilometers" (RMG, LS; UCL "around 11,000 metres")
- pressure > 1,000 x sea level (RMG, LS, ED "8 tons per square inch, or 1000 times"; UCL 1,086 bar)
- Everest would sit with its peak more than a mile underwater (RMG quote; ED "more than a mile deeper"; LS ~2,100 m deeper)
Family-safe: no harm shown; the hero gets squashed comic-style and pops back.

## Narration (ElevenLabs eleven_v4, Alvin 3IiMCW5qjo1cwfL6MO6Q, 1 take, 509 credits, flow APQO8e7XHMbUPevxCb61; no atempo)
[excited] What if you fell into the Mariana Trench? At two hundred meters, the sunlight starts to die! At one kilometer,
it's pitch black. The only light? Glowing fish! [amused] Like the anglerfish, with a lamp on its head! [excited] Keep
sinking, and the water gets close to freezing! At the bottom, almost eleven kilometers down, the pressure is over a
thousand times stronger than up here! [curious] But the craziest part? Drop Mount Everest in here, and its peak would
still be over a mile underwater! So, (-> loop "What if you fell into the Mariana Trench?")
voicecheck: first word 0.08 s, hook 3.23 w/s +2.3 dB, HOOK OK. 29.3 s voice, 906 frames.

## Shots (studio/src/videos/trench/Film.tsx SHOTS; 20 shots)
T1 sunlit surface close (hook) | T1 flip + dive | T2 light dying | T3 pitch black, lamp on | T3 close | T3 glowing fish spin |
T3 reach | T4 anglerfish looms | T4 shock + flee | T5 trench walls dive | T5 freezing shiver | T6 land, sediment |
T6 walk | T6 squashed | T6 pop | T6 "craziest part" | T7 tiny beside Everest | T7 points up | T7 swims up | T1 loop tail.

## Assets
ambientCG (CC0): Rock064 (trench walls, tinted icy blue), Rock063 (Everest, tinted). Poly Haven (CC0): aerial_sand (trench
floor). Everything else procedural in Blender Cycles (caustic surface, light shafts, marine snow / bioluminescent specks,
our own cartoon anglerfish). Hero = WQ01 kid astronaut + a helmet lamp.
Music: assets/music/youtube-audio-library/ still empty -> tools/score.py + drum build (rule C fallback). SFX synthesized
(bubbles, click, thud, creak, ice) + sfx-kit (CC0) whooshes, rumble, spring.
