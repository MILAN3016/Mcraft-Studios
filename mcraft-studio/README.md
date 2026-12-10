# M.Craft Studio — Website Project

Responsive website for **M.Craft Studio**, with a Node.js inquiry API that stores project briefs in Supabase.

## Folder Structure

```text
mcraft-studio/
├── index.html        # Main HTML page
├── css/
│   └── style.css     # Editorial theme, light/dark variables & responsive styles
├── images/
│   └── logo.png      # M.Craft Studio logo
├── js/
│   └── script.js     # Theme toggle, mobile menu, FAQ accordion & inquiry form
├── package.json      # Node.js start and test commands
├── server.js         # Website server and validated inquiry API
├── supabase/
│   └── schema.sql    # Private customer inquiry table
├── test/
│   └── server.test.js
├── .env.example      # Local environment variable template
└── README.md         # Setup and deployment instructions
```

## Set Up Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run `supabase/schema.sql`.
3. In the project settings, copy the project URL and the `service_role` secret key. Keep the secret key private.

The inquiry table has Row Level Security enabled and no public read access. Only the server uses the secret key to insert validated inquiries.
If you already created the table with the previous version, run the updated `supabase/schema.sql` again to allow the new hardware service options.

## Run Locally

Requires Node.js 22.9 or newer.

1. Copy `.env.example` to `.env`.
2. Add your Supabase project URL and `service_role` secret key to `.env`.
3. Run `npm install`, then `npm start`.
4. Open `http://localhost:3000`.

The `.env` file is ignored by Git. Never put the Supabase secret in frontend JavaScript or commit it to the repository.
Run `npm test` to test the inquiry API locally.

## Deploy on Render

Create a **Web Service** connected to your repository. If the repository contains this folder as a subfolder, set the Render Root Directory to `mcraft-studio`.

- Build command: `npm install`
- Start command: `npm start`
- Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` under the service's Environment settings. Use the Supabase project URL and secret `service_role` key.

Render provides the `PORT` environment variable. The service serves the website and its `/api/inquiries` endpoint from the same origin. Do not use Live Server for testing submissions; Live Server does not run the API.

After submission, the customer's default email app opens with the inquiry addressed to `milanmsd30@gmail.com`; the customer must review and tap **Send**. The brief is saved to Supabase first when database settings are configured. If saving fails, the email draft still opens so the customer can send the inquiry; a fallback link remains on the page if their email app does not open automatically.

New inquiries, including the customer mobile number, appear in Supabase **Table Editor → customer_inquiries**. The backend does not send email on the customer's behalf; the customer sends the prepared draft from their email app.

The form validates and limits submissions and includes a basic honeypot. Before promoting the site broadly, add request rate-limiting or a CAPTCHA provider to further reduce spam.
