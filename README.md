# Google 聯絡人自動化管理工具
# Google Contacts Automation Tool

## 專案簡介
這是一個使用 Google Apps Script 編寫的自動化工具，可以透過 Google 試算表來管理您的 Google 聯絡人。它能幫助您輕鬆地匯入、更新、新增和刪除聯絡人，省去手動操作的麻煩。

---
### Project Introduction
This is an automation tool written in Google Apps Script that allows you to manage your Google Contacts using a Google Sheet. It helps you easily import, update, add, and delete contacts, saving you from manual work.

## 功能列表
- **匯入聯絡人**：將所有 Google 聯絡人匯入到試算表中，並自動建立所有欄位。
- **更新聯絡人**：根據試算表中 `Resource Name` 欄位，更新現有的聯絡人資料。
- **新增聯絡人**：在試算表中填寫新聯絡人資料後，一鍵新增到 Google 聯絡人中。
- **刪除聯絡人**：提供兩種刪除模式：
    - 刪除在試算表中的聯絡人。
    - 刪除所有不在試算表中的聯絡人 (高風險操作)。
- **自動化群組管理**：根據 `Labels` 欄位自動將聯絡人加入群組。

---
### Key Features
- **Import Contacts**: Imports all Google Contacts into the Google Sheet and automatically creates all fields.
- **Update Contacts**: Updates existing contact data based on the `Resource Name` field in the Sheet.
- **Add New Contacts**: Adds new contacts to Google Contacts with one click after you fill in their information in the Sheet.
- **Delete Contacts**: Offers two deletion modes:
    - Deletes contacts that are in the Sheet.
    - Deletes all contacts that are NOT in the Sheet (High-risk operation).
- **Automated Group Management**: Automatically adds contacts to groups based on the `Labels` field.

## 使用教學 (詳細步驟)
1.  **建立 Google 試算表**：
    * 在 Google Drive 中建立一個新的試算表。
2.  **開啟 Apps Script 編輯器**：
    * 在試算表的上方選單中，依序點擊「擴充功能」>「Apps Script」。這將會開啟一個新的分頁。
3.  **複製並貼上程式碼**：
    * 在 Apps Script 編輯器中，將左側的 `程式碼.gs` 檔案開啟。
    * 將本專案的所有程式碼完整複製，並貼到 `程式碼.gs` 編輯區塊中，覆蓋掉所有原有的內容。
4.  **啟用 People API 服務**：
    * 在 Apps Script 編輯器左側選單中，點擊「服務」圖示（或「＋」）。
    * 在彈出的視窗中，找到並選擇「People API」，然後點擊「新增」。
5.  **授權並執行**：
    * 點擊 Apps Script 編輯器上方的「儲存專案」圖示。
    * 點擊「執行」圖示，並在下拉選單中選擇 `onOpen` 函式。
    * 第一次執行時，Google 會要求您授權。請依照提示完成以下步驟：
        * 點擊「審查權限」。
        * 選擇您的 Google 帳號。
        * 在警告頁面，點擊左下角的「進階」，然後點擊「前往 [專案名稱] (不安全)」。
        * 點擊「允許」以授權腳本存取您的 Google 聯絡人。
    * 授權完成後，回到 Google 試算表的分頁，重新整理頁面。
6.  **開始使用**：
    * 重新整理後，您會在試算表頂部選單中看到一個新的選項：「聯絡人管理」。
    * 點擊這個選單，選擇「匯入聯絡人到 Sheet」即可將您的聯絡人匯入。

---
### How to Use (Detailed Steps)
1.  **Create a Google Sheet**:
    * Create a new Google Sheet in Google Drive.
2.  **Open the Apps Script Editor**:
    * In the Google Sheet menu, go to "Extensions" > "Apps Script". This will open a new tab.
3.  **Copy and Paste the Code**:
    * In the Apps Script editor, open the `Code.gs` file on the left.
    * Copy all the code from this project and paste it into the `Code.gs` editor, overwriting all existing content.
4.  **Enable the People API Service**:
    * In the Apps Script editor, click the "Services" icon (or "+") on the left menu.
    * In the pop-up window, find and select "People API", then click "Add".
5.  **Authorize and Run**:
    * Click the "Save project" icon at the top of the Apps Script editor.
    * Click the "Run" icon and select the `onOpen` function from the dropdown.
    * The first time you run it, Google will ask for authorization. Follow these steps:
        * Click "Review permissions".
        * Select your Google Account.
        * On the warning page, click "Advanced" at the bottom left, then click "Go to [Project Name] (unsafe)".
        * Click "Allow" to grant the script access to your Google Contacts.
    * Once authorized, go back to your Google Sheet tab and refresh the page.
6.  **Start Using**:
    * After refreshing, you will see a new menu option at the top of your sheet: "聯絡人管理" (Contacts Management).
    * Click this menu and select "匯入聯絡人到 Sheet" (Import Contacts to Sheet) to import your contacts.

## 支援的欄位
本工具支援以下 Google 聯絡人 CSV 格式的欄位：
- **基本資訊**：`Resource Name`, `First Name`, `Middle Name`, `Last Name`, `Nickname`, `File As`
- **拼音/日文**：`Phonetic First Name`, `Phonetic Middle Name`, `Phonetic Last Name`
- **公司資訊**：`Organization Name`, `Organization Title`, `Organization Department`
- **聯絡方式**：`E-mail 1 - Label`, `E-mail 1 - Value`, `Phone 1 - Label`, `Phone 1 - Value` (支援多個 E-mail 和電話)
- **地址**：`Address 1 - Label`, `Address 1 - Formatted`, `Address 1 - Street`, `Address 1 - City`, `Address 1 - PO Box`, `Address 1 - Region`, `Address 1 - Postal Code`, `Address 1 - Country`, `Address 1 - Extended Address` (支援多個地址)
- **其他**：`Birthday`, `Notes`, `Photo`, `Labels`, `Custom Field 1 - Label`, `Custom Field 1 - Value` (支援多個自訂欄位)

---
### Supported Fields
This tool supports the following fields from the Google Contacts CSV format:
- **Basic Info**: `Resource Name`, `First Name`, `Middle Name`, `Last Name`, `Nickname`, `File As`
- **Phonetics**: `Phonetic First Name`, `Phonetic Middle Name`, `Phonetic Last Name`
- **Organization Info**: `Organization Name`, `Organization Title`, `Organization Department`
- **Contact Info**: `E-mail 1 - Label`, `E-mail 1 - Value`, `Phone 1 - Label`, `Phone 1 - Value` (Supports multiple emails and phones)
- **Address**: `Address 1 - Label`, `Address 1 - Formatted`, `Address 1 - Street`, `Address 1 - City`, `Address 1 - PO Box`, `Address 1 - Region`, `Address 1 - Postal Code`, `Address 1 - Country`, `Address 1 - Extended Address` (Supports multiple addresses)
- **Other**: `Birthday`, `Notes`, `Photo`, `Labels`, `Custom Field 1 - Label`, `Custom Field 1 - Value` (Supports multiple custom fields)

## 授權
本專案依據 MIT 授權條款開放。

---
### License
This project is licensed under the MIT License.
