import { expect, test } from "@playwright/test";
import { sampleAddress } from "../src/examples";
test("three examples and a persistent manual challenge", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", {name:"Examples", exact:true}).click();
  await expect(page.getByRole("heading", {name:"Proof matched"})).toBeVisible();
  for (const name of ["Faucet deposit", "Wrong memo"]) {
    await page.getByRole("button", {name:new RegExp(name)}).click();
    await expect(page.getByRole("heading", {name:"Proof mismatch"})).toBeVisible();
  }
  await page.getByRole("button", {name:"Live proof"}).click();
  await page.getByLabel("Diana wallet address").fill(sampleAddress);
  await page.getByRole("button", {name:"Create challenge"}).click();
  const memo = await page.getByText(/^memomatch:[a-z0-9]{32}$/).innerText();
  await page.reload();
  await expect(page.getByText(memo)).toBeVisible();
  await page.getByLabel("Transaction hash").fill("bad");
  await page.getByRole("button", {name:"Check receipt"}).click();
  await expect(page.getByRole("alert")).toContainText("64-character");
});
