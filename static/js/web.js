/* The interactive web: what happens when someone selects something.

   WHY JAVASCRIPT: Python has already drawn the web (webgraph.py chose every
   position). Reacting to a click happens in the visitor's browser, after
   Python has finished, and browsers only run JavaScript.

   So this file never decides where things go. It adds and removes CSS classes
   ("is-dim", "is-on") and rewrites the text panel. The one exception is the
   form on connect.html, which has to find a free spot for the visitor.

   READING THIS AS A PYTHON PROGRAMMER
     {a: 1}                      a dict (called an object); read it as d.a or d["a"]
     list.filter(x => test)      [x for x in list if test]
     list.map(x => f(x))         [f(x) for x in list]
     new Set([...])              set([...])
     `Hello ${name}`             f"Hello {name}"                                */

const box = document.querySelector("[data-web]");
const panel = box.querySelector("[data-panel]");
const web = JSON.parse(box.querySelector("[data-web-json]").textContent);   // like json.loads
const siteRoot = document.querySelector(".site-title").href.replace("index.html", "");
const panelAtStart = [...panel.childNodes];      // kept, to restore on "clear"
let selected = null;                             // id of the selected circle

// ---- Highlighting ----------------------------------------------------------
function highlight(nodeIds, isLinkOn) {
  // Everything in nodeIds stays bright and the rest fades. isLinkOn is a
  // function that takes a line's two ends and answers true or false.
  box.classList.add("is-active");
  for (const el of box.querySelectorAll("[data-node]")) {
    el.classList.toggle("is-dim", !nodeIds.has(el.dataset.node));
    el.classList.toggle("is-on", el.dataset.node === selected);
  }
  for (const el of box.querySelectorAll(".web-links path")) {
    const on = isLinkOn(el);
    el.classList.toggle("is-dim", !on);
    el.classList.toggle("is-on", on);
    // Lines are drawn from a to b; if we selected b, run the effect backward
    el.classList.toggle("is-reversed", el.dataset.b === selected);
  }
}

function clear() {
  selected = null;
  box.classList.remove("is-active");
  for (const el of box.querySelectorAll(".is-dim, .is-on")) el.classList.remove("is-dim", "is-on");
  for (const b of box.querySelectorAll("[data-kind]")) b.setAttribute("aria-pressed", false);
  panel.replaceChildren(...panelAtStart);
}

