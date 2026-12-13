# Google Drive backup — Apps Script setup

Habit & Body OS writes **one** file to your own Google Drive:

```
habit_body_os_backup.json
```

The app sends the same JSON produced by **Export Full Backup**. It never includes
your Gemini API key, and it never includes audio (voice notes keep only a text
reference, so no audio is uploaded). Sync is silent and runs only while the app
is open or on a lifecycle event (`visibilitychange`, `pagehide`, `online`).

> The Web App URL is the only credential. Anyone who has the URL can read or
> replace the backup file, so keep it private. The backup is not encrypted; it
> lives in your own Drive account.

---

## 1. Create the script

Open <https://script.google.com> → **New project**. Delete the sample code and
paste everything below, then click **Save**.

```js
/**
 * Habit & Body OS — Google Drive backup endpoint.
 *
 * doPost: receives the full JSON backup and saves it as
 *         `habit_body_os_backup.json` in the root of your Drive.
 * doGet:  returns that file so the app can restore it.
 *
 * The upload is validated before the existing file is touched, so a bad
 * request can never destroy a good backup.
 */

const FILE_NAME = 'habit_body_os_backup.json';

function json(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents ? e.postData.contents : '';
    if (!body) return json({ ok: false, error: 'Empty request body.' });

    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch (err) {
      return json({ ok: false, error: 'Request body is not valid JSON.' });
    }

    if (!parsed || parsed.app !== 'habit-body-os') {
      return json({ ok: false, error: 'Not a Habit & Body OS backup.' });
    }

    const folder = DriveApp.getRootFolder();
    const files = folder.getFilesByName(FILE_NAME);
    if (files.hasNext()) {
      files.next().setContent(body);
    } else {
      folder.createFile(FILE_NAME, body, MimeType.PLAIN_TEXT);
    }

    return json({ ok: true, savedAt: new Date().toISOString(), bytes: body.length });
  } catch (error) {
    return json({ ok: false, error: String(error) });
  }
}

function doGet() {
  try {
    const folder = DriveApp.getRootFolder();
    const files = folder.getFilesByName(FILE_NAME);
    if (!files.hasNext()) {
      return json({ ok: false, error: 'No backup file on Drive yet.' });
    }
    const content = files.next().getBlob().getDataAsString('UTF-8');
    return ContentService
      .createTextOutput(content)
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return json({ ok: false, error: String(error) });
  }
}
```

## 2. Deploy it as a Web App

1. Click **Deploy → New deployment**.
2. Select type **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Click **Deploy**, then **Authorize access** and approve the Drive permission
   for your own account.

## 3. Connect the app

Copy the **Web app URL** (it ends with `/exec`) and paste it in the app:
**Settings (⚙️) → Google Drive Sync → URL → Save**, then tap **Sync Now**.
The status becomes **Synced** and `habit_body_os_backup.json` appears in your
Drive.

## 4. Verify and finish

- Tap **Sync Now** once more: it should stay **Synced** (no error).
- Tap **Restore from Drive** on a fresh install (or after re-installing the PWA)
  and confirm the overwrite prompt; habits, logs, and chats come back.
- Editing the script later requires **Deploy → Manage deployments → Edit → New
  version**, then **Deploy** (the URL stays the same).

## Notes

- The app does **not** guarantee sync while it is closed; Android can suspend a
  PWA at any time. Every local write still schedules an upload 15 s later, and
  the app also flushes pending changes when it is hidden or reopened online.
- If sync fails (offline, wrong URL, revoked permission), the status shows
  **Sync error** and local data is untouched. Reconnect and tap **Sync Now**.
- The Drive file is plain JSON in your Drive root. Renaming it breaks restore;
  delete it only if you no longer want a cloud copy.
