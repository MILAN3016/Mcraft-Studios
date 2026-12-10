const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const port = process.env.PORT ? Number(process.env.PORT) : 3000;
const maxBodyBytes = 10 * 1024;
const allowedServices = new Set([
  "Website",
  "Project Report",
  "PPT",
  "Hardware Components Project",
  "Hardware Integrated with Website"
]);
const allowedDeadlines = new Set([
  "Within 3 days (Urgent)",
  "Within 1 week",
  "Within 2 weeks",
  "Flexible / Exploring"
]);
const publicFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/css/style.css", ["css/style.css", "text/css; charset=utf-8"]],
  ["/js/script.js", ["js/script.js", "text/javascript; charset=utf-8"]],
  ["/images/logo.png", ["images/logo.png", "image/png"]]
]);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(body));
}

function httpError(status, message) {
  const error = new Error(message);
  error.statusCode = status;
  return error;
}

async function readJsonBody(req) {
  const contentType = req.headers["content-type"] || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw httpError(415, "Send the inquiry as JSON.");
  }

  const contentLength = Number(req.headers["content-length"]);
  if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
    throw httpError(413, "The inquiry is too large.");
  }

  const chunks = [];
  let totalBytes = 0;
  let tooLarge = false;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > maxBodyBytes) {
      tooLarge = true;
    } else if (!tooLarge) {
      chunks.push(chunk);
    }
  }
  if (tooLarge) {
    throw httpError(413, "The inquiry is too large.");
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw httpError(400, "The inquiry must contain valid JSON.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw httpError(400, "The inquiry must be a JSON object.");
  }
  return body;
}

function validateInquiry(body) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const mobile = typeof body.mobile === "string" ? body.mobile.trim() : "";
  const projectTitle = typeof body.projectTitle === "string" ? body.projectTitle.trim() : "";
  const deadline = typeof body.deadline === "string" ? body.deadline : "";
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  const services = body.services;

  if (name.length < 1 || name.length > 100) {
    throw httpError(400, "Enter your name (up to 100 characters).");
  }
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw httpError(400, "Enter a valid email address.");
  }
  const mobileDigits = mobile.replace(/\D/g, "");
  if (
    mobile.length > 25 ||
    !/^\+?[\d\s().-]{7,25}$/.test(mobile) ||
    mobileDigits.length < 7 ||
    mobileDigits.length > 15
  ) {
    throw httpError(400, "Enter a valid mobile number with 7 to 15 digits.");
  }
  if (projectTitle.length < 1 || projectTitle.length > 200) {
    throw httpError(400, "Enter a project title (up to 200 characters).");
  }
  if (
    !Array.isArray(services) ||
    services.length > allowedServices.size ||
    services.some((service) => !allowedServices.has(service))
  ) {
    throw httpError(400, "Choose valid services.");
  }
  if (!allowedDeadlines.has(deadline)) {
    throw httpError(400, "Choose a valid timeline.");
  }
  if (typeof body.notes !== "undefined" && typeof body.notes !== "string") {
    throw httpError(400, "Notes must be plain text.");
  }
  if (notes.length > 2000) {
    throw httpError(400, "Keep notes under 2,000 characters.");
  }

  return {
    name,
    email,
    mobile,
    project_title: projectTitle,
    services: [...new Set(services)],
    deadline,
    notes
  };
}

async function saveInquiry(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { error: "Use POST to submit an inquiry." });
    return;
  }

  try {
    const body = await readJsonBody(req);
    if (typeof body.website === "string" && body.website.trim()) {
      sendJson(res, 202, { success: true });
      return;
    }

    const inquiry = validateInquiry(body);
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Inquiry storage is not configured.");
      sendJson(res, 503, { error: "Inquiry storage is temporarily unavailable." });
      return;
    }

    let apiUrl;
    try {
      const parsedUrl = new URL(supabaseUrl);
      if (parsedUrl.protocol !== "https:") {
        throw new Error("Supabase URL must use HTTPS.");
      }
      apiUrl = `${parsedUrl.origin}/rest/v1/customer_inquiries`;
    } catch {
      console.error("Supabase URL configuration is invalid.");
      sendJson(res, 503, { error: "Inquiry storage is temporarily unavailable." });
      return;
    }

    let databaseResponse;
    try {
      databaseResponse = await fetch(apiUrl, {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify(inquiry)
      });
    } catch {
      console.error("Could not reach the inquiry database.");
      sendJson(res, 502, { error: "Could not save your inquiry. Please try again." });
      return;
    }

    if (!databaseResponse.ok) {
      console.error("Supabase rejected an inquiry insert with status", databaseResponse.status);
      sendJson(res, 502, { error: "Could not save your inquiry. Please try again." });
      return;
    }

    sendJson(res, 201, { success: true });
  } catch (error) {
    if (error.statusCode) {
      sendJson(res, error.statusCode, { error: error.message });
      return;
    }
    console.error("Unexpected inquiry API error.");
    sendJson(res, 500, { error: "Something went wrong. Please try again." });
  }
}

function addSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self' mailto:; frame-ancestors 'none'"
  );
}

async function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  const file = publicFiles.get(pathname);
  if (!file) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const [relativePath, contentType] = file;
  try {
    const content = await fs.readFile(path.join(__dirname, relativePath));
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-cache"
    });
    res.end(req.method === "HEAD" ? undefined : content);
  } catch {
    console.error("Could not read a public website file.");
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Server error");
  }
}

const server = http.createServer(async (req, res) => {
  addSecurityHeaders(res);

  let pathname;
  try {
    pathname = new URL(req.url, "http://localhost").pathname;
  } catch {
    sendJson(res, 400, { error: "Invalid request URL." });
    return;
  }

  if (pathname === "/api/inquiries") {
    await saveInquiry(req, res);
    return;
  }
  if (pathname.startsWith("/api/")) {
    sendJson(res, 404, { error: "API endpoint not found." });
    return;
  }
  await serveStatic(req, res, pathname);
});

if (require.main === module) {
  server.listen(port, "0.0.0.0", () => {
    console.log(`M.Craft Studio is listening on port ${port}.`);
  });
}

module.exports = server;
