/*************************************************
 * 聯絡人管理完整程式碼
 * - 支援 Google 聯絡人匯出 CSV 的所有主要欄位
 * - 匯入聯絡人到 Google Sheet
 * - 根據 Sheet 內容更新/新增 Google 聯絡人
 * - 自動建立不存在的群組
 * - 強化電話、地址和群組的處理邏輯
 * - 新增「刪除不在試算表中的聯絡人」函式 (高風險操作)
 * - 新增「尋找重複聯絡人」功能 (分色標記)
 * - 尋找重複聯絡人功能可選擇比對模式 (姓名/郵箱/電話)
 * - 尋找重複聯絡人後自動排序
 *************************************************/

// 此函式會在試算表開啟時自動運行，新增自訂選單
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu("聯絡人管理")
    .addSubMenu(ui.createMenu("匯入資料")
      .addItem("從 Google 聯絡人匯入", "importContactsToSheet")
      .addItem("從本機檔案匯入 (CSV/Excel)", "importFromLocalFile") // 此功能需額外程式碼，目前僅為選單項目
    )
    .addSeparator()
    .addSubMenu(ui.createMenu("尋找重複聯絡人")
      .addItem("根據姓名", "findDuplicatesByName")
      .addItem("根據郵箱", "findDuplicatesByEmail")
      .addItem("根據電話", "findDuplicatesByPhone")
    )
    .addSeparator()
    .addItem("更新現有聯絡人", "updateContactsFromSheet")
    .addItem("新增新聯絡人", "addNewContactsFromSheet")
    .addSeparator()
    .addItem("刪除在試算表中的聯絡人", "deleteContactsFromSheet")
    .addSeparator()
    .addItem("刪除不在試算表中的聯絡人 (高風險)", "deleteContactsNotInSheet")
    .addToUi();
}

/**
 * 建立 Google 聯絡人群組名稱與其資源名稱的對應表。
 */
function getGroupMap() {
  try {
    var groups = People.ContactGroups.list().contactGroups || [];
    var map = {};
    groups.forEach(g => map[g.resourceName] = g.name);
    return map;
  } catch (e) {
    Logger.log("取得群組列表失敗，請確認 People API 服務已啟用。錯誤: " + e);
    return {};
  }
}

/**
 * 從 Google 聯絡人匯入所有資料到試算表中。
 */
