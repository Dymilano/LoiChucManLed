/**
 * Starfield — Màn sao đen nhấp nháy lung linh cho màn hình LED sân khấu
 * Gồm 3 lớp sao: sao nền nhỏ, sao nhấp nháy rõ nét và sao ánh kim 4 cánh tỏa sáng dịu.
 */
(function (global) {
  'use strict';

  function initStarfield(canvasId, options) {
    const canvas = document.getElementById(canvasId || 'starfield-canvas');
    if (!canvas) return null;

    const opts = Object.assign(
      {
        density: 7200, // Mật độ sao cân đối cho màn LED lớn
        minStars: 130,
        maxStars: 360,
        goldRatio: 0.38
      },
      options || {}
    );

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars = [];
    let rafId = null;

    function createStars() {
      const area = width * height;
      const count = Math.max(
        opts.minStars,
        Math.min(opts.maxStars, Math.round(area / opts.density))
      );

      stars = [];
      for (let i = 0; i < count; i++) {
        const roll = Math.random();
        const kind = roll < 0.14 ? 'sparkle' : roll < 0.56 ? 'twinkle' : 'dust';
        const isGold = Math.random() < opts.goldRatio;

        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          kind: kind,
          isGold: isGold,
          r:
            kind === 'sparkle'
              ? 1.55 + Math.random() * 1.15
              : kind === 'twinkle'
              ? 0.9 + Math.random() * 0.95
              : 0.45 + Math.random() * 0.65,
          minAlpha: kind === 'dust' ? 0.14 : 0.08,
          maxAlpha: kind === 'sparkle' ? 1.0 : kind === 'twinkle' ? 0.92 : 0.55,
          phase: Math.random() * Math.PI * 2,
          speed:
            kind === 'sparkle'
              ? 1.5 + Math.random() * 1.8
              : kind === 'twinkle'
              ? 1.3 + Math.random() * 2.1
              : 0.7 + Math.random() * 1.1,
          flareScale: 5.2 + Math.random() * 4.0
        });
      }
    }

    function resize() {
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      width = global.innerWidth;
      height = global.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createStars();
    }

    function drawFourPointFlare(x, y, armLen, thickness, alpha, isGold) {
      if (alpha < 0.22) return;
      const rayAlpha = (alpha - 0.15) * 0.85;
      const colorCore = isGold
        ? 'rgba(255, 240, 192, ' + rayAlpha.toFixed(3) + ')'
        : 'rgba(255, 255, 255, ' + rayAlpha.toFixed(3) + ')';
      const colorEdge = isGold ? 'rgba(242, 198, 102, 0)' : 'rgba(215, 232, 255, 0)';

      // Tia ngang
      const gx = ctx.createLinearGradient(x - armLen, y, x + armLen, y);
      gx.addColorStop(0, colorEdge);
      gx.addColorStop(0.5, colorCore);
      gx.addColorStop(1, colorEdge);
      ctx.fillStyle = gx;
      ctx.fillRect(x - armLen, y - thickness / 2, armLen * 2, thickness);

      // Tia dọc
      const gy = ctx.createLinearGradient(x, y - armLen, x, y + armLen);
      gy.addColorStop(0, colorEdge);
      gy.addColorStop(0.5, colorCore);
      gy.addColorStop(1, colorEdge);
      ctx.fillStyle = gy;
      ctx.fillRect(x - thickness / 2, y - armLen, thickness, armLen * 2);
    }

    function draw(time) {
      const t = time * 0.001;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        // Đường cong nhấp nháy mượt mà nhưng biên độ rõ (sin^2 để sao lóe sáng rồi dịu xuống tự nhiên)
        const wave = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        const pulse = s.kind === 'dust' ? wave : wave * wave;
        const alpha = s.minAlpha + (s.maxAlpha - s.minAlpha) * pulse;

        if (s.kind === 'sparkle') {
          const haloR = s.r * (3.2 + pulse * 2.4);
          const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, haloR);
          if (s.isGold) {
            grad.addColorStop(0, 'rgba(255, 244, 206, ' + (alpha * 0.95).toFixed(3) + ')');
            grad.addColorStop(0.35, 'rgba(246, 204, 108, ' + (alpha * 0.36).toFixed(3) + ')');
            grad.addColorStop(1, 'rgba(246, 204, 108, 0)');
          } else {
            grad.addColorStop(0, 'rgba(255, 255, 255, ' + (alpha * 0.95).toFixed(3) + ')');
            grad.addColorStop(0.35, 'rgba(218, 234, 255, ' + (alpha * 0.34).toFixed(3) + ')');
            grad.addColorStop(1, 'rgba(218, 234, 255, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
          ctx.fill();

          // Tia sao 4 cánh lấp lánh khi đạt đỉnh sáng
          const armLen = s.r * s.flareScale * (0.45 + 0.65 * pulse);
          drawFourPointFlare(s.x, s.y, armLen, Math.max(0.9, s.r * 0.65), alpha, s.isGold);
        } else if (s.kind === 'twinkle' && pulse > 0.45) {
          const haloR = s.r * 3.0;
          const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, haloR);
          grad.addColorStop(
            0,
            s.isGold
              ? 'rgba(255, 232, 165, ' + (alpha * 0.45).toFixed(3) + ')'
              : 'rgba(240, 246, 255, ' + (alpha * 0.42).toFixed(3) + ')'
          );
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Tâm sao sắc nét
        ctx.fillStyle = s.isGold
          ? 'rgba(255, 236, 178, ' + alpha.toFixed(3) + ')'
          : 'rgba(250, 252, 255, ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (0.8 + 0.3 * pulse), 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = global.requestAnimationFrame(draw);
    }

    resize();
    global.addEventListener('resize', resize);
    rafId = global.requestAnimationFrame(draw);

    return {
      destroy: function () {
        if (rafId) global.cancelAnimationFrame(rafId);
        global.removeEventListener('resize', resize);
      }
    };
  }

  global.initStarfield = initStarfield;
})(window);
