/* HOME 的 Google 日曆橋接（Google Apps Script，免費、不用綁卡）
   HOME 是網頁，Google 只給網頁 1 小時的日曆通行證。這段程式放在你自己的 Google 帳號裡，
   你允許一次之後，它可以一直幫 HOME 拿新的通行證，所以 HOME 不用再重新連接。
   安全：只有用「這個 Apps Script 擁有者的 Google 帳號」登入 HOME 的人才拿得到通行證。

   設定：見 https://github.com/everydaylife0424-creator/home-board#google-日曆不用一直重連 */
const FIREBASE_API_KEY = "AIzaSyCXDKyIVgIHCKCcdGbLQQvcvtdFBQcaKVE"; // HOME 的 Firebase 網頁金鑰（公開的，不是密碼）

/* 第一次：選這個函式按「執行」，Google 會問你要不要允許，按允許。 */
function setup() {
  const cal = Calendar.Calendars.get("primary");
  Calendar.Events.list("primary", { maxResults: 1 });
  Logger.log("可以讀到日曆「" + cal.summary + "」，接著按右上角「部署」→「新增部署作業」。");
}

/* 不會被執行：只是讓 Apps Script 知道 HOME 需要「新增、修改、刪除日曆活動」的權限。 */
function needsEventWriteAccess_() {
  Calendar.Events.insert({}, "primary");
  Calendar.Events.patch({}, "primary", "x");
  Calendar.Events.remove("primary", "x");
}

function doPost(e) {
  let out;
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const owner = String(Session.getEffectiveUser().getEmail() || "").toLowerCase();
    const r = UrlFetchApp.fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_API_KEY, {
      method: "post", contentType: "application/json", payload: JSON.stringify({ idToken: String(body.idToken || "") }), muteHttpExceptions: true });
    const users = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()).users : null;
    const u = users && users[0];
    if (!owner || !u || !u.emailVerified || String(u.email || "").toLowerCase() !== owner) out = { error: "denied" };
    else {
      const token = ScriptApp.getOAuthToken();
      const info = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?access_token=" + encodeURIComponent(token), { muteHttpExceptions: true });
      const left = info.getResponseCode() === 200 ? Number(JSON.parse(info.getContentText()).expires_in) || 600 : 600;
      out = { token: token, exp: Date.now() + left * 1000 };
    }
  } catch (x) { out = { error: "fail", msg: String(x) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
