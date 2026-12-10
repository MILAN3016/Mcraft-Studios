const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");

const originalFetch = global.fetch;
const originalSupabaseUrl = process.env.SUPABASE_URL;
const originalServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseUrl = "https://test-project.supabase.co";
let receivedInsert;

process.env.SUPABASE_URL = supabaseUrl;
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
global.fetch = async (input, options) => {
  if (String(input).startsWith(`${supabaseUrl}/`)) {
    receivedInsert = { url: String(input), options };
    return { ok: true, status: 201 };
  }
  return originalFetch(input, options);
};

const server = require("../server.js");
let baseUrl;

before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  global.fetch = originalFetch;
  if (originalSupabaseUrl === undefined) {
    delete process.env.SUPABASE_URL;
  } else {
    process.env.SUPABASE_URL = originalSupabaseUrl;
  }
  if (originalServiceRoleKey === undefined) {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  } else {
    process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceRoleKey;
  }
});

test("saves a validated inquiry using the server-only Supabase key", async () => {
  receivedInsert = undefined;
  const response = await fetch(`${baseUrl}/api/inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Customer",
      email: "customer@example.com",
      mobile: "+91 98765 43210",
      projectTitle: "Library Portal",
      services: ["Website", "PPT", "Hardware Components Project", "Hardware Integrated with Website"],
      deadline: "Within 1 week",
      notes: "Please share a quote.",
      website: ""
    })
  });

  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(receivedInsert.url, `${supabaseUrl}/rest/v1/customer_inquiries`);
  assert.equal(receivedInsert.options.headers.Authorization, "Bearer test-service-role-key");
  assert.deepEqual(JSON.parse(receivedInsert.options.body), {
    name: "Test Customer",
    email: "customer@example.com",
    mobile: "+91 98765 43210",
    project_title: "Library Portal",
    services: ["Website", "PPT", "Hardware Components Project", "Hardware Integrated with Website"],
    deadline: "Within 1 week",
    notes: "Please share a quote."
  });
});

test("rejects invalid services without contacting Supabase", async () => {
  receivedInsert = undefined;
  const response = await fetch(`${baseUrl}/api/inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Customer",
      email: "customer@example.com",
      mobile: "+91 98765 43210",
      projectTitle: "Library Portal",
      services: ["Invalid Service"],
      deadline: "Within 1 week",
      notes: "",
      website: ""
    })
  });

  assert.equal(response.status, 400);
  assert.equal(receivedInsert, undefined);
});

test("rejects malformed mobile numbers", async () => {
  receivedInsert = undefined;
  const response = await fetch(`${baseUrl}/api/inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Customer",
      email: "customer@example.com",
      mobile: "call me",
      projectTitle: "Library Portal",
      services: ["Website"],
      deadline: "Within 1 week",
      notes: "",
      website: ""
    })
  });

  assert.equal(response.status, 400);
  assert.equal(receivedInsert, undefined);
});

test("serves the logo while keeping inquiry reads and server files private", async () => {
  const apiResponse = await fetch(`${baseUrl}/api/inquiries`);
  const fileResponse = await fetch(`${baseUrl}/server.js`);
  const logoResponse = await fetch(`${baseUrl}/images/logo.png`);
  const logoBytes = Buffer.from(await logoResponse.arrayBuffer());

  assert.equal(apiResponse.status, 405);
  assert.equal(fileResponse.status, 404);
  assert.equal(logoResponse.status, 200);
  assert.equal(logoResponse.headers.get("content-type"), "image/png");
  assert.deepEqual([...logoBytes.subarray(0, 4)], [137, 80, 78, 71]);
});
