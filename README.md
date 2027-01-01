# Aspen forest portfolio

`site/` is the website: plain HTML, CSS and JS with no build step. It is live at **juliewest.net** on Netlify (site `ubiquitous-kangaroo-1e4fb1`), which deploys it from the private GitHub repo **JulieWest02/portfolio**.

## Update the live site
Commit your changes and push to `main`. Netlify publishes `site/` within a minute or two (settings are in `netlify.toml`):

```bash
git add -A && git commit -m "Describe the change" && git push
```

Only `site/`, `netlify.toml`, `README.md` and `.gitignore` go into the repo. `.gitignore` keeps everything else (Blender files, renders, resumes, job search, audio sources, scripts) on this Mac. Watch deploys at app.netlify.com/projects/ubiquitous-kangaroo-1e4fb1/deploys.

## How it was first put online (Netlify + your own domain)
1. **Buy the domain** at **domains.squarespace.com**. Google Domains moved to Squarespace in 2023.
   - Turn on WHOIS privacy.
   - Skip the website and email upsells.
2. **Create the site.** On **app.netlify.com**, go to **Add new site → Deploy manually**, and drag this `site` folder onto the page. It's live at `something.netlify.app` within a minute.
3. **Add your domain in Netlify.** Go to **Domain management → Add a domain**.
4. **Point the domain at Netlify.** In Squarespace, go to **Domains → DNS** and remove the "Squarespace Defaults" records. Then add the records Netlify shows, usually:
   - `A @ 75.2.60.5`
   - `CNAME www your-site.netlify.app`
5. **Turn on HTTPS.** Once Netlify verifies the domain (minutes to a few hours), go to **HTTPS → Provision certificate** and turn on **Force HTTPS**.
6. **Updates** used to be done by dragging the `site` folder onto Netlify's **Deploys** page. Since Dec 18, 2026 they deploy from GitHub instead (see above).

Before going live:
- Replace the "Your Name" placeholders.

`site/_headers` sets caching (pages always fresh, code for 5 minutes, images for 30 days, fonts for a year; give a re-made image a new name if it has to show at once). `site/404.html` is the "lost in the woods" page.

## Preview locally
Browsers block WebGL images on `file://`, so serve the folder:

```
"C:\Program Files\Blender Foundation\Blender 5.2\5.2\python\bin\python.exe" -m http.server 8418 --directory site
```
Then open http://localhost:8418.

## Edit
- Text and links: `site/index.html` and `site/work.html`. Each project is in both: a showcase on the homepage, a book on the Work page.
- Look: `site/css/style.css` (colors are at the top). The Work page, case studies, perspectives and About also load `site/css/inside.css`, before it. The books and the cabin room are in `site/css/work.css`, which only the Work page loads. About loads `case.css` too, for its animated title.
- Wind strength: `WIND_AMOUNT` in `site/js/forest.js` (0 = off). `FLUTTER` and `PARALLAX` are next to it.
- Cursor gust: `GUST_RADIUS` and `GUST_AMOUNT` in `site/js/forest.js`.
- Chimney smoke: `SMOKE` in `site/js/forest.js` sets opacity (0 = off). The plume shape is in `smoke()` in `site/js/shaders.js`.
- Falling leaves: `MAX_LEAVES`, `SPAWN_RATE` and `AMBIENT_EVERY` in `site/js/leaves.js`.

## Speed
- **The forest picture** loads once, in the live light. Each one comes in two sizes: the full render, and a smaller copy (`-1600` for desktop, `-860` for mobile) used only on screens that can't show more than that. After re-rendering a forest, make its smaller copy again. If one is missing, the page uses the plain dusk picture.
- **The Work page** picks its two pictures the same way (`site/js/work.js`): the room's light by the clock, the forest in the window by the weather, each loaded once.
- **The weather request** starts in the homepage's `<head>`. That script builds the same address as `apiUrl` in `site/js/weather.js`: change both together.
- **The living forest** (`site/js/forest.js`) starts once the page has loaded and the browser is quiet. It runs in a worker (`forest-worker.js`), so setting it up never freezes the page. `forest-stage.js` starts it and passes on the cursor, weather and window size. Browsers that can't draw from a worker run the same forest on the page. It gets sharper on devices that draw it smoothly. On slower ones it draws half the frames, but never gets softer (`BASE`, `SHARP` and `STEPS`). Without a graphics chip the still picture stays, without moving trees, rain or snow. It pauses once scrolled out of view, and the leaves rest between falls.
- **Google Tag Manager** loads at the first scroll, tap or key press, or 3 seconds after the page has loaded (inline script on every page). Visits shorter than that aren't counted.
- **Fonts** are served from `site/fonts/`, with their open licences. The files cover English and French. All text is Manrope (`--sans` in `site/css/style.css`). Titles use `--heading`, which points to the same font: change that one line, and add the font's file, to give titles their own.
- **Homepage section titles** turn bold word by word as they scroll into view (`site/js/titles.js`, styles under `.sec-title` in `site/css/style.css`).
- **Animated project titles** play a 3-second motion graphic once. `site/js/title-motion.js` is the shared part; `title-cosmic.js` (the number rolls again on hover) and `title-beyond.js` ("beyond" breaks out of a small window) and `title-founder.js` (a pencil, a price tag, a screen print and a red "sold" dot) and `title-figma.js` (a cursor carries "ownership" out of a design frame) and `title-about.js` (About: "Hey" waves and each letter of "Julie" helps the next one up) tell each story, with `.tm-` styles in `site/css/case.css`. The real title stays in the page underneath; with reduced motion it doesn't play.
- **"Next" box on project pages:** a thin light drifts around its edge while it is on screen (`.cs-next-stroke` in `site/css/case.css`). The drawing of a person, a developer and an AI agent sharing one product is `site/assets/work/three-users.svg`, also used on the Work page.
- **Footer mirror:** its hover text is in `TEXT` in `site/js/mirror.js`; the moving lightning is `mirrorFrag` in `site/js/reality/shaders.js`.
- **No build step:** files aren't minified.

