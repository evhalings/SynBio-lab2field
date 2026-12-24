/* Runs on every page. Two small jobs:
     1. open and close the menu on phones
     2. start an animation when its element scrolls into view

   READING THIS AS A PYTHON PROGRAMMER
     const x = ...            a variable that is never reassigned (let = one that is)
     (e) => { ... }           a small function, like lambda but with several lines
     thing.addEventListener   "when this happens to thing, call this function"
     document.querySelector   find the first element matching a CSS selector      */

const menuButton = document.querySelector(".menu-button");
const header = document.querySelector(".site-header");

// The button is hidden in the HTML. Showing it here means people without
// JavaScript get the plain, always-open menu instead of a dead button.
menuButton.hidden = false;
header.classList.add("has-menu-button");

menuButton.addEventListener("click", () => {
  // toggle() adds the class if missing, removes it if present, and returns
  // true when it was added. CSS shows the menu when "menu-open" is there.
  const open = header.classList.toggle("menu-open");
  menuButton.setAttribute("aria-expanded", open);   // tells screen readers
});

// ---- 2. Animations that wait until you can see them -------------------------
// Elements marked data-reveal get the class "is-waiting" now and lose it once
// 60% of them is on screen. CSS animates the difference (style.css, section 11).
// The class is added here, not in the HTML, so that without JavaScript the
// element is simply shown in its finished state.
const watcher = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.remove("is-waiting");
      watcher.unobserve(entry.target);            // once is enough
    }
  }
}, { threshold: 0.6 });

for (const el of document.querySelectorAll("[data-reveal]")) {
  el.classList.add("is-waiting");
  watcher.observe(el);
}
