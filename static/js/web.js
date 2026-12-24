/* The interactive web: what happens when someone selects something.

   WHY JAVASCRIPT: Python has already drawn the web (riverweb.py chose every
   position, _web.html wrote every word). Reacting to a click happens in the
   visitor's browser, after Python has finished, and browsers only run
   JavaScript. So this file only decides what is lit, what is under the mist,
   and which text to copy into the panel.

   THE STATE is three variables. Every click changes them and calls draw().
     picked   the problems, technologies and checklist question chosen
     opened   the stone whose details are showing, or null
     mist     how many columns are covered, counted from the left

   READING THIS AS A PYTHON PROGRAMMER
     list.filter((x) => test)    [x for x in list if test]
     list.map((x) => f(x))       [f(x) for x in list]
     list.some((x) => test)      any(test for x in list)
     new Set([...])              set([...])
     [...thing]                  list(thing)
     `Hello ${name}`             f"Hello {name}"                                */

const box = document.querySelector("[data-web]");
const find = (selector) => [...box.querySelectorAll(selector)];
const panel = box.querySelector("[data-panel]");
const panelAtStart = [...panel.childNodes];      // kept, to restore later
const stones = find("[data-stone]");
const slider = box.querySelector("[data-mist]");
const cover = box.querySelector("[data-mist-cover]");
const listen = JSON.parse(box.querySelector("[data-words]").textContent);   // like json.loads

// Which group each id belongs to: "problem", "technology" or "check"
const groupOf = Object.fromEntries(listen.map((item) => [item.id, item.group]));
const titleOf = Object.fromEntries(listen.map((item) => [item.id, item.title]));

let picked = new Set();
let opened = null;
let mist = 2;
let loose = false;             // true after the form: any pick is enough to match
let visitor = null;            // filled in by the form on connect.html

const tagsOf = (stone) => stone.dataset.tags.split(" ");
const isHidden = (stone) => Number(stone.dataset.column) < mist;

function matches(stone) {
  // Does this stone fit what was picked? Within one group any pick will do
  // ("water OR food"). Between groups all must fit ("water AND CRISPR").
  const tags = tagsOf(stone);
  if (loose) return tags.some((tag) => picked.has(tag));
  return ["problem", "technology", "check"].every((group) => {
    const wanted = [...picked].filter((id) => groupOf[id] === group);
    return !wanted.length || wanted.some((id) => tags.includes(id));
  });
}