## Live weather: Bordeaux or Aspen
The forest follows the current local time and weather of the selected place. Visitors switch between **Bordeaux** and **Aspen, Colorado** with the toggle in the live label. Their choice is remembered on that device. Start on a place with `?place=aspen`. Places are listed in `PLACES` in `site/js/weather.js`. The data comes from [Open-Meteo](https://open-meteo.com/): free, no API key, called from the browser and cached for 15 minutes. The live label (bottom right) carries the required credit. The logic is in `site/js/weather.js`.

- **Time of day** picks one of six pre-rendered lighting images, `site/assets/forest-{desktop,mobile}-{preset}.webp`:
  - `dawn`: 40 minutes either side of sunrise.
  - `day`
  - `sunset`: from 75 minutes before sunset to 15 minutes after.
  - `dusk`: from 15 to 55 minutes after sunset.
  - `night`
  - `overcast`: used instead of dawn, day or sunset when it's cloudy or raining.
- **Weather** adds live effects: rain and drizzle, fog, snow, thunderstorms with lightning, drifting clouds, and stars on clear nights.
- **Snow** swaps in a winter render, `forest-{desktop,mobile}-{night,dusk,overcast}-snow.webp`: bare aspens, snow on the ground and the roof. Only these three are needed, because snow turns dawn, day and sunset into overcast. No leaves fall while it snows. The footer floor turns snowy too.
- **Preview any combination:** add `?time=night&weather=rain` to the URL.
  - `time` can be `night`, `dawn`, `day`, `sunset` or `dusk`.
  - `weather` can be `clear`, `cloudy`, `overcast`, `rain`, `drizzle`, `fog`, `snow` or `storm`.
- **If the weather can't be fetched**, the page still follows the local time of day (sunrise and sunset are computed in the browser), just without weather effects.
- **Live rain radar:** weather models often miss passing showers, so the page also checks [RainViewer](https://www.rainviewer.com/)'s radar right over the city.
  - If at least 15% of the area within about 3.5 km is wet, the scene shows light rain. At 50% or more it shows steady rain, or snow when it's 1 °C or colder.
  - Radar updates every ~10 minutes, and so does the page.
  - This is `radarWetness()` in `site/js/weather.js`.

## The headline (homepage)
**English:** "I design products for people, developers, and AI agents." On a visitor's first look it plays a 16-second opening: the full stop opens into a phone (people), unfolds into `</>` (developers), gathers into a small character (AI agents), and the character pulls the whole sentence into place.
- **The sentence is real HTML** in `site/index.html`, already finished. The opening is laid over it, so without JavaScript, with reduced motion, or if anything fails to load, the headline is simply there.
- **Files:** `site/js/hero.js` (timing), `site/js/hero-rig.js` (the shapes), `site/css/hero.css` (type, colours, layout).
- **When it plays:** once per visit, and again on reload. After that the finished sentence shows. It waits while the tab is hidden, the hero is scrolled away or the other side is open.
- **The character's eyes** follow the cursor, except when it is busy with a letter. At rest it blinks every few seconds.
- **Fonts:** Fraunces italic, JetBrains Mono and Mona Sans, in `site/fonts/*-headline.woff2`. They hold only the letters of these three words. If a word changes, make new files (Google Fonts with `text=`), and update the letters in `site/css/hero.css`, `WORDS` in `hero.js` and the HTML.
- **Animation library:** gsap@3.12.5 from jsDelivr, the same pinned copy as the portal (import map).
- **To step through it:** open the page with `?debug` and run `__hero.seek(11.1)` in the console.

**French:** the earlier headline, whose words react to hover and clicks (`site/js/headline.js`, styles in `site/css/style.css`).
- **complexes:** on hover, a gust ripples through the letters and shakes leaves loose. A click makes the cabin's lights flicker (`flicker()` in `site/js/forest.js`).
- **product designer:** on hover, a Figma-style selection frame appears. Click its label to type your own; Enter or clicking away keeps it, Escape cancels. It only lasts for the visit.
- **bâtisseuse:** on hover, it re-types itself. Each click cycles through the words in `data-cycle`.

## The design statement (homepage)
The statement sits below the hero. The forest stays fixed and dims as you scroll, while the headline lifts away and the statement rises over it.
- **Text:** the `<section class="statement">` in `site/index.html` and in `site/fr/index.html`.
- **Styling:** the "homepage: design statement" block in `site/css/style.css`.
- **Scroll behaviour:** `onScroll()` in `site/js/main.js` sets `--p`, the scroll progress from 0 to 1, which drives the dimming and the fade.
- **The words fade in as you scroll:** `site/js/statement.js` starts every word dim and brightens it as it reaches the middle of the screen, like Preston's site. It wraps the real words, so the text is identical for screen readers and AI agents. With reduced motion, or without JavaScript, all of it is simply visible.
- **Hover words:** the key words are `<span class="kw kw-…">` in the HTML, each with an effect that matches its meaning:
  - **team effort:** bold and underlined
  - **the problem:** a lightbulb switches on
  - **grow:** the letters stretch upward, one after another
  - **the right questions, people together, clear direction:** a small icon chip beside the words (a question mark, two people, a compass). On hover the chip lights up and the icon moves: the question mark wobbles, the two people step toward each other, the compass needle swings
  - **the best work happens.:** lamplight blooms around the words and a little flame flickers
- **Adding a hover word:** wrap the words in `<span class="kw kw-new">` and add the effect to the key-words block in `site/css/style.css`. For an icon, add `<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24">…</svg></span>` inside it. Keep any trailing comma or full stop inside the span so it can't wrap onto its own line.
- **The weather toggle tucks away once you scroll** (the `scrolled` class on `<html>`), so the page stays calm.
- **Performance:** the forest pauses drawing once it's fully covered.
- **Edits:** if you change the wording, update the English page, the French page, and the "Design philosophy" section in `llms.txt`.

## English and French (and being found in search)
> **The French site is offline since 28 December 2026**, until its language is rewritten. The pages are kept on Julie's Mac in `drafts/fr/` (and in Git up to commit `6fb5298`). To bring it back: move them to `site/fr/`, remove the `/fr` redirects from `netlify.toml`, and restore from that commit the FR button, the `hreflang` and `og:locale:alternate` tags, and the French entries in `sitemap.xml`, `_headers`, `work.md` and `llms.txt`. The scripts still support both languages. Until then, ignore the French steps in this file.

Every page exists in both languages:

| English | French |
|---|---|
| `site/index.html` | `site/fr/index.html` |
| `site/work.md` | `site/fr/projets.md` |

The pages link to each other (`hreflang` tags in each `<head>` and in `sitemap.xml`), so Google shows French searchers the French page. The EN/FR button in the top bar switches between them.

The interface text from scripts (weather words) comes from `site/js/i18n.js`.

**Positioning and search (December 2026):**
- One title in every page title, description and JSON-LD: **Product Design Lead**, with AI and agentic experiences as the specialty. Visible copy keeps its own wording (the Criteo row says "Product Design Team Lead").
- The homepage title starts with "Julie West · ". Every other title puts the search topic first and ends with " · Julie West" (since 1 January 2027, so people can find the pages by topic).
- The search description and the top of the homepage give the location, not the job search (Julie's choice, 30 December 2026). Only the note at the bottom of the homepage, `work.md` and `llms.txt` say which roles Julie is open to. Staff, Principal and Design Director are never written as titles Julie holds.
- **Outside the Frame** has a plain link in the footer of the Work page and About: the mirror is a button, which search engines can't follow.
- Location is stated, never used as a limit: "American, based in Bordeaux, France, with 13+ years across the US and Europe". Only the About title names the city.
- The homepage JSON-LD holds the full `Person` (`#person`: job title, Criteo as `worksFor`, nationality, home in Bordeaux, `workLocation`, a `disambiguatingDescription` that separates Julie from others with the same name, `knowsAbout`, past companies in `alumniOf`, and LinkedIn, GitHub, ADPList and portfolios.here in `sameAs`), plus `ProfilePage` and `WebSite`. Other pages point to `#person` by `@id`, and every page has a `BreadcrumbList`. Case studies are `Article`s with an image, `datePublished`, `creativeWorkStatus`, and no employer named.
- `robots.txt` lets in search engines, AI search/retrieval tools and, since 1 January 2027 (Julie's choice), four AI training controls: GPTBot, ClaudeBot, Google-Extended and Applebot-Extended. It keeps out CCBot, meta-externalagent, Amazonbot, MistralAI-Training and Bytespider. The general "no AI training" signal (`__usage_ai-training`) was removed because it contradicted this. Search and training are separate settings at each vendor, so blocking training again would not affect AI search.
- The perspectives show "Published" and "Updated" dates under the title. When the text changes, update the visible date, `article:modified_time`, `dateModified` and the sitemap together.
- Share images: `assets/og.jpg` by default; `assets/og/<slug>.jpg` (1200×630) for a case study that has a good wide crop (Cosmic Rewards), or a page with a drawn one (the perspective: its title beside the hero diagram, captured from a 1200×630 HTML page with headless Chrome, then saved as JPG with `sips`).
- Every indexable page has `<meta name="robots" content="max-image-preview:large">`, so search results may show its large image. Unfinished Lab pages are `noindex, follow`.
- Page addresses end in `.html` everywhere: links, canonical tags and sitemap. `netlify.toml` turns off Netlify's "pretty URLs" so it doesn't rewrite the links (to `/about`, for example).
- `work.md` is a Markdown copy of the Work page, so `_headers` sends a canonical link to `work.html` with it.
- **Adding or renaming a page:** update `work.html` (the project list, the book and the JSON-LD `ItemList`), `index.html` (the card), `work.md`, `llms.txt`, `sitemap.xml` and `_headers`. Give it a title that starts with its topic, ends with " · Julie West" and stays near 60 characters, a description of 140 to 155, a canonical link, a share image and JSON-LD. Change `lastmod` and `dateModified` only when the content changes.
- **Before every push,** run `./seo-check.sh http://localhost:8417`; after the deploy, run `./seo-check.sh`. It checks crawler rules, metadata, structured data, links, and that every sitemap page is in `llms.txt`, `work.md` and `_headers`. The audit itself is `seo-geo-audit.md`. Both live outside `site/`.
- **IndexNow** tells Bing (which ChatGPT search draws on), Yandex, Seznam and Naver the moment a page changes. The key file is `site/d51a31032d089d5622ff8b54eb3a84e8.txt`; keep it, since it proves the site is yours. After you push a change, run `./indexnow.sh` from the project folder (it lives outside `site/`) to submit every sitemap URL, or `./indexnow.sh https://juliewest.net/work/cosmic-rewards.html` for one page. Google doesn't use IndexNow; it reads the sitemap.

**After launch (off the site):**
- Verify the domain in Google Search Console and Bing Webmaster Tools, and submit `sitemap.xml`.
- Link the site from your LinkedIn profile (Contact info and Featured).
- Link it from Welcome to the Jungle, Malt, Dribbble and Behance.
- Write a few articles in French and English that link back.

## Outside the Frame (the hidden other side)
> **Status: on.** `LAB_DEFAULT = true` in the small `<head>` script of `index.html`, `work.html` and `work/queeramerica.html` shows the mirror's door to everyone. Set it to `false` to keep it to `localhost`, or to a browser that visited with `?lab=1`. Adding `?lab=0` turns it off on one device: the mirror stays in the leaves, just a mirror.

A second reality underneath the portfolio, for curious visitors. Inspired by ODESZA's visuals, Chuck Anderson's light-in-fog photographs and Meow Wolf; everything in it is original. The portfolio shows what Julie has done; this side shows how she thinks. The mirror opens onto **the Lab**, an ongoing exploration called "Design beyond its boundaries", laid out along a rain-wet road at night.

**The Lab** (`site/js/reality/lab/`, `site/css/lab.css`, in English and French)
- **The intro:** "An ongoing exploration" / "Design beyond its boundaries." The first words sit in a design tool's dashed selection frame, and "boundaries." has slipped out of it. Below are the description, "Part experiments. Part perspectives. Always evolving." and a row of links straight to each exploration.
- **Walking the road:** the page's own content steps aside while you're here (it isn't deleted, just hidden). Scrolling walks the camera down the road: the valley opens on "The interface was never the edge of design." Then each exploration waits at its glowing doorway, on a glass panel with its number, title, question and an "Enter" button. Clicking the doorway itself opens it too.
- **The three explorations,** each in its doorway's colour, each opened as a chapter over the road (a modal dialog with its own link, `#lab/<id>`; Esc or "Back to the road" closes it):
  1. **From pixels to production. What if designers shipped?** An interactive lifecycle: the handoff model next to the designer-as-builder model, with who owns each stage. "Send a UI fix" walks a token through it and counts the handoffs (4 handoffs and a loop back, against none and one review).
  2. **Designing beyond the human. What if the user wasn't human?** One capability, "reschedule a delivery", seen at once by a person (a small working interface), a developer (the API call) and an AI agent (the tool it picks and why). Choosing a day rewrites all three; the shared fields light up together; "Something goes wrong" shows the same failure, and its recovery, designed for each.
  3. **The designer as founder. Why designers make exceptional founders.** Six design competencies; choosing one lights the business decision it informs and where it sits between desirable, feasible and viable. It notes that it's written from founding and selling QueerAmerica.co and from leading five design teams.
- **In each chapter:** the provocation, a short lede, the experiment (labelled "Illustrative model": no measured data), the questions it raises (each opens to a short position), a closing line and "Next exploration".
- **The end of the road:** "More explorations on the way." and "Back to the portfolio".
- **The words:** all in `lab/content.js` (English and French). The positions are drafts written from Julie's brief, to be edited by her.
- **Adding an exploration:** add an entry to `EXPLORATIONS` in `lab/content.js` (id, number, colour, text) and write its module (`lab/x-<name>.js`, exporting `mount(el, { lang, reduceMotion })` that returns a cleanup function). The first three take the road's doorways; later ones appear as stations further down the road. Its styles go in `css/lab.css`.

**Pages anyone can find (`site/lab/`, `site/fr/lab/`)**
The 3D Lab runs at the homepage's own address, so search engines can't index it. Plain HTML pages carry it instead:
- `lab/index.html` ("Outside the Frame", indexed, in the sitemap): the Lab's intro and a card per exploration, with "Step through the mirror" into the 3D version.
- `lab/<id>.html`, one per exploration: a page with the title and one-line question, set to `noindex` until Julie writes it. Its "Step through the mirror" link opens that chapter directly (`/?reality=other#lab/<id>`).
- French twins in `fr/lab/`, paired with `hreflang`.

**Publishing a Lab exploration**
1. Write the text in `lab/<id>.html` (and `fr/lab/<id>.html`) where the `<!-- WRITE HERE -->` comment is, as `cs-section` blocks; delete the "still being written" placeholder section.
2. Remove the `noindex` line in its `<head>`, and add `datePublished` (a full date-time with timezone, like `2027-02-01T00:00:00+01:00`, which Google prefers) and set `creativeWorkStatus` to "Published" in its JSON-LD.
3. Add the page to `sitemap.xml` (with its `hreflang` pair) and to the Lab entry in `llms.txt`.
4. Push, then request indexing for the URL in Google Search Console.
A new exploration needs a new card in `lab/index.html` too, as well as its entry in `js/reality/lab/content.js`.

**Getting there**
- **The mirror:** an old oval mirror lying in the leaves of the forest-floor footer, on every page. Aged bronze, partly buried, its glass cracked and faintly lit from behind. It's rendered into the floor plates (`mirror.py`), and `site/js/mirror.js` brings it to life once the footer comes near. A live WebGL layer (`mirror.glb`, drawn with the plate's own camera from `mirror.json`, so it lands on the baked mirror exactly) shows somewhere else in the glass, lights the cracks (`mirror-cracks.webp`) and breathes a cold glow onto the leaves. On hover or focus the glow rises, the reflection ripples and "Don't look too closely." appears; on touch screens it wakes once it's well in view, and one tap goes through. It's a real button with a label for screen readers. Without WebGL the baked mirror stays and still opens.
- **The passage:** about 3.4 s (`site/js/reality/portal.js`). The woods darken while the floor grows around the mirror and slides it to the centre, the reflection turns and falls inward, and when the glass fills the screen it becomes a tunnel of teal fog and beacon light that you push into. Then the screen flashes pale cyan. The flash holds still while the road is built behind it, so nothing stutters, then fades to reveal the road. The road's code, models and textures are fetched as soon as someone comes near the mirror. Skip or Esc jumps to the end. With reduced motion turned on, it's a short fade.
- **The way back:** a **"← Back to reality"** pill stays on every page while you're on the other side. Switching happens in place, and Back and Forward step between realities. `?reality=other` links straight in.

**The walk** (at eye height, driven by scroll)
1. **The road:** you stand on a long, empty, rain-wet road in a dark valley.
   - Tall steel road lights stand on the verge, each with a curved arm and a flat LED head reaching out over the asphalt. They recede in a line of bright points toward the peaks.
   - It rains the whole way. The rain is all but invisible in the dark and sparkles where it falls through a lamp's light, most of all when the lamp is behind it.
   - Each lamp's reflection on the wet asphalt is smeared into a long vertical streak, rings spread across the puddles, and splashes flick up off the road around you. The reflections are deliberately soft, and the rain is thin, soft-edged streaks (about a pixel wide, no hard rectangles).
2. **A few steps on:** the peaks open up, with ridgelines layered into the fog behind them, under a starry teal sky. A vast glowing shape hangs between the peaks.
3. **The spectrum road:** the lamps sweep from cyan through green, yellow and orange to magenta.
   - Each one leaves a hot white core, a soft glow in the wet air, a bell of light falling to the road with rain streaking through it, and an oval pool on the ground.
   - The odd lamp's driver is failing and stutters. One is dead.
4. **The doorways:** each exploration stands on a stepped stone plinth as a glowing door in the colour of its stretch of lamps, with a ring of runes on the ground in front. A hologram in each shows its number and title. Hovering glitches it, and clicking opens the exploration.
5. **The end:** two small figures in long coats on the road, under the light.

**The beacon** is a wireframe of glowing tubes that slowly turns and re-forms between solids (cube, octahedron, dodecahedron, tetrahedron). Drag it with the mouse to spin it: it follows the pointer with an ease-in and glides to a stop (a plain click still re-forms it; not with reduced motion).
- **The key light:** it rims the peaks and the figures, and on desktops it casts light shafts through the fog.
- **Clicking it:** moves it on to the next shape.
- **Discoveries** (the beacon, the figures) make the world stranger: lamps drift through colours, neon stutters, and a second, smaller solid appears inside the beacon.

**How it's built**
- **Surface textures (`world_textures.py`, headless Blender + numpy, seeded):**
  - Four tileable sets, all original and procedural: asphalt, rock, concrete and metal.
  - Each set is a colour + roughness map and a normal + cavity map, saved as WebP in `site/assets/world/tex/`.
  - About 1.9 MB at 1024 px for desktops, and smaller 512 px (`-m`) versions for phones. Lazy-loaded with the world.
- **Blender (`world_build.py`, headless, seeded, so it rebuilds identically):**
  - **The valley terrain:** domain-warped, ridged peaks with gullies and faint strata, two distant ridgeline curtains, and a flat corridor for the road.
  - **Props:**
    - **The road light:** a concrete footing, a tapered pole, a swept arm and an LED head with its emitter.
    - **The door:** a frame on a plinth with runes, and its screen.
    - **The figures.**
  - **Lamp layout:** about 30 m apart, staggered, with a little jitter in spacing, turn and lean. A few flicker and one is dead.
  - **Exports:**
    - Draco GLBs in `site/assets/world/` (about 160 KB).
    - `world.json`, holding the lamps (hue, turn, lean, state), doors, light sources and the camera path.
  - **Surface types** (metal, rock, neon, lamp emitter, concrete, screen) travel in the vertex colour, for the web shader.
- **Web (`site/js/reality/`):**
  - **`env-world.js` builds the scene:**
    - **Lamps:** instanced, each with its own colour and per-frame brightness (flicker), with glows and light bells hung from each lamp's head.
    - **The beacon:** the morphing shape, and the starry sky.
    - **Weather:** the wet ground (a Reflector on desktop), rain and splashes, and mist sheets.
    - **Interaction:** picking.
    - **Post:** light shafts, bloom, a light lens, and ambient occlusion only when frames prove there's room.
  - **`world-shaders.js` holds the shading:**
    - **Textures:** projected in world space, so no UVs are needed. Their normal maps feed every light.
    - **Light:** the beacon as key light, with rim lighting on edges that face it. The road lights shine down as spots, and the 8 nearest light sources are used.
    - **The wet road:** puddles, rain rings, and lamp reflections stretched into streaks. On desktops the mirror image is smeared vertically; on phones the streaks are computed directly.
    - **Rain:** about a pixel wide at any distance, with each drop lit by the lamps it passes, strongest when they're behind it.
    - **Air:** fog that thickens near the ground and with distance.
  - `lab/lab.js` maps scroll to the camera stops: the road → the valley opens → door 1 → 2 → 3 → the beacon.
  - **`other.js` mounts it all in place:**
    - The Lab goes up straight away; the road is built behind it and handed over when it's ready.
    - It pauses when the tab is hidden, and falls back to a 2D colour world without WebGL (the Lab works the same over it).
    - If real frames run slow, it steps quality down: ambient occlusion first, then the light shafts, then resolution.
    - `?quality=high` or `?quality=low` forces the desktop or phone version, for testing.
    - `boot.js` and `state.js` are the only parts every visitor loads.
- **Cost on a laptop's built-in graphics:** about 13–23 ms of GPU time per frame at 1280×800, measured with GPU timer queries at each stop. Phones get the 512 px textures, a third of the rain, fewer splashes, no mirror and no light shafts.

**Dependencies:** loaded as pinned ES modules from jsDelivr (import map in each page), only when someone goes through (the English homepage also uses gsap for its headline).
- **three@0.169.0:** rendering, GLTF + Draco, instancing, Reflector, post-processing.
- **gsap@3.12.5:** the portal timeline.

**Rebuild the world**
```
blender -b --factory-startup --python world_textures.py
blender -b --factory-startup --python world_build.py
```
The road, lamp spacing and colours, door positions, beacon and camera stops are in the "layout" section at the end of `world_build.py`.

Earlier versions are kept, not deployed: the neon megacity in `archive/city/`, and the alley walk (with its detail pass) in `archive/alley/`.

## Readable by AI agents (and screen readers)
Everything a person learns from the site is also plain text in the HTML. The forest, weather and hover effects are decoration on top.
- **Counting numbers** (`[data-count]`, homepage) keep their final value in the page text at all times. `js/scenes.js` puts the moving number in `data-now` and `css/style.css` draws it on top. Never write it into the text: until 1 January 2027 the script did, and crawlers that run scripts could read "0 downloads".
- **No duplicated text:** decorative labels such as the "design" layer tag and the placeholder artwork titles are drawn by CSS, so an agent reading the page text sees each word once. Letter animations wrap the real characters rather than copies.
- **Structured data:** JSON-LD in `index.html` (`Person`, `ProfilePage` and `WebSite`), `work.html` (`CollectionPage` listing the projects), every project and perspective (`Article`, with its public sources as `citation`), `about.html` and the Lab.
- **`site/llms.txt`:** a short Markdown summary for AI agents.
- **`site/work.md`:** the Work page as Markdown.
- **`site/robots.txt`:** welcomes search engines, AI search and four AI training controls, refuses the other training crawlers. See "Positioning and search" above.
- **`site/sitemap.xml`:** lists the pages.
- **When you add real content,** update it in four places: the HTML, the JSON-LD blocks, `llms.txt` and `work.md`.

## Work page: inside the cabin
Removed on 29 December 2026 and brought back the next day: in a user test, people looked for "Work" in the menu, scrolled too far to find the projects and wanted them all in one place. Clicking the cabin on the homepage walks in and opens it (`site/js/main.js`). The menu's Work link opens it straight away.

- **The project list** under the introduction (`.work-list`) names every project. A name goes to its book, open. So does "← Work" on a project page (`work.html#project-N`).
- **The room** (`site/js/work.js`) is the cabin interior, with the live time of day and weather in the window, for the place selected.
- **Each project is a book that opens as you scroll.** The left page has the title, role, a summary and the link; the right page has one picture. It is CSS 3D: `watchBooks()` sets `--open` and `--shots` (0 to 1) on each `.project`. Without JavaScript, or with reduced motion, the books sit open. Clicking a book anywhere opens its page (`data-href`).
- **To add a book:** copy an `<article class="project">`, give it a new `project-N` id, set the `<h2>` and `data-title` (the cover), and add it to the list. Its cloth colour goes in `site/css/work.css`, by id.
- **The credits** to Open-Meteo and RainViewer are here and in the homepage footer. Their terms ask for the links: keep them.

## The project pages
- **QueerAmerica.co** lives at `site/work/queeramerica.html`. Its styles are the "case study pages" block in `site/css/inside.css`, and `site/js/case.js` eases the sections in as you scroll.
- **Adding your images:** every image spot is a `<figure class="ph">` with a placeholder `<div class="ph-frame" role="img" aria-label="…">`. Replace that div with `<img src="../assets/queeramerica/hero.webp" alt="Describe the image">` and it keeps the same shape and rounded corners. Put the files in `site/assets/queeramerica/` (WebP, about 1600 px wide for the hero and wide shots, 1000 px for the rest). Remove the "to come" caption or rewrite it as a real caption.
- **Language:** the case study is in English only for now.
- **Fast Track and Developer experience case studies: offline** since 25 Dec 2026, for the same reason (Julie's employment contract covers that work). Their pages, the Fast Track screenshots, their unused book pictures (`assets/work/pol-dx-*`, `pol-ft-*`, `pol-ai-*`) and their sitemap, llms.txt and Markdown entries were removed. Restore from commit `6708c1f` if Julie gets written approval.
- **`work/developer-experience.html` is now a perspective, not that case study:** "Designing beyond the interface", an independent essay on developer and AI agent experience. It must stay independent of Julie's employer: never name it or use its internal projects, research, metrics, frameworks or assets. Stripe is named only as public evidence (its 2026 developer keynote, checked 27 December 2026). The "1 in 3" figure is from Stanford's 2026 AI Index, technical performance chapter (checked 29 December 2026; it covers structured benchmarks, so keep "test tasks"). Never link job descriptions: those links expire. The examples are fictional (Tablewise, a made-up reservation app). Its styles are in `css/perspective.css`. The two reservation apps that explain an API in plain language play once when they come into view, with a "Play again" button (`js/explain.js` plays any `[data-explain]` figure; the timing is in `css/perspective.css`). The homepage "Designing for developers" card shows this page's opening picture (styles `.dx-*` in `css/style.css`; change both together).
- **`work/agentic-future.html` is a perspective:** "Designing for an agentic future". Its address was `work/ai-transformation.html` until 30 December 2026; `netlify.toml` forwards the old one, so keep those redirects. Same rule as the other one: independent of Julie's employer, never naming it or using its research, frameworks, metrics or designs, and with no advertising examples. Sources are linked in the text (read 27 December 2026). Its figures are in `css/agentic.css`. It doesn't use this site as an example, in words or pictures (Julie's choice, 28 December 2026).
- **`work/beyond-figma.html` is a perspective:** "Beyond Figma: Giving designers ownership of the experience". Same rule: a point of view from public sources, linked in the text (read 28 December 2026), never about work at Julie's employer. No links to job posts. Its one figure is the opening picture: a clearer button label goes from the design through review to the live product, in an 8-second loop (`.bh-*` in `css/perspective.css`). The homepage card has its own picture, the short way from idea to product (`.sw` in `css/style.css`). Last showcase on the homepage.
- **The old AI transformation case study stays offline.** It was published and taken down on 25 Dec 2026. Do not restore it, its demos or its pictures: they describe work covered by Julie's employment contract. The site makes no claim about Julie's AI work at their employer.

The project pages use the night interior of the cabin as a blurred backdrop. To re-render it:
```
blender -b --factory-startup --python cabin_interior.py      # add "-- quick" for a fast test
```
This writes `site/assets/interior-*.webp` and `interior.json`. The project pages only use the two `-night` pictures; the Work page uses all four.

## Projects and perspectives: the template
The pages in `site/work/` were shortened on 28 December 2026 so a hiring manager finds the important things in under a minute. Same sections, same order, on every page of a type:
- **Project** (about 900 words, deepened on 29 December 2026 to sit closer to the perspectives): hero, Impact at a glance, Context, Problem, Research (or Evidence, when there was no formal research), Decisions, Leadership, Solution, Results, Learnings. Each finding says what it changed. Each decision says what we knew, what we chose and what it cost. Leadership says what Julie owned, handed over and influenced. Stop short of 900 when the facts run out.
- **Perspective** (900 to 1,100 words, Julie's target): hero, Key takeaways (three one-line statements, no explanation under them; a figure gets its source), Context, The challenge, My perspective, Evidence, The objection, Implications, Conclusion. These argue a point of view; they don't report on Julie's projects.
- **Rules:** result or thesis first; no paragraph over four sentences; three to five points in a list; pictures only where they show something the text can't; a number appears once, at the top; only facts Julie can back up.
- **Styles:** `.cs-brief`, `.cs-takeaways`, `.cs-points` and `.cs-side` in `site/css/case.css`. Copy a page to start a new one.
- **The longer versions**, with their styles and scripts (including the animated user journey, `flow.js`), are in `drafts/long-versions/` on this Mac only. The 500-word versions of the two projects are in `drafts/short-versions/`.

## Sound: removed
The site has no sound since 28 December 2026. The code and clips (`js/sound.js`, `js/reality/world-sound.js`, `assets/audio/`) are in the history up to commit `6fb5298`; the raw recordings are still in `audio-src/`.

## The footer: the forest floor
Every page ends on the floor of the same woods: fallen aspen leaves in the dark, with pale trunks fading up into the page. The cursor (or a finger) blows the leaves gently aside, and they settle where they land. `site/js/footer.js` adds it to the page's `<footer class="site-foot">`, so each page needs only its `<script type="module" src="js/footer.js">` line. The styles are under `.floor` in `site/css/style.css`.

- **Images:** `floor-{desktop,mobile}.webp` (the ground) and `floor-leaves.webp` (8 single leaves from above, on a transparent strip, that the script draws and moves). They load only when the footer comes near.
- **Snow:** when the selected place is snowing, it uses `floor-*-snow.webp` and `floor-leaves-snow.webp`: snow on the ground, a few frosted leaves on top, and falling flakes. On the homepage it follows the Bordeaux/Aspen switch. Other pages check the weather themselves. Preview with `?weather=snow`.
- **Reduced motion:** the leaves are drawn once and don't move, and no snow falls.

## Colours (the cozy woods)
The woods are soft blue: `--accent` (#9cc8ff) and `--accent-deep` at the top of `site/css/style.css` drive links, highlights, icons and hover effects. The cabin's window glow, stove, lamps and falling leaves are blue too, in the renders (`cabin_dusk.py`, `cabin_interior.py`) and in the WebGL glow (`site/js/shaders.js`). `recolor_blue.py` is the one-off script that moved every warm orange/brown in the CSS to the matching blue while keeping its lightness. Run it again on new files if you add warm colours.

## Regenerate the images (Blender 5.2, headless)
The scenes were built in Blender 5.2 and also open and render in Blender 4.5 LTS (used on the Intel Mac). Expect a "loss of data" warning when opening them in 4.5. It's harmless here.
```
blender -b aspen_forest.blend --python cabin_dusk.py          # -> aspen_cabin_dusk.blend
blender -b aspen_cabin_dusk.blend --python export_web.py      # -> site/assets (add "-- quick" for a fast test)
#   options after "--":  quick  nodata (skip the data pass)  presets=night,day (only some lighting)
#   lighting presets live in PRESETS at the top of export_web.py
blender -b --factory-startup --python compress_data.py -- site/assets   # data PNG -> WebP

# snow: bare aspens and a snowy floor, roof and branches (saves a separate file, never touches the dusk one)
blender -b aspen_cabin_dusk.blend --python snow_scene.py      # -> aspen_cabin_snow.blend
blender -b aspen_cabin_snow.blend --python export_web.py -- snow nodata   # -> forest-*-{night,dusk,overcast}-snow.webp

# footer: the forest floor and the leaves the cursor blows
blender -b --factory-startup --python forest_floor.py                 # -> forest_floor.blend
blender -b forest_floor.blend --python mirror.py                      # adds the mirror -> mirror.glb, mirror.json, mirror-cracks.webp ("export" to only re-export)
blender -b forest_floor.blend --python forest_floor.py -- render      # -> floor-*.webp, floor-leaves*.webp ("quick" for a test, "sprites" for the leaves only)
```
Re-run `mirror.py` after rebuilding the floor; re-render the plates after moving the mirror or a camera, so the live glass and the baked mirror stay lined up.
Then delete `site/assets/data-*.png`.

Other files:
- `aspen_forest.py` builds the forest from scratch.
- `aspen_forest.blend` is the golden-hour scene, without wind.
- `aspen_wind.py` is the old wind setup. It is no longer used.
