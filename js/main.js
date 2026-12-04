// ============================================
// STATE
// ============================================
const state = {
  category: 'all',
  search: '',
  sort: 'downloads',
  page: 1,
  limit: 12
};

// ============================================
// INIT
// ============================================
document.addEventListener('DOMContentLoaded', async () => {
  await loadCategories();
  await loadStats();
  await loadSoftware();
  bindEvents();
});

// ============================================
// LOAD CATEGORIES
// ============================================
async function loadCategories() {
  try {
    const categories = await API.get('categories');
    const grid = document.getElementById('categoryGrid');
    grid.innerHTML = categories.map(cat => `
      <div class="category-card ${cat.slug === 'all' ? 'active' : ''}" data-category="${cat.slug}">
        <i class="fas ${cat.icon}"></i>
        <h3>${cat.name}</h3>
        <p>${cat.description}</p>
      </div>
    `).join('');

    grid.querySelectorAll('.category-card').forEach(card => {
      card.addEventListener('click', () => {
        grid.querySelectorAll('.category-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        state.category = card.dataset.category;
        state.page = 1;
        loadSoftware();
        document.getElementById('software').scrollIntoView({ behavior: 'smooth' });
      });
    });
  } catch (err) {
    console.error('Categories error:', err);
    Utils.showToast('Không thể tải danh mục', 'error');
  }
}

// ============================================
// LOAD STATS
// ============================================
async function loadStats() {
  try {
    const stats = await API.get('stats');
    const heroStats = document.getElementById('heroStats');
    heroStats.innerHTML = `
      <div class="stat"><h3>${Utils.formatNumber(stats.totalSoftware)}</h3><p>Phần mềm</p></div>
      <div class="stat"><h3>${Utils.formatNumber(stats.totalDownloads)}</h3><p>Lượt tải</p></div>
      <div class="stat"><h3>100%</h3><p>Miễn phí</p></div>
    `;
  } catch (err) {
    console.error('Stats error:', err);
  }
}

// ============================================
// LOAD SOFTWARE
// ============================================
async function loadSoftware() {
  const grid = document.getElementById('softwareGrid');
  const noResults = document.getElementById('noResults');
  const pagination = document.getElementById('pagination');

  grid.innerHTML = `
    <div class="loading-skeleton"></div>
    <div class="loading-skeleton"></div>
    <div class="loading-skeleton"></div>
  `;

  try {
    const data = await API.get('list', {
      category: state.category,
      search: state.search,
      sort: state.sort,
      page: state.page,
      limit: state.limit
    });

    if (data.items.length === 0) {
      grid.innerHTML = '';
      noResults.style.display = 'block';
      pagination.innerHTML = '';
      return;
    }

    noResults.style.display = 'none';
    grid.innerHTML = data.items.map(item => renderCard(item)).join('');
    renderPagination(data.pagination);
  } catch (err) {
    console.error('Load software error:', err);
    grid.innerHTML = `<div class="error-state"><i class="fas fa-exclamation-triangle"></i><p>Không thể tải dữ liệu</p></div>`;
    Utils.showToast('Lỗi tải dữ liệu: ' + err.message, 'error');
  }
}

// ============================================
// RENDER CARD
// ============================================
function renderCard(item) {
  const color = Utils.getColorForCategory(item.category);
  const icon = Utils.getIconForCategory(item.category);
  const tags = item.tags ? String(item.tags).split(',').filter(t => t.trim()) : [];
  const rating = Number(item.rating_avg) || 0;
  const ratingCount = Number(item.rating_count) || 0;

  return `
    <div class="software-card" data-id="${item.id}">
      <div class="software-icon" style="background: ${color};">
        ${item.icon_url
          ? `<img src="${item.icon_url}" alt="${item.name}" onerror="this.parentElement.innerHTML='<i class=\\'fas ${icon}\\'></i>'">`
          : `<i class="fas ${icon}"></i>`
        }
      </div>
      <h3 class="software-name">${Utils.escapeHtml(item.name)}</h3>
      <span class="software-version">${Utils.escapeHtml(item.version)}</span>
      <p class="software-desc">${Utils.escapeHtml(item.description)}</p>
      ${tags.length ? `<div class="software-tags">${tags.slice(0, 3).map(t => `<span class="tag">${Utils.escapeHtml(t.trim())}</span>`).join('')}</div>` : ''}
      <div class="software-meta">
        <div class="meta-item"><i class="fas fa-hdd"></i>${item.file_size || 'N/A'}</div>
        <div class="meta-item"><i class="fas fa-download"></i>${Utils.formatNumber(Number(item.downloads))}</div>
        <div class="meta-item"><i class="fas fa-star" style="color:#fbbf24;"></i>${rating.toFixed(1)} (${ratingCount})</div>
      </div>
      <button class="download-btn" onclick="event.stopPropagation(); handleDownload('${item.id}', '${Utils.escapeHtml(item.name)}')">
        <i class="fas fa-download"></i> Tải xuống
      </button>
      <a href="detail.html?id=${item.id}" class="view-detail-btn">
        Xem chi tiết <i class="fas fa-arrow-right"></i>
      </a>
    </div>
  `;
}

// ============================================
// PAGINATION
// ============================================
function renderPagination({ page, totalPages }) {
  const pagination = document.getElementById('pagination');
  if (totalPages <= 1) { pagination.innerHTML = ''; return; }

  let html = '';
  if (page > 1) html += `<button class="page-btn" onclick="goToPage(${page - 1})"><i class="fas fa-chevron-left"></i></button>`;

  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) {
      html += `<button class="page-btn ${i === page ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    } else if (Math.abs(i - page) === 2) {
      html += `<span class="page-dots">...</span>`;
    }
  }

  if (page < totalPages) html += `<button class="page-btn" onclick="goToPage(${page + 1})"><i class="fas fa-chevron-right"></i></button>`;
  pagination.innerHTML = html;
}

window.goToPage = (p) => {
  state.page = p;
  loadSoftware();
  document.getElementById('software').scrollIntoView({ behavior: 'smooth' });
};

// ============================================
// DOWNLOAD
// ============================================
window.handleDownload = async (id, name) => {
  const modal = document.getElementById('downloadModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const progressFill = document.getElementById('progressFill');

  modalTitle.textContent = `Đang tải ${name}...`;
  modalDesc.textContent = 'Vui lòng chờ trong giây lát';
  progressFill.style.width = '0%';
  modal.classList.add('active');

  try {
    // Gọi API download để tăng count & lấy link
    const data = await API.get('download', { id });

    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 20;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        progressFill.style.width = '100%';
        modalDesc.textContent = 'Hoàn tất! Đang mở link tải...';
        setTimeout(() => {
          window.open(data.fileUrl, '_blank');
          modal.classList.remove('active');
          loadSoftware(); // refresh count
        }, 500);
      } else {
        progressFill.style.width = progress + '%';
      }
    }, 150);
  } catch (err) {
    modal.classList.remove('active');
    Utils.showToast('Lỗi tải: ' + err.message, 'error');
  }
};

// ============================================
// EVENTS
// ============================================
function bindEvents() {
  // Search
  let searchTimer;
  document.getElementById('searchInput').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = e.target.value.trim();
      state.page = 1;
      loadSoftware();
    }, 400);
  });

  // Sort
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.sort = btn.dataset.sort;
      state.page = 1;
      loadSoftware();
    });
  });

  // Modal close
  document.querySelector('.close').addEventListener('click', () => {
    document.getElementById('downloadModal').classList.remove('active');
  });
  document.getElementById('downloadModal').addEventListener('click', (e) => {
    if (e.target.id === 'downloadModal') e.target.classList.remove('active');
  });

  // Header scroll
  window.addEventListener('scroll', () => {
    const header = document.querySelector('.header');
    header.style.boxShadow = window.scrollY > 50 ? '0 5px 30px rgba(0,0,0,0.08)' : 'none';
  });

  // Mobile menu
  document.getElementById('menuToggle').addEventListener('click', () => {
    document.querySelector('.nav-links').classList.toggle('mobile-open');
  });
}