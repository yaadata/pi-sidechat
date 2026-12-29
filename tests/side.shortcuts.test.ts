import { describe, expect, it, vi } from "vitest";
import {
  buildSideShortcutHint,
  formatShortcutLabel,
  getSidePrimaryShortcutLabel,
  isReservedShortcut,
  isValidShortcut,
  resolveSideShortcutBindings,
} from "../extensions/side-shortcuts";

describe("Side shortcut bindings", () => {
  it("uses the built-in lists when variables are unset", () => {
    expect(resolveSideShortcutBindings({})).toEqual({
      toggle: ["alt+/", "super+/", "ctrl+alt+w"],
      width: ["alt+w"],
      height: ["alt+h"],
      quit: ["ctrl+c"],
    });
  });

  it("disables explicitly empty lists and omits them from the hint", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const bindings = resolveSideShortcutBindings(
        { PI_SIDE_TOGGLE_KEYS: " ", PI_SIDE_WIDTH_KEYS: ", ,", PI_SIDE_HEIGHT_KEYS: " , ", PI_SIDE_QUIT_KEYS: "" },
      );
      expect(bindings).toEqual({ toggle: [], width: [], height: [], quit: [] });
      expect(buildSideShortcutHint(bindings)).toBe("↑↓ scroll");
      expect(warn).toHaveBeenCalledTimes(4);
    } finally {
      warn.mockRestore();
    }
  });

  it("normalizes every configured list and warns once per list for rejected entries", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const bindings = resolveSideShortcutBindings({
        PI_SIDE_TOGGLE_KEYS: "Ctrl+/, ctrl+alt+b, CTRL+/, ,bogus+++",
        PI_SIDE_WIDTH_KEYS: "ctrl+alt+x,Ctrl+Alt+X,ctrl+alt+y",
      });
      expect(bindings).toEqual({
        toggle: ["ctrl+/", "ctrl+alt+b"],
        width: ["ctrl+alt+x", "ctrl+alt+y"],
        height: ["alt+h"],
        quit: ["ctrl+c"],
      });
      expect(warn).toHaveBeenCalledTimes(2);
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_TOGGLE_KEYS: ignored empty, duplicate, or invalid entries.");
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_WIDTH_KEYS: ignored empty, duplicate, or invalid entries.");
    } finally {
      warn.mockRestore();
    }
  });

  it("disables a toggle whose configured list has nothing usable", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      // A typo run is still a config that replaces the defaults; reinstating them here would
      // silently undo the replacement, so the toggle goes away instead.
      expect(resolveSideShortcutBindings({ PI_SIDE_TOGGLE_KEYS: "cmd+/,bogus+++" }).toggle).toEqual([]);
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_TOGGLE_KEYS has no usable entries; the toggle is disabled.");
    } finally {
      warn.mockRestore();
    }
  });

  it("gives conflicting keys to toggle while retaining other width keys", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(resolveSideShortcutBindings({
        PI_SIDE_TOGGLE_KEYS: "alt+w,ctrl+/",
        PI_SIDE_WIDTH_KEYS: "ctrl+/,ctrl+b",
      })).toEqual({ toggle: ["alt+w", "ctrl+/"], width: ["ctrl+b"], height: ["alt+h"], quit: ["ctrl+c"] });
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_WIDTH_KEYS: toggle wins conflicting ctrl+/.");
      expect(warn).not.toHaveBeenCalledWith("pi-sidechat: PI_SIDE_WIDTH_KEYS has no usable entries; the toggle is disabled.");

      // Focus taking the whole list must say the toggle is gone, not just which key lost.
      warn.mockClear();
      expect(resolveSideShortcutBindings({
        PI_SIDE_WIDTH_KEYS: "ctrl+b",
        PI_SIDE_TOGGLE_KEYS: "ctrl+b",
      })).toEqual({ toggle: ["ctrl+b"], width: [], height: ["alt+h"], quit: ["ctrl+c"] });
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_WIDTH_KEYS: toggle wins conflicting ctrl+b.");
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_WIDTH_KEYS has no usable entries; the toggle is disabled.",
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("treats differently spelled keystrokes as one binding but registers what was typed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      // Order and the return/enter alias spell one keystroke, so width must drop the duplicate;
      // the survivor keeps the order typed, which is what pi's reserved-key check compares.
      expect(
        resolveSideShortcutBindings({
          PI_SIDE_TOGGLE_KEYS: "alt+ctrl+w,ctrl+return",
          PI_SIDE_WIDTH_KEYS: "ctrl+alt+w,ctrl+enter,alt+x",
        }),
      ).toEqual({ toggle: ["alt+ctrl+w", "ctrl+return"], width: ["alt+x"], height: ["alt+h"], quit: ["ctrl+c"] });
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_WIDTH_KEYS: toggle wins conflicting ctrl+alt+w, ctrl+enter.",
      );
      expect(resolveSideShortcutBindings({ PI_SIDE_TOGGLE_KEYS: "alt+return,alt+enter" })).toEqual({
        toggle: ["alt+return"],
        width: ["alt+w"],
        height: ["alt+h"],
        quit: ["ctrl+c"],
      });
      // pi's exact-text gate catches cycle-model-backward ("shift+ctrl+p") only spelled
      // exactly this way; a reordered spelling would pass it.
      expect(resolveSideShortcutBindings({ PI_SIDE_TOGGLE_KEYS: "shift+ctrl+p" }).toggle).toEqual([
        "shift+ctrl+p",
      ]);
    } finally {
      warn.mockRestore();
    }
  });

  it("shows the first configured key without guessing terminal availability", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const bindings = resolveSideShortcutBindings({ PI_SIDE_TOGGLE_KEYS: "super+/,ctrl+/", PI_SIDE_WIDTH_KEYS: "" });
      expect(getSidePrimaryShortcutLabel("toggle", bindings)).toBe("Super+/");
      expect(buildSideShortcutHint(bindings)).toBe("↑↓ scroll · Super+/ toggle · Alt+h height · Ctrl+c quit");
    } finally {
      warn.mockRestore();
    }
  });

  it("validates identifiers against the pi-tui key grammar", () => {
    expect(isValidShortcut("ctrl+/")).toBe(true);
    expect(isValidShortcut("super+enter")).toBe(true);
    expect(isValidShortcut("f5")).toBe(true);
    expect(isValidShortcut("a")).toBe(true);
    expect(isValidShortcut("cmd+/")).toBe(false);
    expect(isValidShortcut("control+x")).toBe(false);
    expect(isValidShortcut("ctrl+ctrl+/")).toBe(false);
    expect(isValidShortcut("ctrl+")).toBe(false);
    expect(isValidShortcut("")).toBe(false);
    // pi-tui's matchesKey() refuses any modifier on escape, so a bound "alt+escape"
    // could never fire; the grammar rejects it instead of registering a dead key.
    expect(isValidShortcut("escape")).toBe(true);
    expect(isValidShortcut("alt+escape")).toBe(false);
    expect(isValidShortcut("shift+esc")).toBe(false);
    expect(isValidShortcut("ctrl+alt+escape")).toBe(false);
  });

  it("refuses bare keys the overlay types or needs itself", () => {
    expect(isReservedShortcut("h")).toBe(true);
    expect(isReservedShortcut("shift+h")).toBe(true); // "shift+h" is just "H"
    expect(isReservedShortcut("cmd+/")).toBe(false); // malformed, so a grammar failure
    expect(isReservedShortcut("space")).toBe(true);
    expect(isReservedShortcut("escape")).toBe(true);
    expect(isReservedShortcut("enter")).toBe(true);
    expect(isReservedShortcut("tab")).toBe(true);
    expect(isReservedShortcut("up")).toBe(true);
    expect(isReservedShortcut("shift+tab")).toBe(true);
    expect(isReservedShortcut("f5")).toBe(false); // types nothing
    expect(isReservedShortcut("ctrl+h")).toBe(false); // a real modifier keeps it typeable
    expect(isReservedShortcut("alt+enter")).toBe(false);
    expect(isReservedShortcut("super+space")).toBe(false);
    expect(isReservedShortcut("shift+ctrl+/")).toBe(false);
  });

  it("drops refused entries, says why, and keeps the usable ones", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      // A refused key disables the toggle rather than reinstating "Alt+w".
      expect(resolveSideShortcutBindings({ PI_SIDE_WIDTH_KEYS: "escape" })).toEqual({
        toggle: ["alt+/", "super+/", "ctrl+alt+w"],
        width: [],
        height: ["alt+h"],
        quit: ["ctrl+c"],
      });
      expect(warn).toHaveBeenCalledTimes(2);
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_WIDTH_KEYS: skipped escape; a base key needs ctrl, alt, or super unless it is an F-key, and shift alone does not count.",
      );
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_WIDTH_KEYS has no usable entries; the toggle is disabled.",
      );

      warn.mockClear();
      // A refusal is not a typo: only the refusal line is printed.
      expect(
        resolveSideShortcutBindings({ PI_SIDE_WIDTH_KEYS: "h,ctrl+b,enter", PI_SIDE_TOGGLE_KEYS: "f5" }),
      ).toEqual({ toggle: ["f5"], width: ["ctrl+b"], height: ["alt+h"], quit: ["ctrl+c"] });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_WIDTH_KEYS: skipped h, enter; a base key needs ctrl, alt, or super unless it is an F-key, and shift alone does not count.",
      );

      warn.mockClear();
      // A refusal alongside a typo reports both, then disables: the list still carries intent.
      expect(resolveSideShortcutBindings({ PI_SIDE_TOGGLE_KEYS: "escape,cmd+/" })).toEqual({
        toggle: [],
        width: ["alt+w"],
        height: ["alt+h"],
        quit: ["ctrl+c"],
      });
      expect(warn).toHaveBeenCalledTimes(3);
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_TOGGLE_KEYS: ignored empty, duplicate, or invalid entries.");
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_TOGGLE_KEYS: skipped escape; a base key needs ctrl, alt, or super unless it is an F-key, and shift alone does not count.",
      );
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_TOGGLE_KEYS has no usable entries; the toggle is disabled.",
      );

      warn.mockClear();
      // Typos alone mean the same thing: nothing bindable, so no default substitution.
      expect(resolveSideShortcutBindings({ PI_SIDE_WIDTH_KEYS: "cmd+/,bogus+++" })).toEqual({
        toggle: ["alt+/", "super+/", "ctrl+alt+w"],
        width: [],
        height: ["alt+h"],
        quit: ["ctrl+c"],
      });
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_WIDTH_KEYS has no usable entries; the toggle is disabled.",
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("gives conflicting keys to focus, then width, ahead of height", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(resolveSideShortcutBindings({
        PI_SIDE_TOGGLE_KEYS: "ctrl+y",
        PI_SIDE_HEIGHT_KEYS: "ctrl+y,ctrl+b",
      })).toEqual({ toggle: ["ctrl+y"], width: ["alt+w"], height: ["ctrl+b"], quit: ["ctrl+c"] });
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_HEIGHT_KEYS: toggle wins conflicting ctrl+y.");

      warn.mockClear();
      expect(resolveSideShortcutBindings({
        PI_SIDE_WIDTH_KEYS: "ctrl+b",
        PI_SIDE_HEIGHT_KEYS: "ctrl+b,ctrl+y",
      })).toEqual({ toggle: ["alt+/", "super+/", "ctrl+alt+w"], width: ["ctrl+b"], height: ["ctrl+y"], quit: ["ctrl+c"] });
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_HEIGHT_KEYS: width wins conflicting ctrl+b.");

      // Conflicts can take the whole height list, so say the toggle is gone.
      warn.mockClear();
      expect(resolveSideShortcutBindings({
        PI_SIDE_WIDTH_KEYS: "ctrl+b",
        PI_SIDE_HEIGHT_KEYS: "ctrl+b",
      })).toEqual({ toggle: ["alt+/", "super+/", "ctrl+alt+w"], width: ["ctrl+b"], height: [], quit: ["ctrl+c"] });
      expect(warn).toHaveBeenCalledWith("pi-sidechat: PI_SIDE_HEIGHT_KEYS: width wins conflicting ctrl+b.");
      expect(warn).toHaveBeenCalledWith(
        "pi-sidechat: PI_SIDE_HEIGHT_KEYS has no usable entries; the toggle is disabled.",
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("lists width and height as separate items and leaves a disabled toggle out", () => {
    expect(buildSideShortcutHint(resolveSideShortcutBindings({}))).toBe(
      "↑↓ scroll · Alt+/ toggle · Alt+w width · Alt+h height · Ctrl+c quit",
    );
    // 66 is the frame's inner width on a 72-column terminal (72 - 4 margin - 2 borders).
    expect(buildSideShortcutHint(resolveSideShortcutBindings({})).length).toBeLessThanOrEqual(70);
    expect(buildSideShortcutHint({ toggle: [], width: ["alt+w"], height: [], quit: [] })).toBe("↑↓ scroll · Alt+w width");
    expect(buildSideShortcutHint({ toggle: [], width: [], height: ["alt+h"], quit: [] })).toBe("↑↓ scroll · Alt+h height");
  });

  it("formats a shortcut for display", () => {
    expect(formatShortcutLabel("alt+/")).toBe("Alt+/");
    expect(formatShortcutLabel("ctrl+alt+b")).toBe("Ctrl+Alt+b");
    expect(formatShortcutLabel("f5")).toBe("f5");
  });

  it("reports every owner a key was lost to, in focus-width order", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const bindings = resolveSideShortcutBindings({
        PI_SIDE_TOGGLE_KEYS: "ctrl+y",
        PI_SIDE_WIDTH_KEYS: "ctrl+b",
        PI_SIDE_HEIGHT_KEYS: "ctrl+b,ctrl+y,ctrl+n",
      });
      expect(bindings.height).toEqual(["ctrl+n"]);
      expect(warn.mock.calls.map(([message]) => message)).toEqual([
        "pi-sidechat: PI_SIDE_HEIGHT_KEYS: toggle wins conflicting ctrl+y.",
        "pi-sidechat: PI_SIDE_HEIGHT_KEYS: width wins conflicting ctrl+b.",
      ]);
    } finally {
      warn.mockRestore();
    }
  });

  it("keeps each toggle's own list when all three lists are remapped", () => {
    const bindings = resolveSideShortcutBindings({
      PI_SIDE_TOGGLE_KEYS: "ctrl+g",
      PI_SIDE_WIDTH_KEYS: "ctrl+w",
      PI_SIDE_HEIGHT_KEYS: "ctrl+h",
    });
    expect(bindings).toEqual({ toggle: ["ctrl+g"], width: ["ctrl+w"], height: ["ctrl+h"], quit: ["ctrl+c"] });
    expect(buildSideShortcutHint(bindings)).toBe(
      "↑↓ scroll · Ctrl+g toggle · Ctrl+w width · Ctrl+h height · Ctrl+c quit",
    );
  });

  it("applies precedence: env vars > sidechat.json shortcuts > built-in defaults", () => {
    const bindings = resolveSideShortcutBindings(
      { PI_SIDE_TOGGLE_KEYS: "ctrl+g", PI_SIDE_HEIGHT_KEYS: "" },
      { toggle: "alt+g", width: ["ctrl+,", "ctrl+w"], height: "alt+h" },
    );
    expect(bindings).toEqual({
      toggle: ["ctrl+g"],
      width: ["ctrl+,", "ctrl+w"],
      height: [],
      quit: ["ctrl+c"],
    });
  });

  it("names only the first key of a multi-key list in the hint", () => {
    const bindings = resolveSideShortcutBindings({ PI_SIDE_HEIGHT_KEYS: "ctrl+y,alt+j" });
    expect(getSidePrimaryShortcutLabel("height", bindings)).toBe("Ctrl+y");
    expect(buildSideShortcutHint(bindings)).toContain("Ctrl+y height");
    expect(buildSideShortcutHint(bindings)).not.toContain("Alt+j");
  });
});
