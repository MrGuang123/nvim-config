"use strict";

const PracticeReview = (() => {
  const key = "nvim-ytg-skill-review-1";
  let entries = {};
  try { entries = JSON.parse(localStorage.getItem(key) || "{}") || {}; }
  catch { /* session only */ }
  function record(level, ids, hints = 0) {
    entries[level] = { ids, hints, updated: Date.now() };
    try { localStorage.setItem(key, JSON.stringify(entries)); } catch { /* session only */ }
  }
  function skills(level) {
    const entry = level ? entries[level] : Object.values(entries).sort((a, b) => b.updated - a.updated)[0];
    return entry?.ids ?? [];
  }
  function open(level) {
    document.dispatchEvent(new CustomEvent("practice-review", { detail: level }));
  }
  return { record, skills, open };
})();
