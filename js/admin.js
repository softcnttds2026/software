const AUTH_KEY = 'techtools_admin_auth';
let allSoftware = [], allUsers = [];
let selectedSoftware = new Set(), selectedUsers = new Set();

document.addEventListener('DOMContentLoaded', () => {
  if (sessionStorage.getItem(AUTH_KEY) === 'true') showAdminPanel();
  bindLogin();
});

function bindLogin() {
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await API.post('adminLogin', { password: document.getElementById('passwordInput').value });
      localStorage.setItem('techtools_admin_token', res.token);
      sessionStorage.setItem(AUTH_KEY, 'true');
      showAdminPanel();
      Utils.showToast('Đăng nhập thành công!');
    } catch (err) { Utils.showToast(err.message, 'error'); }
  });
}

function showAdminPanel() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('adminPanel').style.display = 'flex';
  loadDashboard();
  bindAdminEvents();
}

document.getElementById('logoutBtn').addEventListener('click', () => { sessionStorage.removeItem(AUTH_KEY); location.reload(); });

function bindAdminEvents() {
  document.querySelectorAll('.admin-sidebar nav a').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      showTab(link.dataset.tab);
    });
  });
  document.getElementById('softwareForm').addEventListener('submit', handleFormSubmit);
  document.getElementById('fileInput').addEventListener('change', handleFileUpload);
  document.getElementById('iconInput').addEventListener('change', handleIconUpload);
  document.getElementById('searchSoftwareInput').addEventListener('input', renderSoftwareTable);
  document.getElementById('searchUserInput').addEventListener('input', renderUsersTable);
  document.getElementById('webAppForm').addEventListener('submit', handleWebAppSubmit);
}

function showTab(tab) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.querySelectorAll('.admin-sidebar nav a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  document.getElementById('pageTitle').textContent = { dashboard: 'Dashboard', software: 'Quản lý phần mềm', users: 'Quản lý thành viên', webapps: 'Quản lý Web Apps', add: 'Thêm mới' }[tab] || '';
  
  if (tab === 'dashboard') loadDashboard();
  if (tab === 'software') loadSoftwareTable();
  if (tab === 'users') loadUsersTable();
  if (tab === 'webapps') loadWebAppTable();
}

async function loadDashboard() {
  try {
    const stats = await API.get('stats');
    document.getElementById('adminStats').innerHTML = `
      <div class="stat-card"><div class="stat-icon" style="background:#6366f1;"><i class="fas fa-cube"></i></div><div><h3>${stats.totalSoftware}</h3><p>Phần mềm</p></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:#22c55e;"><i class="fas fa-download"></i></div><div><h3>${Utils.formatNumber(stats.totalDownloads)}</h3><p>Lượt tải</p></div></div>`;
  } catch (e) {}
}

// QUẢN LÝ PHẦN MỀM
async function loadSoftwareTable() {
  try {
    const data = await API.get('list', { limit: 1000, sort: 'newest' });
    allSoftware = data.items; selectedSoftware.clear(); renderSoftwareTable();
  } catch (err) { Utils.showToast(err.message, 'error'); }
}

function renderSoftwareTable() {
  const term = document.getElementById('searchSoftwareInput').value.toLowerCase();
  const filtered = allSoftware.filter(s => s.name.toLowerCase().includes(term));
  document.getElementById('softwareTable').innerHTML = filtered.length ? `
    <table class="admin-table">
      <thead><tr><th style="width:40px;"><input type="checkbox" onchange="document.querySelectorAll('.sw-cb').forEach(c=>{c.checked=this.checked; c.checked?selectedSoftware.add(c.value):selectedSoftware.delete(c.value);})"></th><th>Tên</th><th>Danh mục</th><th>Hành động</th></tr></thead>
      <tbody>${filtered.map(s => `<tr><td><input type="checkbox" class="sw-cb" value="${s.id}" onchange="this.checked?selectedSoftware.add(this.value):selectedSoftware.delete(this.value)"></td><td>${s.name}</td><td>${s.category}</td><td><button class="btn-icon danger" onclick="deleteSoftware('${s.id}')"><i class="fas fa-trash"></i></button></td></tr>`).join('')}</tbody>
    </table>` : '<p style="padding:20px; text-align:center;">Không có dữ liệu</p>';
}

window.deleteSoftware = async (id) => {
  if (!confirm('Xóa phần mềm này?')) return;
  try { await API.post('delete', { id }, true); loadSoftwareTable(); Utils.showToast('Đã xóa!'); } catch (e) { Utils.showToast(e.message, 'error'); }
};

// QUẢN LÝ THÀNH VIÊN
async function loadUsersTable() {
  try {
    allUsers = await API.get('getUsers'); selectedUsers.clear(); renderUsersTable();
  } catch (err) { Utils.showToast(err.message, 'error'); }
}

