const FOLDER_ID = "1aFAMR0DlI0PlLSHpjOBcX6fVws6wXTM2"; // Google 雲端硬碟「下課了錄音」資料夾
const UPLOAD_KEY = "請改成你的上傳密碼"; // 自己設一個上傳密碼（至少 6 個字），老師後台第一次上傳時輸入
const IDS = ["bisur", "msangay", "ngangut", "swiji", "j1", "j2", "j3", "j4", "fb_correct", "fb_wrong", "fb_retry"];

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function removeOld_(folder, id) {
  ["wav", "mp3"].forEach(function (x) {
    const old = folder.getFilesByName(id + "." + x);
    while (old.hasNext()) old.next().setTrashed(true);
  });
}

// 學生打開遊戲時讀取所有錄音
function doGet() {
  const folder = DriveApp.getFolderById(FOLDER_ID);
  const audios = {};
  let t = 0;
  const it = folder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const m = f.getName().match(/^([a-z0-9_]+)\.(wav|mp3)$/i);
    if (!m || IDS.indexOf(m[1]) < 0) continue;
    const type = m[2].toLowerCase() === "mp3" ? "audio/mpeg" : "audio/wav";
    audios[m[1]] = "data:" + type + ";base64," + Utilities.base64Encode(f.getBlob().getBytes());
    t = Math.max(t, f.getLastUpdated().getTime());
  }
  return json_({ t: t, audios: audios });
}

// 老師按「☁️ 發布到雲端」時，把錄音存成資料夾裡的音檔
function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: "bad_request" }); }
  if (UPLOAD_KEY === "請改成你的上傳密碼" || d.key !== UPLOAD_KEY) return json_({ ok: false, error: "bad_key" });
  const folder = DriveApp.getFolderById(FOLDER_ID);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    let saved = 0;
    Object.keys(d.audios || {}).forEach(function (id) {
      if (IDS.indexOf(id) < 0) return;
      const m = String(d.audios[id]).match(/^data:audio\/(wav|x-wav|mpeg|mp3);base64,(.+)$/);
      if (!m) return;
      const mp3 = /mpeg|mp3/.test(m[1]);
      removeOld_(folder, id);
      folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), mp3 ? "audio/mpeg" : "audio/wav", id + (mp3 ? ".mp3" : ".wav")));
      saved++;
    });
    (d.removed || []).forEach(function (id) { if (IDS.indexOf(id) >= 0) removeOld_(folder, id); });
    return json_({ ok: true, saved: saved });
  } finally {
    lock.releaseLock();
  }
}
