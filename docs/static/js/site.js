/* Runs on every page. Three small jobs:
     1. open and close the menu on phones
     2. start an animation when its element scrolls into view
     3. play a drawing on a case study page again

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
// enough of them is on screen. CSS animates the difference (style.css, section
// 11). The class is added here, not in the HTML, so that without JavaScript the
// element is simply shown in its finished state.
//
// "Enough" is 60% of the element, or, for one taller than the screen, enough
// to fill half of the screen. `threshold` lists the moments to check at.
const watcher = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const fillsScreen = entry.intersectionRect.height > window.innerHeight * 0.5;
    if (entry.intersectionRatio >= 0.6 || fillsScreen) {
      entry.target.classList.remove("is-waiting");
      watcher.unobserve(entry.target);            // once is enough
    }
  }
}, { threshold: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6] });

for (const el of document.querySelectorAll("[data-reveal]")) {
  el.classList.add("is-waiting");
  watcher.observe(el);
}

// ---- 3. "Play it again" under the drawings on the case study pages ----------
// Nothing to replay for people who asked their device for less motion, so the
// buttons stay hidden for them, as they do without JavaScript.
const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

for (const button of document.querySelectorAll(".replay")) {
  button.hidden = lessMotion;
  button.addEventListener("click", () => {
    const figure = button.parentElement;
    // Jump back to the start: is-rewinding switches the transitions off
    figure.classList.add("is-waiting", "is-rewinding");
    // Asking for a size makes the browser apply those classes right now.
    // Without this line it would see no change at all, and nothing would play.
    figure.getBoundingClientRect();
    figure.classList.remove("is-waiting", "is-rewinding");
  });
}
