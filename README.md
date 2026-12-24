# HOME

Adam 的個人效率網站，包含待辦、健身計劃、每日檢討和記帳。

- 線上版本：https://everydaylife0424-creator.github.io/home-board/ （GitHub Pages，Google 登入，資料在 Firestore）
- 網頁只有 `index.html` 一個檔，但它是**建置出來的**：程式寫在 `src/`，改完執行 `npm run build` 合成 `index.html`，兩個一起 commit。不要直接改 `index.html`，自動測試會擋。

## 程式結構（src/）

`src/index.html` 是頁面外殼，裡面每一行 `/*@include …*/` 換成對應檔案。所有 `src/js/*.js` 照檔名順序接成同一段程式、共用同一個範圍，所以任何檔案裡的函式都能直接呼叫別的檔案的函式，跟以前一個大檔時一樣。合成結果和拆檔前的 `index.html` 一個位元組都不差。

| 檔案 | 內容 |
| --- | --- |
| `css/base.css`、`css/styles.css`、`css/extras.css` | 版面、8 套風格（Atelier 和木頭系列）、之後加的區塊 |
| `js/00-text.js` | `I18N`：畫面上所有中英文字 |
| `js/01-state.js` … `04-render.js` | 狀態 `S`、小工具、資料讀寫（未送出的修改優先）、最近刪除、整頁重畫、左側目錄 |
| `js/10-home.js`、`11-classes.js` | 首頁日卡、課表 |
| `js/20-papers.js` … `31-error-review.js` | 文獻、多益、口說、管顧、日文、證照、筆記庫、寫作、寒假課表、財經快報、每日題目、錯題本 |
| `js/40-review.js`、`41-gcal.js` | 拆解大任務、每週回顧、Google 日曆 |
| `js/50-gym.js` | 健身頁、數字、10 週課表 |
| `js/60-covers.js`、`61-money.js` | 桌布與色調、記帳和訂閱 |
| `js/70-actions.js`、`71-slash-menu.js` | 所有按鈕和右鍵動作、「/」選單 |
| `js/80-quick-add.js` … `83-radar.js` | 快速加入、截止倒數、時間軸、標頭、⌘K 搜尋、7 天負載、版面、機會雷達 |
| `js/99-boot.js` | 開啟時接上資料庫 |

`lib/` 放不碰畫面和資料庫的純函式（ES module，node 測試可以直接 import）。在 `src/index.html` 寫一行 `/*@module lib/x.js as X*/`，建置時會把它包成一個物件 `X`（例如 `X.addDays`），它自己的變數名不會跟頁面撞名。

## 測試

- `npm run test:unit`：純函式，還有檢查 `index.html` 是不是 `src/` 的最新建置。
- `npm run test:e2e`：用假的資料庫（`tests/fixtures/home-sample.json`，真實資料的結構但文字都換掉）在 iPhone、iPad、Mac 寬度、中英文打開每一頁，檢查沒有錯誤、沒有左右捲動、只是看頁面不會寫資料，以及開 app 和打勾的重畫次數。
- 每個 PR 都會在 GitHub Actions 自動跑。

## 改網頁上的文字

方法一：在網頁上直接改。打開左側目錄的「編輯文字」，點任何標題或灰色小字就能修改，按 Enter 儲存，清空會恢復預設。這樣改的內容存在資料庫，不會動到程式碼。

方法二：改程式碼。打開 `src/js/00-text.js`（`const I18N`），裡面的 `zh` 是中文、`en` 是英文，每一行是一段文字，例如：

```js
tasks_sub:"依急迫程度分類 · 可拖曳換欄",
```

只改引號裡的字就好。寫成 `(a, b) => \`...\`` 的是會帶入數字或日期的句子，`${...}` 的部分保留不要刪。

## 更新線上版本

合併到 `main` 後 GitHub Pages 幾分鐘內更新。手機和電腦上的 app 要完全關掉再打開才會換新版。

## 桌布

`bg/` 裡是 Adam 提供的 Pexels 照片（原圖畫質，`bg/t/` 是圖庫縮圖，`bg/r/` 是給手機、平板、電腦的 1200／2000／3400px 版本，加新桌布後跑 `python3 tools/wp-sizes.py`），網頁上方可以換，也可以上傳自己的照片。每張圖的主色寫在 `src/js/60-covers.js` 的 `WPS` 清單裡（hue、sat），整頁淡色調就是從這裡算出來的。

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
