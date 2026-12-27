# tw-legal-letter 專案交接

## 施工前查核與適用條件

- **地區與分類**：`(A)` 硬法規／硬格式地區限定 App，地區代碼 `TW`（中華民國台灣），公開清單 `webApps` 需標記 `data-region="TW"` 與 `Beta`。
- **語系規則**：依 `webapp-kit/languages.md`「(A) 類硬地區限定 App 豁免條款」，產品內文 UI 實作 `zh-TW` 與 `en`（`zh-HK`/`zh-MO`/`zh-Hant` 回退 `zh-TW`，其餘語系安全回退 `en`）；列印表單表頭保留繁體中文官方格式；`tools/directory-names.json` 備齊 18 語系簡短名稱並標註台灣／Taiwan。
- **規範核對日期**：2026-12-26（已讀 `webapp-kit/AGENTS.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md` 與 `docs/TASTE.md`）。
- **目標裝置**：全裝置（桌機雙欄即時編輯預覽＋A4 列印為主；手機 `390×844` 直向採雙分頁切換＋底部固定行動操作列）。
- **Siri 捷徑 / 多份安裝**：本工具為單機文書排版與列印工具，不適用 Siri 捷徑或 P2P 多端連線；草稿與設定自動存於瀏覽器 `localStorage`（具 `schemaVersion` 與損毀容錯）。

## 預覽編號與版本狀態

- 目前版本：`v001`（頁首依 `publishing.md` 與 R042 顯示不可點擊純文字 `v001 · Beta by TaiOne`）。
- `offline.html` 已透過 `node tools/prepare-preview.mjs` 同步建置完成。

## 歷史版本

- 「？」→「歷史版本」按需讀取 `history/index.json`（首版為 `[]`）。後續改版由 `tools/publish.mjs` 透過 `tools/history.mjs` 自動封存前版。

## 正式站瀏覽統計

- 使用 taione 的 GoatCounter，限定正式站 `/tw-legal-letter/` 及其 `index.html`。不傳送任何姓名、地址、內文或網址參數。

## 共用測試清單與公開目錄

- `catalog.local` 已登記 `tw-legal-letter`（`台灣存證信函格線`）。
- 公開清單 `webApps` 需標記 `data-region="TW"` 與 `Beta`（待建倉推送後透過 `publish-app.mjs tw-legal-letter --publish --queue` 投遞公關佇列）。

## 本機預覽、測試、建置及發布指令

```powershell
cd C:\projects\webApp\tw-legal-letter
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs tw-legal-letter --strict
node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs tw-legal-letter
```

## GitHub 儲存庫、分支、Pages 來源、正式網址 & 一鍵補推指令

- 目標儲存庫：`peterkuo/tw-legal-letter`（公開、預設分支 `main`、Pages 來源 `main /`）
- 目標正式網址：`https://peterkuo.github.io/tw-legal-letter/`
- **目前狀態（2026-12-26）**：已完成乾淨的本機 `main` commit，但因共用 `gh-throttle.mjs` 處於 GitHub `createRepository` 速率限制冷卻期（`cooldownUntil: 2026-12-26T04:30:53.566Z`，台灣時間 `12:30:53`，由 `kr-jeonse-guard-dev` 登記），依規定保留乾淨本機 commit 並停止重試建倉。
- **冷卻解除後一鍵補推與投遞佇列指令**（請於 `2026-12-26 12:31+08:00` 後執行）：

```powershell
# 1. 檢查並取得全區建倉節流槽
node C:\projects\webApp\webapp-kit\tools\gh-throttle.mjs acquire --owner tw-legal-letter-dev --wait 90

# 2. 取得專案鎖並建立公開倉 + 啟用 GitHub Pages (main /)
cd C:\projects\webApp\tw-legal-letter
gh repo create peterkuo/tw-legal-letter --public --description "Format Taiwan Post standard 20x10 certified legal letters locally with print-ready A4 triplicate output." --homepage "https://peterkuo.github.io/tw-legal-letter/"
git remote add origin https://github.com/peterkuo/tw-legal-letter.git
git push -u origin main
gh api -X POST repos/peterkuo/tw-legal-letter/pages -f source[branch]=main -f source[path]=/

# 3. 發布驗證並投遞至公關 webApps 佇列（公開清單請記得加 data-region="TW" 與 Beta 標籤）
cd C:\projects\webApp
node .\webapp-kit\tools\publish-app.mjs tw-legal-letter --publish --queue
```

## 已測項目與結果、實機待測項目

- **單元與離線靜態驗證（`node --test tools/verify.mjs`）**：21/21 PASS（含 `zh-TW`/`en` 與不支援語系回退、20×10 格線換行／滿頁／小數點／無幽靈空白頁、一式三份與增額副本減半試算、`offline.html` 一致性、`sw.js` 快取隔離、18 語系 `directory-names.json`、無孤兒控件）。
- **共用靜態掃描（`stability-lint.mjs tw-legal-letter --strict`）**：PASS（0 error, 0 warn）。
- **共用 5 關混沌煙霧（`stability-smoke.mjs tw-legal-letter`）**：PASS（5/5 gates：clean-load、corrupt-storage、3 viewports zero overflow、offline-mode、rapid-clicks）。
- **無頭 Edge CDP 端對端檢查**：PASS（桌面 `1280×800` 與手機 `390×844` 雙頁籤全可見控件通過 `elementFromPoint` Hit-Test 與 ≥ 44×44px 觸控檢查、0 水平溢位、載入範例→新增收件人與副本→清空與 Top-Layer Undo→偏好切換→列印 DOM 一式 5 份生成→重整 `localStorage` 還原→`file://offline.html` 運作，0 console/page/HTTP 錯誤）。
- **實機待測項目**：iPhone Safari / 主畫面加入後直橫向顯示與實際印表機／PDF 列印輸出、Android Chrome 安裝與列印 PDF 實測、Pages 正式上線後 `smoke.mjs --url` 線上驗證。

## Wave 2 修繕紀錄（`v002`）
- 手機端 `.action-bar` 改為 `position: static`，消除 `sticky bottom: 0` 遮擋 3 顆編輯按鈕之破版（`MOB_OVLP:4/MOB_OCC:3`）；補全域 `[hidden] { display: none !important; }`（R105）、`#toast` 預設 `display: none` 與 `:popover-open` 顯示防護（R154）；「？」頁腳補 `#moreApps` 回主頁連結（R110，沿用既有 `otherApps` 詞彙並同步更新 `tools/verify.mjs`、`tools/history.mjs` 白名單）。

## 已知限制與下一步

- 純靜態本機工具，不串接中華郵政網路交寄 API。
- 待 `2026-12-26 12:30:53 +08:00` 冷卻期結束後，執行上方一鍵補推指令建倉、啟用 Pages 並投遞 `webApps` 佇列。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T08:51:15.585Z
- **GitHub 儲存庫**：https://github.com/peterkuo/tw-legal-letter（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/tw-legal-letter/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs tw-legal-letter --sync --queue` 投遞至 `webApps` 待合批收錄。
