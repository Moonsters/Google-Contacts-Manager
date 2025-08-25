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

## 使用教學
1.  **建立 Google 試算表**：
    * 在 Google Drive 中建立一個新的試算表。
2.  **開啟 Apps Script 編輯器**：
    * 在試算表的上方選單中，依序點擊「擴充功能」>「Apps Script」。
3.  **複製並貼上程式碼**：
    * 將所有程式碼複製並貼上到 Apps Script 編輯器中。
4.  **啟用 People API 服務**：
    * 在 Apps Script 編輯器左側選單中，點擊「服務」。
    * 在下方找到「People API」，點擊「新增服務」。
    * 選擇 People API 後點擊「新增」。
5.  **授權並執行**：
    * 點擊 Apps Script 編輯器上方的「儲存專案」。
    * 點擊「執行」，並選擇 `onOpen` 函式。第一次執行時，請依照提示進行授權。
    * 授權完成後，重新整理 Google 試算表。頂部選單將會出現「聯絡人管理」選項。

---
### How to Use
1.  **Create a Google Sheet**:
    * Create a new Google Sheet in Google Drive.
2.  **Open the Apps Script Editor**:
    * In the Google Sheet menu, go to "Extensions" > "Apps Script".
3.  **Copy and Paste the Code**:
    * Copy all the code and paste it into the Apps Script editor.
4.  **Enable the People API Service**:
    * In the Apps Script editor, click "Services" on the left menu.
    * Find "People API" and click "Add a service".
    * Select People API and click "Add".
5.  **Authorize and Run**:
    * Click "Save project" at the top of the Apps Script editor.
    * Click "Run" and select the `onOpen` function. During the first run, follow the prompts to authorize.
    * After authorization, refresh the Google Sheet. A new "聯絡人管理" (Contacts Management) menu will appear at the top.

## 支援的欄位
本工具支援以下 Google 聯絡人 CSV 格式的欄位：
---
### Supported Fields
This tool supports the following fields from the Google Contacts CSV format:
- Resource Name
- First Name
- Middle Name
- Last Name
- Phonetic First Name
- Phonetic Middle Name
- Phonetic Last Name
- Name Prefix
- Name Suffix
- Nickname
- File As
- Organization Name
- Organization Title
- Organization Department
- Birthday
- Notes
- Photo
- Labels
- E-mail 1 - Label, E-mail 1 - Value, E-mail 2 - Label, ...
- Phone 1 - Label, Phone 1 - Value, Phone 2 - Label, ...
- Address 1 - Label, Address 1 - Formatted, Address 1 - Street, ...
- Custom Field 1 - Label, Custom Field 1 - Value, Custom Field 2 - Label, ...



## 授權
本專案依據 MIT 授權條款開放。

---
### License
This project is licensed under the MIT License.
