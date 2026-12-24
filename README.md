# Anneal: From Lab to Field

An initiative connecting synthetic biology and global development. ("Anneal" is
a working name.) The site is built with Python and served by GitHub Pages from
`docs/`.

## Build it

```bash
pip install -r requirements.txt

# Preview on your own computer, then open http://localhost:8000
python build.py
python -m http.server 8000 --directory docs

# Before committing: the production build, with the right links for GitHub Pages
python build.py --base-url /SynBio-lab2field
```

`docs/` is rewritten by every build, so never edit files in it by hand.

## Where things are

| To change | Edit |
|---|---|
| The project's name, tagline or menu | `content/site.yml` |
| Homepage wording | `content/home.yml` |
| The interactive web: technologies, ideas and the checklist | `content/web.yml` |
| The choices on the "Join the web" form | `content/connect.yml` |
| A case study | `content/case-studies/*.yml` |
| The problems and the stages from idea to everyday use | `content/problems.yml` |
| The "How it works" drawings | `templates/drawings/` (its `README.md` explains the animation) |
| The other pages | `content/pages/*.md` |
| Which color palette and fonts to use | `look:` in `content/site.yml` |
| The palettes and font sets themselves | `content/themes.yml` |
| Layout and spacing | `static/css/style.css` |

## The code

| File | What it does |
|---|---|
| `build.py` | Reads `content/`, fills `templates/`, writes `docs/` |
| `stories.py` | Loads the case studies, numbers their sources, and checks for typos |
| `riverweb.py` | Places the web's rivers (problems), stones and threads (technologies) |
| `themes.py` | Turns `content/themes.yml` into CSS and checks that text is readable |
| `water.py` | Works out the wavy edges and the river beside a timeline |
| `make_capsid.py` | Draws the virus icon from the geometry of an icosahedron (run by hand) |
| `static/js/hero.js` | Homepage animation: lab plate to water to field |
| `static/js/looks.js` | The "Try a look" panel, only in builds made with `--looks` |
| `static/js/web.js` | Clicks on the web, the mist, the search box and the preview form |
| `static/js/site.js` | Phone menu, and starting animations on scroll |

JavaScript is used only for things that react while someone is looking at the
page. Everything that can be worked out ahead of time is done in Python.

## Choosing the look

The site uses the palette and font set named under `look:` in `content/site.yml`.
All the others stay in `content/themes.yml`. To compare them on the page, build a
copy with the "Try a look" panel:

    python build.py --looks

Build again without `--looks` before you commit, so that visitors to the public
site do not see the panel and download only the fonts they need.

## Add a case study

1. Copy a file in `content/case-studies/` and change its text. The fields at the
   top set the title, order, picture and headline number. `story` is a list of
   scenes. The `kind` of each scene is the name of a template in
   `templates/scenes/`, and the comment at the top of that template says which
   fields it takes:

   | Kind | What it shows |
   |---|---|
   | `chapter` | words, beside a photo or one big fact |
   | `timeline` | events along a river |
   | `how` | an animated drawing with short steps |
   | `dots` | counts out of a total, such as 51 of 57 |
   | `bars` | lengths to compare |
   | `facts` | a few numbers |
   | `split` | two lists side by side |
   | `quote`, `care` | someone's words, or a warning |

   A case without a photo needs a drawing in `templates/art/` with the same name.
   Check every number against the original paper, list the paper under `sources`,
   and point to it in the text with `[@its-name]`. The build stops if a name has
   a typo or a source is never used.
2. In `content/web.yml`, add a stone whose `id` is the new file's name. It needs
   a `label`, what is `missing`, its `threads` (technologies) and its `checks`
   (the checklist). The problem and stage come from the case study.
3. Build. The rivers grow to fit. A misspelled id, or a case study without a
   stone, stops the build with a message saying which one.

## Add an idea to the web

Copy any stone in `content/web.yml` that has a `river` and a `stage`. Use stage
-1 for something nobody has built and 0 when only the parts exist. Say in
`missing` what stands in the way, and whose idea it is.
