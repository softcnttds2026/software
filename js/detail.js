let softwareId = null;

document.addEventListener('DOMContentLoaded', async () => {
  softwareId = Utils.getQueryParam('id');
  if (!softwareId) {
    document.getElementById('detailPage').innerHTML = '<div class="container"><div class="error-state"><h2>Không tìm thấy phần mềm</h2><a href="index.html" class="btn btn-primary" style="margin-top:20px;">Về trang chủ</a></div></div>';
    return;
  }
  await loadDetail();
  await loadComments();
  bindDetailEvents();
});

async function loadDetail() {
  try {
    const item = await API.get('detail', { id: softwareId });
    const color = Utils.getColorForCategory(item.category);
    const icon = Utils.getIconForCategory(item.category);
    const tags = item.tags ? String(item.tags).split(',').filter(t => t.trim()) : [];
    const rating = Number(item.rating_avg) || 0;
    const ratingCount = Number(item.rating_count) || 0;

    // Cấu trúc HTML chuẩn, khớp với file CSS mới
    document.getElementById('detailPage').innerHTML = `
      <div class="container">
        <div class="detail-header">
          <div class="detail-icon" style="background:${color};">
            ${item.icon_url ? `<img src="${item.icon_url}" alt="${item.name}">` : `<i class="fas ${icon}"></i>`}
          </div>
          <div class="detail-info">
            <h1>${Utils.escapeHtml(item.name)}</h1>
            <div class="detail-badges">
              <span class="software-version">${Utils.escapeHtml(item.version)}</span>
              <span class="detail-rating">
                ${renderStars(rating)}
                <span>${rating.toFixed(1)} (${ratingCount} đánh giá)</span>
              </span>
            </div>
            <div class="software-tags" style="margin-bottom:16px;">
              ${tags.map(t => `<span class="tag" style="background:rgba(255,255,255,0.1); color:white; padding:4px 10px; border-radius:20px; font-size:12px; margin-right:6px;">${Utils.escapeHtml(t.trim())}</span>`).join('')}
            </div>
            <p class="detail-desc">${Utils.escapeHtml(item.description)}</p>
          </div>
        </div>

        <div class="detail-actions">
          <button class="btn btn-primary btn-lg" onclick="downloadSoftware()">
            <i class="fas fa-download"></i> Tải xuống ngay
          </button>
          <div class="detail-meta">
            <span><i class="fas fa-hdd"></i> ${item.file_size || 'N/A'}</span>
            <span><i class="fas fa-download"></i> ${Utils.formatNumber(Number(item.downloads))} lượt tải</span>
          </div>
        </div>

        <div class="detail-grid">
          <div class="detail-section">
            <h2><i class="fas fa-star"></i> Đánh giá phần mềm</h2>
            <div class="rating-section" style="text-align:center; padding: 20px 0;">
              <p style="color:var(--text-muted); margin-bottom:12px;">Bạn thấy phần mềm này thế nào?</p>
              <div class="star-rating" id="starRating" style="justify-content:center;">
                ${[1,2,3,4,5].map(i => `<i class="fas fa-star" data-value="${i}"></i>`).join('')}
              </div>
            </div>
          </div>

          <div class="detail-section">
            <h2><i class="fas fa-comments"></i> Bình luận</h2>
            <form id="commentForm" class="comment-form">
              <input type="text" name="name" placeholder="Tên của bạn (không bắt buộc)" maxlength="50">
              <textarea name="content" placeholder="Chia sẻ cảm nhận của bạn..." required maxlength="500" rows="3"></textarea>
              <button type="submit" class="btn btn-primary" style="align-self:flex-start;"><i class="fas fa-paper-plane"></i> Gửi bình luận</button>
            </form>
            <div id="commentsList" class="comments-list">
              <div class="loading-skeleton" style="height:80px;margin-bottom:12px; border-radius:12px;"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    bindRatingStars();
  } catch (err) {
    document.getElementById('detailPage').innerHTML = `<div class="container"><div class="error-state"><h2>Lỗi: ${err.message}</h2><a href="index.html" class="btn btn-primary" style="margin-top:20px;">Về trang chủ</a></div></div>`;
  }
}

function renderStars(rating) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    if (i <= Math.round(rating)) html += '<i class="fas fa-star"></i>';
    else html += '<i class="far fa-star"></i>';
  }
  return html;
}

function bindRatingStars() {
  const stars = document.querySelectorAll('#starRating i');
  let selectedRating = 0;

  stars.forEach(star => {
    star.addEventListener('mouseenter', () => {
      const val = Number(star.dataset.value);
      stars.forEach((s, i) => {
        s.classList.toggle('active', i < val);
        s.classList.toggle('fas', i < val);
        s.classList.toggle('far', i >= val);
      });
    });

    star.addEventListener('click', async () => {
      selectedRating = Number(star.dataset.value);
      try {
        await API.post('rate', { software_id: softwareId, rating: selectedRating });
        Utils.showToast(`Cảm ơn bạn đã đánh giá ${selectedRating} sao!`);
        setTimeout(() => loadDetail(), 1000);
      } catch (err) {
        Utils.showToast('Lỗi: ' + err.message, 'error');
      }
    });
  });

  document.getElementById('starRating').addEventListener('mouseleave', () => {
    stars.forEach(s => {
      s.classList.remove('active');
      s.classList.add('far');
      s.classList.remove('fas');
    });
  });
}

async function loadComments() {
  try {
    const comments = await API.get('comments', { software_id: softwareId });
    const list = document.getElementById('commentsList');
    if (comments.length === 0) {
      list.innerHTML = '<p class="empty-comments">Chưa có bình luận nào. Hãy là người đầu tiên!</p>';
      return;
    }
    list.innerHTML = comments.map(c => `
      <div class="comment-item">
        <div class="comment-avatar">${Utils.escapeHtml(c.name.charAt(0).toUpperCase())}</div>
        <div class="comment-body">
          <div class="comment-head">
            <strong>${Utils.escapeHtml(c.name)}</strong>
            <span>${new Date(c.timestamp).toLocaleDateString('vi-VN')}</span>
          </div>
          <p>${Utils.escapeHtml(c.content)}</p>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

function bindDetailEvents() {
  document.getElementById('commentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const content = form.content.value.trim();
    if (!content) return;
    try {
      await API.post('comment', {
        software_id: softwareId,
        name: form.name.value.trim() || 'Ẩn danh',
        content: content
      });
      Utils.showToast('Bình luận đã được gửi!');
      form.reset();
      await loadComments();
    } catch (err) {
      Utils.showToast('Lỗi: ' + err.message, 'error');
    }
  });

  document.querySelector('.close').addEventListener('click', () => {
    document.getElementById('downloadModal').classList.remove('active');
  });
}

window.downloadSoftware = async () => {
  const modal = document.getElementById('downloadModal');
  const progressFill = document.getElementById('progressFill');
  const modalDesc = document.getElementById('modalDesc');
  progressFill.style.width = '0%';
  modal.classList.add('active');

  try {
    const data = await API.get('download', { id: softwareId });
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 20;
      if (progress >= 100) {
        clearInterval(interval);
        progressFill.style.width = '100%';
        modalDesc.textContent = 'Đang mở link tải...';
        setTimeout(() => {
          window.open(data.fileUrl, '_blank');
          modal.classList.remove('active');
          loadDetail();
        }, 500);
      } else {
        progressFill.style.width = progress + '%';
      }
    }, 150);
  } catch (err) {
    modal.classList.remove('active');
    Utils.showToast('Lỗi: ' + err.message, 'error');
  }
};