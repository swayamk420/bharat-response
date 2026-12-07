import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

test("AccessibleDialog implements dialog semantics, Escape close, focus trapping, and focus restoration", () => {
  const src = fs.readFileSync(
    path.join(ROOT, "components", "ui", "AccessibleDialog.tsx"),
    "utf8"
  );
  assert.match(src, /role="dialog"/);
  assert.match(src, /aria-modal="true"/);
  assert.match(src, /aria-labelledby=\{labelledBy\}/);
  assert.match(src, /e\.key === "Escape"/);
  assert.match(src, /e\.key !== "Tab"/);
  assert.match(src, /previousFocusRef/);
  assert.match(src, /document\.body\.style\.overflow = "hidden"/);
});

test("All modal components and mobile navigation drawer expose accessible dialog semantics", () => {
  const modalFiles = [
    "ConfirmReportModal.tsx",
    "EditReportModal.tsx",
    "NewReportModal.tsx",
    "RejectReportModal.tsx"
  ];

  for (const file of modalFiles) {
    const src = fs.readFileSync(path.join(ROOT, "components", "modals", file), "utf8");
    assert.match(src, /AccessibleDialog/, `${file} must use AccessibleDialog`);
    assert.match(src, /labelledBy="/, `${file} must pass labelledBy`);
    assert.match(src, /aria-label=\{t\.commonClose\}|aria-label=\{handleClose/, `${file} close button must have aria-label`);
  }

  const shellSrc = fs.readFileSync(path.join(ROOT, "components", "app-shell.tsx"), "utf8");
  assert.match(shellSrc, /id="operator-mobile-drawer"/);
  assert.match(shellSrc, /role="dialog"/);
  assert.match(shellSrc, /aria-modal="true"/);
});

test("package.json and package-lock.json are synchronized without unused vitest", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const lock = fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8");
  assert.equal(pkg.devDependencies?.vitest, undefined);
  assert.doesNotMatch(lock, /"vitest":/);
});