// ---- Drawing the current state ---------------------------------------------
function draw() {
  const active = picked.size > 0 || opened !== null;
  const openStone = stones.find((s) => s.dataset.stone === opened);
  // With a stone open, its own threads and river stay bright
  const bright = new Set(openStone ? tagsOf(openStone) : picked);

  for (const stone of stones) {
    const lit = openStone && !picked.size ? stone === openStone : matches(stone);
    stone.classList.toggle("is-dim", active && !lit && stone !== openStone);
    stone.classList.toggle("is-open", stone === openStone);
    stone.classList.toggle("is-misty", isHidden(stone));
  }
  // A picked problem lights the threads that run through it
  const reached = new Set(picked.size && !openStone ? stones.filter(matches).flatMap(tagsOf) : []);
  const pickedThread = [...bright].some((id) => groupOf[id] === "technology");
  for (const thread of find("[data-thread]")) {
    const id = thread.dataset.thread;
    thread.classList.toggle("is-on", bright.has(id) || (!pickedThread && reached.has(id)));
    thread.classList.toggle("is-dim", active);
  }
  const pickedRiver = [...bright].some((id) => groupOf[id] === "problem");
  for (const river of find("[data-river]")) {
    river.classList.toggle("is-dim", pickedRiver && !bright.has(river.dataset.river));
  }
  for (const button of find("[data-pick]")) {
    const id = button.dataset.pick;
    button.setAttribute("aria-pressed", picked.has(id));
    // Hint at what connects, but only in groups where nothing is picked yet
    const hint = groupOf[id] !== "check" && ![...picked].some((other) => groupOf[other] === groupOf[id]);
    button.classList.toggle("is-reached", hint && (openStone ? bright : reached).has(id));
  }
  slider.value = mist;
  const from = box.querySelectorAll(".web-axis li")[mist].firstChild.textContent.trim().toLowerCase();
  const says = mist ? `Showing: ${from}, and everything further along` : "Showing everything, ideas included";
  slider.setAttribute("aria-valuetext", says);   // read out instead of a number
  box.querySelector("[data-mist-says]").textContent = says;
  panel.classList.toggle("is-left", Boolean(openStone) && Number(openStone.dataset.column) > 2);
  box.style.setProperty("--mist", mist);         // CSS moves the cover
  box.classList.toggle("is-active", active);
  drawVisitor();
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

function button(text, className, action) {
  const el = make("button", text, className);
  el.type = "button";
  el.addEventListener("click", action);
  return el;
}

function show(...parts) {
  panel.replaceChildren(...parts);
  panel.scrollTop = 0;
}

const clearButton = () => button("Show the whole web", "web-clear", () => { clear(); goTo(""); });

function showStone() {
  // Copy the details that Python already wrote into the list below the map
  const parts = [...box.querySelector(`[data-details="${opened}"]`).cloneNode(true).childNodes];
  if (picked.size) parts.unshift(button("Back to the list", "web-clear web-back", () => { opened = null; draw(); showList(); }));
  show(...parts, clearButton());
}

function showList() {
  const found = stones.filter(matches);
  const covered = found.filter(isHidden);
  const ids = [...picked];
  const parts = [make("h3", ids.map((id) => titleOf[id]).join(" + "))];
  if (ids.length === 1) parts.push(make("p", box.querySelector(`[data-about="${ids[0]}"]`).textContent));
  if (visitor) parts.unshift(...visitorCard());
  if (!found.length) parts.push(make("p", "Nothing here connects these yet. That may be a gap worth filling."));

  const check = ids.find((id) => groupOf[id] === "check");
  const list = make("ul", "", "web-list");
  for (const stone of found.filter((s) => !isHidden(s))) {
    const item = make("li");
    item.append(button(stone.querySelector("span").textContent, "", () => open(stone.dataset.stone)));
    // With a checklist question picked, show how this stone answers it.
    // Otherwise show how far it has come.
    const answer = check && box.querySelector(`[data-details="${stone.dataset.stone}"] [data-check="${check}"]`);
    if (answer) item.append(...[".web-bar", ".web-why"].map((part) => answer.querySelector(part).cloneNode(true)));
    else item.append(make("span", stone.querySelector("small").textContent));
    list.append(item);
  }
  parts.push(list);
  if (covered.length) {
    const count = covered.length === 1 ? "1 more is" : `${covered.length} more are`;
    parts.push(make("p", `${count} under the mist.`),
               button("Lift the mist", "button button--lime", () => { mist = 0; draw(); showList(); }));
  }
  show(...parts, clearButton());
}

// ---- Changing the state ----------------------------------------------------
function clear() {
  picked.clear();
  opened = null;
  visitor = null;
  loose = false;
  box.querySelector("[data-heard]").textContent = "";
  draw();
  show(...panelAtStart);
}

function pick(id) {
  opened = null;
  if (picked.has(id)) picked.delete(id);
  else {
    // Only one checklist question at a time, or the panel would mix answers
    if (groupOf[id] === "check") for (const other of [...picked]) if (groupOf[other] === "check") picked.delete(other);
    picked.add(id);
  }
  if (!picked.size) return clear();
  draw();
  showList();
}

function open(id) {
  opened = id;
  // An idea can be opened from a link while it is still covered
  mist = Math.min(mist, Number(stones.find((s) => s.dataset.stone === id).dataset.column));
  draw();
  showStone();
}

function goTo(id) {
  // Put the choice in the address, so it can be shared, without scrolling
  history.replaceState(null, "", id ? `#${id}` : location.pathname);
}

// ---- Clicks and keys -------------------------------------------------------
// One listener on the whole box: it looks at what was clicked. That also
// covers the links and buttons that are copied into the panel later.
box.addEventListener("click", (event) => {
  const target = event.target.closest("[data-pick], [data-stone], .web-jumps a");
  if (target?.dataset.pick) { pick(target.dataset.pick); goTo([...picked].at(-1)); }
  else if (target?.dataset.stone) { open(target.dataset.stone); goTo(opened); }
  else if (target) { event.preventDefault(); picked.clear(); pick(target.hash.slice(1)); goTo(target.hash.slice(1)); }
});
box.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && (picked.size || opened)) { clear(); goTo(""); }
});

slider.addEventListener("input", () => {
  mist = Number(slider.value);
  const openStone = stones.find((s) => s.dataset.stone === opened);
  if (openStone && isHidden(openStone)) opened = null;
  draw();
  if (opened) return;
  if (picked.size) showList();
  else show(...panelAtStart);
});

// ---- Links such as web.html#water or web.html#rosalind ---------------------
function followAddress() {
  const id = location.hash.slice(1);
  const isStone = stones.some((s) => s.dataset.stone === id);
  if (!isStone && !groupOf[id]) return;
  picked.clear();
  if (isStone) open(id);
  else pick(id);
  if (isStone) stones.find((s) => s.dataset.stone === id).scrollIntoView({ block: "center" });
  else box.scrollIntoView();
}
window.addEventListener("hashchange", followAddress);

