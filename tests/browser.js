import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.BROWSER_PATH || undefined,
  args: ["--no-sandbox"],
});
const base = process.env.APP_URL || "http://127.0.0.1:3000";
const errors = [];
await fs.mkdir("docs/screenshots", { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base, { waitUntil: "networkidle" });
  await page
    .getByRole("heading", { name: "Better care starts here." })
    .waitFor();
  await page.screenshot({
    path: "docs/screenshots/home-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Fill demo login" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await page.getByRole("heading", { name: "Welcome, Aarav Mehta" }).waitFor();
  await page.getByRole("link", { name: "Book visit" }).click();
  await page.getByRole("heading", { name: "Find doctors" }).waitFor();
  await page.getByRole("button", { name: "Book visit" }).first().click();
  await page
    .getByRole("dialog")
    .getByRole("combobox")
    .selectOption({ index: 1 });
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await page
    .getByRole("heading", { name: "Appointments", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Wellness", exact: true }).click();
  await page.getByRole("heading", { name: "Mood check-in" }).waitFor();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Check-in saved.").waitFor();
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  await mobile.goto(base, { waitUntil: "networkidle" });
  await mobile
    .getByRole("heading", { name: "Better care starts here." })
    .waitFor();
  await mobile.screenshot({
    path: "docs/screenshots/home-mobile.png",
    fullPage: true,
  });
  await mobile.getByRole("button", { name: "Toggle menu" }).click();
  await mobile
    .getByRole("link", { name: "Hospitals", exact: true })
    .first()
    .click();
  await mobile.getByRole("heading", { name: "Hospital directory" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: desktop home, demo sign-in, booking, wellness, mobile navigation and screenshots",
  );
} finally {
  await browser.close();
}
