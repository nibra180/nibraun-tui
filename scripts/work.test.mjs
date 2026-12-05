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
  const dialogs = Array.from({ length: 3 }, (_, index) => {
    const dialog = new Element();
    dialog.id = `project-${index}`;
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
  const openers = dialogs.map((dialog) => {
    const opener = new Element();
    opener.dataset = { projectDialog: dialog.id };
    return opener;
  });
  const document = {
    getElementById: (id) => dialogs.find((dialog) => dialog.id === id),
    querySelectorAll: (selector) => selector === ".project-dialog" ? dialogs : openers,
    addEventListener() {},
  };
  script.runInNewContext({ document, root });
  return { root, dialogs, openers };
}

test("screenshot links open the dialog unless modified or unsupported", () => {
  const f = fixture();
  const opener = f.openers[2];
  for (const modified of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    assert.ok(!opener.dispatch("click", modified).defaultPrevented);
    assert.ok(!f.dialogs[2].open);
  }
  assert.ok(opener.dispatch("click").defaultPrevented);
  assert.equal(f.dialogs[2].open, true);
  assert.equal(opener.attributes["aria-haspopup"], "dialog");
  assert.equal(opener.attributes["aria-controls"], f.dialogs[2].id);
  assert.ok(f.dialogs[2].closeButton.focusOptions.preventScroll);
  assert.ok(f.root.classes.has("project-dialog-open"));
  const unsupported = fixture({ supported: false });
  assert.ok(!unsupported.openers[0].dispatch("click").defaultPrevented);
  assert.equal(unsupported.openers[0].attributes["aria-haspopup"], undefined);
});

test("project dialog dismissal restores focus and scrolling; dragging onto the backdrop keeps the dialog open", () => {
  const f = fixture();
  const dialog = f.dialogs[1];
  f.openers[1].dispatch("click");
  dialog.dispatch("pointerdown", { target: dialog.closeButton });
  dialog.dispatch("click");
  assert.equal(dialog.open, true);
  dialog.dispatch("pointerdown");
  dialog.dispatch("click");
  assert.equal(dialog.open, false);
  assert.ok(!f.root.classes.has("project-dialog-open"));
  assert.equal(f.openers[1].focusOptions.preventScroll, true);
  f.openers[1].dispatch("click");
  dialog.closeButton.dispatch("click");
  assert.equal(dialog.open, false);
  assert.ok(!f.root.classes.has("project-dialog-open"));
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

test("a screenshot on the page opens the dialog at its own slide", () => {
  const f = fixture({ screens: 3 });
  const dialog = f.dialogs[0];
  f.openers[0].dataset.projectScreen = "2";
  f.openers[0].dispatch("click");
  assert.equal(dialog.screens.count.textContent, "3 / 3");
  assert.equal(dialog.screens.slides[2].hidden, false);
  assert.equal(dialog.screens.fullImageLink.href, "/img/screen-2.png");
  assert.equal(dialog.screens.next.disabled, true);
});

test("closing a project resets its screenshots to the lead image", () => {
  const f = fixture({ screens: 3 });
  const dialog = f.dialogs[0];
  f.openers[0].dispatch("click");
  dialog.screens.next.dispatch("click");
  dialog.closeButton.dispatch("click");
  f.openers[0].dispatch("click");
  assert.equal(dialog.screens.count.textContent, "1 / 3");
  assert.equal(dialog.screens.slides[0].hidden, false);
  assert.equal(dialog.screens.fullImageLink.href, "/img/screen-0.png");
});
