# Flash Discovery - daily production runbook

The channel owner handed the channel over for 1-2 months: publish one animated Short per day, chosen and
improved from the channel's own numbers. Approval to publish is standing (owner's words, 2026-12-01). English only.

Channel: Flash Discovery, UCHqziRhuPxor-tt8JbGTAyw (@flashddiscovery). YouTube is reached ONLY through the Zapier
connector (YouTubeV4CLIAPI, default connection set). GitHub through Zapier (GitHubCLIAPI) and through this repo.

## OWNER'S RULES 2026-12-31 - DAILY SHORT RESTARTED (this section overrides everything below where they conflict)
Owner's words, summarised: publish every day without stopping; open with questions like the big stickman/Remotion
channels; characters in Remotion that never stop moving, jumping, moving fast; fast camera; places (space etc.) in
Blender with library materials (Poly Haven and others); a gripping topic; change the topic, niche or style freely -
views are what matter; publish at a time that suits the American audience. Higgsfield is dropped (too expensive).
D1. TIME: the Short goes public at 9:00 PM America/New_York. The run starts at about 6:40 PM New York. Upload it
    PRIVATE with status.publishAt = today 21:00 New York time (convert with TZ=America/New_York; EST = 02:00 UTC next
    day, EDT = 01:00 UTC), then read the video back and confirm publishAt. If scheduling is refused, or it is already
    past 20:55, publish it public straight away. One Short per day. vidIQ benchmark 12-28: 00-03 UTC is the best
    window for English Shorts, 14-20 UTC the weakest.
