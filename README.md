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
| The interactive web: circles and lines | `content/web.yml` |
| A case study | `content/case-studies/*.md` |
| The other pages | `content/pages/*.md` |
| Colors, type, layout | `static/css/style.css` |

## The code

| File | What it does |
|---|---|
| `build.py` | Reads `content/`, fills `templates/`, writes `docs/` |
| `webgraph.py` | Works out where every circle and line of the web goes |
| `static/js/hero.js` | Homepage animation: lab plate to field |
| `static/js/web.js` | Clicks on the web, and the preview form |
| `static/js/site.js` | Phone menu, and starting animations on scroll |

JavaScript is used only for things that react while someone is looking at the
page. Everything that can be worked out ahead of time is done in Python.

## Add a case study

1. Copy a file in `content/case-studies/` and change its text. The top block sets
   the title, order, photo and headline number.
2. In `content/web.yml`, add a node with `kind: case` and `slug:` set to the new
   file's name, plus any new labs, partners or needs, and the links between them.
3. Build. The web lays itself out again. A misspelled link stops the build with a
   message saying which one.
