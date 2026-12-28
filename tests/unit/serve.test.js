import { afterAll, beforeAll, expect, test } from "vitest";
import { createStaticServer, resolvePath } from "../../scripts/serve.mjs";

const server = createStaticServer();
let address;

beforeAll(async () => {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  address = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => server.close());

test("liefert Seiten und Daten mit passendem Typ", async () => {
  const page = await fetch(`${address}/`);
  const data = await fetch(`${address}/data/budget.json?v=1`);

  expect(page.headers.get("content-type")).toContain("text/html");
  expect(await page.text()).toContain("<!doctype html>");
  expect(data.headers.get("content-type")).toContain("application/json");
  expect((await fetch(`${address}/fehlt.html`)).status).toBe(404);
});

test("sperrt versteckte und fremde Dateien", () => {
  for (const path of ["/.git/config", "/..%2fgeheim", "/%"]) {
    expect(resolvePath(path)).toBeNull();
  }
});

test("bedient viele gleichzeitige Abrufe", async () => {
  const responses = await Promise.all(
    Array.from({ length: 200 }, () => fetch(`${address}/package.json`))
  );

  expect(responses.every(({ ok }) => ok)).toBe(true);
});
