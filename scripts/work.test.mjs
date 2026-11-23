import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const script = new Script(readFileSync(new URL("../src/templates/partials/work-script.twig", import.meta.url), "utf8"));

class Element {
  constructor(...classes) {
    this.listeners = {};
    this.attributes = {};
    this.classes = new Set(classes);
    this.classList = {
      contains: (name) => this.classes.has(name),
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      toggle: (name, active) => active ? this.classes.add(name) : this.classes.delete(name),
    };
  }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  setAttribute(name, value) { this.attributes[name] = value; }
  focus(options) { this.focusOptions = options; }
  dispatch(type, fields = {}) {
    const event = { target: this, button: 0, preventDefault() { this.defaultPrevented = true; }, ...fields };
    for (const listener of this.listeners[type] ?? []) listener(event);
    return event;
  }
}

function fixture({ supported = true, screens = 0 } = {}) {
  const root = new Element();
  root.dataset = {};
  const rows = Array.from({ length: 3 }, (_, index) => {
    const row = new Element(...(index === 1 ? ["is-active"] : []));
    row.dataset = { projectDialog: `project-${index}` };
    row.closest = () => row;
    row.matches = () => true;
    return row;
  });
  const panels = rows.map((_, index) => new Element(...(index === 1 ? [] : ["is-inactive"])));
  const dialogs = rows.map((row) => {
    const dialog = new Element();
    dialog.id = row.dataset.projectDialog;
    dialog.closeButton = new Element();
    dialog.querySelector = (selector) => selector === ".project-dialog-close" ? dialog.closeButton : null;
    if (screens) {
      const gallery = new Element();
      const parts = Object.fromEntries(["previous", "next", "caption", "count", "controls"].map((name) => [name, new Element()]));
      const slides = Array.from({ length: screens }, (_, index) => {
        const slide = new Element();
        slide.dataset = { caption: `View ${index + 1}`, fullImage: `/img/screen-${index}.png` };
        return slide;
      });
      const fullImageLink = new Element();
      gallery.querySelectorAll = () => slides;
      gallery.querySelector = (selector) => parts[selector.replace(".project-screens-", "")];
      dialog.querySelector = (selector) => selector === ".project-screens" ? gallery
        : selector === ".screenshot-link" ? fullImageLink : dialog.closeButton;
      dialog.screens = { slides, fullImageLink, ...parts };
    }
    if (supported) dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.dispatch("close"); };
    return dialog;
  });
  const list = new Element();
  list.querySelectorAll = () => rows;
  const document = {
    getElementById: (id) => id === "projectList" ? list : dialogs.find((dialog) => dialog.id === id),
    querySelectorAll: () => panels,
    addEventListener() {},
  };
  script.runInNewContext({ document, root });
  return { root, rows, panels, dialogs, list };
}

test("project clicks open the matching dialog while modified clicks and unsupported browsers retain external links", () => {
  const f = fixture();
  const row = f.rows[2];
  for (const modified of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    assert.ok(!f.list.dispatch("click", { target: row, ...modified }).defaultPrevented);
    assert.ok(!f.dialogs[2].open);
  }
  assert.ok(f.list.dispatch("click", { target: row }).defaultPrevented);
  assert.equal(f.dialogs[2].open, true);
  assert.equal(row.attributes["aria-haspopup"], "dialog");
  assert.equal(row.attributes["aria-controls"], f.dialogs[2].id);
  assert.ok(f.dialogs[2].closeButton.focusOptions.preventScroll);
  assert.ok(f.root.classes.has("project-dialog-open"));
  assert.ok(f.rows[2].classes.has("is-active"));
  assert.ok(!f.panels[2].classes.has("is-inactive"));
  const unsupported = fixture({ supported: false });
  assert.ok(!unsupported.list.dispatch("click", { target: unsupported.rows[0] }).defaultPrevented);
  assert.equal(unsupported.rows[0].attributes["aria-haspopup"], undefined);
});

