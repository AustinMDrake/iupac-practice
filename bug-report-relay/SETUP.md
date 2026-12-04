# Turning on "Report a problem"

The practice tool has a **Report a problem** button that anyone can use without a GitHub account. Reports go to a small Google Apps Script that you own, which emails them to you. Until you finish step 4, the button stays hidden and the page sends nothing.

How a report travels:

```
Student clicks "Report a problem"  →  your Apps Script (Code.gs)  →  email to you
                                                                └→  (optional) issue in a private GitHub repo
```

Time needed: about 10 minutes for steps 1–5, plus 5 more for the optional step 6.

## 1. Create the script

1. Go to [script.google.com](https://script.google.com), signed in to the Google account that should own the relay. A personal Gmail account works best: school Google accounts are sometimes blocked from making web apps that anyone can use.
2. Click **New project**. Click **Untitled project** at the top and rename it `IUPAC problem reports`.
3. Delete everything in the editor and paste in the whole of [`Code.gs`](Code.gs) from this folder.
4. Near the top, put the address where you want reports between the quotes, for example
   `const NOTIFY_EMAIL = 'you@example.com';`
   (Leave it empty to send them to the Google account you're signed in with.)
5. Press **Ctrl+S** (or **⌘S** on a Mac) to save.

## 2. Send yourself a test from the editor

1. In the toolbar, open the function menu (it may say `doGet`), choose **sendTestReport**, then click **Run**.
2. Google asks for permission. Click **Review permissions** and choose your account.
   You'll probably see **"Google hasn't verified this app."** That's normal for a script you wrote yourself: click **Advanced**, then **Go to IUPAC problem reports (unsafe)**, then **Allow**.
3. Check your inbox for an email titled **[IUPAC tool] The answer or name looks wrong (R-…)**.

## 3. Publish it as a web app

1. Click **Deploy** → **New deployment**.
2. Click the gear next to **Select type** and choose **Web app**.
3. Fill in:
   - **Description:** `v1`
   - **Execute as:** **Me**
   - **Who has access:** **Anyone** (not "Anyone with Google account", or students would have to sign in)
4. Click **Deploy**, then **Copy** the **Web app URL**. It ends in `/exec`.

## 4. Connect the tool to the script

1. On GitHub, open `index.html` in the `iupac-practice` repository and click the pencil icon (**Edit this file**).
2. Press **Ctrl+F** (or **⌘F**) and search for `REPORT_ENDPOINT`.
3. Paste the URL between the quotes:
   `const REPORT_ENDPOINT = 'https://script.google.com/macros/s/…/exec';`
4. Click **Commit changes**. GitHub Pages updates within a few minutes.

## 5. Check it end to end

1. Open the tool, refresh the page, and click **Report a problem** (top right).
2. Send a short test. You should see **"Thank you! Your report was sent."** and get the email within a minute.
3. If it says the report **didn't go through**, the usual cause is that **Who has access** isn't **Anyone**. Fix it under **Deploy** → **Manage deployments** → pencil icon → **Who has access: Anyone** → **Deploy**.

## 6. Optional: also file each report as a GitHub issue

Issues are easier to track than emails: you can label them, comment on them and close them when fixed. Use a **private** repository so what students write stays private.

1. Create a private repository at [github.com/new](https://github.com/new), for example `iupac-practice-reports`, set to **Private**.
2. Make a token that can only write issues in that one repository:
   GitHub → your profile picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
   - **Token name:** `IUPAC report relay`
   - **Expiration:** pick a date, and put a reminder on your calendar to renew it
   - **Repository access:** **Only select repositories** → your reports repository
   - **Permissions** → **Repository permissions** → **Issues** → **Read and write**
   - Click **Generate token** and copy it. GitHub shows it only once.
3. In Apps Script, click the gear on the left (**Project Settings**) → **Script properties** → **Add script property** twice:
   - `GITHUB_TOKEN` = the token you copied
   - `GITHUB_REPO` = `AustinMDrake/iupac-practice-reports` (your username / the repository name)

   Click **Save script properties**. No need to redeploy: the script reads these each time.
4. Run **sendTestReport** again. An issue should appear in the reports repository, and the email will link to it.

## Later

- **You edited `Code.gs`:** **Deploy** → **Manage deployments** → pencil icon → **Version: New version** → **Deploy**. The URL stays the same. (A *new deployment* would give you a new URL, and you'd have to update `index.html` again.)
- **Turn reporting off:** set `REPORT_ENDPOINT` back to `''` in `index.html`, and the button disappears. To shut the script itself, go to **Deploy** → **Manage deployments** → **Archive**.
- **Something isn't arriving:** in Apps Script, open **Executions** (left sidebar) to see each report and any error.
- **Limits:** the script accepts 30 reports an hour in total (change `MAX_REPORTS_PER_HOUR`). A free Gmail account can send about 100 emails a day.

## What a report contains

- The kind of problem and what the person wrote. Reports are anonymous: the form asks for no name or email (and the script ignores one if it's sent), so a report identifies someone only if they type identifying details into it.
- If they leave **"Include the molecule I was working on"** ticked: the molecule (SMILES), the tool's name for it, what they typed, whether it was marked right or wrong, their settings, and the names the tool accepts.
- Always: page version, browser and device type, window size, whether the drawing library loaded, dark mode on or off, and any recent page errors.
- Never: their name or email (unless they type it into the description), their score, or anything else from their computer.

People can see all of this before sending, under **"See exactly what gets sent"** in the form.