function renderUsersTable() {
  const term = document.getElementById('searchUserInput').value.toLowerCase();
  const filtered = allUsers.filter(u => u.username.toLowerCase().includes(term) || u.email.toLowerCase().includes(term));
  document.getElementById('usersTable').innerHTML = filtered.length ? `
    <table class="admin-table">
      <thead><tr><th style="width:40px;"><input type="checkbox" onchange="document.querySelectorAll('.user-cb').forEach(c=>{c.checked=this.checked; c.checked?selectedUsers.add(c.value):selectedUsers.delete(c.value);})"></th><th>Username</th><th>Họ tên</th><th>Email</th><th>Nhóm</th></tr></thead>
      <tbody>${filtered.map(u => `<tr><td><input type="checkbox" class="user-cb" value="${u.id}" onchange="this.checked?selectedUsers.add(this.value):selectedUsers.delete(this.value)"></td><td>${u.username}</td><td>${u.fullname}</td><td>${u.email}</td><td><span class="tag">${u.role.toUpperCase()}</span></td></tr>`).join('')}</tbody>
    </table>` : '<p style="padding:20px; text-align:center;">Không có dữ liệu</p>';
}

// QUẢN LÝ WEB APP
async function loadWebAppTable() {
  try {
    const apps = await API.get('getWebApps', { role: 'vip' });
    document.getElementById('webAppTable').innerHTML = `<table class="admin-table"><thead><tr><th>Tên</th><th>File</th><th>Quyền</th><th>Hành động</th></tr></thead><tbody>${apps.map(a => `<tr><td>${a.name}</td><td>${a.html_file}</td><td><span class="tag">${a.permission}</span></td><td><button class="btn-icon danger" onclick="deleteWebApp('${a.id}')"><i class="fas fa-trash"></i></button></td></tr>`).join('')}</tbody></table>`;
  } catch (e) {}
}

window.deleteWebApp = async (id) => {
  if (!confirm('Xóa app này?')) return;
  try { await API.post('deleteWebApp', { id }, true); loadWebAppTable(); Utils.showToast('Đã xóa!'); } catch (e) { Utils.showToast(e.message, 'error'); }
};

async function handleWebAppSubmit(e) {
  e.preventDefault();
  const form = e.target;
  try {
    await API.post('createWebApp', { name: form.name.value, html_file: form.html_file.value, permission: form.permission.value, icon_url: form.icon_url.value }, true);
    Utils.showToast('Đã thêm App!'); form.reset(); form.style.display = 'none'; loadWebAppTable();
  } catch (err) { Utils.showToast(err.message, 'error'); }
}

// UPLOAD FILE & SUBMIT SOFTWARE
async function handleFileUpload(e) {
  const file = e.target.files[0]; if (!file) return;
  document.getElementById('fileStatus').textContent = 'Đang tải lên...';
  try {
    const base64 = await Utils.fileToBase64(file);
    const res = await API.post('uploadFile', { base64, filename: file.name, mimeType: file.type }, true);
    const form = document.getElementById('softwareForm');
    form.file_url.value = res.file_url; form.file_id.value = res.file_id; form.file_size.value = res.file_size;
    document.getElementById('fileStatus').textContent = `✓ Đã tải: ${res.file_size}`;
  } catch (err) { document.getElementById('fileStatus').textContent = 'Lỗi!'; Utils.showToast(err.message, 'error'); }
}

async function handleIconUpload(e) {
  const file = e.target.files[0]; if (!file) return;
  try {
    const base64 = await Utils.fileToBase64(file);
    const res = await API.post('uploadIcon', { base64, filename: file.name, mimeType: file.type }, true);
    document.getElementById('softwareForm').icon_url.value = res.icon_url;
    Utils.showToast('Đã tải icon!');
  } catch (err) { Utils.showToast(err.message, 'error'); }
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const data = { name: form.name.value, version: form.version.value, description: form.description.value, category: form.category.value, tags: form.tags.value, file_url: form.file_url.value, file_id: form.file_id.value, file_size: form.file_size.value, icon_url: form.icon_url.value };
  if (!data.file_url) return Utils.showToast('Vui lòng tải file cài đặt!', 'error');
  try {
    await API.post('create', data, true);
    Utils.showToast('Đã lưu phần mềm!'); form.reset(); showTab('software');
  } catch (err) { Utils.showToast(err.message, 'error'); }
}

// XUẤT EXCEL (Client-side)
window.exportData = async (type) => {
  const ids = type === 'software' ? Array.from(selectedSoftware) : Array.from(selectedUsers);
  if (ids.length === 0) return Utils.showToast('Vui lòng chọn ít nhất 1 mục!', 'error');
  
  Utils.showToast('Đang tạo file ZIP...');
  try {
    const dataToExport = type === 'software' ? allSoftware.filter(s => ids.includes(s.id)) : allUsers.filter(u => ids.includes(u.id));
    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data");
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    
    const zip = new JSZip();
    zip.file(`${type === 'software' ? 'Danh_Sach_Phan_Mem' : 'Danh_Sach_Thanh_Vien'}.xlsx`, excelBuffer);
    zip.file("README.txt", `Xuất ngày: ${new Date().toLocaleString('vi-VN')}`);
    
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    saveAs(zipBlob, `${type}_export_${Date.now()}.zip`);
    Utils.showToast('Tải xuống thành công!');
  } catch (err) { Utils.showToast('Lỗi: ' + err.message, 'error'); }
};