// ============================================
// AUTH
// ============================================
const AUTH_KEY = 'techtools_admin_auth';

document.addEventListener('DOMContentLoaded', () => {
  const isAuth = sessionStorage.getItem(AUTH_KEY) === 'true';
  if (isAuth) showAdminPanel();
  bindLogin();
});

function bindLogin() {
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = document.getElementById('passwordInput').value;
    
    try {
      // Gọi API login
      const result = await API.post('login', { password });
      
      // Nếu thành công, Backend trả về token
      // Lưu token vào localStorage để dùng cho các request sau
      localStorage.setItem('techtools_token', result.token);
      
      // Gán token vào CONFIG để API.post tự động gửi kèm
      CONFIG.ADMIN_TOKEN = result.token;
      
      // Lưu trạng thái đăng nhập
      sessionStorage.setItem(AUTH_KEY, 'true');
      
      showAdminPanel();
      Utils.showToast('Đăng nhập thành công!');
    } catch (err) {
      // Hiển thị lỗi chi tiết từ backend (ví dụ: Sai mật khẩu)
      Utils.showToast(err.message || 'Đăng nhập thất bại!', 'error');
    }
  });
}

function showAdminPanel() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('adminPanel').style.display = 'flex';
  loadDashboard();
  bindAdminEvents();
}

document.getElementById('logoutBtn')?.addEventListener('click', () => {
  sessionStorage.removeItem(AUTH_KEY);
  location.reload();
});

// ============================================
// NAVIGATION
// ============================================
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
}

window.showTab = (tab) => {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.querySelectorAll('.admin-sidebar nav a').forEach(a => {
    a.classList.toggle('active', a.dataset.tab === tab);
  });

  const titles = { dashboard: 'Dashboard', software: 'Quản lý phần mềm', add: 'Thêm/Sửa phần mềm', comments: 'Quản lý bình luận' };
  document.getElementById('pageTitle').textContent = titles[tab] || '';

  if (tab === 'dashboard') loadDashboard();
  if (tab === 'software') loadSoftwareTable();
  if (tab === 'comments') loadCommentsTable();
};

// ============================================
// DASHBOARD
// ============================================
async function loadDashboard() {
  try {
    const stats = await API.get('stats');
    document.getElementById('adminStats').innerHTML = `
      <div class="stat-card"><div class="stat-icon" style="background:linear-gradient(135deg,#6366f1,#4f46e5);"><i class="fas fa-cube"></i></div><div><h3>${stats.totalSoftware}</h3><p>Phần mềm</p></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:linear-gradient(135deg,#22c55e,#16a34a);"><i class="fas fa-download"></i></div><div><h3>${Utils.formatNumber(stats.totalDownloads)}</h3><p>Lượt tải</p></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:linear-gradient(135deg,#f59e0b,#d97706);"><i class="fas fa-chart-bar"></i></div><div><h3>${stats.totalLogs}</h3><p>Lượt truy cập</p></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:linear-gradient(135deg,#ec4899,#db2777);"><i class="fas fa-tags"></i></div><div><h3>${stats.categories}</h3><p>Danh mục</p></div></div>
    `;

    const list = await API.get('list', { sort: 'downloads', limit: 5 });
    document.getElementById('topSoftware').innerHTML = list.items.map((s, i) => `
      <div class="top-item">
        <span class="top-rank">#${i + 1}</span>
        <span class="top-name">${Utils.escapeHtml(s.name)}</span>
        <span class="top-downloads"><i class="fas fa-download"></i> ${Utils.formatNumber(Number(s.downloads))}</span>
      </div>
    `).join('') || '<p>Chưa có dữ liệu</p>';
  } catch (err) {
    Utils.showToast('Lỗi tải dashboard: ' + err.message, 'error');
  }
}

