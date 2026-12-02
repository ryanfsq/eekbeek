# eekBeek — setup guide

eekBeek is a small web app (PWA) for Yaxuan's fortnightly Amgevita (adalimumab) injections. It runs in Safari, can be added to the iPhone Home Screen, works offline after the first visit, and stores all data **on the phone**. Nothing leaves the phone unless you switch on the optional Google connection (section 6).

```
eekbeek/
├── index.html              ← the whole app (pages, logic, content)
├── officecrypto.js         ← password-protects / unlocks backup spreadsheets
├── sw.js                   ← service worker: offline cache + calendar files
├── manifest.webmanifest    ← Home Screen name, icon, colours
├── icons/                  ← app icon + spine watermark
├── google-sheets-sync/Code.gs   ← optional Google connection (backups by e-mail, live Sheet)
├── UPDATING.md             ← how to put a new version online
├── LICENSE.md              ← all rights reserved; permission required (fill in name + e-mail)
└── README.md
```

---

## 1. Choose a host

The app must be served over **https**: Home Screen install, camera, offline mode and calendar files all need it.

| | GitHub Pages | Netlify (Drop) |
|---|---|---|
| Cost | Free | Free plan |
| Account | Needed | Optional to try; **needed to keep the site** (anonymous drops are deleted within about an hour unless claimed) |
| Code visibility | Repository must be **public** on the free plan (only the app's code; never Yaxuan's data) | Can stay private |
| Updating | Upload changed files; full history of every change | Drag the whole folder again onto the site's **Deploys** page; deploy history with one-click rollback |
| Address | `username.github.io/eekbeek/` | `your-name.netlify.app` (choose the name before installing on the phone) |
| Limits that matter here | None in practice (soft 100 GB/month bandwidth) | Free plan uses a monthly credit allowance; a tiny site like this uses very little, but if credits run out, the site is paused until the next month |

**Important for both:** the phone keeps eekBeek's data *per web address*. If the address ever changes (renaming the repository, a new Netlify site name, switching hosts), the Home Screen app at the new address starts **empty**. Pick the final address before you start logging, or move data across with a backup (section 8).

### GitHub Pages (about 10 minutes)
1. Sign in at **github.com** → **+** → **New repository** → name `eekbeek`, **Public**. Leave *Add README* off, *.gitignore* **None**, *License* **None** (the folder already contains `LICENSE.md`, an "all rights reserved, ask permission first" notice; fill in your name and e-mail in it before uploading). If an object format / hash option appears, leave the default (**SHA-1**). → **Create repository**.
2. Click **uploading an existing file**. Drag in the **contents** of the unzipped `eekbeek` folder (so `index.html` is at the top level, not inside a folder). **Commit changes**.
3. **Settings → Pages** → Source **Deploy from a branch** → Branch **main**, folder **/ (root)** → **Save**.
4. After 1–2 minutes the page shows the address, e.g. `https://YOUR-USERNAME.github.io/eekbeek/`.

### Netlify
1. Go to **app.netlify.com/drop** and drag the unzipped `eekbeek` folder onto the page.
2. **Claim the site straight away** (sign up / log in when prompted), otherwise it is deleted.
3. **Site configuration → Change site name** to something permanent, *before* installing on the phone.
4. To update: open the site → **Deploys** → drag the updated folder onto the drop area.

### After any update
Follow **UPDATING.md** (step-by-step for GitHub and Netlify). Each new build already has its cache version bumped in `sw.js`, so you don't need to edit any files.

## 2. Add it to the iPhone Home Screen

1. Open the address in **Safari** on the iPhone.
2. Tap **Share** → **Add to Home Screen** → **Add**. The eekBeek icon appears.
3. Open eekBeek from the icon. It opens full-screen on "Hello, Yaxuan. What do you want to do today?"
4. ⚙︎ **Settings**: add clinic, nurse, pharmacy and GP numbers, and choose **Appearance** (Match iPhone / Light / Dark).