function importContactsToSheet() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("聯絡人");
  if (!sheet) sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet("聯絡人");
  sheet.clear();

  var groupMap = getGroupMap();
  
  var personFields = "names,nicknames,emailAddresses,phoneNumbers,organizations,memberships,birthdays,biographies,addresses,imClients,urls,occupations,genders,locales,calendarUrls,clientData,coverPhotos,interests,miscKeywords,userDefined";
  
  var allConnections = [];
  var nextPageToken = null;
  do {
    var url = "https://people.googleapis.com/v1/people/me/connections?personFields=" + personFields + "&pageSize=1000";
    if (nextPageToken) {
      url += "&pageToken=" + nextPageToken;
    }
    
    var options = {
      'headers': { 'Authorization': 'Bearer ' + ScriptApp.getOAuthToken() },
      'muteHttpExceptions': true
    };
    var apiResponse = UrlFetchApp.fetch(url, options);
    var connectionsResponse = JSON.parse(apiResponse.getContentText());

    if (apiResponse.getResponseCode() !== 200) {
      throw new Error("API 呼叫失敗： " + connectionsResponse.error.message);
    }
    
    if (connectionsResponse.connections) {
      allConnections = allConnections.concat(connectionsResponse.connections);
    }
    nextPageToken = connectionsResponse.nextPageToken;
  } while (nextPageToken);

  if (allConnections.length === 0) return;

  var discoveredFields = new Set([
      "Resource Name", "First Name", "Middle Name", "Last Name", "Phonetic First Name", "Phonetic Middle Name", "Phonetic Last Name", "Name Prefix", "Name Suffix", "Nickname", "File As", "Organization Name", "Organization Title", "Organization Department", "Birthday", "Notes", "Photo", "Labels"
  ]);

  allConnections.forEach(person => {
    if (person.emailAddresses) {
      for (var j = 0; j < person.emailAddresses.length; j++) {
        discoveredFields.add("E-mail " + (j + 1) + " - Label");
        discoveredFields.add("E-mail " + (j + 1) + " - Value");
      }
    }
    if (person.phoneNumbers) {
      for (var j = 0; j < person.phoneNumbers.length; j++) {
        discoveredFields.add("Phone " + (j + 1) + " - Label");
        discoveredFields.add("Phone " + (j + 1) + " - Value");
      }
    }
    if (person.addresses) {
      for (var j = 0; j < person.addresses.length; j++) {
        discoveredFields.add("Address " + (j + 1) + " - Label");
        discoveredFields.add("Address " + (j + 1) + " - Formatted");
        discoveredFields.add("Address " + (j + 1) + " - Street");
        discoveredFields.add("Address " + (j + 1) + " - City");
        discoveredFields.add("Address " + (j + 1) + " - PO Box");
        discoveredFields.add("Address " + (j + 1) + " - Region");
        discoveredFields.add("Address " + (j + 1) + " - Postal Code");
        discoveredFields.add("Address " + (j + 1) + " - Country");
        discoveredFields.add("Address " + (j + 1) + " - Extended Address");
      }
    }
    if (person.userDefined) {
      person.userDefined.forEach((field, index) => {
        discoveredFields.add("Custom Field " + (index + 1) + " - Label");
        discoveredFields.add("Custom Field " + (index + 1) + " - Value");
      });
    }
  });

  var headers = Array.from(discoveredFields).sort((a,b) => {
    var order = ["Resource Name", "First Name", "Last Name", "E-mail 1 - Value", "Phone 1 - Value", "Labels", "Organization Name", "Organization Title", "Birthday", "Notes", "Photo", "Custom Field 1 - Value"];
    var aIndex = order.indexOf(a);
    var bIndex = order.indexOf(b);
    if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
    if (aIndex !== -1) return -1;
    if (bIndex !== -1) return 1;
    return a.localeCompare(b);
  });
  
  var headerMap = {};
  headers.forEach((header, index) => headerMap[header.trim()] = index);

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);

  var data = allConnections.map(function(person) {
    var row = new Array(headers.length).fill("");
    
    if (headerMap["Resource Name"] !== undefined) row[headerMap["Resource Name"]] = person.resourceName || "";

    if (person.names && person.names[0]) {
      var name = person.names[0];
      if (headerMap["First Name"] !== undefined) row[headerMap["First Name"]] = name.givenName || "";
      if (headerMap["Middle Name"] !== undefined) row[headerMap["Middle Name"]] = name.middleName || "";
      if (headerMap["Last Name"] !== undefined) row[headerMap["Last Name"]] = name.familyName || "";
      if (headerMap["Phonetic First Name"] !== undefined) row[headerMap["Phonetic First Name"]] = name.phoneticGivenName || "";
      if (headerMap["Phonetic Middle Name"] !== undefined) row[headerMap["Phonetic Middle Name"]] = name.phoneticMiddleName || "";
      if (headerMap["Phonetic Last Name"] !== undefined) row[headerMap["Phonetic Last Name"]] = name.phoneticFamilyName || "";
      if (headerMap["Name Prefix"] !== undefined) row[headerMap["Name Prefix"]] = name.honorificPrefix || "";
      if (headerMap["Name Suffix"] !== undefined) row[headerMap["Name Suffix"]] = name.honorificSuffix || "";
      if (headerMap["File As"] !== undefined) row[headerMap["File As"]] = name.displayNameLastFirst || "";
    }
    if (person.nicknames && headerMap["Nickname"] !== undefined) {
      row[headerMap["Nickname"]] = person.nicknames[0].value || "";
    }
    
    if (person.emailAddresses) {
      person.emailAddresses.forEach((email, index) => {
        var labelHeader = "E-mail " + (index + 1) + " - Label";
        var valueHeader = "E-mail " + (index + 1) + " - Value";
        if (headerMap[labelHeader] !== undefined) row[headerMap[labelHeader]] = email.formattedType || email.type || "";
        if (headerMap[valueHeader] !== undefined) row[headerMap[valueHeader]] = email.value || "";
      });
    }

    if (person.phoneNumbers) {
      person.phoneNumbers.forEach((phone, index) => {
        var labelHeader = "Phone " + (index + 1) + " - Label";
        var valueHeader = "Phone " + (index + 1) + " - Value";
        if (headerMap[labelHeader] !== undefined) row[headerMap[labelHeader]] = phone.formattedType || phone.type || "";
        if (headerMap[valueHeader] !== undefined) row[headerMap[valueHeader]] = phone.value || "";
      });
    }

    if (person.addresses) {
      person.addresses.forEach((address, index) => {
        var prefix = "Address " + (index + 1);
        if (headerMap[prefix + " - Label"] !== undefined) row[headerMap[prefix + " - Label"]] = address.formattedType || address.type || "";
        if (headerMap[prefix + " - Formatted"] !== undefined) row[headerMap[prefix + " - Formatted"]] = address.formattedValue || "";
        if (headerMap[prefix + " - Street"] !== undefined) row[headerMap[prefix + " - Street"]] = address.streetAddress || "";
        if (headerMap[prefix + " - City"] !== undefined) row[headerMap[prefix + " - City"]] = address.city || "";
        if (headerMap[prefix + " - PO Box"] !== undefined) row[headerMap[prefix + " - PO Box"]] = address.poBox || "";
        if (headerMap[prefix + " - Region"] !== undefined) row[headerMap[prefix + " - Region"]] = address.region || "";
        if (headerMap[prefix + " - Postal Code"] !== undefined) row[headerMap[prefix + " - Postal Code"]] = address.postalCode || "";
        if (headerMap[prefix + " - Country"] !== undefined) row[headerMap[prefix + " - Country"]] = address.country || "";
        if (headerMap[prefix + " - Extended Address"] !== undefined) row[headerMap[prefix + " - Extended Address"]] = address.extendedAddress || "";
      });
    }

    if (person.organizations && person.organizations[0]) {
      if (headerMap["Organization Name"] !== undefined) row[headerMap["Organization Name"]] = person.organizations[0].name || "";
      if (headerMap["Organization Title"] !== undefined) row[headerMap["Organization Title"]] = person.organizations[0].title || "";
      if (headerMap["Organization Department"] !== undefined) row[headerMap["Organization Department"]] = person.organizations[0].department || "";
    }
    
    if (headerMap["Birthday"] !== undefined && person.birthdays && person.birthdays[0] && person.birthdays[0].date) {
        var date = person.birthdays[0].date;
        row[headerMap["Birthday"]] = `${date.year || ""}-${date.month || ""}-${date.day || ""}`;
    }
    if (headerMap["Notes"] !== undefined && person.biographies && person.biographies[0]) {
       row[headerMap["Notes"]] = person.biographies[0].value || "";
    }
    
    if (headerMap["Labels"] !== undefined && person.memberships) {
      var groupNames = person.memberships
        .filter(m => m.contactGroupMembership)
        .map(m => groupMap[m.contactGroupMembership.contactGroupResourceName])
        .filter(name => name)
        .join(", ");
      row[headerMap["Labels"]] = groupNames;
    }
    
    if (headerMap["Photo"] !== undefined && person.photos && person.photos[0]) {
      row[headerMap["Photo"]] = person.photos[0].url || "";
    }

    if (person.userDefined) {
        person.userDefined.forEach((field, index) => {
            var labelHeader = "Custom Field " + (index + 1) + " - Label";
            var valueHeader = "Custom Field " + (index + 1) - " - Value";
            if (headerMap[labelHeader] !== undefined) row[headerMap[labelHeader]] = field.key || "";
            if (headerMap[valueHeader] !== undefined) row[headerMap[valueHeader]] = field.value || "";
        });
    }

    return row;
  });

  sheet.getRange(2, 1, data.length, headers.length).setValues(data);
  SpreadsheetApp.getUi().alert("聯絡人已匯入到 Sheet！");
}

