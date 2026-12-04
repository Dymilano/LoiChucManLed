/**
 * LED Screen Display & Adaptive Corner-First Packing Engine — led.html
 * --------------------------------------------------------------------
 * - Nền sao đen đơn giản, tập trung vào lời chúc & tiêu đề giữa màn hình.
 * - Sắp xếp lời chúc lần lượt vào 4 góc và các khoảng trống quanh trung tâm.
 * - Bảo vệ tuyệt đối vùng trung tâm (không bao giờ đè lên logo & tiêu đề).
 * - Lời chúc đứng yên tại vị trí sau khi xuất hiện, không chạy liên tục.
 * - Tự động thu nhỏ nhẹ nhàng theo các bậc mật độ (Tiers) khi nhiều lời chúc
 *   đến, giúp lời chúc dần phủ kín màn hình mà vẫn dễ đọc từ xa.
 */
(function () {
  'use strict';

  // Khởi tạo nền sao đen nhấp nháy lung linh cho màn hình LED
  window.initStarfield('starfield-canvas', {
    density: 6800,
    minStars: 150,
    maxStars: 380,
    goldRatio: 0.4
  });

  const store = window.PectStore.init();

  const centerHero = document.getElementById('center-hero');
  const heroTitleWrap = document.getElementById('hero-title-wrap');
  const heroTitle = document.getElementById('hero-title');
  const wishesLayer = document.getElementById('wishes-layer');

  const ledHud = document.getElementById('led-hud');
  const hudDot = document.getElementById('hud-status-dot');
  const hudCount = document.getElementById('hud-count');
  const btnFontDown = document.getElementById('btn-font-down');
  const btnFontUp = document.getElementById('btn-font-up');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  let currentWishes = [];
  let currentSettings = {
    requireApproval: false,
    fontScale: 1.0,
    logoScale: 1.0,
    titleText: 'SINH NHẬT PECT 11 TUỔI',
    showTitle: true,
    highlightId: ''
  };

  // Map id -> DOM element để tái sử dụng mượt mà khi resize / chuyển tier
  const cardMap = new Map();
  let initialLoadDone = false;
  let lastHighlightToken = '';
  let hudHideTimer = null;
  let hudPinned = false;

  /**
   * Các bậc mật độ (Tiers) khi lời chúc tăng dần:
   * Chia vùng quanh logo trung tâm thành 4 khu vực không bao giờ chồng lấn:
   *   - Dải Trên (topCols x topRows)
   *   - Dải Dưới (topCols x topRows)
   *   - Cánh Trái (sideCols x sideRows)
   *   - Cánh Phải (sideCols x sideRows)
   */
  const TIERS = [
    { max: 8,  topCols: 3, topRows: 1, sideCols: 1, sideRows: 1, cW: 0.36, cH: 0.36, heroScale: 1.00, baseFont: 28,   padX: 14, padY: 8, radius: 0, compact: false },
    { max: 12, topCols: 4, topRows: 1, sideCols: 1, sideRows: 2, cW: 0.35, cH: 0.35, heroScale: 0.98, baseFont: 24,   padX: 12, padY: 6, radius: 0, compact: false },
    { max: 20, topCols: 4, topRows: 2, sideCols: 1, sideRows: 2, cW: 0.34, cH: 0.33, heroScale: 0.94, baseFont: 20.5, padX: 10, padY: 6, radius: 0, compact: false },
    { max: 28, topCols: 5, topRows: 2, sideCols: 2, sideRows: 2, cW: 0.33, cH: 0.31, heroScale: 0.90, baseFont: 18,   padX: 8,  padY: 5, radius: 0, compact: false },
    { max: 38, topCols: 5, topRows: 3, sideCols: 2, sideRows: 2, cW: 0.31, cH: 0.29, heroScale: 0.86, baseFont: 16,   padX: 8,  padY: 4, radius: 0, compact: true },
    { max: 48, topCols: 6, topRows: 3, sideCols: 3, sideRows: 2, cW: 0.29, cH: 0.27, heroScale: 0.82, baseFont: 14.5, padX: 6,  padY: 4, radius: 0, compact: true },
    { max: 60, topCols: 7, topRows: 3, sideCols: 3, sideRows: 3, cW: 0.28, cH: 0.26, heroScale: 0.78, baseFont: 13.2, padX: 6,  padY: 3, radius: 0, compact: true },
    { max: 82, topCols: 8, topRows: 4, sideCols: 3, sideRows: 3, cW: 0.26, cH: 0.25, heroScale: 0.74, baseFont: 12,   padX: 5,  padY: 3, radius: 0, compact: true }
  ];

  function getTierForCount(count) {
    for (let i = 0; i < TIERS.length; i++) {
      if (count <= TIERS[i].max) return TIERS[i];
    }
    // Nếu vượt trên 82 lời chúc, tự động mở rộng lưới động
    const extra = Math.ceil((count - 82) / 14);
    return {
      max: count,
      topCols: 8 + extra,
      topRows: 4,
      sideCols: 3 + Math.floor(extra / 2),
      sideRows: 4,
      cW: 0.25,
      cH: 0.24,
      heroScale: 0.72,
      baseFont: Math.max(9.5, 10.5 - extra * 0.4),
      padX: 7,
      padY: 5,
      radius: 8,
      compact: true
    };
  }

  /**
   * Sinh danh sách các ô trống quanh trung tâm theo thứ tự:
   *   1. Bốn góc trước (Trên-Trái -> Dưới-Phải -> Trên-Phải -> Dưới-Trái)
   *   2. Hai cánh trái/phải (thuận tầm mắt 2 dãy bàn dọc nhà hàng)
   *   3. Giữa trên / Giữa dưới
   *   4. Thuật toán chọn điểm xa nhất (Farthest-Point Sampling) cho các ô còn lại
   *      để mỗi lời chúc mới đều tỏa đều ra các khoảng trống khác nhau trên màn hình!
   */
  function generateOrderedSlots(tier, vw, vh) {
    const outerPadX = Math.max(12, Math.round(vw * 0.012));
    const outerPadY = Math.max(10, Math.round(vh * 0.015));
    const gap = tier.compact ? Math.max(6, Math.round(vw * 0.005)) : Math.max(10, Math.round(vw * 0.007));

    const usableW = vw - outerPadX * 2;
    const usableH = vh - outerPadY * 2;

    // Điều chỉnh vùng an toàn trung tâm sát gọn quanh logo + tiêu đề
    // Đảm bảo tuyệt đối không thẻ lời chúc nào đè lên cụm trung tâm nhưng không để trống thừa
    const logoScale = Math.max(0.7, Math.min(1.3, Number(currentSettings.logoScale) || 1));
    const heroScaleTotal = tier.heroScale * logoScale;
    const heroBaseW = Math.min(vw * 0.30, 580) * heroScaleTotal;
    const brandLogoH = (Math.min(150, heroBaseW * 0.26) / 3.33 + 10) * heroScaleTotal;
    const titleExtraH =
      currentSettings.showTitle !== false
        ? Math.min(48, Math.max(24, vw * 0.023)) * heroScaleTotal
        : 0;
    const heroBaseH = heroBaseW / 2.52 + brandLogoH + titleExtraH;

    const centerW = Math.min(usableW * 0.44, Math.max(usableW * (tier.cW - 0.04), heroBaseW + 18));
    const centerH = Math.min(usableH * 0.44, Math.max(usableH * (tier.cH - 0.05), heroBaseH + 16));

    const topH = (usableH - centerH - gap * 2) / 2;
    const sideW = (usableW - centerW - gap * 2) / 2;

    const rawSlots = [];

    function pushRegionGrid(regionName, startX, startY, regionW, regionH, cols, rows) {
      const cellW = (regionW - gap * (cols - 1)) / cols;
      const cellH = (regionH - gap * (rows - 1)) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = startX + c * (cellW + gap);
          const y = startY + r * (cellH + gap);
          rawSlots.push({
            region: regionName,
            r: r,
            c: c,
            cols: cols,
            regionStartX: startX,
            regionW: regionW,
            gap: gap,
            x: x,
            y: y,
            w: cellW,
            h: cellH,
            cx: (x + cellW / 2) / vw,
            cy: (y + cellH / 2) / vh
          });
        }
      }
    }

    // Dải Trên
    pushRegionGrid('top', outerPadX, outerPadY, usableW, topH, tier.topCols, tier.topRows);
    // Dải Dưới
    pushRegionGrid('bottom', outerPadX, outerPadY + topH + gap + centerH + gap, usableW, topH, tier.topCols, tier.topRows);
    // Cánh Trái (giữa logo)
    pushRegionGrid('left', outerPadX, outerPadY + topH + gap, sideW, centerH, tier.sideCols, tier.sideRows);
    // Cánh Phải (giữa logo)
    pushRegionGrid('right', outerPadX + sideW + gap + centerW + gap, outerPadY + topH + gap, sideW, centerH, tier.sideCols, tier.sideRows);

    // Các điểm neo ưu tiên (4 góc -> 2 cánh -> giữa trên/dưới)
    const anchorTargets = [
      { x: 0.04, y: 0.04 }, // 1. Góc trên-trái
      { x: 0.96, y: 0.96 }, // 2. Góc dưới-phải
      { x: 0.96, y: 0.04 }, // 3. Góc trên-phải
      { x: 0.04, y: 0.96 }, // 4. Góc dưới-trái
      { x: 0.06, y: 0.50 }, // 5. Giữa cánh trái
      { x: 0.94, y: 0.50 }, // 6. Giữa cánh phải
      { x: 0.50, y: 0.06 }, // 7. Giữa trên
      { x: 0.50, y: 0.94 }  // 8. Giữa dưới
    ];

    const remaining = rawSlots.slice();
    const ordered = [];

    // Bước 1: Ghép 8 điểm neo ưu tiên trước (giúp vị trí góc luôn ổn định khi chuyển bậc)
    for (let a = 0; a < anchorTargets.length && remaining.length > 0; a++) {
      const target = anchorTargets[a];
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const dx = remaining[i].cx - target.x;
        const dy = remaining[i].cy - target.y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      ordered.push(remaining.splice(bestIdx, 1)[0]);
    }

    // Bước 2: Farthest-Point Sampling cho tất cả các ô còn lại
    // Mỗi lời chúc mới sẽ xuất hiện ở khoảng trống xa nhất so với các thẻ đã có
    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestScore = -1;
      const lastSlot = ordered[ordered.length - 1];

      for (let i = 0; i < remaining.length; i++) {
        const cand = remaining[i];
        let minDistSq = Infinity;
        for (let j = 0; j < ordered.length; j++) {
          const dx = cand.cx - ordered[j].cx;
          const dy = cand.cy - ordered[j].cy;
          const dSq = dx * dx + dy * dy;
          if (dSq < minDistSq) minDistSq = dSq;
        }
        // Ưu tiên nhẹ việc luân phiên phía đối diện so với thẻ vừa xuất hiện
        const distFromLast = Math.hypot(cand.cx - lastSlot.cx, cand.cy - lastSlot.cy);
        const score = Math.sqrt(minDistSq) + distFromLast * 0.12;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      ordered.push(remaining.splice(bestIdx, 1)[0]);
    }

    return ordered;
  }

  /**
   * Tính cỡ chữ tối ưu dựa trên kích thước ô thẻ, độ dài nội dung và cài đặt của BTC
   * Đảm bảo chữ luôn đủ lớn để đọc từ xa nhưng không bao giờ bị cắt chữ.
   */
  function computeCardTypography(wish, slotW, slotH, tier, vw) {
    const vpFactor = Math.max(0.68, Math.min(1.55, vw / 1600));
    const userScale = Math.max(0.75, Math.min(1.55, Number(currentSettings.fontScale) || 1));

    const msgLen = (wish.message || '').length;
    let lenFactor = 1.0;
    if (msgLen > 140) lenFactor = 0.78;
    else if (msgLen > 105) lenFactor = 0.85;
    else if (msgLen > 70) lenFactor = 0.93;
    else if (msgLen < 35) lenFactor = 1.12;

    // Ước lượng cỡ chữ vừa vặn theo diện tích ô thực tế
    const usableCardW = Math.max(100, slotW - tier.padX * 2);
    const usableCardH = Math.max(48, slotH - tier.padY * 2 - (tier.compact ? 22 : 34));
    const areaPerChar = (usableCardW * usableCardH) / Math.max(20, msgLen + 8);
    const maxFitFont = Math.sqrt(areaPerChar * 0.96);

    const targetFont = tier.baseFont * vpFactor * userScale * lenFactor;
    const msgFont = Math.max(11.5, Math.min(targetFont, maxFitFont, 40));

    const authorFont = Math.max(10.5, Math.min(msgFont * 0.82, 23));
    const genFont = Math.max(10, Math.min(authorFont * 0.94, 21));
    const lineClamp = Math.max(2, Math.floor(usableCardH / (msgFont * 1.38)));

    return { msgFont, authorFont, genFont, lineClamp };
  }

  function createCardElement(wish) {
    const el = document.createElement('article');
    el.className = 'wish-card';
    el.dataset.id = wish.id;

    const innerEl = document.createElement('div');
    innerEl.className = 'wish-inner';

    const msgEl = document.createElement('p');
    msgEl.className = 'wish-message';

    const footerEl = document.createElement('footer');
    footerEl.className = 'wish-footer';

    const authorEl = document.createElement('span');
    authorEl.className = 'wish-author';

    const genEl = document.createElement('span');
    genEl.className = 'wish-gen';

    footerEl.appendChild(authorEl);
    footerEl.appendChild(genEl);
    innerEl.appendChild(msgEl);
    innerEl.appendChild(footerEl);
    el.appendChild(innerEl);

    return el;
  }

  function updateCardContent(el, wish) {
    const msgEl = el.querySelector('.wish-message');
    const authorEl = el.querySelector('.wish-author');
    const genEl = el.querySelector('.wish-gen');

    msgEl.textContent = wish.message;
    authorEl.textContent = '— ' + wish.name;

    if (wish.gen) {
      genEl.textContent = '(' + wish.gen + ')';
      genEl.hidden = false;
    } else {
      genEl.hidden = true;
    }
  }

  function render() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Chỉ hiển thị các lời chúc đã được duyệt (status !== 'pending' && !== 'hidden')
    const visibleWishes = currentWishes.filter(
      (w) => w && w.status !== 'pending' && w.status !== 'hidden'
    );

    hudCount.textContent = visibleWishes.length + ' lời chúc';

    // Cập nhật tiêu đề & tỉ lệ cụm trung tâm
    const tier = getTierForCount(Math.max(1, visibleWishes.length));
    const logoScale = Math.max(0.7, Math.min(1.3, Number(currentSettings.logoScale) || 1));
    const finalHeroScale = (tier.heroScale * logoScale).toFixed(3);
    centerHero.style.setProperty('--hero-scale', finalHeroScale);

    heroTitleWrap.hidden = currentSettings.showTitle === false;
    if (currentSettings.titleText) {
      heroTitle.textContent = currentSettings.titleText;
    }

    const activeIds = new Set(visibleWishes.map((w) => w.id));

    // Xóa các thẻ đã bị xóa hoặc ẩn từ trang Admin
    for (const [id, el] of cardMap.entries()) {
      if (!activeIds.has(id)) {
        el.style.opacity = '0';
        el.style.transform = 'scale(0.88)';
        setTimeout(() => {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 400);
        cardMap.delete(id);
      }
    }

    if (visibleWishes.length === 0) {
      if (store.hasLoadedOnce) initialLoadDone = true;
      return;
    }

    const slots = generateOrderedSlots(tier, vw, vh);

    // Tạo bản sao danh sách ô được gán cho từng lời chúc
    const assignedSlots = visibleWishes.map((_, idx) => Object.assign({}, slots[idx % slots.length]));

    // Khi đã có từ 13 lời chúc trở lên (nhiều hàng), tự động dàn đều các hàng chưa đầy
    // để lấp kín mọi lỗ trống lẻ (ví dụ khoảng trống ngay phía trên logo PECT)
    if (visibleWishes.length >= 13) {
      const rowGroups = new Map();
      assignedSlots.forEach((slot) => {
        const key = slot.region + ':' + slot.r;
        if (!rowGroups.has(key)) rowGroups.set(key, []);
        rowGroups.get(key).push(slot);
      });

      rowGroups.forEach((rowSlots) => {
        const count = rowSlots.length;
        const maxCols = rowSlots[0].cols;
        if (count > 0 && count < maxCols) {
          rowSlots.sort((a, b) => a.c - b.c);
          const startX = rowSlots[0].regionStartX;
          const regionW = rowSlots[0].regionW;
          const g = rowSlots[0].gap;
          const balancedW = (regionW - g * (count - 1)) / count;
          rowSlots.forEach((s, i) => {
            s.x = startX + i * (balancedW + g);
            s.w = balancedW;
          });
        }
      });
    }

    visibleWishes.forEach((wish, idx) => {
      const slot = assignedSlots[idx];
      let el = cardMap.get(wish.id);
      const isNew = !el;

      if (isNew) {
        el = createCardElement(wish);
        wishesLayer.appendChild(el);
        cardMap.set(wish.id, el);
      }

      updateCardContent(el, wish);

      // Dùng toàn bộ không gian ô để phủ đều màn hình, phần .wish-inner tự co gọn theo độ dài chữ
      const maxCardH = slot.h;
      const maxCardW = slot.w;

      // Độ lệch ngẫu nhiên nhẹ để lời chúc trông tự nhiên giữa bầu trời sao mà không đè lên nhau
      const seed = typeof wish.seed === 'number' ? wish.seed : 0.5;
      const jitterRange = tier.compact ? 3 : 7;
      const jx = (seed - 0.5) * 2 * jitterRange;
      const jy = (((seed * 73.17) % 1) - 0.5) * 2 * jitterRange;

      const left = slot.x + (slot.w - maxCardW) / 2 + jx;
      const top = slot.y + (slot.h - maxCardH) / 2 + jy;

      el.style.left = Math.round(left) + 'px';
      el.style.top = Math.round(top) + 'px';
      el.style.width = Math.round(maxCardW) + 'px';
      el.style.height = Math.round(maxCardH) + 'px';
      el.style.setProperty('--card-pad-x', tier.padX + 'px');
      el.style.setProperty('--card-pad-y', tier.padY + 'px');
      el.style.setProperty('--card-radius', tier.radius + 'px');
      el.classList.toggle('is-compact', tier.compact);

      const typo = computeCardTypography(wish, maxCardW, maxCardH, tier, vw);
      const msgEl = el.querySelector('.wish-message');
      const authorEl = el.querySelector('.wish-author');
      const genEl = el.querySelector('.wish-gen');

      msgEl.style.fontSize = typo.msgFont.toFixed(1) + 'px';
      msgEl.style.webkitLineClamp = String(typo.lineClamp);
      authorEl.style.fontSize = typo.authorFont.toFixed(1) + 'px';
      genEl.style.fontSize = typo.genFont.toFixed(1) + 'px';

      if (isNew) {
        el.classList.add('is-entering');
        // Khi có lời chúc mới gửi trực tiếp (sau lần tải đầu), phát hào quang vàng dịu 4 giây
        if (initialLoadDone) {
          el.classList.add('is-fresh');
          setTimeout(() => {
            el.classList.remove('is-fresh');
          }, 4200);
        } else {
          // Stagger nhẹ lúc mới mở trang để hiệu ứng phủ màn hình êm ái
          el.style.animationDelay = Math.min(idx * 45, 700) + 'ms';
        }
        setTimeout(() => {
          el.classList.remove('is-entering');
          el.style.animationDelay = '';
        }, 1200);
      }
    });

    if (store.hasLoadedOnce) {
      initialLoadDone = true;
    }
  }

  function applyHighlightFromSettings(token) {
    if (!token || token === lastHighlightToken) return;
    lastHighlightToken = token;
    const wishId = token.split(':')[0];
    const el = cardMap.get(wishId);
    if (!el) return;

    el.classList.add('is-highlighted');
    setTimeout(() => {
      el.classList.remove('is-highlighted');
    }, 6500);
  }

  // Đăng ký lắng nghe dữ liệu thời gian thực
  store.onWishes((list) => {
    currentWishes = list;
    render();
  });

  store.onSettings((settings) => {
    currentSettings = settings;
    render();
    applyHighlightFromSettings(settings.highlightId);
  });

  store.onStatus((status) => {
    hudDot.classList.remove('is-local', 'is-error');
    if (status.connectionState === 'error') {
      hudDot.classList.add('is-error');
      hudDot.title = 'Lỗi kết nối Firebase';
    } else if (status.mode === 'local') {
      hudDot.classList.add('is-local');
      hudDot.title = 'Chế độ Demo cục bộ (chưa cấu hình Firebase)';
    } else {
      hudDot.title = 'Đã kết nối Firebase Realtime';
    }
  });

  // Cập nhật bố cục mượt mà khi đổi kích thước màn hình / toàn màn hình
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  });

  // Ẩn/hiện thanh công cụ kỹ thuật khi di chuột
  function showHudBriefly() {
    ledHud.classList.add('is-visible');
    clearTimeout(hudHideTimer);
    if (!hudPinned) {
      hudHideTimer = setTimeout(() => {
        ledHud.classList.remove('is-visible');
      }, 3200);
    }
  }

  window.addEventListener('mousemove', showHudBriefly, { passive: true });
  ledHud.addEventListener('mouseenter', () => {
    clearTimeout(hudHideTimer);
  });
  ledHud.addEventListener('mouseleave', () => {
    if (!hudPinned) {
      hudHideTimer = setTimeout(() => {
        ledHud.classList.remove('is-visible');
      }, 1500);
    }
  });

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  btnFullscreen.addEventListener('click', toggleFullscreen);

  btnFontUp.addEventListener('click', () => {
    const next = Math.min(1.5, Math.round(((currentSettings.fontScale || 1) + 0.08) * 100) / 100);
    store.updateSettings({ fontScale: next });
  });

  btnFontDown.addEventListener('click', () => {
    const next = Math.max(0.75, Math.round(((currentSettings.fontScale || 1) - 0.08) * 100) / 100);
    store.updateSettings({ fontScale: next });
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'f' || e.key === 'F') {
      toggleFullscreen();
    } else if (e.key === 'h' || e.key === 'H') {
      hudPinned = !hudPinned;
      ledHud.classList.toggle('is-visible', hudPinned);
    } else if (e.key === '+' || e.key === '=') {
      btnFontUp.click();
      showHudBriefly();
    } else if (e.key === '-' || e.key === '_') {
      btnFontDown.click();
      showHudBriefly();
    }
  });
})();
