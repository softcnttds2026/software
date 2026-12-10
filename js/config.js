// ============================================ API_URL: 'https://script.google.com/macros/s/AKfycbxU1fImO6FsPelgyQ1OMVDXJSa6EzRGBf-gvFHv0bgeIU3AaYpeKqTb3yQflz5A508G/exec',
// CẤU HÌNH API - THAY ĐỔI SAU KHI DEPLOY
// ============================================
const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxU1fImO6FsPelgyQ1OMVDXJSa6EzRGBf-gvFHv0bgeIU3AaYpeKqTb3yQflz5A508G/exec', // Sửa URL này
  SITE_NAME: 'TechTools',
  VERSION: '3.0.0',
  get ADMIN_TOKEN() { return localStorage.getItem('techtools_admin_token') || ''; }
};

const API = {
  async get(action, params = {}) {
    const query = new URLSearchParams({ action, ...params }).toString();
    const res = await fetch(`${CONFIG.API_URL}?${query}`);
    const json = await res.json();
    if (json.error) throw new Error(json.error);
    return json.data;
  },
  async post(action, data = {}, withToken = false) {
    const body = { action, ...data };
    if (withToken) body.token = CONFIG.ADMIN_TOKEN;
    const res = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
    const json = await res.json();
    if (json.error) throw new Error(json.error);
    return json.data;
  }
};

const Utils = {
  formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M+';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K+';
    return String(n);
  },
  escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },
  showToast(message, type = 'success') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:10px;';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i><span>${this.escapeHtml(message)}</span>`;
    toast.style.cssText = `background:#18181b;color:white;padding:12px 20px;border-radius:8px;border-left:4px solid ${type === 'success' ? '#22c55e' : '#ef4444'};box-shadow:0 10px 30px rgba(0,0,0,0.5);display:flex;align-items:center;gap:10px;transform:translateX(120%);transition:0.3s;`;
    container.appendChild(toast);
    setTimeout(() => toast.style.transform = 'translateX(0)', 10);
    setTimeout(() => { toast.style.transform = 'translateX(120%)'; setTimeout(() => toast.remove(), 300); }, 3000);
  },
  getQueryParam(name) { return new URLSearchParams(window.location.search).get(name); },
  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },
  getColorForCategory(cat) {
    const c = { dev: 'linear-gradient(135deg,#6366f1,#4f46e5)', system: 'linear-gradient(135deg,#06b6d4,#0891b2)', security: 'linear-gradient(135deg,#ef4444,#dc2626)', design: 'linear-gradient(135deg,#ec4899,#db2777)', utility: 'linear-gradient(135deg,#f59e0b,#d97706)' };
    return c[cat] || c.utility;
  },
  getIconForCategory(cat) {
    const i = { dev: 'fa-code', system: 'fa-cogs', security: 'fa-shield-alt', design: 'fa-palette', utility: 'fa-tools' };
    return i[cat] || 'fa-cube';
  }
};