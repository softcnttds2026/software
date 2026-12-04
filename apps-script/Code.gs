/**
 * ============================================================
 * TECHTTOOLS BACKEND API - Google Apps Script
 * Database: Google Sheets | File Storage: Google Drive
 * ============================================================
 */

// ============ CẤU HÌNH ============
const CONFIG = {
  SPREADSHEET_ID: '1womGwPDd3ZKM8NDSkmL4aregFatyaOhjYzRansROOtg',      // ID Google Sheet
  SOFTWARE_FOLDER_ID: '1VgbnGFY7gbv6S64JxLPovpUjRPOFaBVW',  // Folder chứa file phần mềm
  ICON_FOLDER_ID: '1ytabsBeFLuG1Bi7nPZ1MDrsly_oek34y',       // Folder chứa icon
  ADMIN_PASSWORD: 'Admin@123456',                    // Đổi mật khẩu này!
  ADMIN_TOKEN: 'YOUR_SECRET_TOKEN_HERE_TRONG',             // Token bí mật
  SHEET_SOFTWARE: 'Software',
  SHEET_CATEGORIES: 'Categories',
  SHEET_LOGS: 'DownloadLogs',
  SHEET_RATINGS: 'Ratings',
  SHEET_COMMENTS: 'Comments',
  SHEET_USERS: 'Users'
};

// ============================================================
// HELPERS
// ============================================================

function getSpreadsheet() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function getSheet(name) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = createSheet(name);
  }
  return sheet;
}

function createSheet(name) {
  const ss = getSpreadsheet();
  const headers = {
    [CONFIG.SHEET_SOFTWARE]: [
      'id', 'name', 'version', 'description', 'category', 'icon_url',
      'file_url', 'file_id', 'file_size', 'downloads', 'rating_avg',
      'rating_count', 'tags', 'created_at', 'updated_at', 'status'
    ],
    [CONFIG.SHEET_CATEGORIES]: ['id', 'name', 'slug', 'icon', 'description'],
    [CONFIG.SHEET_LOGS]: ['id', 'software_id', 'timestamp', 'ip', 'user_agent'],
    [CONFIG.SHEET_RATINGS]: ['id', 'software_id', 'rating', 'timestamp'],
    [CONFIG.SHEET_COMMENTS]: ['id', 'software_id', 'name', 'content', 'timestamp', 'status'],
    [CONFIG.SHEET_USERS]: ['email', 'name', 'created_at']
  };
  const sheet = ss.insertSheet(name);
  sheet.appendRow(headers[name] || ['id']);
  sheet.getRange(1, 1, 1, (headers[name] || ['id']).length)
       .setFontWeight('bold')
       .setBackground('#6366f1')
       .setFontColor('#ffffff');
  sheet.setFrozenRows(1);
  return sheet;
}

/**
 * Setup ban đầu - chạy 1 lần duy nhất
 */
function setup() {
  const sheets = [
    CONFIG.SHEET_SOFTWARE,
    CONFIG.SHEET_CATEGORIES,
    CONFIG.SHEET_LOGS,
    CONFIG.SHEET_RATINGS,
    CONFIG.SHEET_COMMENTS,
    CONFIG.SHEET_USERS
  ];
  sheets.forEach(name => getSheet(name));

  // Seed categories
  const catSheet = getSheet(CONFIG.SHEET_CATEGORIES);
  if (catSheet.getLastRow() === 1) {
    const cats = [
      ['all', 'Tất cả', 'all', 'fa-th-large', 'Tất cả phần mềm'],
      ['dev', 'Lập trình', 'dev', 'fa-code', 'IDE, Editor, Compiler'],
      ['system', 'Hệ thống', 'system', 'fa-cogs', 'Tối ưu & quản lý'],
      ['security', 'Bảo mật', 'security', 'fa-shield-alt', 'Diệt virus, VPN'],
      ['design', 'Đồ họa', 'design', 'fa-palette', 'Thiết kế & chỉnh sửa'],
      ['utility', 'Tiện ích', 'utility', 'fa-tools', 'Công cụ hỗ trợ']
    ];
    cats.forEach(c => catSheet.appendRow(c));
  }

  return 'Setup completed!';
}