/**
 * 將聯絡人加入指定群組。若群組不存在，則會自動建立。
 */
function addContactToGroup(resourceName, groupName) {
  if (!groupName) return;

  try {
    var groups = People.ContactGroups.list().contactGroups || [];
    var group = groups.find(g => g.name === groupName);

    if (!group) {
      group = People.ContactGroups.create({contactGroup: {name: groupName}});
      Utilities.sleep(500);
    }

    if (group && group.resourceName) {
      People.ContactGroups.members.modify(
        { resourceNamesToAdd: [resourceName] },
        group.resourceName
      );
    }
  } catch(e) {
    Logger.log("無法加入群組: " + groupName + " 錯誤: " + e);
  }
}

/**
 * 根據試算表中的資料，批次更新現有聯絡人。
 */
function updateContactsFromSheet() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert(
    "確認更新", 
    "你確定要更新現有聯絡人嗎？",
    ui.ButtonSet.YES_NO
  );
  if (response == ui.Button.NO) {
    ui.alert("已取消更新。");
    return;
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("聯絡人");
  var { headerMap, data } = getHeaderMapAndData(sheet);
  
  var successfulUpdates = 0;
  var failedUpdates = 0;

  for (var i = 1; i < data.length; i++) {
    var resourceName = data[i][headerMap["Resource Name"]];
    if (!resourceName) continue;

    try {
      var person = People.People.get(resourceName, {
        personFields: "names,nicknames,emailAddresses,phoneNumbers,organizations,birthdays,biographies,addresses,memberships,userDefined"
      });
      
      var newPerson = {};
      newPerson.resourceName = person.resourceName;
      newPerson.etag = person.etag;

      // 處理 Name 欄位
      var name = {
          givenName: data[i][headerMap["First Name"]] || undefined,
          middleName: data[i][headerMap["Middle Name"]] || undefined,
          familyName: data[i][headerMap["Last Name"]] || undefined,
          phoneticGivenName: data[i][headerMap["Phonetic First Name"]] || undefined,
          phoneticMiddleName: data[i][headerMap["Phonetic Middle Name"]] || undefined,
          phoneticFamilyName: data[i][headerMap["Phonetic Last Name"]] || undefined,
          honorificPrefix: data[i][headerMap["Name Prefix"]] || undefined,
          honorificSuffix: data[i][headerMap["Name Suffix"]] || undefined
      };
      if (Object.values(name).some(v => v !== undefined)) newPerson.names = [name];

      // 處理其他單一值欄位
      if (data[i][headerMap["Nickname"]]) newPerson.nicknames = [{ value: data[i][headerMap["Nickname"]] }];
      if (data[i][headerMap["Notes"]]) newPerson.biographies = [{ value: data[i][headerMap["Notes"]] }];
      if (data[i][headerMap["Photo"]]) newPerson.photos = [{ url: data[i][headerMap["Photo"]] }];

      // 處理多值欄位
      newPerson.emailAddresses = [];
      for (let j = 1; ; j++) {
        const valueHeader = "E-mail " + j + " - Value";
        if (headerMap[valueHeader] === undefined) break;
        const value = data[i][headerMap[valueHeader]];
        if (value) {
            const labelHeader = "E-mail " + j + " - Label";
            const label = data[i][headerMap[labelHeader]] || "other";
            newPerson.emailAddresses.push({ type: label.toString(), value: value.toString() });
        }
      }

      newPerson.phoneNumbers = [];
      for (let j = 1; ; j++) {
        const valueHeader = "Phone " + j + " - Value";
        if (headerMap[valueHeader] === undefined) break;
        const value = data[i][headerMap[valueHeader]];
        if (value) {
            const labelHeader = "Phone " + j + " - Label";
            const label = data[i][headerMap[labelHeader]] || "other";
            newPerson.phoneNumbers.push({ type: label.toString(), value: value.toString() });
        }
      }
      
      newPerson.addresses = [];
      for (let j = 1; ; j++) {
        const prefix = "Address " + j;
        if (headerMap[prefix + " - Formatted"] === undefined) break;
        const formatted = data[i][headerMap[prefix + " - Formatted"]];
        const street = data[i][headerMap[prefix + " - Street"]];
        const city = data[i][headerMap[prefix + " - City"]];
        const poBox = data[i][headerMap[prefix + " - PO Box"]];
        const region = data[i][headerMap[prefix + " - Region"]];
        const postalCode = data[i][headerMap[prefix + " - Postal Code"]];
        const country = data[i][headerMap[prefix + " - Country"]];
        const extendedAddress = data[i][headerMap[prefix + " - Extended Address"]];
        const label = data[i][headerMap[prefix + " - Label"]];
        
        if (formatted || street || city || poBox || region || postalCode || country || extendedAddress) {
            newPerson.addresses.push({
                formattedValue: formatted || undefined,
                streetAddress: street || undefined,
                city: city || undefined,
                poBox: poBox || undefined,
                region: region || undefined,
                postalCode: postalCode ? postalCode.toString() : undefined,
                country: country || undefined,
                extendedAddress: extendedAddress || undefined,
                type: (label && label.toString()) || "other"
            });
        }
      }

      newPerson.organizations = [{
        name: data[i][headerMap["Organization Name"]] || undefined,
        title: data[i][headerMap["Organization Title"]] || undefined,
        department: data[i][headerMap["Organization Department"]] || undefined
      }];

      if (data[i][headerMap["Birthday"]]) {
        var birthdayParts = data[i][headerMap["Birthday"]].toString().split("-");
        newPerson.birthdays = [{ date: { year: parseInt(birthdayParts[0]), month: parseInt(birthdayParts[1]), day: parseInt(birthdayParts[2]) }}];
      } else {
        newPerson.birthdays = [];
      }
      
      newPerson.userDefined = [];
      for (let j = 1; ; j++) {
          const valueHeader = "Custom Field " + j + " - Value";
          if (headerMap[valueHeader] === undefined) break;
          const value = data[i][headerMap[valueHeader]];
          if (value) {
              const labelHeader = "Custom Field " + j + " - Label";
              const label = data[i][headerMap[labelHeader]] || "Custom Field " + j;
              newPerson.userDefined.push({ key: label.toString(), value: value.toString() });
          }
      }

      People.People.updateContact(newPerson, resourceName, {
        updatePersonFields: "names,nicknames,emailAddresses,phoneNumbers,organizations,birthdays,biographies,addresses,userDefined"
      });
      
      var groupName = data[i][headerMap["Labels"]]; 
      addContactToGroup(resourceName, groupName);
      
      successfulUpdates++;
    } catch(e) {
      Logger.log("更新聯絡人失敗: " + resourceName + "，錯誤: " + e);
      failedUpdates++;
    }
  }

  var message = "更新完成！成功更新 " + successfulUpdates + " 個聯絡人，失敗 " + failedUpdates + " 個。";
  if (failedUpdates > 0) {
    message += "\n\n請檢查Apps Script編輯器中的「執行記錄」以查看詳細錯誤。";
  }
  ui.alert(message);
}