// ---- The search box --------------------------------------------------------
function hear(text) {
  // Which problems and technologies does this text mention? Plain matching: an
  // entry counts if one of its words starts a word in the text, so "ferment"
  // finds "fermentation".
  const tidy = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}-]+/gu, " ")} `;
  return listen.filter((item) => item.words.some((word) => {
    if (word.length > 4) return tidy.includes(` ${word}`);
    // Short words must match completely, except for a plural s. Otherwise
    // "lead" would find "leadership".
    return tidy.includes(` ${word} `) || tidy.includes(` ${word}s `);
  })).map((item) => item.id);
}

const search = box.querySelector("[data-search]");
search.addEventListener("submit", (event) => {
  event.preventDefault();                        // do not reload the page
  const ids = hear(search.querySelector("input").value);
  const heard = search.querySelector("[data-heard]");
  if (!ids.length) {
    heard.textContent = "No match yet. Try a shorter word, such as water or CRISPR.";
    return;
  }
  heard.textContent = `Matched: ${ids.map((id) => titleOf[id]).join(", ")}`;
  choose(ids);
});

function choose(ids) {
  picked = new Set(ids);
  opened = null;
  // If only covered ideas match, show them rather than an empty map
  const found = stones.filter(matches);
  if (found.length && found.every(isHidden)) mist = 0;
  draw();
  showList();
}

// ---- The form on connect.html: put the visitor on the web ------------------
const form = document.querySelector("[data-join]");

function chosen(answers, name) {
  // The ticked options of one group, plus whatever was typed under "Other"
  const other = form.querySelector(`[data-other="${name}"]`).checked ? answers.get(`${name}-other`) : "";
  const typed = other.split(",").map((s) => s.trim()).filter((s) => s)
                     .map((s) => s[0].toUpperCase() + s.slice(1));
  return [...answers.getAll(name), ...typed];
}

function visitorCard() {
  // The first lines of the panel, once the form has been used
  const parts = [make("p", visitor.role, "kicker"), make("h3", visitor.name)];
  for (const line of visitor.facts) parts.push(make("p", line));
  return parts;
}

function drawVisitor() {
  // The visitor's stone sits level with the middle of everything that matches,
  // on the free strip between two rivers, with a line to each of them.
  for (const el of find("[data-added]")) el.remove();
  if (!visitor || !picked.size) return;
  const found = stones.filter((s) => matches(s) && !isHidden(s));
  const map = box.querySelector(".web-map");
  const drawing = box.querySelector(".web-strings");
  const [, , width] = drawing.getAttribute("viewBox").split(" ").map(Number);
  // Read the --x and --y that Python wrote on each stone
  const spot = (el, name) => parseFloat(el.style.getPropertyValue(name));
  const average = (list) => list.reduce((sum, n) => sum + n, 0) / (list.length || 1);

  const strips = find(".web-title").map((title) => spot(title, "--y") + 24);
  const goal = average(found.map((s) => spot(s, "--y")));
  const y = strips.reduce((best, n) => (Math.abs(n - goal) < Math.abs(best - goal) ? n : best));
  const x = Math.min(Math.max(average(found.map((s) => spot(s, "--x"))), 38), 88);

  for (const stone of found) {
    // SVG elements need this longer spelling of document.createElement
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const [x2, y2] = [spot(stone, "--x") * width / 100, spot(stone, "--y")];
    const [x1, middle] = [x * width / 100, (y + y2) / 2];
    line.setAttribute("d", `M${x1} ${y} C${x1} ${middle} ${x2} ${middle} ${x2} ${y2}`);
    line.setAttribute("class", "web-visitor-line");
    line.setAttribute("data-added", "");
    drawing.append(line);
  }
  const you = make("p", visitor.name, "web-visitor");
  you.dataset.added = "";
  you.style.setProperty("--x", `${x}%`);
  you.style.setProperty("--y", `${y}px`);
  map.append(you);
}

function joinWeb(event) {
  event.preventDefault();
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

  // Topics are either on the web already (their id) or new to it (their name).
  // A new one may still contain a word we know.
  const extras = [...chosen(answers, "tech"), ...chosen(answers, "need")];
  const fresh = extras.filter((text) => !hear(text).length);
  const ids = new Set([...answers.getAll("interest"), ...extras.flatMap(hear)]);
  if (!ids.size && !fresh.length) {
    error.textContent = "Choose or type at least one technology or problem to appear on the web.";
    return;
  }

  const place = answers.get("place").trim();
  const looking = chosen(answers, "looking");
  visitor = {
    name: answers.get("who").trim() || "You",
    role: chosen(answers, "role").join(", ") || "New on the web",
    facts: [answers.get("work").trim(), place && `Based in: ${place}`,
            looking.length && `Looking for: ${looking.join(", ")}`,
            fresh.length && `Not on the web yet: ${fresh.join(", ")}. You would be the first.`].filter((f) => f),
  };
  loose = true;
  if (ids.size) choose(ids);
  else show(...visitorCard(), clearButton());
  box.scrollIntoView();                        // smooth or instant: CSS decides
}
if (form) form.addEventListener("submit", joinWeb);

// ---- Start -----------------------------------------------------------------
for (const el of [search, cover, box.querySelector("[data-mist-control]")]) el.hidden = false;
draw();
followAddress();
// The threads draw themselves once the map scrolls into view
new IntersectionObserver((entries, observer) => {
  if (!entries[0].isIntersecting) return;
  box.classList.add("is-seen");
  observer.disconnect();
}).observe(box.querySelector(".web-map"));