D2. HOOK = A QUESTION, spoken in the first second and on screen from frame 0, answerable only by watching, usually
    "What if you...?", "What happens if...?", "Why can't you...?", "How long could you survive...?". <= 8 words. It
    must be about the VIEWER or something everyone knows, not about a historical person. (Rule "hook <= 6 words that
    already says the strange thing" becomes: the question itself holds the strange thing.)
D3. TOPICS: gripping what-if / survival / body / space / ocean / extreme-machine questions, plus modern inventions.
    History only as one fast supporting fact. Escalate by steps (second 1, minute 1, hour 1, day 7...) so every 3 s
    is worse or stranger than the last, with the biggest reveal in the last 5 s, then loop. Real science only, 2
    sources per fact; when a number is an estimate say "about". Family-safe: no gore, no self-harm, nothing a viewer
    could copy and get hurt by. Starter list in shorts/BACKLOG.md "WHAT-IF".
D4. CHARACTERS: our own 3D cartoon characters (the approved look of the newest episodes), animated in
    Remotion/three.js. They are NEVER still: a new action at least every 1-1.5 s (run, jump, fall, float, slide, get
    blown away, panic, celebrate), whole-body squash and stretch, big faces. Fail the stills/motion check if any
    character holds a pose longer than about 0.5 s. One recurring hero for every episode so viewers learn the channel.
    Never copy another channel's characters.
D5. CAMERA: fast and changing - a cut or a strong move every 1.5-2.5 s, snap zooms on punch words, orbits, follow
    shots, low/high angles. Keep frames 0-20 sharp and readable (rule 19 stays: that was measured).
D6. PLACES: Blender Cycles plates (space, planets, deep sea, storms, cities) with Poly Haven / ambientCG HDRIs,
    textures and models; deep saturated colours. Use NASA public-domain imagery for planets where useful. Keep the
    plate count to what the run can render in time (about 5-7).
D7. VOICE: use ElevenLabs only while credits last (the owner cancelled the plan); otherwise Kokoro. The run never stops
    for lack of credits. Never buy anything.
D8. NO SHARED AFFILIATE PITCH unless the owner sends a product. Do not touch the links on the channel profile.
D9. DECIDE: keep this question format for 10 Shorts (WQ01-WQ10), changing one lever at a time (topic type, first
    frame, pace) and logging it in CHANNEL_ANALYTICS.md. After each 5, compare the 24 h median with the earlier
    1.0-1.4k band. Any Short over 5,000 at 24 h -> make the next 3 in its mould. If the median of 10 is not better,
    change the niche or style (the owner has pre-approved it) and say so in the message to him.
    Context: 12-29 and 12-31 were two realistic AI product Shorts (eBXEveA4VCE: 621 views at ~53 h; KhLvE-OPx-0: 55 at
    ~7 h, published 11:30 UTC) - that style is stopped.

D10. OWNER 2027-01-02 ON WQ02: "you rely only on close-ups, the ocean is almost absent or looks 2D, only a little of it
    shows - very bad". Do not remake old Shorts; apply this from the next one (overrides D4/D5 framing where they conflict):
    a. WIDE SHOTS: >= 40 % of shots show the PLACE, with the hero small (<= 1/4 of the frame height); every new place opens
       with a wide. Closes (hero > 1/2 of the frame) <= 30 % of shots. The hook (frames 0-20) may stay close (rule 19).
    b. REAL DEPTH, NOT A FLAT BACKDROP: render each place as a short Blender image SEQUENCE with a MOVING camera (dolly /
       orbit / descent, ~2-4 s per shot at 40-55 %, 8-12 samples), not one still with a 2D zoom, so parallax is real.
       Match the character-layer camera to the Blender camera for these wides (export its path), or keep the hero small
       and centred so a mismatch cannot show. Compute allows it: WQ02 used ~40 min of the 2 h window.
    c. FULL SCENES: foreground elements that pass the lens (rocks, kelp, coral, debris, bubbles), mid-ground life (fish
       schools, creatures), a detailed floor/walls, volumetric-looking light shafts - never just a gradient + specks.
       Poly Haven / ambientCG models and textures first.
    d. GATE: before the final render, count wides/mediums/closes on the stills sheet and check that each place reads in
       3D at a glance; fail and fix if closes dominate or any place looks like a flat painted backdrop.

## OWNER'S GOAL 2026-12-17: 1,000,000 VIEWS - the LOOP FORMAT (overrides every older rule below where they conflict)
>>> OWNER'S NEW RULES 2026-12-20 (A, B, C - they override everything below where they conflict; applied from EP18)
>>> A. STRUCTURE AFTER THE HOOK (retention curves): most Shorts lose ~1/3 of viewers in one cliff at 4.5-8 s, when the
>>>    video cuts from the opening spectacle to a calm "start of the story" scene (EP14: cut at 4.4 s to an empty pale
>>>    room, character small at the edge, caption "Nineteen twenty-nine", then the name, then a closed-eyes close-up).
>>>    "He Ordered Them to Cut the Only Rope Holding Him Up" had NO cliff (61 % at the end): it stayed on the high platform for ~8 s, its
>>>    flashback showed the rope/hoist, and it came back to the platform. So:
>>>    1. Never open the second scene with a year, a date or a name - put them as a quick caption over the spectacle
>>>       scene, or drop them.
>>>    2. The first 8 s stay in the SAME place as the danger / the strange object, the character's face visible,
>>>       expressive and well lit (no closed eyes, no character at the frame edge, no empty room).
>>>    3. Any flashback keeps the danger object visible in the shot. Around 5 s add a new question / twist ("But that
>>>       wasn't the strange part...") instead of background exposition.
>>>    4. End on the story scene so it loops into frame 0; never end on a logo card.
>>> B. VISUAL STYLE (owner's direct instructions):
>>>    1. Deep, saturated colours and strong contrast between lit areas and shadows (dark rich shadows, bright key,
>>>       big light-to-shadow gradients) - the pale washed-out beige palette is retired. composite.py fitgrade now aims
>>>       at luma ~0.36-0.50, saturation ~0.45-0.58 with an S-curve of 0.48 (EP18); plates: dark ceilings, deep
>>>       wallpaper/rug tints, one strong side key, weak cool fill, EXPO -1.45.
>>>    2. Skin: white / very light (char3d default #fbefe7). Exception for accuracy: a real person with dark skin
>>>       (e.g. Charles Drew) keeps their true tone.
>>>    3. Women read clearly as women: visible rosy cheeks, light makeup (lipstick, a little blush), lashes, and a
>>>       clearly feminine silhouette (bust line, narrower waist, wider hips) - modest, fully clothed, family-friendly,
>>>       never sexualized. char3d.ts (snow/) `female: true, lips:` does this.
>>>    4. Hair: realistic hair, fitted smoothly to the head in proportion, no seams or gaps. The owner's linked Blender
>>>       hair library is NOT reachable from the cloud runs; snow/char3d.ts hairMat() + bean-shaped shells (same shape
>>>       as the head, 3-5 % bigger) with a strand texture + sheen is the stand-in until hair assets are added to the
>>>       repo (put .blend/.glb hair assets in assets/hair/ and a run will switch to them).
>>>    5. Arms and legs one uniform colour, or solid black (char3d default limb #141216, cuffs + elbows too).
>>>    Check the stills against A and B before the render and fix any shot that breaks them.
>>> C. BACKGROUND MUSIC: energetic music under the voice from the very first frame, a light beat at the start that
>>>    builds steadily; NEVER ElevenLabs music. Use YouTube Audio Library tracks the owner downloads into
>>>    assets/music/youtube-audio-library/ (README.md lists title, artist, attribution); pick one not used in the last
>>>    few days; music ~-18 to -22 dB under the voice, ducked under speech; an attribution line goes in the
>>>    description when the licence asks. If the folder has no tracks: the skill's own synthesized score shaped the
>>>    same way (score.py cues light -> big + the drum build in shorts/snow/audio/mix.py) and tell the owner the folder
>>>    still needs tracks.
Owner (12-17): "bold changes, restructure everything if needed - we must reach 1,000,000 views". Standing permission.
>>> MANDATORY RUN CHECKLIST (owner 12-20: "everything learned today must be applied from tomorrow") - a run that skips
>>> a gate does not publish. Details in rules 13-20 below.
>>> [ ] SCRIPT: hook sentence <= 6 words that already says the strange thing; seconds 3-10 ESCALATE (stakes / stranger
>>>     fact), NO "Place, year." sentence, names and dates only after ~10 s inside a fast sentence (rule 20).
>>> [ ] TAGS: [excited]/[amused]/[curious]; no "...", [pause], [serious], [tense], [whispering] in the first 8 s; max ONE
>>>     slow beat in the whole short (rule 18).
>>> [ ] VOICE GATE: `python3 ../../tools/voicecheck.py` in shorts/<slug>/voice prints HOOK OK (>= 2.9 w/s, not quieter)
>>>     before anything is timed to the voice (rule 18).
>>> [ ] FRAME 0 GATE: one close, sharp subject (a face reacting + the strange object) filling the middle, composite zoom
>>>     >= 1.3 on frame 0, no shake/whip/blur in frames 0-20, hook text from frame 0, new closer picture at ~3-4 s, no
>>>     wide establishing plate between 3 and 10 s (rules 19-20). Check frames 0, 15, 100, 250 as stills.
>>> [ ] TOPIC: timely, everyday-object story with a danger spectacle (rule 13); US audience (52 %), family-safe (20 %
>>>     are 13-17).
>>> [ ] ASSETS: every visible surface a real PBR material (Poly Haven / ambientCG), furniture from Poly Haven models,
>>>     HDRI for every window/sky; hand-built only for what moves/burns (rule 17). Preview still per set.
>>> [ ] CLOSING: alternate the binary comment question and an honest share prompt (rule 19).
>>> [ ] AFTER UPLOAD: commit + push to production immediately (rule 16), then comments, then the owner message.
>>> [ ] NUMBERS: log 24 h views + (when the owner pastes it) Studio "stayed to watch" and the retention drop second in
>>>     shorts/CHANNEL_ANALYTICS.md; target stayed-to-watch >= 70 %.
Diagnosis from 13 episodes: every upload stops at the Shorts feed's first test pool (~1.2-1.4k) whatever the topic;
41 % of feed viewers swipe away (59 % viewed), average view ~41 s / 60 % of a 64 s video; like rate 2-4 % = the people
who stay like it. So the brake is the PACKAGE (first second + length), then the topic's reach. From EP14 on:
1. LENGTH 30-40 s. Script 80-105 words (narrator am_michael@1.18 reads ~2.9 words/s). One event per sentence, at most
   ONE date, no lecture. Real-fact jokes stay (one is enough).
2. NO OUTRO, THE SHORT LOOPS: encode with `bash ../../tools/encode_loop.sh` (inside shorts/<slug>/final) - captions +
   the corner mark shorts/brand/watermark.png for the whole video, no shorts/brand/outro.mp4. Write the last line so it
   runs straight into the first line (e.g. last: "...and that's why" -> first: "every ship wears this circle"), and end
   on the same plate/framing as the first shot, so the replay feels seamless.
3. FRAME 0 = THE SPECTACLE: the most extreme moment of the story, already moving, at frame 0 (no set-up, no title
   card, no slow push). First word of narration at <= 0.3 s. Big 2-4 word HOOK TEXT in the top third for the first
   2.5 s (captions.ass extra style 'Hook', Poppins ~150 px, yellow on black outline) - many viewers watch muted.
4. TOPICS FOR REACH: stories anyone gets in one second, with a body / danger / death / disaster / absurd visual
   (someone injects himself, drinks bacteria, rides a rocket sled, boils 1,500 gallons of urine...). The old formula
   (a person in danger or wronged + what came out of it) still fits most of them. Pick from BACKLOG.md "BIG-APPEAL"
   first; obscure 19th-century inventors are now the exception.
5. PACE: 9-13 shots in 35 s (~3 s each), every shot moving (12-08 rule), whips max 1. Production budget 6-9 plates
   (2-3 sets) - fewer sets, more polish on the hook shot.
6. TITLE <= 6 words, curiosity, no names, no dates ("He Drank This To Win A Nobel?"). Thumbnail rule unchanged.
7. COMMENT QUESTION: <= 8 words, on screen in the last 2 s AND as the first comment; keep testing the joke prompts.
8. MEASURE + DECIDE (shorts/CHANNEL_ANALYTICS.md): for every loop-format upload log views at ~24 h, average view %,
   likes. After 3 uploads: median < 2,000 at 24 h -> change the next lever (topic category first, then the visual
   style of the hook) - do not go back to 60 s. Any upload > 10,000 -> make the next 3 in the same mould (a series:
   same hook shape, same kind of story).
9. HONEST GROWTH ONLY: no bought views, bots, view-for-view, misleading thumbnails/titles or re-uploads of other
   channels' work - YouTube punishes it and it would hurt the owner's channel.
10. ASSETS (12-17): Poly Haven (CC0 HDRIs, PBR textures, models). Run `python3 shorts/tools/polyhaven.py check`
   in setup. If OK: light every outdoor plate with a real HDRI sky (PH.hdri_world) and give every hero surface a real
   PBR texture (PH.pbr_material: planks, brick, concrete, rusty metal, sand...), and drop in Poly Haven props/models
   where they beat a procedural box; keep the procedural helper as the fallback (`PH.pbr_material(...) or wood(...)`).
   If BLOCKED: build procedurally as before and mention it once in the owner message.
   12-18 UPDATE - THE LIBRARY WORKS: polyhaven.py now falls back to Poly Haven's GitHub mirror (shorts/tools/phmirror.py,
   org zuujis-cc0, all CC0): ~1,000 HDRIs, ~880 PBR textures, ~520 glTF models. Setup: `python3 shorts/tools/phmirror.py
   index` (~20 s, trees only) then `python3 shorts/tools/polyhaven.py check` -> "OK (GitHub mirror)". Find ids with
   `phmirror.py find <word> [hdri|texture|model]`. In plates.py: PH.hdri_world('<id>') for every outdoor/window sky,
   PH.pbr_material('<id>', scale=..) for hero surfaces (sand, brick, planks, concrete, metal), and
   PH.model('<id>', x, y, z, yaw) for real props (furniture, lamps, tools, vehicles; glTF, real size in metres, also
   loadable in the three.js character layer). Downloads are checked against each repo's MANIFEST sha256 and opened as
   images before use. Test: shorts/plates/ph_mirror_test.png (35 %, 16 samples, 20 s). Keep the procedural helpers as
   the fallback (`PH.pbr_material(...) or wood(...)`). Also load the
   `anthropic-skills:blender-skills` pack (modeling, materials, lighting, props) when building a new set.
10. SOUND v3 (owner 12-17: "the voice sounds robotic, the SFX are dense but don't fit"):
   - VOICE: every episode so far used local Kokoro (ElevenLabs audio can't be downloaded here - its hosts are blocked
     by this environment's network allowlist). As soon as the owner allows api.elevenlabs.io + elevenlabsusercontent.com
     (claude.ai Settings > Capabilities), switch to ElevenLabs (ElevenLabs connector creative_generate_speech, eleven v3,
     a warm storyteller voice from creative_list_voices, audio tags [whispers] [excited] [pause]; one generation per
     episode, never retry-spam credits) and run tools/mkwords.py on its word timings. Test first: if the download is
     still refused, fall back to Kokoro and say so in the owner message.
   - SFX: LESS AND REAL. 4-8 effects per 35 s short, each tied to something SEEN on screen (a door, a machine, a splash)
     plus at most 2 impacts on the twist. NO interface sounds from sfx-kit (pop-*, tone-ding-*, notification-*,
     click-*, writing-*) and no synthetic "crowd"/"gull"/"horn" generators - they are what sounded wrong. No whoosh on
     every cut (max 2). One quiet ambience bed per location. When ElevenLabs downloads work, generate story-specific
     effects with it (e.g. "1929 X-ray machine humming and crackling") instead of the kit.
   - MIX: voice first - music ducked -16 dB under speech, SFX never louder than the voice.
11. VOICE v4 = ELEVENLABS + vidIQ ASSEMBLY (owner 12-18: "continue using vidIQ and ElevenLabs"; tested 12-18, works).
   This sandbox still cannot download from ElevenLabs or vidIQ hosts (403), so the voice never comes back here; vidIQ
   joins it to our picture in the cloud and Zapier uploads vidIQ's MP4 by URL. Steps per episode:
   a. Script as before (tags allowed: [excited] [serious] [tense] [whispering] [pause] [amused] [warmly]).
   b. FULL ElevenLabs connector (mcp__ElevenLabs-98dfb0f4__*): creative_generate_speech, model eleven_v4, voice
      Alvin 3IiMCW5qjo1cwfL6MO6Q, generations_count 1 (~550 credits per 30 s; Starter plan ~30k/month). Poll
      creative_get_flow_run_status until done; its result lists `words` with start/end seconds: drop the [tag]
      entries, write them to shorts/<slug>/voice/words.json ({w, s, e}) and run mkwords.py. Keep the result's
      content_url (signed, valid ~2 days) in SCRIPT.md. Never call it twice for one episode.
   c. Time shots, animation and captions to THOSE words. FRAMES = ceil((last word end + 0.1) * 30): vidIQ stretches
      the picture to the voiceover if the voice is longer (12-18 test: 31.5 s clip played at 97 %), so make the
      picture at least as long as the voice; the on-screen question sits over the last 2 s.
   d. mix.py: render the music + SFX + beds with the voice bus muted (keep it loaded as the level reference), then
      `ffmpeg -af "volume=70dB,loudnorm=I=-20:TP=-2"` -> audio/bed.mp3. encode_loop.sh as usual, then
      `ffmpeg -an -c:v copy video.mp4 silent.mp4`.
   e. Push silent.mp4 + bed.mp3 + thumbnail to media-<slug>; vidiq_compose (format vertical, one video scene,
      keepNativeAudio false, voiceover.audioUrl = the ElevenLabs content_url, music = bed.mp3 with volume 0.9,
      duckTo 0.25, fadeMs 250, captions {"style": "none"}). ~1 vidIQ credit per 4 s (8 for 32 s; plan 150/month
      -> ~18 episodes; check vidiq_balance first). Poll vidiq_job_poll until completed; result.videoUrl
      (assets.vidiq.com, permanent) is the upload file for Zapier upload_video; its preview frames are the QA (the
      file cannot be opened here). Output is 1080x1920 and vidIQ fades the music in/out (a small dip at the loop).
   f. FALLBACK: if ElevenLabs or vidIQ fails or credits run out, Kokoro + the local mix as in EP15 - publish anyway.
12. TOPIC RESEARCH WITH vidIQ (12-18): vidiq_outliers (contentType short, language en, minEngagementRate 0.02, keyword
   = the story type) costs 5 credits - run it about once a week, not daily, and refill BACKLOG.md BIG-APPEAL from it.
   12-18 finding: the biggest breakouts in our lane are 18-38 s and state a strange PRESENT-TENSE fact ("Marie Curie's
   notebooks are STILL radioactive" 605k, 388x; "the Darwin Awards list" 3.6M; Clarence Dally / Edison's X-rays 913k;
   a doctor who treated her own cancer at the South Pole 140k, 5585x). Titles: "He/She did X... then Y". Our 30-35 s
   loop length matches. Already-saturated (skip): Forssmann, Marshall's bacteria drink, Brand's urine, Bohr's medals.
   12-20: Flash Discovery IS connected in vidIQ (YouTube account zellofi@gmail.com; vidIQ login hizounayoub267 - a
   different Google account, that is fine). vidiq_channel_analytics_extended (shorts_stayed_to_watch, 5 credits) also
   needs the vidIQ BROWSER EXTENSION running in the owner's browser signed in to zellofi@gmail.com; without it the call
   returns extension_not_connected (no credits) -> ask the owner to paste Studio's 'Stayed to watch' instead.
13. DECIDE RULE FIRED 12-20 -> TOPIC CATEGORY CHANGED. Loop uploads EP14-16 got 1049 / 792 / 1234 views at 24 h
   (median 1,049 < 2,000) and EP14's retention was only 48 % of 34 s, so the loop package alone does not lift the
   first test pool. From EP17: prefer TIMELY, EVERYDAY-OBJECT stories people are searching for right now (seasonal:
   Christmas lights before 12-25, New Year, winter; objects everyone owns) told with a danger spectacle at frame 0
   (EP17: a candle-lit Christmas tree on fire -> the first electric tree, 1882). Judge EP17-EP19 together; if their
   median is still < 2,000 at 24 h, change the HOOK'S VISUAL STYLE next (rule 8), not the length.
14. VOICE v5 (12-20): elevenlabsusercontent.com downloads WORK from the sandbox now (curl the generation_links
   download_url -> voice/el.mp3, 200 OK). So: ElevenLabs voice (rule 11b, one generation) -> words.json from its word
   timings (drop [tag] entries) -> local mix.py with `M.voice('../voice/voice.wav', chain=False)` (the kit's voice chain
   made the mastered ElevenLabs file harsh) -> encode_loop.sh as before. The vidIQ assembly (rule 11d-e) is only the
   fallback if the download is refused again. Story SFX: ElevenLabs sound effects (creative_generate_in_flow,
   node_type sfx, eleven_text_to_sound_v3, 50 credits each, generations_count 1) for the 1-3 signature sounds.
   ElevenLabs plan is FREE tier (10k credits/month; EP17 used ~690): keep to one voice take + <= 3 SFX per episode.
15. POLY HAVEN via the API (12-20): api.polyhaven.com answers again and serves models AND textures as a .blend +
   textures/ folder. tools/polyhaven.py now appends the .blend's objects in PH.model() and maps textures/<id>_diff /
   _rough / _nor_gl in PH.pbr_material(). Used in EP17: wood_floor, ArmChair_01, sofa_03, grandfather/mantel clocks,
   bookshelf, vase, ceiling lamp, HDRIs winter_sky + snow_field_puresky for the window views.
16. ALWAYS COMMIT (12-20): the 12-19 run published EP16 (k7PE-igchwE) but never committed code, notes or analytics to
   production and left media-vesna behind - commit to production right after the upload succeeds, before the
   comments and the owner message.
17. REAL ASSETS FIRST, EVERY SURFACE (owner 12-20: "apply it", + "add any other free realistic library"). From EP18
   nothing the camera sees is a procedural box/noise material when a real CC0 asset exists:
   - FURNITURE / PROPS / DECOR: Poly Haven models first (`phmirror.py find <word> model`, PH.model). Build by hand
     ONLY what must move, burn, break, glow or be held by a character (those live in the three.js layer), or what
     no library has (check both libraries before building).
   - SURFACES: every visible wall, floor, ceiling, rug, fireplace, worktop, fabric and metal gets a real PBR material:
     Poly Haven textures (PH.pbr_material) or ambientCG (ACG.pbr_material, tools/ambientcg.py: wallpaper/paper, plaster,
     bricks, marble, tiles, carpet, fabric, leather, wood, metal; 2,000+ materials). Keep the procedural helper only as
     the fallback: `ACG.pbr_material('Bricks105', 1.0) or tiles(...)`. ambientCG's wallpapers are plain paper
     (no printed pattern): for patterned period paper multiply its colour map with the stripes()/damask pattern, or
     use `tint=` to colour it to the set's 60-30-10 palette.
   - SKIES / WINDOWS / LIGHT: a Poly Haven HDRI for every set with a window or sky (PH.hdri_world).
   - SETUP CHECK: `python3 shorts/tools/polyhaven.py check` and `python3 shorts/tools/ambientcg.py check` (both OK on
     12-20). Find ids: `python3 shorts/tools/ambientcg.py find <word> [Material|HDRI|3DModel]`.
   - STILL CHECK before the final plates: one preview per set - floor, walls, rug and furniture must read as real at
     a glance, only the characters (and the story's moving props) look drawn. List every asset id in SCRIPT.md.
   - LIBRARIES CHECKED 12-20 (licences read on their own pages): Poly Haven = CC0 (textures, HDRIs, models; API +
     GitHub mirror). ambientCG = CC0 1.0, no credit needed, commercial OK (docs.ambientcg.com/license; API reachable).
     NOT for this pipeline: ShareTextures (its licence forbids automated downloads), Kenney / Quaternius (low-poly,
     not realistic), Sketchfab / BlendSwap / Smithsonian 3D (licence differs per model or host blocked - only by hand,
     checking each model's own CC0 tag, if a story needs one specific real object).
   - Test: shorts/plates/acg_test_parlor.jpg (EP17 parlor, left procedural, right ambientCG wallpaper + carpet +
     marble) and shorts/plates/acg_maps.jpg (what the materials look like).
18. FAST, LIVELY VOICE FROM THE FIRST WORD (owner 12-20 on EP17: "starts tired and slow, only lively in the middle").
   Measured on EP17 (tools/voicecheck.py): the first sentence ran 1.8 words/s and 1.4 dB quieter than the rest, the
   middle ([excited]/[amused] lines) 3.3-3.4 w/s. Cause = OUR SCRIPT TAGS, not the voice: [tense] on the hook,
   an ellipsis after "candles..." (held 1.1 s), [pause] and [serious] in the first 8 s, and a slow date sentence
   ("Then, in 1882, ...") at 1.9 w/s. ElevenLabs v4 has no speed setting - pace comes from tags and punctuation. So:
   - HOOK (first ~5 s): tag [excited] (or [excited] [fast]), short punchy sentences, NO "...", NO [pause], NO
     [serious]/[tense]/[whispering] before 8 s. Target >= 2.9 words/s and as loud as the rest.
   - WHOLE SCRIPT: [excited] / [amused] / [curious] carry it; at most ONE slow beat ([pause] or "...") in the whole
     short, placed on the twist, never in the first 8 s or on the loop line. Dates and names go in the middle of a
     fast sentence, not as their own slow clause.
   - CHECK after the ElevenLabs take, before anything is timed to it: `python3 ../../tools/voicecheck.py` inside
     shorts/<slug>/voice must print HOOK OK. If it fails, do NOT pay for random retakes: fix the tags/text once and
     regenerate (one retake max), or speed the opening up with ffmpeg `atempo` (<= 1.15, pitch kept) and re-time
     words.json by the same factor.
19. THE FIRST SECOND IS THE BRAKE (YouTube Studio AI analysis, pasted by the owner 12-20): EP16 kept 77.7 % to the end
   but only 46.3 % stayed past the first second (channel average 61.9 %); target STAYED TO WATCH >= 70 %. So frame 0
   must win the swipe decision on its own, with the sound off:
   - ONE big, close, readable subject filling the middle of the frame (a face in shock, the object on fire, the
     machine at full speed) - no wide room shot, no small subject, nothing to "find". Composite zoom on frame 0 >= 1.3.
   - Something already happening in the first 10 frames (fire flaring, a screen glowing, a mark sinking) - but the
     SUBJECT itself stays SHARP and readable: no camera shake (KICKS), whip, zoom blur or speed blur on frames 0-20.
     Measured 12-20 (stayed to watch, first 4 h): close sharp face/object openings 58-64 % (EP13, EP14, EP17), the
     speed/fall openings with shake and blur 46-48 % (EP15, EP16). A face reacting + the strange object together is best.
   - Hook text on screen from frame 0, 2-4 huge words, a question or a shocking number.
   - First narrated words fast and loud (rule 18 / voicecheck.py), the first sentence <= 6 words and it already says
     the strange thing ("They lit Christmas trees with FIRE.") - no scene-setting.
   - SHARE PROMPT: shares are 0.47 %. Every 2nd episode the closing on-screen line / question comment is a share
     prompt that fits the story honestly ("Send this to someone who still uses real candles"), alternating with the
     binary comment question; log which one ran in the loop-format log.
   - MEASURE: the Data/Analytics API through Zapier does not give "stayed to watch". Ask the owner once a week to paste
     Studio's per-Short "Stayed to watch" (or connect the channel in vidIQ: vidiq_channel_analytics_extended
     shorts_stayed_to_watch), and log it next to the 24 h views.
20. NO SCENE-SETTING AFTER THE HOOK (Studio retention 12-20): the biggest drop of every Short came at 4-10 s, exactly on
   the "Place, year." line ("Germany, nineteen twenty-nine." / "New Mexico, nineteen fifty-four." / "England, the
   eighteen-sixties."). So:
   - Seconds 3-10 ESCALATE the hook instead of explaining it: the stakes, the shock or the next strange fact ("...and
     his boss had said NO." / "Every year, the papers ran the same story."), with a NEW picture at ~3-4 s (a cut to a
     closer or stranger image, not a wide establishing shot).
   - NO standalone "Place, year." sentence anywhere. The year and place, if needed at all, ride inside a fast action
     sentence after ~10 s ("...so in 1882 Edison's partner wired eighty bulbs"), or live only in the description.
   - Names come after the viewer already cares (after ~10 s), never as the 2nd sentence.
   - No wide establishing plate between 3 and 10 s; wides come later (Energy v3 still wants 30-40 % wides overall).
   - Check: in SCRIPT.md, mark the words between 3 s and 10 s and ask "is this new, stranger or higher stakes than the
     hook?" - if it is context, cut or move it.
The older rules below still apply for look, sound, facts, sources and safety (bright, faces lit, Blender plates,
3D cartoon cast, real-instrument score, recorded SFX, Real/Disputed/Made-up description, 2 sources per fact).
The 55-65 s length, the 3.3 s outro (12-03 BRANDING rule) and "narration 150-185 words" are RETIRED.

## 0. Set up (fresh session)
1. add_repo zellofiayoub-cyber/flash-discovery-media (push), clone, `git checkout production`.
2. `cp -r studio ~/studio && cd ~/studio && npm i --no-audit --no-fund` (versions are pinned in package.json).
3. Voice: `pip install --break-system-packages kokoro-onnx soundfile`; download
   https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx and voices-v1.0.bin
   into ~/tts/. Voice `am_michael`, speed 1.18 (ElevenLabs files can't be downloaded here yet - see the 12-13b rules).
   Audio kit (12-13b): `apt-get update -qq && apt-get install -y -qq fluidsynth fluid-soundfont-gm sox`,
   `pip install --break-system-packages pretty_midi pedalboard`, `git clone -q --depth 1 https://github.com/wyzowl/sfx-kit ~/assets/sfx-kit`.
4. Load the `cartoon-3d-short` skill and follow it (Look v2, but with the OWNER'S LOOK RULES below, which win). Our
   working code is studio/src/videos/otis/ (EP08, newest Blender-plate episode; moving props like a hoist platform, ropes and a spring live in the character layer) and studio/src/videos/cochrane/ (EP07, first Blender-plate episode: plates.py + character layer Film.tsx +
   final/composite.py) and studio/src/videos/drew/ (newest: dialogue episode, char3d shoulder/elbow fix, props5, street cull; older: matzeliger, patterson) (char3d.ts, props.ts, props2.ts, world.ts, story.ts, Film.tsx, postfx.ts, lib.ts). Copy it to studio/src/videos/<slug>/ and change the
   world/story/cast; keep the post chain and the manual postprocessing EffectComposer (R3F EffectComposer renders black here).

## Owner's rules (2026-12-03 feedback) - these override the skill's darker Look v2 defaults
- BRIGHT AND COLOURFUL, never gloomy or "old": mostly daylight / bright interiors, saturated clean colours, no sepia,
  no smog/dusk/night sets except one short beat when the story needs it, then back to bright. Light vignette only
  (template Film.tsx: brightness +0.04, saturation +0.16, vignette 0.32). Check the stills sheet: mean luma >= 0.5,
  no shot where the main subject sits in shadow.
- Faces always bright and key-lit (a fill light on every face, no backlit or orange-dusk faces). Real people keep
  their real skin tone; extras and crowds use a varied mix of tones.
- THUMBNAIL = a curious picture, not big titles: one strange, bright, story-specific object or moment that makes people
  ask "what is that?" (e.g. a man grinning with his hands in a bowl of red fuel; a bone full of metal balls), red
  circle + arrow on it, at most a 2-3 word tag. Script: shorts/brand/curiosity_thumb.py <frame> cx cy r "TAG" out.jpg
  (use a frame from the clean render seq). Plan that shot in the storyboard on purpose.
- BRANDING at the end of every video: after the comment question, the 3.3 s branded outro shorts/brand/outro.mp4
  (bolt logo, FLASH DISCOVERY, "A true story every day", voice "This was Flash Discovery. See you tomorrow.").
  encode.sh appends it and writes video.mp4 = the upload file. The curiosity thumbnail carries a small bolt +
  FLASH DISCOVERY mark too. Keep the same look, voice and sign-off every episode so viewers learn the channel.

## Owner's rules (2026-12-05 feedback) - visual and sound "wow", dialogue
- VISUAL WOW, NOT PLAIN BOXES: every prop the camera lingers on is crafted - bevels, trims, mouldings, turned/lathe
  parts, two-tone materials, texture (grain, wear, pattern), small details (knobs, screws, labels). A table is never
  a box on four sticks: use props4.ts `fineTable()` as the standard (bevelled top + edge band, apron, turned legs with
  collars, drawer + brass pull, grain). Build new hero props to the same level.
- NO FLICKER: thin bars (window mullions, rails, wires, poles) got ink lines that popped on and off. Film.tsx
  `thinNoInk()` now drops the outline on long thin set meshes; keep it, and check two consecutive frames of any shot
  with windows/railings for shimmer before the render.
- ARMS LOOK ATTACHED AND REAL: char3d.ts now has shoulder caps joining sleeve to torso, thicker sleeves, cuffs and
  skin-coloured mitten hands with a thumb (no floating ink-dot hands, no gap at the shoulder). Copy char3d.ts from
  studio/src/videos/matzeliger/ (or newer) - never from older episodes.
- SOUND WOW: layered foley for every on-screen action (steps, paper, coins, machines, doors), a whoosh on every cut,
  a stinger/hit on each punchline, a riser into the reveal, room tone under every interior; music +3 dB, ducked.
- DIALOGUE FORMAT (default from EP06): the narrator (am_michael@1.18, the channel voice) sets the situation in 1-3
  short lines, then the story moves forward through the characters SPEAKING on screen in their own voices, with the
  narrator only bridging time jumps and asking the closing question. Aim for ~60 % character lines. Dialogue must
  stay true: real quotes where they exist (say so in SCRIPT.md), otherwise lines that only restate sourced facts in
  the character's mouth (no invented events, no invented opinions on real people); mark them "dramatised" in
  YOUTUBE.md. Tools: SCRIPT.md sections `## Cast voices` (NAME=voice@speed) + `## Dialogue` (NAME: text), then
  `python3 ../../tools/dialogue_tts.py ../SCRIPT.md` and `python3 ../../tools/mkwords.py ~/studio/src/videos/<slug>`
  (inside shorts/<slug>/voice/). In story.ts pose the speaker with `talk: talkAt("NAME", f)` (mouth syncs to the
  voice) and frame the speaker in a medium close-up, face lit, mouth clearly visible and in the UPPER half of
  the frame (eyes ~30-38 % from the top: aim the camera at the chest) so the captions never cover the mouth; cut on
  turn changes.
  Distinct voices per character (Kokoro English: am_*/af_* US, bm_*/bf_* UK; e.g. am_adam, am_onyx, am_echo,
  af_bella, af_sarah, bm_george, bf_emma). Working example: shorts/dialogtest + studio/src/videos/dialogtest.

## Owner's rules (2026-12-07, approved after the plate test shorts/plates/plate_test.mp4) - REAL SETS FROM BLENDER
From EP07 on every episode is made this way (it overrides the three.js sets of the older episodes):
- ENVIRONMENT = Blender Cycles background plates. `pip install --break-system-packages bpy` (Blender as a Python
  module, CPU Cycles works headless). One plate per camera angle, rendered ONCE (1080x1920, 96 samples + denoise,
  ~10 min each): realistic procedural materials (tiles, wood grain, plaster bump, real glass with refraction, metal),
  window/area lights, AgX "Punchy", exposure about -0.45. Template: shorts/plates/lab_plate.py (three.js coordinates,
  converted with T(x,y,z) = (x,-z,y); camera dict CAM = pos/look/vertical fov). Keep it BRIGHT and colourful.
  Photo/texture sites (Poly Haven, Wikimedia) are blocked from the sandbox: build everything procedurally.
- CHARACTERS = our 3D cartoon characters (drew/char3d.ts), rendered alone on a transparent background in a Remotion
  composition like studio/src/videos/platetest/Film.tsx: the SAME camera as the plate, holdout meshes
  (MeshBasicMaterial colorWrite:false, renderOrder -1) for every plate object in front of a character (bench, bottles,
  desks), a ShadowMaterial floor for contact shadows, lights matched to the plate (key from the plate's window side,
  fill from the camera side, hemisphere), NeutralToneMapping. Render `--sequence --image-format=png`.
- COMPOSITE with ffmpeg: overlay the PNG sequence on the plate, upscale to 2160x3840, gentle zoompan push (<= 5 % per
  shot, the whole picture moves together - no shimmer), out at 1440x2560; then captions, mix, outro as before.
- SHOTS: fewer and longer (3-5 locations, 2-4 plates per location, shots 3-6 s). Cut between plates instead of
  moving the camera through the set. Medium close-ups for the speaking characters still keep the mouth in the upper
  half. No ink outlines on the environment.
- Planning cost: ~10 min per plate + a fast character pass (290 frames rendered in ~4 min), so 10-14 plates fit the
  daily run.

## Owner's rules (2026-12-08 feedback, after EP08) - CAMERA MOTION, MORE ANGLES, RICHER COLOUR
Static plates made the Blender episodes feel still ("no camera movement, no change of angle" -> boredom, lower views
and watch time). From EP08 v2 on:
- OVERSCAN: plates.py renders every plate with OS = 1.25 x the base field (CAMS fov) on a 1440x2560 canvas, 24 samples
  + denoise; the character layer (Film.tsx, composition 1440x2560) uses the same OS fov (plates.ts exports OS).
- CAMERA MOVES in final/composite.py (template shorts/otis/final/composite.py): one MOVES row per shot
  (zoom z0->z1, pan x, tilt y, roll), SNAPS (snap zooms on punch words), KICKS (impact shakes), WHIPS (whip pans with
  directional motion blur on time/place jumps). EVERY shot moves: push-ins 10-35 %, pans/tilts, pull-back reveals;
  never a locked frame. Zoom stays <= 1.42 (sharpness).
- MORE ANGLES: >= 3 camera angles per location (wide, low angle, reverse/reaction, over-the-shoulder, inserts), no
  plate used more than ~3 times in a row of the story, ~2-2.3 s per shot (EP08 v2: 30 shots in 62 s). Punch-in cuts
  (same plate, tighter MOVES) count as a new shot size. A reaction angle (crowd faces) for every big moment.
- POSES ARE WORLD STATE: Film.tsx poses by location + absolute frame (never by shot or camera), yaws toward a fixed
  reference camera of the location, so any angle can be cut in anywhere.
- COLOUR: no white/cream rooms - every set gets a colour (warm brick, butter-yellow iron, blue sky glass, teal walls),
  plus the grade in composite.py (saturation x1.32, gentle S-curve, warm highlights). Check: mean saturation of the
  final frames >= 0.38 (EP08 v1 was 0.28) and mean luma >= 0.5.

## Owner's rules (2026-12-13, viewer critique of EP09 passed on by the owner: "apply it from the next videos")
The viewer liked the story and hook; the look read as "simple plastic", the motion as stiff, the whips as tiring and
the sound as "voice + music only" (EP09 HAD beeps, thunder, a phone ring, metronome ticks and a cinema murmur - they
were simply too quiet to hear on a phone). From EP10 on:
- COLOUR 60-30-10, STILL BRIGHT: ~60 % of the frame calm (light walls in soft desaturated tints: pale blue-grey,
  sage, warm sand - bright, never grey/gloomy), ~30 % mid colours (furniture, clothes), ~10 % strong accents that
  carry the story (the orange cord, a red sign, the hero prop). Saturation lives in the accents, not the walls.
  composite.py grade: SAT ~1.15, VIB ~0.6 (EP09 used 1.35 / 1.3 = overcooked on walls). Check: mean luma >= 0.5,
  mean saturation 0.32-0.45 per still (EP09 had 0.65-0.81 shots = too much); the 12-08 >= 0.38 target is replaced by
  this range.
- LIGHT WITH DIRECTION: in plates.py one soft area key from the side (45-70 deg off the lens, ~3:1 key:fill) so walls
  and props get gradients and soft shadows; the character layer keeps its face fill (faces stay lit). The ONE dark
  beat a story needs (blackout, night) is really dark for 2-4 s: luma ~0.2-0.3, cool moonlight from the window +
  lightning flashes (frame-level flash in composite.py), faces still readable by the moon/fill - then back to bright.
- MATERIALS: no flat constant roughness. In plates.py's material helper: Noise Texture -> ColorRamp -> Roughness
  (0.4-0.8), a faint noise/grime colour variation on walls/wood/metal, a Bevel shader node (radius ~0.01-0.02) into
  the normal of every box-ish mesh so edges catch light, and an Ambient Occlusion node darkening corners and contact
  points (Cycles AO multiply ~0.85). Characters: subtle roughness variation on skin/clothes in char3d.ts materials.
- MOTION (characters are animated in Film.tsx/char3d.ts, not in Blender - the same principles in code): every pose
  change eases (sstep / ease-in-out, never a raw linear lerp from one frame to the next); overlapping action - torso
  starts, head follows 2-3 frames later, hands 4-6 frames later, hat/hair last with a small settle; idle life on
  every visible character: breathing (chest/torso scale ~1.5 % at ~0.25 Hz, per-character phase), small head drift,
  weight shifts, blinks every 3-4 s (blinkAt already exists), listeners react (nod, glance) while others talk.
- TRANSITIONS: at most 1-2 whip pans per episode (only for a big time/place jump). Prefer MATCH CUTS: plan at
  least two in the storyboard (cord -> cord, clock -> metronome, a shape or motion that continues across the cut),
  plus hard cuts on action. The camera keeps moving inside shots (12-08 rule stays).
- CAMERA: low angles for big machines and buildings, high angles for small/vulnerable moments, and shallow depth of
  field: render plates with Cycles DOF (f-stop ~2.8-4, focus on the subject's distance) so backgrounds soften
  behind the sharp character layer; inserts get stronger DOF.
- SOUND, HEARD ON A PHONE: every scene's signature sound must be audible: hospital monitor beeps, power-down + thunder,
  old phone ring, metronome tick, cinema murmur etc. In mix.py: SFX bed at about -3 dB (not -6) and spot effects
  (one-shots) placed in the gaps between lines at full level; music ducks -12 to -15 dB under speech (duck depth
  0.75-0.82, not 0.55) and swells back up in pauses and on reveals. Before encoding, listen-check by measuring: in
  every gap > 0.4 s the SFX/music must reach within ~6 dB of the voice level.

## Owner's rules (2026-12-13b, after comparing with @segmentzero + "voices have no emotion, SFX weak, no real music")
Segment Zero (same tools: Claude + three.js + Remotion) gets a median ~314k views per Short (top 6.4M); we get 0.4-1.4k
with a HIGHER like rate (3-4.6 % vs their 1.6-2.7 %) - viewers who see us like it, the feed just doesn't push it. What
they do differently and we now copy:
- STORY = A MYSTERY ABOUT A THING. Keep our formula (a person in danger/wronged + an invention/discovery), but frame
  every episode as a visual puzzle about an object, solved at the end: "Why was this boy's heart plugged into the
  wall?", "Why did a dishwasher start with chipped china?". The hook shows the strange object/situation in the first
  second and asks the question; the person enters as the answer. Their weakest videos are person-bios; their biggest
  (Bohr's Nobel medals dissolved in a jar, 6.4M) is a science story told as an object mystery. Prefer stories with a
  striking physical object or machine; topics with big Shorts audiences (engineering, war-time science, trains,
  aviation, survival) are welcome as long as the invention-from-danger angle holds.
- TITLES = A QUESTION, 5-8 words, about that object: "Why ...?" / "How did ...?" - no dramatic statement titles.
  The thumbnail shows that object (curiosity thumb rule stays).
- FEWER, LONGER SHOTS: one continuous camera move per shot with a focus pull (plate DOF + a small rack in the move),
  ~10-16 shots per minute instead of 30+, whips max 1-2 (overrides the 12-08 "~2 s per shot" rule). Still never a
  locked frame.
- DESCRIPTION TRANSPARENCY: start with "Real:", then "Disputed:", then "Made up:" (faces, dialogue, sets), then
  Sources. Pin a SOURCES comment (short list of sources) as the first comment and put the comment question in the
  description's last line and in a second comment.
- SOUND (owner: no emotion in the voices, weak SFX, no real music):
  * VOICE - target: ElevenLabs (eleven_v4, voice "Alvin - Natural, Warm" 3IiMCW5qjo1cwfL6MO6Q, audio tags like
    [serious] [whispering] [excited] [pause]; ~0.5 credit/char, ~500 credits per episode; the result includes word
    timings). BLOCKED until the owner allows the download (elevenlabsusercontent.com in claude.ai Settings >
    Capabilities, or approves the Zapier relay action code_action_githubcliapi__commit_binary_from_url). The plain
    Zapier GitHub create_file relay CORRUPTS binaries - never use it for audio. Until then: Kokoro + DELIVERY TAGS in
    SCRIPT.md (tools/dialogue_tts.py: [whisper] [serious] [sad] [excited] [shout] [tense] [happy] [fast] [slow]
    [pause] [beat]) - tag at least every 2nd sentence so the read rises and falls: whisper the dread, [pause] before
    reveals, [excited] on the invention, [serious] on the stakes.
  * MUSIC - real instruments: tools/score.py (General MIDI orchestra via FluidSynth + FluidR3_GM, mood cues
    tension / dark / curious / comedy / sad / hope / wonder / triumph, orchestral hits on punchlines). Mood changes
    on story turns, never one loop for the whole film. No synthesized pad scores any more.
  * SFX - recorded CC0 library ~/assets/sfx-kit (320 sounds: cinematic hits, real thunder, classic phone ring, clocks,
    risers, whooshes, coins, paper, locks...; audiokit.find('word') lists ids). EVERY on-screen action and every
    story beat gets one (placed by its sync point), plus a quiet ambience bed per location. Synth only for what the
    kit lacks (dog bark, heartbeat, monitor beep).
  * MIX - tools/audiokit.py Mix: voice chain (HPF, de-mud, presence, compression, short room), music ducked -13 dB
    under speech and swelling back in gaps, final glue + limiter; its report must show no quiet gaps.
    Template: shorts/bakken/audio/mix_v2.py (EP09 remixed as a demo: final/EP09 sound v2 demo.mp4).

## 1. Review the numbers (every run, before choosing the story)
- Zapier YouTube get_report video_top for the last 30 days (metrics views, averageViewDuration, averageViewPercentage,
  likes, comments, shares, subscribersGained; sort_by "-views") and video_traffic_source_type.
- Update shorts/CHANNEL_ANALYTICS.md: table row per video + what changed + the rule you take into today's script.
- Reply to new comments when there is something real to say (no spam, no self-promotion).

## 2. Choose the story
- From shorts/BACKLOG.md (or a better find): a PERSON in danger or wronged + an invention/discovery that came of it.
  Prefer stories rarely told on Shorts. Search to check they are not over-covered. Never repeat a done story.
- Research with 2+ sources per fact; jokes are real facts. Write shorts/<slug>/SCRIPT.md (facts + sources + narration).
- Narration 80-105 words (30-40 s at speed 1.18, 12-17 LOOP FORMAT). Spectacle at frame 0, hook text, last line loops into the first.

## 3. Produce
- Voice: shorts/morgan/voice/tts.py + align.py (sentence-level TTS, word times snapped to energy minima) -> words.json,
  then mkwords.py -> studio/src/videos/<slug>/words.ts.
- Shots anchored to word indices (story.ts pattern). Check 1 still per shot (scripts/stills.mjs, scale 0.5) and FIX
  framing before rendering: characters are ~1.6 m tall, faces at ~1.35 m; characters belong to a set group (reparent
  shared ones into the active set); nothing within 1 m of a lens unless it is the subject.
- Sound: shorts/bakken/audio/mix_v2.py pattern (tools/score.py real-instrument score + tools/audiokit.py recorded SFX,
  beds, voice chain, -13 dB ducking) - see the 12-13b rules. The old synth mix.py pattern is retired.
- Render: `npx remotion bundle src/index.ts --out-dir .rbundle`, then two parallel `scripts/render_chunks.sh` halves
  (resumable, ~25 frames/min total at 1080x1920). Background jobs die after 2 h: check and restart missing chunks.
- Encode + captions + outro + QA: shorts/patterson/final/encode.sh (appends shorts/brand/outro.mp4 -> video.mp4),
  captions.py; thumbnail with shorts/brand/curiosity_thumb.py (not thumb.py).

## 4. Publish
- Push ONLY the media to a throwaway orphan branch `media-<slug>` (video.mp4 with the outro, < 100 MB, curiosity thumbnail.jpg), then Zapier
  YouTube upload_video with raw.githubusercontent.com URLs: public, category 27, made_for_kids false, tags, en.
- Post the comment-question as the first comment (commentThreads insert via the mutating API request).
- After YouTube reports uploadStatus "uploaded", delete the remote media branch (`git push origin --delete media-<slug>`).
- Commit code + SCRIPT.md + YOUTUBE.md + analytics to `production`.

## 5. Report
- Send the owner (Arabic) the video link, title, one line on what the numbers said and what you changed.

## Notes from runs
- 2026-12-02 (EP02 Alice Ball): shorts/ball/shots.py prints shot frame ranges (mid-shot still frames, audio/shots.txt).
  Render at 1080x1920 with two scripts/rc_ball.sh-style halves took ~55 min for 1836 frames. Orbit cameras must be
  centred on the character's actual spot (a 0.4 m offset turned medium close-ups into faces filling the frame).
  In the narrow vertical frame, long props (forearm, vessel) must run along the lens axis, not across it.
- 2026-12-03 (EP03 Clair Patterson): never post two Shorts the same morning (EP02, 3 h after EP01, got 8 views vs
  EP01's 1.3k). Chars are added to several sets at build time: handWorld() now reparents the char into the shot's set
  before reading hand positions (props held in hands were landing 200 m away). Check every street camera against the
  car lanes (x = +-2.1) and parked cars: shot 1 first had a car drive through the lens, shot 2 sat inside a parked car.
  Render ran ~26-35 frames/min total with two halves (1894 frames in ~70 min).
  Deleting the media branch with git push is cut off by the sandbox proxy: delete it with Zapier GitHub delete_branch.
- 2026-12-04 (EP04 Mary Anderson): first episode in the bright look (studio/src/videos/anderson: snowy daylight street,
  sunny rooms; hemi 0.75 + key 0.9-1.1 + a camera-following fill PointLight in Film.tsx; stills mean luma 0.5-0.75, no
  curves lift needed at encode). Gotcha: `S.add(at(obj, ...)).rotation.x = ...` rotates the PARENT (add() returns the
  parent) and flipped the whole street set 90 degrees - write `at(obj, x, y, z, parent).rotation...`. Hide desk props
  (the wiper model) in shots where they would sit between the lens and a face. 1806 frames rendered in ~62 min (two halves).
- 2026-12-05 (EP05 Jan Matzeliger): an earlier run that day stopped after the voice; the next run resumed from the
  untracked shorts/matzeliger + ~/studio copies (check `git status` and ~/studio/src/videos first). Fact check removed
  two single-source lines before production (re-voicing one sentence is cheap: tts.py re-runs the whole script in ~1 min).
  New sets: factory floor, workshop, Patent Office, chapel (props4.ts: shoe/shoePile, lastingBench, cigarModel,
  lastingMachine, church facade with doors, pews, coins, bills, drawing). Gotchas: a prop built into one set but posed
  in another lands 200 m away (reparent it in stage(), e.g. W.sets.F.add(W.modelHeld.g)); over-the-shoulder cameras
  in a 9:16 frame must keep the lens line >= 0.5 m from the near head or it fills the frame; a raised hand near the face
  reads as eating/covering the mouth - keep gesture hands >= 0.25 m to the side; arms on heads read as distress, cheer
  with hands high and wide. Three still rounds (27, 19, 8 frames) were enough.
- 2026-12-06 (EP06 Charles Drew, first DIALOGUE episode): 4 Kokoro voices (am_michael narrator, am_adam Drew, af_bella
  nurse, bm_george official), 172 words = 61.8 s. BUG FIXED in drew/char3d.ts: the shoulder caps and elbows were never
  positioned (the line was swallowed by a // comment) - copy char3d.ts from drew/ from now on. Medium close-ups need fov
  ~50 at 1.5-1.6 m (fov 40 made the head fill the frame). Bottles: r = 0.2 h, glass opacity 0.16 (wider/opaque glass read
  as pink jars). Never park a hero prop where the bench is crowded: a 2-row bottle rack and the desk lamp hid faces; after
  moving a prop, re-aim every insert camera that pointed at it (the thesis insert rendered empty bench -> re-rendered 81
  frames from a second bundle while nothing else used it). Street set: lamps/trees tagged userData.cull are hidden when
  they sit near the lens ray (Film.tsx). Render ~15-29 frames/min with two halves (1866 frames in ~75 min). Stills:
  4 rounds (30, 9, 3, 3 frames).
- 2026-12-07 (EP07 Josephine Cochrane, FIRST BLENDER-PLATE EPISODE): shorts/cochrane/plates/plates.py builds 6 sets
  (kitchen, shed, patent desk, hotel kitchen, World's Fair hall, modern kitchen) and renders 11 plates
  (`render_all.sh`: 1080x1920, 32 samples + denoise = 2-7 min each on 2 cores, ~65 min total; 96 samples is not needed).
  `plates.py --holdouts holdouts.json` exports every set's holdout boxes/cylinders + cameras -> studio plates.ts, so the
  character layer (studio/src/videos/cochrane/Film.tsx, one composition, shot list = [frame, plate id]) always
  matches the plate. Character layer is FAST: 1860 transparent PNG frames in ~11 min with one process (run it while
  Blender renders). final/composite.py composites in PIL with a sub-pixel box resize (push 3.5 %, inserts 5 %) straight
  to 1440x2560 (no zoompan jitter); encode.sh = composite + mix + captions + outro (~5.5 min). Preview plates at 30 %,
  12 samples (~13 s) + `sheet.py` (stills over plates) before the final plate render. Gotchas: Blender brick/wave
  textures are 2D in object XY, so on back/side walls they collapse to one colour (the shed wall rendered BLACK = mortar
  colour): pass rot=WALLB / WALLS to tiles()/wood(). A cabinet box under a sink basin hides the basin contents (cut it
  below the basin). A lathe "chip" must only cut the rim ring, not the whole plate (it read as a pie slice). Chairs need
  holdouts (seat block + back plane only). Held props must sit beside the chest, never at mouth height.
- 2026-12-08 (EP08 Elisha Otis, second Blender-plate episode): 6 sets (Crystal Palace hall + hoist tower, Yonkers
  bed factory, workbench with brake + train-brake models, 1857 store with the first passenger car, skyline, modern
  lobby), 11 plates. MOVING set pieces (the hoist platform that rises and drops, the ropes that get cut, the brake
  model's leaf spring that flattens into the ratchet teeth) are built in the three.js character layer, the static
  tower/rails in the plate - holdouts for the uprights. Two plate queues in parallel (`plates/rq.sh A B ..` / `rq.sh C D ..`)
  after the character layer finished: ~4-10 min per plate at 32 samples. Character layer: 1876 frames in ~16 min (one
  process, while Blender ran). Impact kicks are done in final/composite.py `shake()` (base zoom 1.025 so the frame
  never shows an edge). Gotchas: plates.py must `M.clear()` before each set in `--holdouts` (stale Blender materials
  crash); a dark plate (skyline 0.43 luma) was lifted with PIL brightness 1.22 instead of a re-render; a raised axe in
  front of the face hid it (keep the hands to the side and turn the body only ~0.6 rad away from the lens); hats need
  ~2 m lens distance in a medium close-up (1.6 m cut the hat). char3d.ts (otis/) has a `beard` option.
- 2026-12-13 (EP09 Earl Bakken, battery pacemaker; back to NARRATION-LED, 4 short character lines): built over two runs
  the same day - the first stopped after the character layer and 15 plates; the second found the two insert plates
  (G5 TV stack, G6 metronome) had never been queued in rq.sh: always compare the SHOTS plate ids against
  plates/final/*.png before encoding. Captions moved down (captions.py MV 560*SC -> 460*SC, block bottom ~76 % of
  the height) - at 560 they crossed the mouth in the close-ups. Deleting the media branch is refused by both git push
  and `gh api` here: use Zapier GitHub delete_branch. 17 plates, 34 shots, 64 s + outro.
- 2026-12-14 (EP10 Edouard Benedictus, laminated safety glass; first episode with the full 12-13/12-13b package):
  14 plates, 18 shots in 65 s, narration-led (2 short character lines). plates.py gained `finish_materials()` (noise
  roughness, Bevel normal, AO + grime multiply on every opaque material), `cracked_glass()` (Voronoi crack lines,
  optional spider-web rings) and camera DOF (CAMS fs/focus). Cost: with bevel+AO a plate is ~8-14 min at 80 % / 16
  samples with two queues (B2 at 80 %/20 took 10.6 min) - composite.py resizes 80 % plates to 1440x2560; plan ~70 min
  for 14 plates. Character layer (1949 frames) took only ~16 min in one process. Gotchas: Blender `box(..., rot=)`
  spokes rotated about the wrong pivot (fan of lines across the car) - build radial parts with `seg()` endpoints;
  holdouts built inside `group_new()` must be moved to world space (done there now); a holdout AABB of a turned car is
  big - keep characters well outside it (the salesman vanished inside it); the Blender spider-web windshield read as
  a dark slab, so the crack is a three.js decal (depthTest off, renderOrder -0.5) in the character layer instead;
  hide the hero character in insert plates whose camera stands where he stands (B2/B4); an easel moved for one shot
  ended up in front of another insert camera - re-check every camera after moving a prop. composite.py now picks the
  gamma + saturation per plate (`fitgrade`) so every shot lands at luma ~0.5-0.66, saturation 0.32-0.45. No glass-break
  sound in sfx-kit: audio/mix.py synthesizes it (crack transient + tinkles), plus bulb horn, engine, mask breaths.
  encode.sh runs ~13 min: start it with nohup (the 10-min tool limit kills a foreground run).
- 2026-12-15 (EP11 Percy Shaw, the cat's eye road stud, published mG9iXYzf4dE): 15 plates rendered, 14 used (N4, a side view of the drop, read as flat fog - cut; 7 sets: modern road, 1930s fog road with the drop,
  workshop, terrace street with tram rails = fog T1 / blackout B1 via flags, factory, house + Rolls-Royce, bare room),
  20 shots in 66 s, narration-led (one short PERCY line). Hook = the object looking back at you: the hero stud lives in
  the character layer (Film.tsx makeStud, additive glow sprites on the lenses) and is shot head-on from 10 cm so its two
  lenses read as eyes; the same stud squashes under a rolling tyre and squirts rainwater (R3). Cat on the fence post with
  glowing eyes = glowSprite() on the eye positions (emissive alone was invisible after tone mapping). Fog = transparent
  emissive "fog cards" (plates.py fogmat/fog_cards) + faint beam cones - no Cycles volume (too slow); cards must face the
  camera (z-planes for cameras looking down the road, x-planes via a per-plate flag for side views), seen edge-on they
  draw hard lines. composite.py: NIGHT plates (N1-N4, B1) get their own fitgrade target (luma ~0.36 / 0.27, cool LUT)
  instead of being lifted to 0.55. Gotchas: a `while pgrep -f 'plates.py H2'` wait loop matches its own bash -c command
  line and never ends; the macro road plate came out near-white (grazing-angle specular on asphalt) - asphalt needs
  roughness ~0.95 and Specular IOR Level ~0.08; the character layer (1981 frames) took ~17 min while two Blender queues
  ran, and the plates ~10 min each with three processes on 2 cores.
- 2026-12-16 (EP12 William Wouldhave / Henry Greathead, the first lifeboats): 14 plates (6 sets: home with the tub,
  1789 beach + wreck / Redcar beach via the 'rescue' flag, Lawe House hall, well street by St Hilda's, boatyard,
  churchyard), 23 shots in 65 s, narration-led (one short WOULDHAVE line). Hook = a moving object in a bright room: a
  stick pushes the tin model upside down and it rolls back up inside 3 s (Film.tsx rightRoll() = damped righting roll).
  BUGS FIXED in shorts/wouldhave/plates/plates.py (copy from here, not from shaw/): sun() pointed the lamp the wrong way
  (`(-d).to_track_quat` lit everything from BELOW - outdoor ground came out flat grey, lit only by the sky): now
  `d.to_track_quat('-Z', 'Y')`; this bpy has no 'NISHITA' sky (it silently kept the default sun) - nishita() now falls
  back to 'MULTIPLE_SCATTERING' with sun_disc off and strength ~0.14 so the sun lamp, not the sky, lights the ground;
  tiles()/wood() linked the Mix node's FLOAT sockets (use si/so 'A_Color'/'Result_Color'); ground() = plain two-colour
  noise material for sand/earth/granite; outdoor sets need a huge far ground (or the black below-horizon sky shows as a
  band); a grass box coplanar with the street rendered as a solid black strip (removed). EXPO default -0.95 for these
  plates. Cost: interiors with bevel/AO ~15-18 min per plate with three queues on 2 cores (exteriors 5-10), ~95 min for
  14 plates; previews at 30 % took ~40-70 s each. Character layer 1951 frames ~20 min (one process, during the plates).
- 2026-12-17 (EP13 Samuel Plimsoll / the load line, published -ar7R_XolZk): 13 plates (6 sets: modern container port,
  1860s dock with the overloaded "coffin ship" + a steamer, daylight storm at sea, jail cell, Plimsoll's study with a
  test trough, House of Commons), 18 shots in 60.7 s, narration-led (one PLIMSOLL line = his real Hansard words).
  Hook = a hull panel in the CHARACTER LAYER (canvas-painted navy/red plates + the mark, studio/src/videos/plimsoll
  makeHullPanel) that drops in three jolts until the water (a slightly transparent three.js plane + an opaque "deep"
  plane under it, so no seam with the plate's water) sits on the line through the disc. The mark on the steamer's
  funnel is a curved CylinderGeometry decal (thetaStart/thetaLength) with a canvas texture, not Blender geometry - flat
  bars on a curved funnel looked wrong. composite.py MOVES may use zoom < 1 (down to 1/OS = 0.8) to show the overscan:
  used for the hook (whole mark incl. L/R) and inserts that came out too tight. Gotchas: a mark painted on the
  quay side of a moored ship is hidden by the quay edge from any quay-level camera - paint it on the seaward side too
  and shoot from the water (P2, with a 'seaside' flag that flips the sun); crate stacks need straight columns (per-level
  x/z offsets made floating crates); a barrel prop sat exactly where a sailor stood (check stills); props held at chest
  height must stay below y ~1.15 or the paper covers the face; a speaker MCU framed with the face in the lower half
  can't be fixed in the composite (the crop clamps at the canvas edge) - aim the plate camera at the chest from the
  start. Character layer 1822 frames in ~16 min while three Blender queues ran; 13 plates ~45 min on three queues.
- 2026-12-17b (EP14 Werner Forssmann, FIRST LOOP-FORMAT episode, published mXLWa-4rJOk): 33.7 s, 105 words, 11 shots,
  7 plates (4 sets: 1929 X-ray room, 1929 operating room, the boss's office = study() with the 'office' flag, a modern
  cath lab). Hook = a glowing fluoroscope screen in the character layer held in front of his chest (canvas redrawn per
  frame: ribs, heart, the catheter line growing to `progress`), his face above it, frame 0 already moving. Tools added:
  tools/encode_loop.sh (no outro, corner watermark at the top-left, y 56) and tools/captions_loop.py (HOOK="LINE1\NLINE2"
  env -> 2.5 s top-third hook text; captions lowered to MV 330*SC so they clear a chest-height hero object).
  composite.py: fitgrade now also searches darker gammas (1.3-1.7) and higher saturation (1.35-1.6), plus a per-plate
  TINT (white 1929 operating room came out luma 0.85 / sat 0.09 -> mint tint). Lying characters: layDown() rotates the
  root about z after pose() (skirts read as a hollow cone - avoid skirts on lying characters). Gotchas: a raised hand or
  held object at 1.2-1.45 m covers the face; straps/bars across a lying woman's face read as a gag - keep them on the
  waist/knees; render range must stop at FRAMES-1 (rc chunk 1000-1010 failed for a 1010-frame comp). Character layer
  1010 frames ~15 min; plates ~15-18 min each with three queues on 2 cores (~50 min for 7).
- 2026-12-18 (EP15 John Paul Stapp, rocket sled -> seat belts, published 0NZPfMx_wzo): 31.5 s, 88 words, 14 shots,
  8 plates (3 sets: Holloman desert track with the water-brake trough, 1950s press room, modern car interior;
  shorts/stapp/plates/plates.py). Fixed length: Film.tsx STAPP_FRAMES = 945 and composite N = 945 (not AUDIO_END) so
  the tail after the last word holds the on-screen comment question; mix.py renders the Mix 1 s LONGER than the video
  (audiokit fades the last second to silence - that fade must fall after the cut, or the loop audibly dips) and
  -shortest trims it. captions.py now takes QUESTION= (top-third, last 2 s) next to HOOK= (Hook style 150 px).
  Moving vehicle with a rider: the sled lives in the character layer (front tip = origin, one position law shared by the
  hook shot and the last shot, so the last frame runs into frame 0); the rider sits by hiding his legs
  (stapp/char3d.ts `showLegs(false)`) inside a waist-high tub - no sitting rig needed. "Riding" MCU = a static plate
  behind the rider, zoom-blurred in composite.py (SPEED frame ranges) while the vehicle moves; BLIND = per-frame
  gaussian blur + darken in composite.py. Gotchas: a composite MOVES pan can push the hook subject off the frame edge -
  ALWAYS check frame 0 at its final zoom/pan (EP15 v1 had the rider cut off at the right edge); the curiosity_thumb.py
  centre/radius are FRACTIONS of the width; Blender text() lies flat unless rot=(pi/2, 0, 0); low-poly cones read as
  pyramids - mountains need 48 verts and must sit 2.5-3.5 km away. Cost: 8 plates ~10 min each on three queues (~40 min
  total incl. the character layer, 945 frames in ~12 min while Blender ran), encode ~6 min.
- 2026-12-20 (EP17 Edward H. Johnson / the first electric Christmas tree, published AWacdaDGbb0; FIRST LEVER CHANGE -
  seasonal everyday-object topic): 37.0 s, 90 words (ElevenLabs Alvin, downloaded and mixed locally), 13 shots, 8 plates
  (3 sets: 1880s parlor with sage paper = family home 'A', same room with teal paper = Johnson's home 'B', a modern living
  room; shorts/lights/plates/plates.py with Poly Haven models + HDRIs). Fire = 120 flame sprites (teardrop canvas,
  2/3 normal-blended so they read as flames, 1/3 additive) spreading over the cone surface from an ignition point by
  distance (ig = d*110 frames) + a big additive glow + smoke + an orange PointLight; composite.py FIRE adds a warm
  flicker to the plate. Fire time: frame 0 = tf 120 (already big), the loop tail 1062-1110 runs tf 72->120 so the
  last frame flows into frame 0. Johnson's tree: 80 bulbs (MeshBasic red/white/blue + glow sprites) on a spiral,
  lit bottom-to-top by `order`, on a pine box that turns. Gotchas: stacked newspaper planes z-fought (use
  polygonOffset + 7 mm steps); coins with metalness 1 render black without an env map (metalness 0.3); after moving
  a plate camera's look point, check the MCU against the caption block (EP17 J1 first had the mouth under the
  captions -> composite y +0.07 at zoom ~1.1 lifted it to ~60 %). Cost: plates 80 %/16 samples took ~19 min each with
  three Blender queues + the character layer on 2 cores (~45 min for 8); character layer 1110 frames ~13 min;
  encode ~8 min.
- 2026-12-21 (EP18 asbestos Christmas snow + lead tinsel, published fggpn9nimAU; first episode under the owner's 12-20
  rules A/B/C): 31.6 s, 88 words (ElevenLabs Alvin; raw hook 2.60 w/s -> atempo 1.13 on the first 6.93 s only ->
  HOOK OK 2.93 w/s), 12 shots, 7 plates in 2 sets (shorts/snow/plates/plates.py: 1940s living room 'home' - emerald
  ambientCG wallpaper, oxblood carpet, dark ceiling, one warm side key + weak cool window fill, EXPO -1.45; 1939 sound
  stage 'studio' - dark stage, painted-sky wall, 260 poppies, hand-built period spotlights + film camera). New char3d
  (studio/src/videos/snow/char3d.ts - copy from here): light skin default, solid black limbs/cuffs/elbows, `female:
  true` (bust/waist/hip lathe, lashes, strong blush, `lips:` lipstick), hair = bean-shaped shells + hairMat() strand
  texture (hairDo 'bob'; the 'rolls' victory rolls read as cat ears and the end-curl torus sat on the mouth like a
  donut - both dropped), head lowered 0.035 (shorter neck). Hook = the kid close + the box (label to the lens), the
  throw particles in frame 0 come from a throw at frame -8 (the loop tail repeats it at 940). Stills caught: hair
  "donut", flock pancakes (now small icosahedra), mom's back to the lens in H2 (turn 0.78 toward the camera), the box
  covering mom's mouth (lift 0.3), characters outside H5's frame, the hazmat visor inside the hood. ElevenLabs SFX
  were "busy" on the free tier -> synthesized SFX + EP17's fire. Music folder empty -> score.py + numpy drum build.
  Cost: plates ~6-15 min each with three queues + the character layer (948 frames ~25 min) on 2 cores; encode ~8 min.
  The Zapier upload with the thumbnail URL worked in one call.
- 2026-12-22 (EP19 the 1955 Santa call on CONAD's red phone -> NORAD Tracks Santa, published EE7bHQd01AQ; 3rd seasonal
  loop, closes the EP17-EP19 decide window - judge the median at the 12-23 run): 33.8 s, 95 words (ElevenLabs Alvin, one
  take, 620 credits; leading 0.38 s silence trimmed -> first word 0.10 s, hook 3.02 w/s, HOOK OK with no atempo - short
  [excited] sentences + a "!" on the hook line were enough), 12 shots, 5 new plates (shorts/norad/plates/plates.py
  warroom(): teal steel panels, an emissive map board drawn by plates/board.py, consoles with radar scopes, a
  hand-built desk so the holdout is exact) + EP18's H1/H3 home plates REUSED as-is (same CAMS + holdouts: copy the PNGs
  and the home() set, no re-render - saves ~25 min). Owner rules A/B/C were already in the top section (EP18) and held.
  Gotchas: area lights reflect as bright squares/streaks in a glossy board and in Poly Haven glass lamps - plates.py
  area() now sets visible_glossy/visible_camera False; a hanging lamp at 2.9 m right over the desk filled the top of
  the MCU (move practicals out of the lens cone); an insert camera 0.6 m from a 1.6 m character puts the face at the
  frame top - instead PUNCH IN on the MCU plate in composite.py (zoom 1.3-1.4, y +0.03) so phone + eyes stay in frame;
  a dark emissive-board plate grades to luma ~0.15 (readable, but don't hold it longer than 3 s). Cost: plates ~3-9 min
  each (3 queues), character layer 1014 frames ~25 min in two halves, encode ~7 min; whole run ~50 min.
- 2026-12-27 (EP21 the Times Square ball, published Z7YJvR-p9EA; the 12-25 NASA Soaker Short 2IDM8UzYhdc = EP20 was made
  outside this repo): 34.0 s, 104 words (Alvin, one take, 326 credits, atempo 1.07 -> hook 3.24 w/s), 14 shots, 9 plates in 5
  sets (shorts/nyeball/plates/plates.py: night street + tower + 420 instanced hatted crowd, tower roof, office, restaurant,
  modern roof). LEVER = the hook's visual style (EP17-19 < 2,000 at 24 h): wide night city, fireworks, hot ash. REUSE FROM HERE:
  nyeball/char3d.ts (much bigger tall-oval eyes, pupils with `gaze: [x, y]`, hair no longer covers the brows, bigger
  mouths; copy this one from now on), plates/tex.py (painted facades with an emission map = a whole lit city for free),
  Film.tsx hats / fireworks / ashfall / crystal ball. Gotchas: additive sprites vanish on the transparent character layer -
  use NormalBlending for anything that glows against the plate; street plates cost ~14 min at 70 %/12 samples with three
  queues + the character layer (whole run ~60 min of rendering); a cover over a bulb-studded ball needs 15 % clearance.
  UPLOAD: Zapier upload_video returned 429 twice; Windsor youtube_upload_video (account 142407 = Flash Discovery) worked at
  once with the same raw GitHub URL, the cover goes in a second call (youtube_update_video_thumbnail).
- 2026-12-31 (WQ01 "What If You Fell Into Jupiter?", first Short under the owner's 12-31 rules D1-D9): 32.2 s, 96 words
  (ElevenLabs Alvin, one take, 277 credits, hook 3.51 w/s with no atempo - "[excited]" + a question as the first line), 20
  shots, 7 plates (shorts/jupiter/plates/plates.py: banded Jupiter shader + red spot, cloud decks = noise-alpha planes,
  a Vector-Rotate vortex, metal sea, core glow; Poly Haven HDRIs tinted for the air). NEW PATTERN FOR FALLING/FLOATING
  STORIES: nothing touches the plate, so the character layer has its OWN camera orbiting the hero (no holdouts, no plate
  cameras to match) - studio/src/videos/jupiter/Film.tsx (hero inside a pivot group: tumble = pivot rotation, squash =
  pivot scale; SHOTS rows = [frame, plate, dist, azimuth, elevation, shift x, shift y]). Plates cost 2-6 min each at
  55 %/12 samples (simple shaders); preview 20 %/8 = 20 s. Stills caught: the helmet highlight sprite read as a bald
  patch (moved low/small), the hero's face hidden when the camera looks down on a head pitched down (keep camera
  elevation <= 0.3 when headPitch > 0.2), the probe out of frame (keep props within x +-0.6 at dist 3-3.6, fov 46).
  Recurring hero: kid astronaut, blue suit #1e7cff, yellow bolt badge, bubble helmet, white backpack - reuse him (D4).
- 2027-01-01 (WQ02 "What If You Fell Into the Mariana Trench?", UK_L85pEB54, scheduled 02:00 UTC 01-02): 30.2 s, 86 words
  (ElevenLabs Alvin, one take, 509 credits, ~19.2k credits left on 01-01; hook 3.23 w/s, HOOK OK, no atempo). Reused the
  WQ01 falling pattern whole (hero pivot + own orbit camera, no holdouts): studio/src/videos/trench/Film.tsx, 20 shots,
  plates T1-T7 in shorts/trench/plates/plates.py (caustic surface, light shafts, glowing-speck planes, a Blender
  anglerfish, ambientCG rock trench walls, Poly Haven sand floor, a displaced-cone Everest). TIMINGS on 2 CPUs: plates
  41-138 s each at 55 %/12 (two queues), character layer 906 frames ~8 min, composite+encode ~6 min - the whole Short
  fits in ~40 min of compute, so there is room for more shots/plates next time. GOTCHAS: (1) the rc_*.sh render names
  frames 0-99 element-NN.png (2 digits) - to re-render a range delete element-[0-9][0-9].png too; (2) any head prop
  (helmet lamp) must hide when unused - the dark lamp puck covered an eye on frame 0; (3) composite zoom >= 1.2 on a
  2.3-2.6 m close crops the head: keep closes at z 1.0-1.1 with y offset -0.02..-0.1; (4) audio/mix.py drums(): guard
  `if j > i` (crashed when a hit fell past the end). vidIQ not needed this run. Music folder still empty -> score.py.