/**
 * 根據試算表中的資料，新增新聯絡人。
 */
function addNewContactsFromSheet() {
  var ui = SpreadsheetApp.getUi();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("聯絡人");
  if (!sheet) {
    ui.alert("錯誤：找不到名為「聯絡人」的試算表。請先執行「匯入聯絡人到 Sheet」。");
    return;
  }
  var { headerMap, data } = getHeaderMapAndData(sheet);

  for (var i = 1; i < data.length; i++) {
    var resourceName = data[i][headerMap["Resource Name"]];
    if (resourceName) continue;

    var person = {};
    
    // 處理 Name 欄位
    var name = {
        givenName: data[i][headerMap["First Name"]] || undefined,
        middleName: data[i][headerMap["Middle Name"]] || undefined,
        familyName: data[i][headerMap["Last Name"]] || undefined,
        phoneticGivenName: data[i][headerMap["Phonetic First Name"]] || undefined,
        phoneticMiddleName: data[i][headerMap["Phonetic Middle Name"]] || undefined,
        phoneticFamilyName: data[i][headerMap["Phonetic Last Name"]] || undefined,
        honorificPrefix: data[i][headerMap["Name Prefix"]] || undefined,
        honorificSuffix: data[i][headerMap["Name Suffix"]] || undefined
    };
    if (Object.values(name).some(v => v !== undefined)) person.names = [name];

    // 處理其他單一值欄位
    if (data[i][headerMap["Nickname"]]) person.nicknames = [{ value: data[i][headerMap["Nickname"]] }];
    if (data[i][headerMap["Notes"]]) person.biographies = [{ value: data[i][headerMap["Notes"]] }];
    if (data[i][headerMap["Photo"]]) person.photos = [{ url: data[i][headerMap["Photo"]] }];


    var emails = [];
    for (let j = 1; ; j++) {
      const valueHeader = "E-mail " + j + " - Value";
      if (headerMap[valueHeader] === undefined) break;
      const value = data[i][headerMap[valueHeader]];
      if (value) {
          const labelHeader = "E-mail " + j + " - Label";
          const label = data[i][headerMap[labelHeader]] || "other";
          emails.push({ type: label.toString(), value: value.toString() });
      }
    }
    person.emailAddresses = emails;

    var phones = [];
    for (let j = 1; ; j++) {
      const valueHeader = "Phone " + j + " - Value";
      if (headerMap[valueHeader] === undefined) break;
      const value = data[i][headerMap[valueHeader]];
      if (value) {
          const labelHeader = "Phone " + j + " - Label";
          const label = data[i][headerMap[labelHeader]] || "other";
          phones.push({ type: label.toString(), value: value.toString() });
      }
    }
    person.phoneNumbers = phones;

    var addresses = [];
    for (let j = 1; ; j++) {
      const prefix = "Address " + j;
      if (headerMap[prefix + " - Formatted"] === undefined) break;
      const formatted = data[i][headerMap[prefix + " - Formatted"]];
      const street = data[i][headerMap[prefix + " - Street"]];
      const city = data[i][headerMap[prefix + " - City"]];
      const poBox = data[i][headerMap[prefix + " - PO Box"]];
      const region = data[i][headerMap[prefix + " - Region"]];
      const postalCode = data[i][headerMap[prefix + " - Postal Code"]];
      const country = data[i][headerMap[prefix + " - Country"]];
      const extendedAddress = data[i][headerMap[prefix + " - Extended Address"]];
      const label = data[i][headerMap[prefix + " - Label"]];
      
      if (formatted || street || city || poBox || region || postalCode || country || extendedAddress) {
          addresses.push({
              formattedValue: formatted || undefined,
              streetAddress: street || undefined,
              city: city || undefined,
              poBox: poBox || undefined,
              region: region || undefined,
              postalCode: postalCode ? postalCode.toString() : undefined,
              country: country || undefined,
              extendedAddress: extendedAddress || undefined,
              type: (label && label.toString()) || "other"
          });
      }
    }
    person.addresses = addresses;

    person.organizations = [{
      name: data[i][headerMap["Organization Name"]] || undefined,
      title: data[i][headerMap["Organization Title"]] || undefined,
      department: data[i][headerMap["Organization Department"]] || undefined
    }];

    if (data[i][headerMap["Birthday"]]) {
      var birthdayParts = data[i][headerMap["Birthday"]].toString().split("-");
      person.birthdays = [{ date: { year: parseInt(birthdayParts[0]), month: parseInt(birthdayParts[1]), day: parseInt(birthdayParts[2]) }}];
    }
    
    person.userDefined = [];
    for (let j = 1; ; j++) {
        const valueHeader = "Custom Field " + j + " - Value";
        if (headerMap[valueHeader] === undefined) break;
        const value = data[i][headerMap[valueHeader]];
        if (value) {
            const labelHeader = "Custom Field " + j + " - Label";
            const label = data[i][headerMap[labelHeader]] || "Custom Field " + j;
            person.userDefined.push({ key: label.toString(), value: value.toString() });
        }
    }

    try {
      var newPerson = People.People.createContact(person);
      sheet.getRange(i + 1, headerMap["Resource Name"] + 1).setValue(newPerson.resourceName);

      var groupName = data[i][headerMap["Labels"]];
      addContactToGroup(newPerson.resourceName, groupName);
    } catch(e) {
      Logger.log("新增聯絡人失敗，第 " + (i + 1) + " 行，錯誤: " + e);
    }
  }
  SpreadsheetApp.getUi().alert("新聯絡人已新增完成！");
}

