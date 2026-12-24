/* The "Try a look" panel: switches palette and fonts, and remembers the choice.

   HOW IT WORKS: look.css contains rules such as
     [data-palette="spring"] { --link: #1B6A87; ... }
   which apply only when the <html> tag says data-palette="spring". So this file
   only has to write that attribute. CSS does the rest.

   This file is loaded only in builds made with `python build.py --looks`.

   READING THIS AS A PYTHON PROGRAMMER
     localStorage     a small dict of strings the browser keeps between visits
     root.dataset.x   the attribute data-x on the <html> tag
     try / catch      try / except                                             */

const root = document.documentElement;        // the <html> tag

function remember(name, value) {
  // Some browsers block storage, for example in private windows. Then the look
  // still changes; it is only forgotten when you go to another page.
  try { localStorage.setItem(`look-${name}`, value); } catch { }
}
function recall(name) {
  try { return localStorage.getItem(`look-${name}`); } catch { return null; }
}

// Runs before the page is painted
for (const name of ["palette", "fonts"]) {
  if (recall(name)) root.dataset[name] = recall(name);
}

// Runs once the panel exists
document.addEventListener("DOMContentLoaded", () => {
  const panel = document.querySelector(".looks");
  for (const name of ["palette", "fonts"]) {
    const saved = panel.querySelector(`input[name="${name}"][value="${recall(name)}"]`);
    if (saved) saved.checked = true;
  }
  // "change" fires when a radio button is chosen, by mouse or by keyboard
  panel.addEventListener("change", (event) => {
    root.dataset[event.target.name] = event.target.value;
    remember(event.target.name, event.target.value);
    // Tell hero.js: its colors are painted, so it has to paint them again
    document.dispatchEvent(new Event("lookchange"));
  });
});