test("project dialog dismissal restores focus and scrolling; dragging onto the backdrop keeps the dialog open", () => {
  const f = fixture();
  const dialog = f.dialogs[1];
  f.list.dispatch("click", { target: f.rows[1] });
  dialog.dispatch("pointerdown", { target: dialog.closeButton });
  dialog.dispatch("click");
  assert.equal(dialog.open, true);
  dialog.dispatch("pointerdown");
  dialog.dispatch("click");
  assert.equal(dialog.open, false);
  assert.ok(!f.root.classes.has("project-dialog-open"));
  assert.equal(f.rows[1].focusOptions.preventScroll, true);
  f.list.dispatch("click", { target: f.rows[1] });
  dialog.closeButton.dispatch("click");
  assert.equal(dialog.open, false);
  assert.ok(!f.root.classes.has("project-dialog-open"));
});

test("preview selection starts at the featured project and still selects the first project", () => {
  const f = fixture();
  f.list.dispatch("pointerover", { target: f.rows[0], pointerType: "touch" });
  assert.ok(f.rows[1].classes.has("is-active"));
  f.list.dispatch("pointerover", { target: f.rows[0], pointerType: "mouse" });
  assert.ok(f.rows[0].classes.has("is-active"));
  assert.ok(f.panels[1].classes.has("is-inactive"));
  f.list.dispatch("focusin", { target: f.rows[2] });
  assert.ok(f.rows[2].classes.has("is-active"));
  assert.ok(!f.panels[2].classes.has("is-inactive"));
});

test("touch focus keeps the card in place until its click opens the dialog", () => {
  const f = fixture();
  f.rows[0].matches = () => false;
  f.list.dispatch("focusin", { target: f.rows[0] });
  assert.ok(f.rows[1].classes.has("is-active"));
  f.list.dispatch("click", { target: f.rows[0] });
  assert.ok(f.rows[0].classes.has("is-active"));
  assert.equal(f.dialogs[0].open, true);
});

test("project screenshots navigate within their bounds and update the caption, count and full-image link", () => {
  const f = fixture({ screens: 3 });
  const dialog = f.dialogs[0];
  const { slides, previous, next, caption, count, fullImageLink } = dialog.screens;
  assert.equal(previous.disabled, true);
  assert.equal(next.disabled, false);
  assert.equal(count.textContent, "1 / 3");
  assert.equal(slides.filter((slide) => !slide.hidden).length, 1);
  next.dispatch("click");
  assert.equal(slides[1].hidden, false);
  assert.equal(caption.textContent, "View 2");
  assert.equal(count.textContent, "2 / 3");
  assert.equal(fullImageLink.href, "/img/screen-1.png");
  assert.ok(dialog.dispatch("keydown", { key: "ArrowRight" }).defaultPrevented);
  assert.equal(count.textContent, "3 / 3");
  assert.equal(next.disabled, true);
  dialog.dispatch("keydown", { key: "ArrowRight" });
  assert.equal(count.textContent, "3 / 3");
  assert.ok(!dialog.dispatch("keydown", { key: "ArrowLeft", altKey: true }).defaultPrevented);
  assert.equal(count.textContent, "3 / 3");
  dialog.dispatch("keydown", { key: "ArrowLeft" });
  previous.dispatch("click");
  previous.dispatch("click");
  assert.equal(count.textContent, "1 / 3");
  assert.equal(previous.disabled, true);
});

test("closing a project resets its screenshots to the lead image", () => {
  const f = fixture({ screens: 3 });
  const dialog = f.dialogs[0];
  f.list.dispatch("click", { target: f.rows[0] });
  dialog.screens.next.dispatch("click");
  dialog.closeButton.dispatch("click");
  f.list.dispatch("click", { target: f.rows[0] });
  assert.equal(dialog.screens.count.textContent, "1 / 3");
  assert.equal(dialog.screens.slides[0].hidden, false);
  assert.equal(dialog.screens.fullImageLink.href, "/img/screen-0.png");
});