> Safari and the Home Screen app keep **separate** data. Always use the Home Screen icon for real logging.

## 3. One-time permissions

- **Camera:** allow it the first time you tap *Photograph the box barcode*.
- **Notifications (iOS 16.4+):** Settings → *Turn on notifications* (only works in the Home Screen app).
- **Calendar:** each *Add to iPhone Calendar* button opens the event; tap **Add**.

## 4. Lock-screen alarm for the 30-minute timers (recommended)

Web apps are paused when you leave them or lock the phone, so their own alarm can't ring then. To get a guaranteed alarm, link the app to the Clock app with a Shortcut:

1. **Shortcuts** app → **+** → add **Start Timer** → set **30 minutes**.
2. (Optional) add **Open URL** with your app address + `#/inject`.
3. Name it exactly **eekBeek 30 min** → Done.
4. eekBeek → Settings → tick *Also start an iPhone Clock timer using a Shortcut*.

## 5. Practice mode — testing entirely in Safari

Yes, you can test the whole app in Safari, with no computer needed.

- **Easiest:** open the address in Safari → ⚙︎ Settings → **Start practice mode**. Timers become 20 seconds and a yellow bar shows across the top. Practice mode keeps its **own separate data**, so nothing you do touches the real logs, and e-mail backups / Google Sheet copying are switched off. Tap **Exit** in the bar to return.
- Or add `?test=1` to the address (e.g. `https://…/eekbeek/?test=1`) for the same thing in one tab.
- What a Safari tab **can't** show: notifications and the full-screen look (Home Screen app only). To test those, add the app to the Home Screen, switch practice mode on inside it, and switch it off when done.
- On a Mac: open the address in Safari → **Develop → Enter Responsive Design Mode** → choose an iPhone size. (Turn on the Develop menu in Safari → Settings → Advanced.) Camera, calendar and Home Screen features still need the real iPhone.

## 6. Optional Google connection: e-mailed backups and a live Google Sheet

One small script in your own Google account does both jobs. Each is switched on separately in the app.

**Set it up**
1. Create a new Google Sheet, e.g. "eekBeek Logs". **Extensions → Apps Script**. Delete the sample code and paste in everything from `google-sheets-sync/Code.gs`.
2. In eekBeek: Settings → Google connection → press **New** next to *Script password (TOKEN)* → **Copy TOKEN**.
3. In the script, paste it between the quotes on the `TOKEN` line, and put the e-mail address(es) that should receive backups in the `BACKUP_EMAILS` list (one per line, in quotes, ending with a comma; up to 10). The **first** address is the owner and also gets the 15-day warning. Save (💾).
4. **Deploy → New deployment** → ⚙︎ **Web app**. *Execute as:* **Me**. *Who has access:* **Anyone**. **Deploy**, then approve the permission prompts. If Google warns the app is unverified, choose *Advanced → Go to project*: it's your own script.
5. Copy the **Web app URL** (ends in `/exec`) into eekBeek → Settings → *Apps Script web app URL*.
6. Optional safety net: in the script editor choose **installWeeklyCheck** in the function menu and press **Run** once. You'll get an e-mail if no backup arrives for 15 days.
7. In eekBeek set a **Backup password**, tick *E-mail a protected backup automatically*, and press **Send a backup now** to test. For the live Sheet, also tick *Also copy every record to a live Google Sheet*.

### Keeping the script URL and TOKEN private (no prior knowledge needed)

Think of the `/exec` URL as the address of a letterbox that can add rows to your Sheet and send e-mail from your Gmail. The TOKEN is the key to that letterbox. The script ignores anything sent without the right TOKEN, and backups only ever go to the `BACKUP_EMAILS` written inside the script, so someone with the URL alone can do nothing. Keep both to yourself:

