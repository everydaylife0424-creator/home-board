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

## Google 日曆不用一直重連

網頁只拿得到 1 小時的 Google 日曆通行證。`gas/Code.gs` 是放在 Adam 自己 Google 帳號裡的 Google Apps Script（免費、不用綁卡、不用升級 Firebase）：允許一次之後，它會一直幫 HOME 換新的通行證。它只發給「登入 HOME 的帳號 = Apps Script 擁有者」的人。網址存在 Firestore `users/<uid>/private/gc`，一台裝置貼一次，所有裝置都能用。

設定一次（約 10 分鐘，電腦上做比較方便）：

1. 打開 https://script.google.com ，確認右上角是登入 HOME 的同一個 Google 帳號，按左上「新專案」。
2. 左上角「未命名的專案」改成 `HOME 日曆橋接`。
3. 把編輯器裡原本的 `function myFunction() {}` 全部刪掉，貼上 [`gas/Code.gs`](gas/Code.gs) 的全部內容，按 ⌘S 儲存。
4. 左邊齒輪「專案設定」→ 勾「在編輯器中顯示「appsscript.json」資訊清單檔案」→ 回到左邊「編輯器」（< > 圖示），點檔案列表裡的 `appsscript.json`，全部刪掉，貼上 [`gas/appsscript.json`](gas/appsscript.json)，⌘S。這會一起加好 Google Calendar 服務，並指定要問的權限。
5. 回到 `程式碼.gs`，上方函式選單選 `setup`，按「執行」→「審查權限」→ 選你的帳號 →（出現「Google 尚未驗證這個應用程式」就按「進階」→「前往 HOME 日曆橋接（不安全）」）→ 勾「全選」→「繼續」。下方執行記錄出現「成功：可以讀寫日曆」就好了。
6. 右上「部署」→「新增部署作業」→ 齒輪選「網頁應用程式」→「執行身分」選「我」、「誰可以存取」選「所有人」→「部署」。
7. 複製「網頁應用程式」的網址（`https://script.google.com/macros/s/…/exec`）。
8. 回到 HOME，左側目錄點「Google 日曆」，把網址貼上，按「儲存並連接」。

沒設定的話，HOME 照舊用 1 小時的連線（「先用舊方式連接」）。

## 多人版（app/）

給別人用的版本，網址 `https://everydaylife0424-creator.github.io/home-board/app/`，和 Adam 自己的 HOME 完全分開：

- 程式在 `app/`：`index.html` 介紹頁、`privacy.html` 隱私權政策、`board.html` App 本體，`js/logic.js` 是所有規則（日期、快速加入、自動移欄、延續、匯出入），`js/store-fire.js` 接 Firebase，`js/store-local.js` 是不登入的試用模式。
- 只有四個功能：今天（快速加入、截止倒數、日卡）、任務板、月曆、設定。多益、日文、健身等 Adam 專用的內容都不在裡面。
- 資料放在 Firestore `pu/<uid>/{settings,tasks,days,events}`，Adam 的 `users/<uid>` 一個字都沒動。規則在 `firestore.rules`，只有本人能讀寫，並限制集合、欄位與大小。
- 「刪除帳號」會刪掉 `pu/<uid>` 全部資料；如果同一個 Google 帳號也在用個人版（`users/<uid>/settings/main` 存在），只刪資料、保留登入，個人版不受影響。

### 測試

```
npm install
npm run test:unit    # 規則函式（node:test）
npm run test:rules   # Firestore 規則，在本機模擬器跑（需要 Java）
npm run test:e2e     # 瀏覽器測試：試用模式下的新手引導、任務板、日卡、月曆、匯出入、刪除、手機/平板/桌機版面
```

`firestore.rules` 改過之後要重新上線到 Firebase（Firebase 主控台 → Firestore → 規則，整份貼上），而且要保留 `users/{uid}` 那段。
