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
  for (const fact of node.facts || []) parts.push(make("p", fact));     // only the visitor has these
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

function freeSpot(drawing, goal, wanted) {
  // Test a grid of points and take the one closest to `goal` that is clear of
  // every circle already there. `wanted` is how much space we would like around
  // it. Also returns how much room that point really has.
  const spots = Object.entries(drawing.spots);
  let best = null, bestScore = Infinity, bestRoom = 0;
  for (let x = 45; x < drawing.width - 45; x += 10) {
    for (let y = 35; y < drawing.height - 60; y += 10) {
      const room = Math.min(...spots.map(([id, s]) => {
        const labelMiddle = s[1] + 18;       // each circle has a label under it
        return Math.hypot((x - s[0]) * 0.8, y + 10 - labelMiddle) - web.nodes[id].radius;
      }));
      // Being cramped costs far more than being a bit further away
      const score = Math.hypot(x - goal[0], y - goal[1]) + Math.max(0, wanted - room) * 30;
      if (score < bestScore) { bestScore = score; best = [x, y]; bestRoom = room; }
    }
  }
  return { spot: best, room: bestRoom };
}

function middle(points) {
  // The average position of a list of [x, y] points
  const sum = (axis) => points.reduce((total, p) => total + p[axis], 0);
  return [sum(0) / points.length, sum(1) / points.length];
}

function svg(tag, attributes) {
  // SVG elements need this longer spelling of document.createElement
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  return el;
}

function wrap(text) {
  // Split a label into at most two lines of about 15 letters, as webgraph.py does
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (longer.length <= 15 || !lines.at(-1)) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  const short = lines.slice(0, 2).map((l) => (l.length > 18 ? l.slice(0, 17) + "…" : l));
  if (lines.length > 2) short[1] += "…";
  return short;
}

function addCircle(picture, id, [x, y]) {
  const node = web.nodes[id];
  const group = svg("g", { class: `node node--${node.kind} is-new`, "data-node": id, "data-added": "",
                           transform: `translate(${x} ${y})`, tabindex: 0, role: "button",
                           "aria-label": `${node.label}, ${node.kind_label}` });
  const label = svg("text", { y: node.radius + 18 });
  wrap(node.label).forEach((line, i) => {
    const part = svg("tspan", { x: 0, dy: i ? 16 : 0 });
    part.textContent = line;
    label.append(part);
  });
  group.append(svg("circle", { class: "disc", r: node.radius }), label);
  picture.append(group);
}

function chosen(answers, name) {
  // The ticked options of one group, plus whatever was typed under "Other"
  const other = form.querySelector(`[data-other="${name}"]`).checked ? answers.get(`${name}-other`) : "";
  const typed = other.split(",").map((s) => s.trim()).filter((s) => s)
                     .map((s) => s[0].toUpperCase() + s.slice(1));
  return [...answers.getAll(name), ...typed];
}

function removeVisitor() {
  // Undo the last time the form was used: circles, lines, positions and data
  for (const el of box.querySelectorAll("[data-added]")) el.remove();
  web.links = web.links.filter((l) => l.a !== "you");
  for (const id of Object.keys(web.nodes)) {
    if (id !== "you" && !id.startsWith("new-")) continue;
    delete web.nodes[id];
    for (const drawing of Object.values(web.drawings)) delete drawing.spots[id];
  }
}

function joinWeb(event) {
  event.preventDefault();                    // do not reload the page
  const answers = new FormData(form);
  const error = form.querySelector("[data-error]");
  error.textContent = "";

  // "Other" is ticked but its box is empty: point at the box
  for (const tick of form.querySelectorAll("[data-other]:checked")) {
    const input = form.querySelector(`[name="${tick.dataset.other}-other"]`);
    if (!input.value.trim()) {
      error.textContent = "You chose Other. Tell us what it is, or untick it.";
      input.focus();
      return;
    }
  }

  removeVisitor();
  // Topics are either circles we already have (by id) or new ones (by name)
  const interests = new Set(answers.getAll("interest"));
  const known = Object.entries(web.nodes);
  let count = 0;
  for (const [kind, kindLabel] of [["tech", "Technology, new to the web"], ["need", "Need, new to the web"]]) {
    for (const label of chosen(answers, kind)) {
      // Someone may type the name of a circle that exists: use that one
      const match = known.find(([, n]) => n.label.toLowerCase() === label.toLowerCase());
      if (match) { interests.add(match[0]); continue; }
      const id = `new-${count++}`;
      web.nodes[id] = { kind, kind_label: kindLabel, label, radius: 17,
                        text: "Not on the web yet. You brought it here." };
      interests.add(id);
    }
  }
  if (!interests.size) {
    error.textContent = "Choose or type at least one technology or need to appear on the web.";
    return;
  }

  // Add the visitor to the same data that select() reads
  const place = answers.get("place").trim();
  const looking = chosen(answers, "looking");
  web.nodes.you = {
    kind: "you", radius: 24,
    kind_label: chosen(answers, "role").join(", ") || "You",
    label: answers.get("who").trim() || "You",
    text: answers.get("work").trim() || nearestCases([...interests]),
    facts: [place && `Based in: ${place}`, looking.length && `Looking for: ${looking.join(", ")}`].filter((f) => f),
  };
  for (const id of interests) {
    web.links.push({ a: "you", b: id, gap: false, note: web.nodes[id].text });
  }

  for (const [drawingName, drawing] of Object.entries(web.drawings)) {
    const picture = box.querySelector(`[data-drawing="${drawingName}"]`);
    // The visitor goes near the circles they chose, or in the middle if every
    // topic is new
    const near = [...interests].filter((id) => drawing.spots[id]).map((id) => drawing.spots[id]);
    const goal = near.length ? middle(near) : [drawing.width / 2, drawing.height / 2];
    drawing.spots.you = freeSpot(drawing, goal, 48).spot;
    const you = drawing.spots.you;

    // New topics go level with the visitor, among others of their kind
    for (const id of interests) {
      if (!id.startsWith("new-")) continue;
      const alike = known.filter(([, n]) => n.kind === web.nodes[id].kind).map(([key]) => drawing.spots[key]);
      const [x, y] = middle(alike);
      const { spot, room } = freeSpot(drawing, drawing.flow === "x" ? [x, you[1]] : [you[0], y], 66);
      // A full picture has no space left. The topic still appears in the panel.
      if (room > 38) drawing.spots[id] = spot;
    }
    for (const id of interests) {
      if (!drawing.spots[id]) continue;
      const [x2, y2] = drawing.spots[id];
      picture.querySelector(".web-links").append(
        svg("path", { d: `M${you[0]} ${you[1]} L${x2} ${y2}`, class: "is-built", pathLength: 1,
                      "data-a": "you", "data-b": id, "data-added": "" }));
      if (id.startsWith("new-")) addCircle(picture, id, [x2, y2]);
    }
    addCircle(picture, "you", you);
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