/**
 * 根據試算表中的 Resource Name 批量刪除聯絡人。
 */
function deleteContactsFromSheet() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert(
    "確認刪除", 
    "你確定要根據試算表上的 Resource Name 刪除這些聯絡人嗎？此操作無法復原！",
    ui.ButtonSet.YES_NO
  );

  if (response == ui.Button.NO) {
    ui.alert("已取消刪除。");
    return;
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("聯絡人");
  if (!sheet) {
    ui.alert("錯誤：找不到名為「聯絡人」的試算表。");
    return;
  }
  
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var resourceNameIndex = headers.indexOf("Resource Name");

  if (resourceNameIndex === -1) {
    ui.alert("錯誤：試算表中沒有「Resource Name」欄位。");
    return;
  }

  var successfulDeletions = 0;
  var failedDeletions = 0;

  for (var i = 1; i < data.length; i++) {
    var resourceName = data[i][resourceNameIndex];
    if (!resourceName) {
      continue;
    }

    try {
      People.People.deleteContact(resourceName);
      successfulDeletions++;
      sheet.getRange(i + 1, 1, 1, headers.length).clearContent();
    } catch(e) {
      Logger.log("刪除聯絡人失敗: " + resourceName + "，錯誤: " + e);
      failedDeletions++;
    }
  }

  var message = "刪除完成！成功刪除 " + successfulDeletions + " 個聯絡人，失敗 " + failedDeletions + " 個。";
  if (failedDeletions > 0) {
    message += "\n\n請檢查Apps Script編輯器中的「執行記錄」以查看詳細錯誤。";
  }
  ui.alert(message);
}

