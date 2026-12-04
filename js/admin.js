/**
 * Admin Dashboard Logic — admin.html
 */
(function () {
  'use strict';

  const store = window.PectStore.init();

  const statusBadge = document.getElementById('status-badge');
  const statsSummary = document.getElementById('stats-summary');
  const toggleApproval = document.getElementById('toggle-approval');
  const toggleShowTitle = document.getElementById('toggle-show-title');
  const sliderFont = document.getElementById('slider-font');
  const valFont = document.getElementById('val-font');
  const sliderLogo = document.getElementById('slider-logo');
  const valLogo = document.getElementById('val-logo');

  const btnAddOne = document.getElementById('btn-add-one');
  const btnSim10 = document.getElementById('btn-sim-10');
  const btnSim24 = document.getElementById('btn-sim-24');
  const btnClearAll = document.getElementById('btn-clear-all');
  const btnExportCsv = document.getElementById('btn-export-csv');
  const btnApproveAll = document.getElementById('btn-approve-all');

  const inputQrUrl = document.getElementById('input-qr-url');
  const btnGenQr = document.getElementById('btn-gen-qr');
  const qrCanvasHolder = document.getElementById('qr-canvas-holder');
  const btnDownloadQr = document.getElementById('btn-download-qr');

  const inputFbJson = document.getElementById('input-fb-json');
  const btnSaveFb = document.getElementById('btn-save-fb');
  const btnResetFb = document.getElementById('btn-reset-fb');

  const filterTabs = document.querySelectorAll('.tab-btn');
  const countAll = document.getElementById('count-all');
  const countPending = document.getElementById('count-pending');
  const countApproved = document.getElementById('count-approved');
  const countHidden = document.getElementById('count-hidden');
  const inputSearch = document.getElementById('input-search');
  const wishesList = document.getElementById('wishes-list');
  const toastEl = document.getElementById('toast');

  let allWishes = [];
  let activeFilter = 'all';
  let searchQuery = '';
  let toastTimer = null;
  let simTimer = null;

  // Bộ lời chúc mẫu chân thực dành cho sinh nhật PECT 11 tuổi (THE NEW ERA)
  const SAMPLE_WISHES = [
    { name: 'Nguyễn Minh Anh', gen: 'F1', message: 'Chúc mừng sinh nhật PECT tròn 11 tuổi! Từ những ngày đầu tiên đến kỷ nguyên mới hôm nay, tự hào mãi là một phần của gia đình PECT!' },
    { name: 'Trần Quang Huy', gen: 'F3', message: 'Happy 11th Birthday PECT! Chúc đại gia đình bước sang The New Era bứt phá mạnh mẽ, gắn kết và tỏa sáng hơn nữa!' },
    { name: 'Lê Thảo Vy', gen: 'F5', message: '11 năm một hành trình rực rỡ. Chúc PECT luôn giữ mãi ngọn lửa nhiệt huyết, vươn tới những đỉnh cao mới!' },
    { name: 'Phạm Đức Mạnh', gen: 'F7', message: 'Chúc PECT tuổi 11 thật nhiều thành công rực rỡ, anh chị em các thế hệ luôn đồng hành và yêu thương nhau!' },
    { name: 'Vũ Khánh Linh', gen: 'F8', message: 'Cảm ơn PECT đã cho em thanh xuân tuyệt vời nhất. Chúc sinh nhật 11 tuổi thật bùng nổ và đáng nhớ!' },
    { name: 'Hoàng Gia Bảo', gen: 'F9', message: 'THE NEW ERA — Chúc PECT bước sang trang mới thật rực rỡ, bản lĩnh và tiếp tục truyền cảm hứng cho nhiều thế hệ sau!' },
    { name: 'Đỗ Ngọc Hà', gen: 'F10', message: 'Chúc mừng sinh nhật PECT 11 tuổi! Mong rằng các F sẽ mãi đoàn kết, cùng nhau tạo nên những dấu ấn không thể quên!' },
    { name: 'Bùi Tuấn Kiệt', gen: 'F11', message: 'Lần đầu đón sinh nhật cùng PECT thật quá ấm áp! Chúc đại gia đình tuổi mới ngày càng lớn mạnh và thành công!' },
    { name: 'Ngô Phương Thảo', gen: 'F4', message: '11 năm — biết bao kỷ niệm khó phai. Chúc PECT mãi vững vàng, luôn là ngôi nhà thứ hai đầy tự hào của tất cả chúng ta!' },
    { name: 'Đặng Quốc Việt', gen: 'F2', message: 'Nhìn thế hệ trẻ PECT hôm nay thực sự rất tự hào. Chúc mừng kỷ nguyên mới — The New Era rực rỡ thành công!' },
    { name: 'Nguyễn Thu Trang', gen: 'F6', message: 'Chúc PECT 11 tuổi luôn giữ vững tinh thần tiên phong, sáng tạo không ngừng và gặt hái thật nhiều thành tựu!' },
    { name: 'Trịnh Hải Nam', gen: 'F7', message: 'Happy Birthday PECT 11 Years! Chúc đêm tiệc hôm nay thật thăng hoa và năm mới đầy ắp cơ hội bứt phá!' },
    { name: 'Lý Bảo Ngọc', gen: 'F9', message: 'Gửi ngàn lời chúc tốt đẹp nhất đến PECT 11 tuổi! Mong mọi dự án sắp tới đều rực rỡ như ánh sao đêm nay!' },
    { name: 'Phan Minh Đức', gen: 'F5', message: 'Dù đi đâu vẫn luôn hướng về PECT. Chúc đại gia đình tuổi 11 sức khỏe, nhiệt huyết và vươn xa hơn nữa!' },
    { name: 'Dương Mai Phương', gen: 'F8', message: 'Chúc PECT bước vào The New Era thật khí thế, mỗi thành viên đều tỏa sáng theo cách riêng của mình!' },
    { name: 'Võ Thành Long', gen: 'F10', message: 'Sinh nhật 11 tuổi vui vẻ nhé PECT ơi! Tự hào được đồng hành cùng anh chị em trong hành trình vươn tới tương lai!' },
    { name: 'Tạ Hồng Nhung', gen: 'F3', message: '11 năm gắn bó và trưởng thành. Chúc PECT mãi giữ được bản sắc, tình cảm ấm áp và sự chuyên nghiệp tuyệt vời!' },
    { name: 'Cao Việt Hoàng', gen: 'F6', message: 'Chúc mừng PECT 11 tuổi! Chúc cho tình anh em các thế hệ F1 đến F11 luôn bền chặt như ngày đầu!' },
    { name: 'Chu Lan Anh', gen: 'F11', message: 'Cảm ơn các anh chị đã luôn dìu dắt F11. Chúc PECT tuổi 11 thật nhiều niềm vui và thành công vang dội!' },
    { name: 'Nguyễn Hoàng Sơn', gen: 'Khách mời', message: 'Chúc mừng sinh nhật PECT 11 tuổi! Ngưỡng mộ năng lượng và sự gắn kết tuyệt vời của đại gia đình PECT!' },
    { name: 'Trần Mỹ Duyên', gen: 'F4', message: 'Tuổi 11 rực rỡ — Kỷ nguyên mới thăng hoa! Chúc PECT luôn tỏa sáng trên mọi chặng đường phía trước!' },
    { name: 'Lê Anh Quân', gen: 'F8', message: 'Chúc PECT sang tuổi mới nhiều bứt phá, nhiều tiếng cười và thật nhiều kỷ niệm đáng nhớ bên nhau!' },
    { name: 'Phạm Quỳnh Chi', gen: 'F9', message: 'Mãi yêu PECT! Chúc đại gia đình 11 năm tuổi ngày càng vững mạnh, năng động và dẫn đầu xu hướng!' },
    { name: 'Đinh Thế Vinh', gen: 'F2', message: '11 năm nhìn lại thật xứng đáng. Chúc thế hệ hôm nay viết tiếp chương mới thật huy hoàng cho PECT!' }
  ];
  let sampleCursor = 0;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  }

  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return hh + ':' + mm + ':' + ss;
  }

  function renderList() {
    const pendingList = allWishes.filter((w) => w.status === 'pending');
    const approvedList = allWishes.filter((w) => w.status !== 'pending' && w.status !== 'hidden');
    const hiddenList = allWishes.filter((w) => w.status === 'hidden');

    countAll.textContent = allWishes.length;
    countPending.textContent = pendingList.length;
    countApproved.textContent = approvedList.length;
    countHidden.textContent = hiddenList.length;

    statsSummary.textContent =
      approvedList.length + ' đang hiện trên LED • ' + pendingList.length + ' chờ duyệt';

    btnApproveAll.hidden = pendingList.length === 0;

    // Lọc & sắp xếp mới nhất lên đầu trong trang Admin để BTC dễ duyệt
    let filtered = allWishes.slice().reverse();
    if (activeFilter === 'pending') {
      filtered = filtered.filter((w) => w.status === 'pending');
    } else if (activeFilter === 'approved') {
      filtered = filtered.filter((w) => w.status !== 'pending' && w.status !== 'hidden');
    } else if (activeFilter === 'hidden') {
      filtered = filtered.filter((w) => w.status === 'hidden');
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter((w) => {
        const hay = ((w.name || '') + ' ' + (w.gen || '') + ' ' + (w.message || '')).toLowerCase();
        return hay.includes(q);
      });
    }

    wishesList.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent =
        allWishes.length === 0
          ? 'Chưa có lời chúc nào. Bạn có thể bấm "+ Thêm 1 lời chúc mẫu" ở cột bên trái hoặc mở "Trang gửi lời chúc" để trải nghiệm ngay!'
          : 'Không có lời chúc nào phù hợp với bộ lọc hiện tại.';
      wishesList.appendChild(empty);
      return;
    }

    filtered.forEach((w) => {
      const state = w.status === 'pending' ? 'pending' : w.status === 'hidden' ? 'hidden' : 'approved';
      const stateLabel =
        state === 'pending' ? 'Chờ duyệt' : state === 'hidden' ? 'Đã ẩn' : 'Đang hiện LED';

      const row = document.createElement('div');
      row.className = 'wish-row is-' + state;

      const body = document.createElement('div');
      body.className = 'wish-row-body';

      const meta = document.createElement('div');
      meta.className = 'wish-row-meta';

      const nameEl = document.createElement('span');
      nameEl.className = 'meta-name';
      nameEl.textContent = w.name;

      const genEl = document.createElement('span');
      genEl.className = 'meta-gen';
      genEl.textContent = w.gen || 'Khách mời';

      const stateEl = document.createElement('span');
      stateEl.className = 'meta-state ' + state;
      stateEl.textContent = stateLabel;

      const timeEl = document.createElement('span');
      timeEl.className = 'meta-time';
      timeEl.textContent = formatTime(w.createdAt);

      meta.appendChild(nameEl);
      meta.appendChild(genEl);
      meta.appendChild(stateEl);
      meta.appendChild(timeEl);

      const textEl = document.createElement('p');
      textEl.className = 'wish-row-text';
      textEl.textContent = '“' + w.message + '”';

      body.appendChild(meta);
      body.appendChild(textEl);

      const actions = document.createElement('div');
      actions.className = 'wish-row-actions';

      if (state === 'pending') {
        const approveBtn = document.createElement('button');
        approveBtn.type = 'button';
        approveBtn.className = 'btn btn-gold btn-sm';
        approveBtn.textContent = 'Duyệt lên LED';
        approveBtn.onclick = () => store.updateWish(w.id, { status: 'approved' });
        actions.appendChild(approveBtn);
      }

      if (state === 'approved') {
        const hlBtn = document.createElement('button');
        hlBtn.type = 'button';
        hlBtn.className = 'btn btn-outline btn-sm';
        hlBtn.textContent = 'Làm nổi bật';
        hlBtn.title = 'Phát sáng khung lời chúc này trên màn LED cho MC đọc';
        hlBtn.onclick = () => {
          store.triggerHighlight(w.id);
          showToast('Đã làm nổi bật lời chúc của ' + w.name + ' trên màn LED!');
        };
        actions.appendChild(hlBtn);

        const hideBtn = document.createElement('button');
        hideBtn.type = 'button';
        hideBtn.className = 'btn btn-ghost btn-sm';
        hideBtn.textContent = 'Ẩn';
        hideBtn.onclick = () => store.updateWish(w.id, { status: 'hidden' });
        actions.appendChild(hideBtn);
      }

      if (state === 'hidden') {
        const showBtn = document.createElement('button');
        showBtn.type = 'button';
        showBtn.className = 'btn btn-outline btn-sm';
        showBtn.textContent = 'Hiện lại';
        showBtn.onclick = () => store.updateWish(w.id, { status: 'approved' });
        actions.appendChild(showBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Xóa';
      delBtn.onclick = () => {
        store.deleteWish(w.id);
        showToast('Đã xóa lời chúc của ' + w.name);
      };
      actions.appendChild(delBtn);

      row.appendChild(body);
      row.appendChild(actions);
      wishesList.appendChild(row);
    });
  }

  // Subscribe Store
  store.onWishes((list) => {
    allWishes = list;
    renderList();
  });

  store.onSettings((s) => {
    toggleApproval.checked = Boolean(s.requireApproval);
    toggleShowTitle.checked = s.showTitle !== false;

    const fPct = Math.round((Number(s.fontScale) || 1) * 100);
    sliderFont.value = String(fPct);
    valFont.textContent = fPct + '%';

    const lPct = Math.round((Number(s.logoScale) || 1) * 100);
    sliderLogo.value = String(lPct);
    valLogo.textContent = lPct + '%';
  });

  store.onStatus((st) => {
    statusBadge.classList.remove('is-firebase', 'is-local', 'is-error');
    if (st.connectionState === 'error') {
      statusBadge.classList.add('is-error');
      statusBadge.textContent = 'Lỗi kết nối Firebase';
    } else if (st.mode === 'firebase') {
      statusBadge.classList.add('is-firebase');
      statusBadge.textContent = 'Đã kết nối Firebase Realtime (Online)';
    } else {
      statusBadge.classList.add('is-local');
      statusBadge.textContent = 'Chế độ Demo cục bộ (Chưa gắn Firebase)';
    }
  });

  // LED Controls events
  toggleApproval.addEventListener('change', () => {
    store.updateSettings({ requireApproval: toggleApproval.checked });
    showToast(
      toggleApproval.checked
        ? 'Đã bật chế độ duyệt lời chúc trước khi lên LED'
        : 'Đã tắt duyệt — lời chúc mới sẽ tự động hiện ngay trên LED'
    );
  });

  toggleShowTitle.addEventListener('change', () => {
    store.updateSettings({ showTitle: toggleShowTitle.checked });
  });

  sliderFont.addEventListener('input', () => {
    valFont.textContent = sliderFont.value + '%';
  });
  sliderFont.addEventListener('change', () => {
    store.updateSettings({ fontScale: Number(sliderFont.value) / 100 });
  });

  sliderLogo.addEventListener('input', () => {
    valLogo.textContent = sliderLogo.value + '%';
  });
  sliderLogo.addEventListener('change', () => {
    store.updateSettings({ logoScale: Number(sliderLogo.value) / 100 });
  });

  // Filter & Search
  filterTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterTabs.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeFilter = btn.dataset.filter;
      renderList();
    });
  });

  inputSearch.addEventListener('input', () => {
    searchQuery = inputSearch.value;
    renderList();
  });

  btnApproveAll.addEventListener('click', async () => {
    const pending = allWishes.filter((w) => w.status === 'pending');
    for (const w of pending) {
      await store.updateWish(w.id, { status: 'approved' });
    }
    showToast('Đã duyệt ' + pending.length + ' lời chúc lên màn hình LED!');
  });

  // Simulation Helpers
  async function addSampleWish() {
    const item = SAMPLE_WISHES[sampleCursor % SAMPLE_WISHES.length];
    sampleCursor += 1;
    await store.addWish({
      name: item.name,
      gen: item.gen,
      message: item.message,
      forceApproved: true
    });
  }

  function runSimulation(count, intervalMs) {
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    let sent = 0;
    showToast('Đang giả lập ' + count + ' lời chúc lên màn hình LED...');
    addSampleWish();
    sent += 1;
    if (sent >= count) return;

    simTimer = setInterval(() => {
      addSampleWish();
      sent += 1;
      if (sent >= count) {
        clearInterval(simTimer);
        simTimer = null;
        showToast('Đã hoàn tất gửi ' + count + ' lời chúc mẫu!');
      }
    }, intervalMs);
  }

  btnAddOne.addEventListener('click', () => {
    addSampleWish();
    showToast('Đã thêm 1 lời chúc mẫu lên màn hình LED!');
  });

  btnSim10.addEventListener('click', () => runSimulation(10, 850));
  btnSim24.addEventListener('click', () => runSimulation(24, 320));

  btnClearAll.addEventListener('click', async () => {
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    if (!window.confirm('Bạn có chắc chắn muốn XÓA TOÀN BỘ lời chúc hiện tại để làm sạch màn hình LED không?')) {
      return;
    }
    await store.clearAllWishes();
    showToast('Đã xóa toàn bộ lời chúc. Màn hình LED đã sẵn sàng!');
  });

  // Export CSV (UTF-8 BOM cho Excel Tiếng Việt)
  btnExportCsv.addEventListener('click', () => {
    if (allWishes.length === 0) {
      showToast('Chưa có lời chúc nào để xuất file.');
      return;
    }
    const header = ['STT', 'Thời gian', 'Họ và tên', 'Thế hệ (F)', 'Lời chúc', 'Trạng thái'];
    const esc = (v) => '"' + String(v || '').replace(/"/g, '""') + '"';
    const rows = allWishes.map((w, i) => [
      i + 1,
      new Date(w.createdAt || Date.now()).toLocaleString('vi-VN'),
      w.name,
      w.gen,
      w.message,
      w.status || 'approved'
    ]);
    const csv = '\uFEFF' + [header].concat(rows).map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'loi-chuc-PECT-11-tuoi.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống file lời chúc Excel (CSV)!');
  });

  // QR Generator
  function getDefaultGuestUrl() {
    const loc = window.location.href;
    if (loc.startsWith('http')) {
      return loc.replace(/admin\.html.*$/i, 'index.html');
    }
    return 'https://pect11-thenewera.netlify.app/';
  }

  function generateQr(url) {
    qrCanvasHolder.innerHTML = '';
    if (!url) return;
    if (typeof window.QRCode === 'function') {
      new window.QRCode(qrCanvasHolder, {
        text: url,
        width: 210,
        height: 210,
        colorDark: '#0b0e18',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.H
      });
    } else {
      qrCanvasHolder.textContent = 'Cần kết nối Internet để tạo mã QR.';
    }
  }

  inputQrUrl.value = getDefaultGuestUrl();
  generateQr(inputQrUrl.value);

  btnGenQr.addEventListener('click', () => {
    const u = inputQrUrl.value.trim();
    if (!u) return;
    generateQr(u);
    showToast('Đã cập nhật mã QR!');
  });

  btnDownloadQr.addEventListener('click', () => {
    const canvas = qrCanvasHolder.querySelector('canvas');
    const img = qrCanvasHolder.querySelector('img');
    const dataUrl = canvas ? canvas.toDataURL('image/png') : img ? img.src : null;
    if (!dataUrl) {
      showToast('Không thể xuất ảnh QR lúc này.');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'QR-Sinh-Nhat-PECT-11-Tuoi.png';
    a.click();
  });

  // Firebase Quick Config Override
  const existingOverride = store.getFirebaseOverride();
  if (existingOverride) {
    inputFbJson.value = JSON.stringify(existingOverride, null, 2);
  }

  btnSaveFb.addEventListener('click', () => {
    const raw = inputFbJson.value.trim();
    if (!raw) {
      showToast('Vui lòng dán JSON cấu hình Firebase.');
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed.databaseURL) {
        showToast('Thiếu trường "databaseURL" trong cấu hình Firebase!');
        return;
      }
      store.saveFirebaseOverride(parsed);
      showToast('Đã lưu cấu hình Firebase! Đang tải lại...');
      setTimeout(() => window.location.reload(), 700);
    } catch (_) {
      showToast('JSON không hợp lệ. Vui lòng kiểm tra dấu ngoặc kép.');
    }
  });

  btnResetFb.addEventListener('click', () => {
    store.saveFirebaseOverride(null);
    showToast('Đã chuyển về chế độ Demo cục bộ! Đang tải lại...');
    setTimeout(() => window.location.reload(), 700);
  });
})();
