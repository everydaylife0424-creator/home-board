# HOME

Adam 的個人效率網站，包含待辦、健身計劃、每日檢討和記帳。

- 線上版本：https://claude.ai/artifact/5hwVWihuHWRrGUc7G9tLpP （只有本人登入後看得到）
- 所有程式都在 `index.html` 這一個檔案裡。

## 改網頁上的文字

方法一：在網頁上直接改。打開左側目錄的「編輯文字」，點任何標題或灰色小字就能修改，按 Enter 儲存，清空會恢復預設。這樣改的內容存在資料庫，不會動到程式碼。

方法二：改程式碼。打開 `index.html`，搜尋 `const I18N`，裡面的 `zh` 是中文、`en` 是英文，每一行是一段文字，例如：

```js
tasks_sub:"依急迫程度分類 · 可拖曳換欄",
```

只改引號裡的字就好。寫成 `(a, b) => \`...\`` 的是會帶入數字或日期的句子，`${...}` 的部分保留不要刪。

## 更新線上版本

線上版本是 Claude 的 Artifact，用到 Claude 提供的雲端資料庫，所以不能直接放到 GitHub Pages 上跑。改完 `index.html` 後，請 Claude 依照這個 repo 的最新版本重新發布到同一個連結。

## 桌布

`bg/` 裡是 Adam 提供的 Pexels 照片（原圖畫質，`bg/t/` 是圖庫縮圖），網頁上方可以換，也可以上傳自己的照片。每張圖的主色寫在 `index.html` 的 `WPS` 清單裡（hue、sat），整頁淡色調就是從這裡算出來的。

## 資料存在哪裡

資料不在這個 repo 裡，存在 Artifact 的資料庫：

| 集合 | 內容 |
| --- | --- |
| `tasks/<id>` | 任務板上的任務：標題、分欄、截止日、是否完成、完成時間 |
| `days/<YYYY-MM-DD>` | 每天的 to-do、專案進度、檢討、心情。勾選時會記下完成日 `dn` |
| `expenses/<YYYY-MM>` | 每月記帳明細 |
| `events/<id>` | 月曆上的截止日與重大事件（kind：deadline / event） |
| `gym/plan` | 健身課表：課表 → 分組 → 動作（目標、備註） |
| `gymlog/<YYYY-MM>` | 每月健身紀錄：日期、動作、組×次、重量、RPE |
| `settings/main` | 專案清單、每天自動出現的專案、記帳分類、在網頁上改過的文字 `texts` |

## 後端（Google 日曆不用一直重連）

`functions/` 是放在 Firebase Cloud Functions（asia-east1）的小後端，只做一件事：保管 Google 日曆的 refresh token（存在 Firestore `gcPriv/<uid>`，瀏覽器讀不到），App 需要時再換一張 1 小時的 access token 給它。所以連接一次後，所有裝置都不用再重連。

- `gcStart`：產生 Google 同意畫面的網址（calendar.events、offline）
- `gcCallback`：Google 同意後回到這裡，換到 token 存起來
- `gcToken`：給 App 一張新的 access token；refresh token 失效時回 `{need:true}`
- `gcDisconnect`：刪除並撤銷 refresh token

用的是 Firebase 登入本來就有的 OAuth 用戶端，ID 和密鑰執行時從 Firebase Auth 設定讀取，repo 裡沒有任何密鑰。後端還沒部署時，App 會退回舊的 1 小時連線方式。

部署（Google Cloud Shell）：

```
git clone https://github.com/everydaylife0424-creator/home-board.git && cd home-board/functions && npm install && cd .. && npx -y firebase-tools@latest deploy --only functions --project home-board-bd604
```

需要：Firebase 專案是 Blaze 方案；OAuth 用戶端「Web client (auto created by Google Service)」的已授權重新導向 URI 加上 `https://asia-east1-home-board-bd604.cloudfunctions.net/gcCallback`；OAuth 應用程式已「發布」（測試中的 refresh token 7 天就失效）。