/**
 * 刪除所有「不在」試算表中的聯絡人。
 * 這是個高風險操作，請謹慎使用。
 */
function deleteContactsNotInSheet() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert(
    "高風險操作：刪除不在試算表中的聯絡人",
    "你確定要刪除所有「不在」試算表上的聯絡人嗎？此操作會比對你所有的 Google 聯絡人，並刪除試算表中未列出的聯絡人。\n\n此操作無法復原！",
    ui.ButtonSet.YES_NO
  );

  if (response == ui.Button.NO) {
    ui.alert("已取消刪除。");
    return;
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("聯絡人");
  if (!sheet) {
    ui.alert("錯誤：找不到名為「聯絡人」的試算表。請先執行「匯入聯絡人到 Sheet」。");
    return;
  }

  // 步驟1：從試算表讀取要保留的聯絡人 Resource Name
  var sheetData = sheet.getDataRange().getValues();
  var headers = sheetData[0];
  var resourceNameIndex = headers.indexOf("Resource Name");
  if (resourceNameIndex === -1) {
    ui.alert("錯誤：試算表中沒有「Resource Name」欄位。");
    return;
  }
  
  // 使用 Set 儲存試算表中的 Resource Name，以提高查找效率
  var contactsToKeep = new Set();
  for (var i = 1; i < sheetData.length; i++) {
    var resourceName = sheetData[i][resourceNameIndex];
    if (resourceName) {
      contactsToKeep.add(resourceName);
    }
  }

  // 步驟2：從 Google 聯絡人 API 獲取所有聯絡人
  var allGoogleContacts = [];
  var nextPageToken = null;
  do {
    var connectionsResponse = People.People.Connections.list("people/me", {
      personFields: "names",
      pageSize: 1000,
      pageToken: nextPageToken
    });
    if (connectionsResponse.connections) {
      allGoogleContacts = allGoogleContacts.concat(connectionsResponse.connections);
    }
    nextPageToken = connectionsResponse.nextPageToken;
  } while (nextPageToken);

  if (allGoogleContacts.length === 0) {
    ui.alert("您的 Google 聯絡人中沒有任何聯絡人可供刪除。");
    return;
  }

  // 步驟3：找出需要刪除的聯絡人
  var contactsToDelete = allGoogleContacts.filter(person => {
    return !contactsToKeep.has(person.resourceName);
  });
  
  if (contactsToDelete.length === 0) {
    ui.alert("所有 Google 聯絡人都在試算表中。沒有需要刪除的聯絡人。");
    return;
  }

  // 步驟4：執行批量刪除
  var successfulDeletions = 0;
  var failedDeletions = 0;

  for (var i = 0; i < contactsToDelete.length; i++) {
    var person = contactsToDelete[i];
    try {
      People.People.deleteContact(person.resourceName);
      successfulDeletions++;
    } catch(e) {
      Logger.log("刪除聯絡人失敗: " + person.resourceName + "，錯誤: " + e);
      failedDeletions++;
    }
  }
  
  var message = "刪除完成！\n\n成功刪除 " + successfulDeletions + " 個聯絡人，失敗 " + failedDeletions + " 個。";
  if (failedDeletions > 0) {
    message += "\n\n請檢查 Apps Script 編輯器中的「執行記錄」以查看詳細錯誤。";
  }
  ui.alert(message);
}