function jsonResponse(data, status = 200) {
  return ContentService
    .createTextOutput(JSON.stringify({ status, data }))
    .setMimeType(ContentService.MimeType.JSON);
}

function errorResponse(message, status = 400) {
  return ContentService
    .createTextOutput(JSON.stringify({ status, error: message }))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheetToObjects(sheet) {
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0];
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => obj[h] = row[i]);
    return obj;
  });
}

function generateId() {
  return Utilities.getUuid();
}

function verifyAdmin(token) {
  return token === CONFIG.ADMIN_TOKEN;
}

// ============================================================
// ROUTER
// ============================================================

function doGet(e) {
  const action = e.parameter.action || 'list';
  try {
    switch (action) {
      case 'list':        return jsonResponse(getSoftwareList(e.parameter));
      case 'detail':      return jsonResponse(getSoftwareDetail(e.parameter.id));
      case 'categories':  return jsonResponse(getCategories());
      case 'comments':    return jsonResponse(getComments(e.parameter.software_id));
      case 'stats':       return jsonResponse(getStats());
      case 'download':    return handleDownload(e.parameter.id, e.parameter);
      default:            return errorResponse('Unknown action: ' + action, 404);
    }
  } catch (err) {
    return errorResponse(err.message, 500);
  }
}

function doPost(e) {
  try {
    const body = e.postData ? JSON.parse(e.postData.contents) : {};
    const action = body.action;
    const token = body.token;

    // Actions requiring admin
    const adminActions = [
      'create', 'update', 'delete', 'uploadFile',
      'updateComment', 'deleteComment'
    ];

    if (adminActions.includes(action) && !verifyAdmin(token)) {
      return errorResponse('Unauthorized', 401);
    }

    switch (action) {
      case 'login':         return jsonResponse({ token: CONFIG.ADMIN_TOKEN });
      case 'create':        return jsonResponse(createSoftware(body));
      case 'update':        return jsonResponse(updateSoftware(body));
      case 'delete':        return jsonResponse(deleteSoftware(body.id));
      case 'uploadFile':    return jsonResponse(uploadFileToDrive(body));
      case 'uploadIcon':    return jsonResponse(uploadIconToDrive(body));
      case 'rate':          return jsonResponse(rateSoftware(body));
      case 'comment':       return jsonResponse(addComment(body));
      case 'updateComment': return jsonResponse(updateCommentStatus(body));
      case 'deleteComment': return jsonResponse(deleteComment(body.id));
      default:              return errorResponse('Unknown action: ' + action, 404);
    }
  } catch (err) {
    return errorResponse(err.message, 500);
  }
}

// ============================================================
// SOFTWARE CRUD
// ============================================================

function getSoftwareList(params = {}) {
  const sheet = getSheet(CONFIG.SHEET_SOFTWARE);
  let items = sheetToObjects(sheet).filter(s => s.status !== 'deleted');

  // Filter by category
  if (params.category && params.category !== 'all') {
    items = items.filter(s => s.category === params.category);
  }

  // Search
  if (params.search) {
    const q = params.search.toLowerCase();
    items = items.filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      String(s.tags || '').toLowerCase().includes(q)
    );
  }

  // Sort
  const sort = params.sort || 'downloads';
  if (sort === 'downloads') {
    items.sort((a, b) => Number(b.downloads || 0) - Number(a.downloads || 0));
  } else if (sort === 'rating') {
    items.sort((a, b) => Number(b.rating_avg || 0) - Number(a.rating_avg || 0));
  } else if (sort === 'newest') {
    items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  // Pagination
  const page = Number(params.page) || 1;
  const limit = Number(params.limit) || 12;
  const total = items.length;
  const start = (page - 1) * limit;
  items = items.slice(start, start + limit);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
  };
}

function getSoftwareDetail(id) {
  if (!id) throw new Error('Missing id');
  const sheet = getSheet(CONFIG.SHEET_SOFTWARE);
  const items = sheetToObjects(sheet);
  const item = items.find(s => s.id === id && s.status !== 'deleted');
  if (!item) throw new Error('Software not found');
  return item;
}