- **Where they live:** the real URL and TOKEN are stored only in two places: eekBeek's Settings on the phone, and the script inside your Google account. Neither is in the files you upload to GitHub/Netlify. The `Code.gs` in this folder contains only a placeholder, so **never paste your real TOKEN into the repository copy**.
- **Don't share them:** no screenshots of the Settings page or the script, and don't paste them into chats, e-mails or notes apps. In Settings they are hidden behind dots unless you tap **Show**.
- **Use a strong TOKEN:** use the app's **New** button (a 32-character random code) rather than inventing one.
- **Protect the Google account itself:** turn on 2-Step Verification at myaccount.google.com → Security. Whoever can sign into that account can see the script and the Sheet.
- **If you think they leaked:** in eekBeek press **New** to make a new TOKEN, paste it into the script, then **Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy**. The old TOKEN stops working immediately. For a brand-new URL as well, create a **new** deployment, put its URL in the app, and **Archive** the old deployment.

### How often backups are sent, and why

- **After every completed injection** (about every 2 weeks). That's when the most important records change, so you can never lose more than one dose's worth of records.
- **Plus a weekly catch-up** if anything else changed (a collection, a held dose, notes, flare log, lifestyle edits).
- The app can only send while it's open (a web app can't run in the background on iPhone). It sends automatically when it's opened and a backup is due, and retries if it was offline.
- The weekly check in the script e-mails you if nothing has arrived for 15 days.
- Each e-mail holds a **complete** copy, so you only need to keep the latest few (e.g. a Gmail filter that labels them "eekBeek", and delete ones older than 6 months).

**Sending backups to more than one person**
- Edit the `BACKUP_EMAILS` list in the script and save. After editing, use **Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy** so the live script picks it up. The app's settings stay the same.
- `SEND_SEPARATELY = true` (default) sends each person their own e-mail, so nobody sees the others' addresses. Set it to `false` to send one e-mail to everyone.
- Each person needs the backup password to open the file. Give it to them in person or through a password-sharing feature (e.g. a shared group in the iPhone Passwords app), never in an e-mail, and only to people Yaxuan is happy to have her full medical log.
- The recipient list is kept in the script, not in the app, on purpose: someone holding the phone or the URL can't redirect backups to a new address.

**Password rules:** at least 10 characters (3–4 random words is good). Save it in the iPhone **Passwords** app. Never e-mail it or write it in the same place as the backups. If the password is lost, the backups can't be opened, by anyone.

## 7. Where the data and spreadsheet live on the phone

- All records are stored **inside the eekBeek app's own storage** on the iPhone (Safari web-app storage, called localStorage). They are not a file in the Files app and not in iCloud.
- The spreadsheet is **built on demand**: *My Logs → Open / share as Excel file* creates a fresh `.xlsx` from the current records each time. From the share sheet you can open it in Excel or Numbers, or **Save to Files** (e.g. iCloud Drive).
- Deleting the eekBeek icon, or *Settings → Safari → Clear History and Website Data*, erases the stored records. Backups are your protection against this.

## 8. Customising the home screen

Home → **Customise layout** (below the buttons). Each button can be **Full** (whole width, like *Take Injection*) or **Half** (side by side). A half-width button with no partner beside it stretches to fill its row, so there are never gaps. **Reset to default** puts *Take Injection* and *My Logs* back to full width with everything else half. The layout is saved on the phone and included in backups.

## 9. Backups and restoring

- **Automatic:** password-protected backups by e-mail (section 6).
- **By hand, no Google set-up needed:** My Logs → **Save / e-mail a protected backup** → pick **Mail** (send to yourself) or **Save to Files**. You still need a backup password set in Settings.
- The backup is a normal Excel file locked with your password (AES-256, the same protection as Excel's *Encrypt with Password*). It opens in Excel or Numbers with the password, showing the Injection Log, Prescription Log, Hold Dose and Notes tabs. A hidden tab holds the full app data for restoring.
- **Restore** (new phone, or after data loss): install eekBeek, then My Logs → **Restore from a backup** → choose the `.xlsx` from Mail/Files → enter the password. Older `.json` backups also work.