// ============================================
// SOFTWARE TABLE
// ============================================
async function loadSoftwareTable() {
  try {
    const data = await API.get('list', { limit: 100, sort: 'newest' });
    const table = document.getElementById('softwareTable');
    if (data.items.length === 0) {
      table.innerHTML = '<p style="text-align:center;padding:40px;color:#64748b;">Chưa có phần mềm nào</p>';
      return;
    }
    table.innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Tên</th><th>Danh mục</th><th>Phiên bản</th><th>Lượt tải</th><th>Đánh giá</th><th>Hành động</th></tr></thead>
        <tbody>
          ${data.items.map(s => `
            <tr>
              <td><strong>${Utils.escapeHtml(s.name)}</strong></td>
              <td><span class="tag">${s.category}</span></td>
              <td>${s.version}</td>
              <td>${Utils.formatNumber(Number(s.downloads))}</td>
              <td><i class="fas fa-star" style="color:#fbbf24;"></i> ${Number(s.rating_avg).toFixed(1)}</td>
              <td class="actions">
                <button class="btn-icon" onclick='editSoftware(${JSON.stringify(s).replace(/'/g, "&apos;")})' title="Sửa"><i class="fas fa-edit"></i></button>
                <button class="btn-icon danger" onclick="deleteSoftware('${s.id}', '${Utils.escapeHtml(s.name)}')" title="Xóa"><i class="fas fa-trash"></i></button>
                <a href="detail.html?id=${s.id}" target="_blank" class="btn-icon" title="Xem"><i class="fas fa-eye"></i></a>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    Utils.showToast('Lỗi: ' + err.message, 'error');
  }
}

window.editSoftware = (s) => {
  const form = document.getElementById('softwareForm');
  form.id.value = s.id;
  form.name.value = s.name;
  form.version.value = s.version;
  form.description.value = s.description;
  form.category.value = s.category;
  form.tags.value = s.tags;
  form.file_url.value = s.file_url;
  form.file_id.value = s.file_id || '';
  form.file_size.value = s.file_size;
  form.icon_url.value = s.icon_url;

  if (s.icon_url) {
    document.getElementById('iconPreview').innerHTML = `<img src="${s.icon_url}" style="max-width:64px;border-radius:8px;">`;
  }
  document.getElementById('fileStatus').textContent = s.file_url ? '✓ Đã có file (không cần upload lại)' : '';
  document.getElementById('formTitle').textContent = 'Sửa phần mềm';
  showTab('add');
};

window.deleteSoftware = async (id, name) => {
  if (!confirm(`Xóa phần mềm "${name}"?`)) return;
  try {
    await API.post('delete', { id }, true);
    Utils.showToast('Đã xóa!');
    loadSoftwareTable();
  } catch (err) {
    Utils.showToast('Lỗi: ' + err.message, 'error');
  }
};

window.resetForm = () => {
  document.getElementById('softwareForm').reset();
  document.getElementById('fileStatus').textContent = '';
  document.getElementById('iconPreview').innerHTML = '';
  document.getElementById('formTitle').textContent = 'Thêm phần mềm mới';
};

// ============================================
// FILE UPLOAD
// ============================================
let uploadedFile = null;
let uploadedIcon = null;

async function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  if (file.size > 50 * 1024 * 1024) {
    Utils.showToast('File quá lớn (max 50MB)', 'error');
    e.target.value = '';
    return;
  }

  const progressEl = document.getElementById('fileProgress');
  const statusEl = document.getElementById('fileStatus');
  progressEl.style.display = 'block';
  statusEl.textContent = '';

  try {
    const base64 = await Utils.fileToBase64(file);

    // Simulate progress (Apps Script không hỗ trợ real progress)
    let progress = 0;
    const timer = setInterval(() => {
      progress = Math.min(95, progress + Math.random() * 15);
      progressEl.querySelector('.progress-fill').style.width = progress + '%';
      progressEl.querySelector('.progress-text').textContent = Math.round(progress) + '%';
    }, 300);

    const result = await API.post('uploadFile', {
      base64,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream'
    }, true);

    clearInterval(timer);
    progressEl.querySelector('.progress-fill').style.width = '100%';
    progressEl.querySelector('.progress-text').textContent = '100%';

    const form = document.getElementById('softwareForm');
    form.file_url.value = result.file_url;
    form.file_id.value = result.file_id;
    form.file_size.value = result.file_size;

    uploadedFile = result;
    statusEl.textContent = `✓ Đã upload: ${file.name} (${result.file_size})`;
    statusEl.style.color = '#22c55e';

    setTimeout(() => { progressEl.style.display = 'none'; }, 1000);
  } catch (err) {
    progressEl.style.display = 'none';
    statusEl.textContent = '✗ Lỗi: ' + err.message;
    statusEl.style.color = '#ef4444';
  }
}

async function handleIconUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const base64 = await Utils.fileToBase64(file);
    const result = await API.post('uploadIcon', {
      base64,
      filename: file.name,
      mimeType: file.type
    }, true);

    document.getElementById('softwareForm').icon_url.value = result.icon_url;
    document.getElementById('iconPreview').innerHTML = `<img src="${result.icon_url}" style="max-width:64px;border-radius:8px;">`;
    uploadedIcon = result;
    Utils.showToast('Upload icon thành công');
  } catch (err) {
    Utils.showToast('Lỗi icon: ' + err.message, 'error');
  }
}

// ============================================
// FORM SUBMIT
// ============================================
async function handleFormSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    name: form.name.value.trim(),
    version: form.version.value.trim() || 'v1.0.0',
    description: form.description.value.trim(),
    category: form.category.value,
    tags: form.tags.value.trim(),
    file_url: form.file_url.value,
    file_id: form.file_id.value,
    file_size: form.file_size.value,
    icon_url: form.icon_url.value
  };

  if (!data.file_url) {
    Utils.showToast('Vui lòng upload file cài đặt!', 'error');
    return;
  }

  try {
    if (form.id.value) {
      data.id = form.id.value;
      await API.post('update', data, true);
      Utils.showToast('Cập nhật thành công!');
    } else {
      await API.post('create', data, true);
      Utils.showToast('Thêm mới thành công!');
    }
    resetForm();
    showTab('software');
  } catch (err) {
    Utils.showToast('Lỗi: ' + err.message, 'error');
  }
}

// ============================================
// COMMENTS
// ============================================
async function loadCommentsTable() {
  try {
    // Load tất cả comment (cần software_id) → dùng list all
    const data = await API.get('list', { limit: 100 });
    const allComments = [];
    for (const sw of data.items) {
      const comments = await API.get('comments', { software_id: sw.id });
      comments.forEach(c => allComments.push({ ...c, software_name: sw.name }));
    }

    const table = document.getElementById('commentsTable');
    if (allComments.length === 0) {
      table.innerHTML = '<p style="text-align:center;padding:40px;color:#64748b;">Chưa có bình luận nào</p>';
      return;
    }

    table.innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Phần mềm</th><th>Người dùng</th><th>Nội dung</th><th>Ngày</th><th>Hành động</th></tr></thead>
        <tbody>
          ${allComments.map(c => `
            <tr>
              <td>${Utils.escapeHtml(c.software_name)}</td>
              <td>${Utils.escapeHtml(c.name)}</td>
              <td>${Utils.escapeHtml(c.content)}</td>
              <td>${new Date(c.timestamp).toLocaleDateString('vi-VN')}</td>
              <td><button class="btn-icon danger" onclick="deleteComment('${c.id}')"><i class="fas fa-trash"></i></button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    Utils.showToast('Lỗi: ' + err.message, 'error');
  }
}

window.deleteComment = async (id) => {
  if (!confirm('Xóa bình luận này?')) return;
  try {
    await API.post('deleteComment', { id }, true);
    Utils.showToast('Đã xóa!');
    loadCommentsTable();
  } catch (err) {
    Utils.showToast('Lỗi: ' + err.message, 'error');
  }
};