function createSoftware(data) {
  const sheet = getSheet(CONFIG.SHEET_SOFTWARE);
  const id = generateId();
  const now = new Date().toISOString();

  const row = [
    id,
    data.name || '',
    data.version || 'v1.0.0',
    data.description || '',
    data.category || 'utility',
    data.icon_url || '',
    data.file_url || '',
    data.file_id || '',
    data.file_size || '0',
    0,
    0,
    0,
    data.tags || '',
    now,
    now,
    'active'
  ];

  sheet.appendRow(row);
  return { id, message: 'Created successfully' };
}

function updateSoftware(data) {
  if (!data.id) throw new Error('Missing id');
  const sheet = getSheet(CONFIG.SHEET_SOFTWARE);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idCol = headers.indexOf('id');

  for (let i = 1; i < values.length; i++) {
    if (values[i][idCol] === data.id) {
      const updates = {
        name: data.name,
        version: data.version,
        description: data.description,
        category: data.category,
        icon_url: data.icon_url,
        file_url: data.file_url,
        file_id: data.file_id,
        file_size: data.file_size,
        tags: data.tags,
        updated_at: new Date().toISOString()
      };

      Object.keys(updates).forEach(key => {
        if (updates[key] !== undefined && updates[key] !== null) {
          const col = headers.indexOf(key);
          if (col >= 0) {
            sheet.getRange(i + 1, col + 1).setValue(updates[key]);
          }
        }
      });
      return { message: 'Updated successfully' };
    }
  }
  throw new Error('Software not found');
}

function deleteSoftware(id) {
  if (!id) throw new Error('Missing id');
  const sheet = getSheet(CONFIG.SHEET_SOFTWARE);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idCol = headers.indexOf('id');
  const statusCol = headers.indexOf('status');

  for (let i = 1; i < values.length; i++) {
    if (values[i][idCol] === id) {
      sheet.getRange(i + 1, statusCol + 1).setValue('deleted');
      return { message: 'Deleted successfully' };
    }
  }
  throw new Error('Software not found');
}

// ============================================================
// CATEGORIES
// ============================================================

function getCategories() {
  const sheet = getSheet(CONFIG.SHEET_CATEGORIES);
  return sheetToObjects(sheet);
}

// ============================================================
// DOWNLOAD & LOGGING
// ============================================================

function handleDownload(id, params) {
  if (!id) throw new Error('Missing id');
  const sheet = getSheet(CONFIG.SHEET_SOFTWARE);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idCol = headers.indexOf('id');
  const dlCol = headers.indexOf('downloads');
  const fileUrlCol = headers.indexOf('file_url');

  for (let i = 1; i < values.length; i++) {
    if (values[i][idCol] === id) {
      // Tăng downloads
      const current = Number(values[i][dlCol]) || 0;
      sheet.getRange(i + 1, dlCol + 1).setValue(current + 1);

      // Log
      logDownload(id, params);

      return { fileUrl: values[i][fileUrlCol] };
    }
  }
  throw new Error('Software not found');
}

function logDownload(softwareId, params) {
  const sheet = getSheet(CONFIG.SHEET_LOGS);
  sheet.appendRow([
    generateId(),
    softwareId,
    new Date().toISOString(),
    params.ip || 'unknown',
    params.ua || 'unknown'
  ]);
}

// ============================================================
// RATINGS
// ============================================================

function rateSoftware(data) {
  if (!data.software_id || !data.rating) throw new Error('Missing data');
  const rating = Math.min(5, Math.max(1, Number(data.rating)));

  const ratingSheet = getSheet(CONFIG.SHEET_RATINGS);
  ratingSheet.appendRow([
    generateId(),
    data.software_id,
    rating,
    new Date().toISOString()
  ]);

  // Recalculate average
  const allRatings = sheetToObjects(ratingSheet).filter(r => r.software_id === data.software_id);
  const avg = allRatings.reduce((sum, r) => sum + Number(r.rating), 0) / allRatings.length;

  const swSheet = getSheet(CONFIG.SHEET_SOFTWARE);
  const swValues = swSheet.getDataRange().getValues();
  const swHeaders = swValues[0];
  const idCol = swHeaders.indexOf('id');
  const avgCol = swHeaders.indexOf('rating_avg');
  const cntCol = swHeaders.indexOf('rating_count');

  for (let i = 1; i < swValues.length; i++) {
    if (swValues[i][idCol] === data.software_id) {
      swSheet.getRange(i + 1, avgCol + 1).setValue(avg.toFixed(2));
      swSheet.getRange(i + 1, cntCol + 1).setValue(allRatings.length);
      break;
    }
  }

  return { avg: avg.toFixed(2), count: allRatings.length };
}

