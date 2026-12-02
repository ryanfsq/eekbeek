# Updating eekBeek to a new version

Use this every time you receive a new `eekbeek.zip`. Your data on the phone is **kept**: it stays on the phone, tied to the app's web address, and updating the files doesn't touch it. Allow about 5 minutes.

## Before you start
1. **Back up first** (good habit): on the phone, eekBeek → My Logs → Backup and restore → **Save / e-mail a protected backup**.
2. On your computer, **unzip** the new `eekbeek.zip`. You'll get a folder called `eekbeek`.
3. Note the new version number: it's in the build log, and at the bottom of eekBeek's Settings page after updating.

## Updating on GitHub (website, no software needed)
1. Go to **github.com** → your **eekbeek** repository.
2. Click **Add file** (top right of the file list) → **Upload files**.
3. Open the unzipped `eekbeek` folder and select **everything inside it except `LICENSE.md`**:
   `index.html`, `officecrypto.js`, `sw.js`, `manifest.webmanifest`, `README.md`, `UPDATING.md`, the `icons` folder and the `google-sheets-sync` folder.
   Drag them onto the upload area. Files with the same names **replace** the old ones.
   - Leave out `LICENSE.md`: the copy in the ZIP still has the `[YOUR FULL NAME]` placeholders, and uploading it would overwrite the version you filled in.
   - If your browser won't let you drag folders, open each folder and drag its files in, then check they landed in the right folder (GitHub keeps the folder path when you drag a whole folder).
4. Under **Commit changes**, type a short message such as `Update to v1.3.0`, keep **Commit directly to the main branch** selected, and press **Commit changes**.
5. Wait for the site to rebuild: click the **Actions** tab. A run called **pages build and deployment** appears; wait for the **green tick** (usually 1–2 minutes). A red cross means it failed: open it, and if unsure, re-upload the files.
6. **Removed files:** if the build log says a file was removed in the new version, open that file on GitHub → **⋯** menu → **Delete file** → **Commit changes**. (No files have been removed so far.)

## Updating on Netlify (if you host there instead)
1. Log in at **app.netlify.com** → your eekBeek site → **Deploys**.
2. Drag the whole unzipped `eekbeek` folder onto the "drag and drop" area at the bottom of the page. (With Netlify the whole folder is always replaced, so fill in `LICENSE.md` in the new folder first, or keep your filled-in copy and swap it in.)
3. Wait until the new deploy shows **Published**.

## Getting the phone onto the new version
1. Make sure the phone is online, then open **eekBeek** from the Home Screen.
2. Close it completely (swipe up from the bottom and flick the app away) and open it again.
3. Check **Settings → bottom of the page**: it should show the new version number. If it still shows the old one, repeat step 2 once more. The app downloads the new files in the background on the first open and uses them on the next.
4. Your logs, settings, layout and passwords are all still there. No need to re-add the app to the Home Screen.

## When the Google script changes
Only if the build log says **Code.gs changed** (the version below doesn't need this):
1. Open your Google Sheet → **Extensions → Apps Script**.
2. Paste in the new `Code.gs`, **then put back your own TOKEN and BACKUP_EMAILS lines** (the new file only has placeholders). Save.
3. **Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy.** The URL stays the same, so nothing changes in the app.

## If something goes wrong
- **The app looks broken after updating:** upload the files from your **previous** `eekbeek.zip` again (keep old ZIPs for this), wait for the green tick, and reopen the app twice.
- **Undo on GitHub:** the simplest undo is to re-upload the previous ZIP's files as above. GitHub keeps every earlier version: click the **commits** link (clock icon) above the file list to see what changed and when.
- **Data looks missing:** don't delete the app. Check you opened the Home Screen icon, not Safari, and that the web address hasn't changed. If needed, restore your backup (My Logs → Backup and restore → Restore from a backup).

## Version notes
- **v1.3.0** — splash screen; "Yes to all" on the health check; pen details required before warm-up; tidier Inject step (tap-to-show sections, larger **Injection Complete**); green **Finish**, "Go to log", "Well done"; no 995 button on the home screen; spreadsheet first in My Logs; "At work" heading. **Code.gs: unchanged since v1.2.0.**
