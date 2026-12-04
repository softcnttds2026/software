// ============================================
// CẤU HÌNH API - THAY ĐỔI SAU KHI DEPLOY
// ============================================
const CONFIG = {
  // URL Web App của bạn (Nhớ có /exec ở cuối)
  API_URL: 'https://script.google.com/macros/s/AKfycbxU1fImO6FsPelgyQ1OMVDXJSa6EzRGBf-gvFHv0bgeIU3AaYpeKqTb3yQflz5A508G/exec',
  
  SITE_NAME: 'TechTools',
  VERSION: '2.0.0',
  
  // Token tự động lấy từ localStorage (lưu sau khi login)
  get ADMIN_TOKEN() {
    return localStorage.getItem('techtools_token') || '';
  }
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

    // Dùng text/plain để tránh lỗi CORS của Apps Script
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

// Các hàm Utils giữ nguyên như cũ...

// ============================================
// UTILS
// ============================================
const Utils = {
  formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M+';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K+';
    return String(n);
  },

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
      <span>${this.escapeHtml(message)}</span>
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  },

  getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  },

  // Chuyển File → Base64
  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  getColorForCategory(category) {
    const colors = {
      dev: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
      system: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
      security: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
      design: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
      utility: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
    };
    return colors[category] || colors.utility;
  },

  getIconForCategory(category) {
    const icons = {
      dev: 'fa-code',
      system: 'fa-cogs',
      security: 'fa-shield-alt',
      design: 'fa-palette',
      utility: 'fa-tools'
    };
    return icons[category] || 'fa-cube';
  }
};