// ---- The text panel --------------------------------------------------------
function make(tag, text, className) {
  // Build one HTML element. textContent treats the text as plain text, so
  // nothing a visitor types into the form can turn into code.
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function select(id) {
  selected = id;
  for (const b of box.querySelectorAll("[data-kind]")) b.setAttribute("aria-pressed", false);
  const node = web.nodes[id];
  const links = web.links.filter((l) => l.a === id || l.b === id);
  const near = new Set([id, ...links.map((l) => (l.a === id ? l.b : l.a))]);
  highlight(near, (el) => el.dataset.a === id || el.dataset.b === id);

  const list = make("ul", "", "web-list");
  for (const link of links) {
    const other = link.a === id ? link.b : link.a;
    const item = make("li", "", link.gap ? "is-gap" : "");
    const jump = make("button", web.nodes[other].label);     // walk along the web
    jump.type = "button";
    jump.addEventListener("click", () => select(other));
    item.append(jump, make("span", (link.gap ? "Not built yet. " : "") + link.note));
    list.append(item);
  }

  const parts = [make("p", node.kind_label, "kicker"), make("h3", node.label), make("p", node.text)];
  if (node.slug) {
    const a = make("a", "Read the case study", "button button--lime");
    a.href = `${siteRoot}case-studies/${node.slug}.html`;
    parts.push(a);
  }
  const back = make("button", "Show the whole web", "web-clear");
  back.type = "button";
  back.addEventListener("click", clear);
  panel.replaceChildren(...parts, list, back);
}

function showKind(kind, button) {
  if (button.getAttribute("aria-pressed") === "true") return clear();   // press again to undo
  clear();
  button.setAttribute("aria-pressed", true);
  if (kind === "gap") {
    const gaps = web.links.filter((l) => l.gap);
    highlight(new Set(gaps.flatMap((l) => [l.a, l.b])), (el) => el.classList.contains("is-gap"));
  } else {
    const ids = Object.keys(web.nodes).filter((id) => web.nodes[id].kind === kind);
    highlight(new Set(ids), () => false);
  }
}

// ---- Clicks and keys -------------------------------------------------------
// One listener on the whole box, instead of one per circle: it looks at what
// was clicked. This also covers the visitor's circle, which is added later.
box.addEventListener("click", (event) => {
  const node = event.target.closest("[data-node]");
  const kind = event.target.closest("[data-kind]");
  if (node) select(node.dataset.node);
  else if (kind) showKind(kind.dataset.kind, kind);
  else if (event.target.closest(".web-stage")) clear();      // empty space
});
box.addEventListener("keydown", (event) => {
  const node = event.target.closest("[data-node]");
  if (node && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();                                  // stop space from scrolling
    select(node.dataset.node);
  }
  if (event.key === "Escape") clear();
});

// ---- Draw the lines in when the web first scrolls into view ----------------
new IntersectionObserver((entries, observer) => {
  if (entries[0].isIntersecting) {
    box.classList.add("is-seen");
    observer.disconnect();
  }
}, { threshold: 0.15 }).observe(box);

// ---- The form on connect.html: put the visitor on the web ------------------
const form = document.querySelector("[data-join]");

function freeSpot(drawing, interests) {
  // Aim for the average position of the chosen interests, then test a grid of
  // points and take the closest one that is clear of every other circle.
  const spots = Object.entries(drawing.spots).filter(([id]) => id !== "you");
  const chosen = interests.map((id) => drawing.spots[id]);
  const goalX = chosen.reduce((sum, s) => sum + s[0], 0) / chosen.length;
  const goalY = chosen.reduce((sum, s) => sum + s[1], 0) / chosen.length;
  let best = null, bestScore = Infinity;
  for (let x = 45; x < drawing.width - 45; x += 10) {
    for (let y = 35; y < drawing.height - 60; y += 10) {
      const room = Math.min(...spots.map(([id, s]) => {
        const labelMiddle = s[1] + 18;       // each circle has a label under it
        return Math.hypot((x - s[0]) * 0.8, y + 10 - labelMiddle) - web.nodes[id].radius;
      }));
      // Being cramped costs far more than being a bit further away
      const score = Math.hypot(x - goalX, y - goalY) + Math.max(0, 48 - room) * 30;
      if (score < bestScore) { bestScore = score; best = [x, y]; }
    }
  }
  return best;
}

function svg(tag, attributes) {
  // SVG elements need this longer spelling of document.createElement
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  return el;
}

function joinWeb(event) {
  event.preventDefault();                    // do not reload the page
  const answers = new FormData(form);
  const interests = answers.getAll("interest");
  const error = form.querySelector("[data-error]");
  error.textContent = interests.length ? "" : "Choose at least one technology or need to appear on the web.";
  if (!interests.length) return;

  // Remove the previous "you", if the form was used before
  for (const el of box.querySelectorAll('[data-node="you"], [data-a="you"]')) el.remove();
  web.links = web.links.filter((l) => l.a !== "you");

  // Add the visitor to the same data that select() reads
  const name = answers.get("who").trim() || "You";
  web.nodes.you = {
    kind: "you", kind_label: answers.get("role"), label: name, radius: 24,
    text: answers.get("work").trim() || nearestCases(interests),
  };
  for (const id of interests) {
    web.links.push({ a: "you", b: id, gap: false, note: web.nodes[id].text });
  }

  for (const [drawingName, drawing] of Object.entries(web.drawings)) {
    const picture = box.querySelector(`[data-drawing="${drawingName}"]`);
    const [x, y] = freeSpot(drawing, interests);
    drawing.spots.you = [x, y];
    for (const id of interests) {
      const [x2, y2] = drawing.spots[id];
      picture.querySelector(".web-links").append(
        svg("path", { d: `M${x} ${y} L${x2} ${y2}`, class: "is-built", pathLength: 1, "data-a": "you", "data-b": id }));
    }
    const group = svg("g", { class: "node node--you", "data-node": "you", transform: `translate(${x} ${y})`,
                             tabindex: 0, role: "button", "aria-label": `${name}, you` });
    const label = svg("text", { y: 42 });
    label.textContent = name.length > 20 ? name.slice(0, 19) + "…" : name;
    group.append(svg("circle", { class: "disc", r: 24 }), label);
    picture.append(group);
  }

  select("you");
  // Two drawings hold a "you" circle, but only one is showing on this screen
  const mine = [...box.querySelectorAll('[data-node="you"]')].find((el) => el.getClientRects().length);
  mine.scrollIntoView({ block: "center" });  // smooth or instant: CSS decides
}

function nearestCases(interests) {
  // Case studies one step away from anything the visitor chose
  const names = new Set();
  for (const l of web.links) {
    for (const [from, to] of [[l.a, l.b], [l.b, l.a]]) {
      if (interests.includes(from) && web.nodes[to].kind === "case") names.add(web.nodes[to].label);
    }
  }
  return names.size ? `Closest case studies: ${[...names].join(", ")}.`
                    : "No case study connects to these yet, which makes this a gap worth filling.";
}

if (form) form.addEventListener("submit", joinWeb);