// ============================================================
// COMMENTS
// ============================================================

function addComment(data) {
  if (!data.software_id || !data.content) throw new Error('Missing data');
  const sheet = getSheet(CONFIG.SHEET_COMMENTS);
  const id = generateId();
  sheet.appendRow([
    id,
    data.software_id,
    data.name || 'Ẩn danh',
    data.content,
    new Date().toISOString(),
    'approved'
  ]);
  return { id, message: 'Comment added' };
}

function getComments(softwareId) {
  if (!softwareId) throw new Error('Missing software_id');
  const sheet = getSheet(CONFIG.SHEET_COMMENTS);
  return sheetToObjects(sheet)
    .filter(c => c.software_id === softwareId && c.status === 'approved')
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

function updateCommentStatus(data) {
  const sheet = getSheet(CONFIG.SHEET_COMMENTS);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idCol = headers.indexOf('id');
  const statusCol = headers.indexOf('status');
  for (let i = 1; i < values.length; i++) {
    if (values[i][idCol] === data.id) {
      sheet.getRange(i + 1, statusCol + 1).setValue(data.status);
      return { message: 'Updated' };
    }
  }
  throw new Error('Comment not found');
}

function deleteComment(id) {
  const sheet = getSheet(CONFIG.SHEET_COMMENTS);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idCol = headers.indexOf('id');
  for (let i = values.length - 1; i >= 1; i--) {
    if (values[i][idCol] === id) {
      sheet.deleteRow(i + 1);
      return { message: 'Deleted' };
    }
  }
  throw new Error('Comment not found');
}

// ============================================================
// FILE UPLOAD - Google Drive
// ============================================================

function uploadFileToDrive(data) {
  if (!data.base64 || !data.filename) throw new Error('Missing file data');
  const folder = DriveApp.getFolderById(CONFIG.SOFTWARE_FOLDER_ID);

  const blob = Utilities.newBlob(
    Utilities.base64Decode(data.base64),
    data.mimeType || 'application/octet-stream',
    data.filename
  );

  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const sizeMB = (file.getSize() / (1024 * 1024)).toFixed(2);

  return {
    file_id: file.getId(),
    file_url: `https://drive.google.com/uc?export=download&id=${file.getId()}`,
    file_size: sizeMB + ' MB',
    filename: file.getName()
  };
}

function uploadIconToDrive(data) {
  if (!data.base64 || !data.filename) throw new Error('Missing file data');
  const folder = DriveApp.getFolderById(CONFIG.ICON_FOLDER_ID);

  const blob = Utilities.newBlob(
    Utilities.base64Decode(data.base64),
    data.mimeType || 'image/png',
    data.filename
  );

  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    icon_url: `https://drive.google.com/uc?export=view&id=${file.getId()}`
  };
}

// ============================================================
// STATS
// ============================================================

function getStats() {
  const software = sheetToObjects(getSheet(CONFIG.SHEET_SOFTWARE))
    .filter(s => s.status !== 'deleted');
  const logs = sheetToObjects(getSheet(CONFIG.SHEET_LOGS));

  const totalDownloads = software.reduce((sum, s) => sum + Number(s.downloads || 0), 0);

  return {
    totalSoftware: software.length,
    totalDownloads: totalDownloads,
    totalLogs: logs.length,
    categories: getCategories().length - 1
  };
}

// ============================================================
// TEST
// ============================================================

function testAPI() {
  Logger.log(getStats());
  Logger.log(getSoftwareList({ limit: 5 }));
}