/**
 * 通用的尋找重複聯絡人函式，根據傳入的鍵值進行比對並排序。
 * @param {string} mode - 比對模式，可以是 'name', 'email', 或 'phone'。
 */
function findDuplicatesByMode(mode) {
  var ui = SpreadsheetApp.getUi();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("聯絡人");
  if (!sheet) {
    ui.alert("錯誤：找不到名為「聯絡人」的試算表。");
    return;
  }

  var dataRange = sheet.getDataRange();
  var values = dataRange.getValues();
  var headers = values[0];
  
  // 清除舊有的顏色標記
  dataRange.setBackground(null);

  // 建立欄位索引映射
  var headerMap = {};
  headers.forEach((header, index) => headerMap[header.trim()] = index);

  // 檢查必要的欄位是否存在
  var requiredHeaders = {
    'name': ["First Name", "Last Name"],
    'email': ["E-mail 1 - Value"],
    'phone': ["Phone 1 - Value"]
  };
  var missingHeaders = requiredHeaders[mode].filter(h => headerMap[h] === undefined);
  if (missingHeaders.length > 0) {
    ui.alert("錯誤：試算表中缺少以下必要欄位：\n" + missingHeaders.join(", ") + "\n\n請先執行「從 Google 聯絡人匯入」以確保欄位齊全。");
    return;
  }
  
  var lookupTable = {};
  var duplicateGroups = {};

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var keys = [];

    if (mode === 'name') {
      var firstName = row[headerMap["First Name"]] ? row[headerMap["First Name"]].toString().trim().toLowerCase() : "";
      var lastName = row[headerMap["Last Name"]] ? row[headerMap["Last Name"]].toString().trim().toLowerCase() : "";
      if (firstName || lastName) {
        keys.push(firstName + "_" + lastName);
      }
    } else if (mode === 'email') {
      for (var j = 1; ; j++) {
        var emailHeader = "E-mail " + j + " - Value";
        if (headerMap[emailHeader] === undefined) break;
        var email = row[headerMap[emailHeader]];
        if (email) keys.push(email.toString().trim().toLowerCase());
      }
    } else if (mode === 'phone') {
      for (var j = 1; ; j++) {
        var phoneHeader = "Phone " + j + " - Value";
        if (headerMap[phoneHeader] === undefined) break;
        var phone = row[headerMap[phoneHeader]];
        if (phone) keys.push(phone.toString().trim().toLowerCase());
      }
    }

    if (keys.length === 0) continue;

    var matchedGroupKey = null;

    for (var k = 0; k < keys.length; k++) {
      if (lookupTable[keys[k]]) {
        matchedGroupKey = lookupTable[keys[k]];
        break;
      }
    }
    
    if (matchedGroupKey) {
        if (!duplicateGroups[matchedGroupKey]) {
             duplicateGroups[matchedGroupKey] = { rows: [] };
        }
        duplicateGroups[matchedGroupKey].rows.push(i);
        for (var k = 0; k < keys.length; k++) {
            lookupTable[keys[k]] = matchedGroupKey;
        }
    } else {
      var newGroupKey = `group_${i}`;
      duplicateGroups[newGroupKey] = { rows: [i] };
      for (var k = 0; k < keys.length; k++) {
        lookupTable[keys[k]] = newGroupKey;
      }
    }
  }

  var finalDuplicateGroups = {};
  for (var key in duplicateGroups) {
    var rows = Array.from(new Set(duplicateGroups[key].rows));
    if (rows.length > 1) {
        var sortedRowsKey = rows.sort((a,b) => a - b).join(',');
        finalDuplicateGroups[sortedRowsKey] = rows;
    }
  }

  var duplicateCount = Object.keys(finalDuplicateGroups).length;
  if (duplicateCount === 0) {
    ui.alert("尋找完成！沒有找到任何重複的聯絡人。");
    return;
  }

  // 1. 收集所有重複行和非重複行的資料
  var duplicateRowIndices = new Set();
  for (var key in finalDuplicateGroups) {
    finalDuplicateGroups[key].forEach(index => duplicateRowIndices.add(index));
  }
  
  var allDuplicateRowsData = [];
  var nonDuplicateRowsData = [];
  var rowGroupInfo = {};
  
  for (var i = 1; i < values.length; i++) {
    if (duplicateRowIndices.has(i)) {
      allDuplicateRowsData.push(values[i]);
      // 紀錄該行所屬的群組鍵值，以便重新標色
      var matchedKey = null;
      var rowKeys = [];
      if (mode === 'name') {
          var firstName = values[i][headerMap["First Name"]] ? values[i][headerMap["First Name"]].toString().trim().toLowerCase() : "";
          var lastName = values[i][headerMap["Last Name"]] ? values[i][headerMap["Last Name"]].toString().trim().toLowerCase() : "";
          if (firstName || lastName) rowKeys.push(firstName + "_" + lastName);
      } else if (mode === 'email') {
          for (var j = 1; ; j++) {
              var emailHeader = "E-mail " + j + " - Value";
              if (headerMap[emailHeader] === undefined) break;
              var email = values[i][headerMap[emailHeader]];
              if (email) rowKeys.push(email.toString().trim().toLowerCase());
          }
      } else if (mode === 'phone') {
          for (var j = 1; ; j++) {
              var phoneHeader = "Phone " + j + " - Value";
              if (headerMap[phoneHeader] === undefined) break;
              var phone = values[i][headerMap[phoneHeader]];
              if (phone) rowKeys.push(phone.toString().trim().toLowerCase());
          }
      }
      for (var k = 0; k < rowKeys.length; k++) {
          if (lookupTable[rowKeys[k]]) {
              matchedKey = lookupTable[rowKeys[k]];
              break;
          }
      }
      rowGroupInfo[i] = matchedKey;
    } else {
      nonDuplicateRowsData.push(values[i]);
    }
  }

  // 2. 根據模式對重複行資料進行排序
  allDuplicateRowsData.sort((rowA, rowB) => {
    if (mode === 'name') {
      var nameA = (rowA[headerMap["Last Name"]] || "") + (rowA[headerMap["First Name"]] || "");
      var nameB = (rowB[headerMap["Last Name"]] || "") + (rowB[headerMap["First Name"]] || "");
      return nameA.localeCompare(nameB, 'zh-TW', {sensitivity: 'base'});
    } else if (mode === 'email') {
      var emailA = rowA[headerMap["E-mail 1 - Value"]] || "";
      var emailB = rowB[headerMap["E-mail 1 - Value"]] || "";
      return emailA.localeCompare(emailB);
    } else if (mode === 'phone') {
      var phoneA = rowA[headerMap["Phone 1 - Value"]] || "";
      var phoneB = rowB[headerMap["Phone 1 - Value"]] || "";
      return phoneA.localeCompare(phoneB);
    }
  });

  // 3. 合併排序後的重複行資料與非重複行資料
  var allSortedData = allDuplicateRowsData.concat(nonDuplicateRowsData);

  // 4. 清除並寫回整個工作表
  sheet.clear();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  if (allSortedData.length > 0) {
    sheet.getRange(2, 1, allSortedData.length, headers.length).setValues(allSortedData);
  }

  // 5. 重新標記顏色
  var colors = ["#ff9999", "#99ff99", "#9999ff", "#ffff99", "#99ffff", "#ff99ff", "#c2e0ff", "#fff2cc"];
  var colorMap = {};
  var colorIndex = 0;
  var totalRowsMarked = 0;
  
  for (var i = 0; i < allDuplicateRowsData.length; i++) {
    var originalRowData = allDuplicateRowsData[i];
    
    // Find the original row index from the `values` array
    var originalRowIndex = -1;
    for (var j = 1; j < values.length; j++) {
        // A simple string join can identify rows
        if (values[j].join('|') === originalRowData.join('|')) {
            originalRowIndex = j;
            break;
        }
    }
    
    if (originalRowIndex === -1) continue;
    
    var groupKey = rowGroupInfo[originalRowIndex];
    if (!colorMap[groupKey]) {
      colorMap[groupKey] = colors[colorIndex % colors.length];
      colorIndex++;
    }
    sheet.getRange(i + 2, 1, 1, headers.length).setBackground(colorMap[groupKey]);
    totalRowsMarked++;
  }

  ui.alert("尋找完成！已找到 " + duplicateCount + " 組重複聯絡人，總計 " + totalRowsMarked + " 個重複條目，並已排序與分色標記。");
}

function findDuplicatesByName() {
  findDuplicatesByMode('name');
}

function findDuplicatesByEmail() {
  findDuplicatesByMode('email');
}

function findDuplicatesByPhone() {
  findDuplicatesByMode('phone');
}

/**
 * 輔助函式：讀取所有欄位並建立欄位名稱到索引的映射表
 */
function getHeaderMapAndData(sheet) {
  var rawData = sheet.getDataRange().getValues();
  if (rawData.length <= 1) {
    throw new Error("請先匯入聯絡人資料。");
  }
  
  var headers = rawData[0];
  var headerMap = {};
  headers.forEach((header, index) => headerMap[header.trim()] = index);
  
  return {
    headerMap: headerMap,
    data: rawData
  };
}
