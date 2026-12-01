// Canvas PNG Exporter for Rekapan Hari Ini (Single card & Full daily poster)

(function () {
  const INK = '#231F20';
  const BG_PAPER = '#FFF9E8';
  const PASTEL_COLORS = {
    sky: '#BAE6FD',
    pink: '#FBCFE8',
    yellow: '#FEF08A',
    mint: '#BBF7D0',
    lavender: '#DDD6FE',
  };

  function loadImg(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gagal memuat foto untuk ekspor.'));
      img.src = src;
    });
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    const words = (text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.length ? lines : [''];
  }

  function drawCoverImage(ctx, img, x, y, w, h) {
    const imgRatio = img.width / img.height;
    const boxRatio = w / h;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;

    if (imgRatio > boxRatio) {
      sw = img.height * boxRatio;
      sx = (img.width - sw) / 2;
    } else {
      sh = img.width / boxRatio;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function drawDotBackground(ctx, width, height) {
    ctx.fillStyle = BG_PAPER;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(35, 31, 32, 0.08)';
    for (let y = 16; y < height; y += 26) {
      for (let x = 16; x < width; x += 26) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  async function drawCardOnCanvas(ctx, entry, x, y, w, angleRad = 0) {
    const img = await loadImg(entry.photoDataUrl);
    const frame = entry.frame || 'comic';
    const photoH = Math.round(w * 0.72);
    const pad = frame === 'film' ? 16 : 14;

    ctx.font = 'bold 21px Nunito, sans-serif';
    const captionLines = wrapLines(ctx, entry.caption || '', w - pad * 2 - 8);
    const captionH = captionLines.length * 26 + 12;
    const cardH = pad + (frame === 'film' ? 18 : 6) + photoH + 12 + captionH + (frame === 'film' ? 16 : 12);

    ctx.save();
    ctx.translate(x + w / 2, y + cardH / 2);
    ctx.rotate(angleRad);
    ctx.translate(-w / 2, -cardH / 2);

    // Shadow
    if (frame !== 'stamp') {
      ctx.fillStyle = frame === 'film' ? '#D97706' : frame === 'doodle' ? '#BBF7D0' : INK;
      roundRectPath(ctx, 5, 5, w, cardH, frame === 'washi' ? 10 : 20);
      ctx.fill();
    }

    // Card background
    let cardBg = '#FFFFFF';
    if (frame === 'washi' || frame === 'stamp') cardBg = '#FFFDF7';
    if (frame === 'film') cardBg = INK;
    if (frame === 'pastel') cardBg = PASTEL_COLORS[entry.pastelColor || 'sky'] || PASTEL_COLORS.sky;

    ctx.fillStyle = cardBg;
    roundRectPath(ctx, 0, 0, w, cardH, frame === 'washi' || frame === 'stamp' ? 8 : 20);
    ctx.fill();

    // Card border
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    if (frame === 'doodle') ctx.setLineDash([8, 6]);
    roundRectPath(ctx, 0, 0, w, cardH, frame === 'washi' || frame === 'stamp' ? 8 : 20);
    ctx.stroke();
    ctx.restore();

    // Film sprockets
    if (frame === 'film') {
      ctx.fillStyle = BG_PAPER;
      for (let hx = 14; hx < w - 14; hx += 20) {
        ctx.beginPath();
        ctx.arc(hx, 11, 4.2, 0, Math.PI * 2);
        ctx.arc(hx, cardH - 11, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Photo frame
    const photoX = pad;
    const photoY = frame === 'film' ? 24 : 16;
    const photoW = w - pad * 2;

    ctx.save();
    roundRectPath(ctx, photoX, photoY, photoW, photoH, frame === 'film' ? 6 : 14);
    ctx.clip();
    drawCoverImage(ctx, img, photoX, photoY, photoW, photoH);
    ctx.restore();

    ctx.strokeStyle = frame === 'film' ? BG_PAPER : INK;
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, photoX, photoY, photoW, photoH, frame === 'film' ? 6 : 14);
    ctx.stroke();

    // Washi tape strips
    if (frame === 'washi') {
      const drawTape = (tx, ty, rot, color) => {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(rot);
        ctx.fillStyle = color;
        ctx.fillRect(-30, -10, 60, 20);
        ctx.strokeStyle = 'rgba(35,31,32,0.5)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-30, -10, 60, 20);
        ctx.restore();
      };
      drawTape(42, 0, -0.22, 'rgba(253, 230, 138, 0.92)');
      drawTape(w - 42, 0, 0.2, 'rgba(186, 230, 253, 0.92)');
    }

    // Sticker
    if (entry.sticker) {
      ctx.font = '34px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(entry.sticker, photoX + photoW - 8, photoY + photoH - 6);
    }

    // Time pill
    const pillText = entry.time || '00:00';
    ctx.font = 'bold 17px Fredoka, Nunito, sans-serif';
    const pillW = ctx.measureText(pillText).width + 22;
    const pillX = frame === 'washi' ? (w - pillW) / 2 : 14;
    const pillY = frame === 'washi' ? 10 : -13;
    ctx.fillStyle =
      frame === 'film'
        ? '#F59E0B'
        : entry.person === 'right'
        ? PASTEL_COLORS.pink
        : PASTEL_COLORS.sky;
    roundRectPath(ctx, pillX, pillY, pillW, 28, 14);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, pillX + pillW / 2, pillY + 14.5);

    // Caption
    const capStartY = photoY + photoH + 14;
    if (frame === 'pastel') {
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      roundRectPath(ctx, photoX, capStartY - 4, photoW, captionH, 10);
      ctx.fill();
    }

    ctx.fillStyle = frame === 'film' ? '#FEF3C7' : INK;
    ctx.font = frame === 'film' ? 'bold 19px monospace' : 'bold 21px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    captionLines.forEach((line, idx) => {
      ctx.fillText(line, photoX + 6, capStartY + idx * 26);
    });

    ctx.restore();
    return cardH;
  }

  function triggerDownload(canvas, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  async function exportSingleCard(entry) {
    const w = 420;
    const padX = 36;
    const padY = 44;
    const tempCanvas = document.createElement('canvas');
    const tctx = tempCanvas.getContext('2d');
    tctx.font = 'bold 21px Nunito, sans-serif';
    const lines = wrapLines(tctx, entry.caption || '', w - 36);
    const estH = Math.round(w * 0.72) + lines.length * 26 + 110;

    const canvas = document.createElement('canvas');
    canvas.width = w + padX * 2;
    canvas.height = estH + padY * 2;
    const ctx = canvas.getContext('2d');
    drawDotBackground(ctx, canvas.width, canvas.height);

    await drawCardOnCanvas(ctx, entry, padX, padY, w, 0);
    const safeTime = (entry.time || 'card').replace(':', '');
    triggerDownload(canvas, `rekapan-${entry.date}-${safeTime}.png`);
  }

  async function exportDailyPoster(entries, settings, dateLabelText) {
    if (!entries.length) {
      throw new Error('Belum ada foto untuk disimpan hari ini.');
    }

    const posterW = 920;
    const colW = 390;
    const gap = 38;
    const leftX = (posterW - (colW * 2 + gap)) / 2;
    const rightX = leftX + colW + gap;

    // Estimate height generously first, then crop to exact used height
    const maxRows = Math.max(
      entries.filter((e) => e.person === 'left').length,
      entries.filter((e) => e.person !== 'left').length,
      Math.ceil(entries.length / 2)
    );
    const estHeight = Math.max(760, 240 + maxRows * 420);

    const canvas = document.createElement('canvas');
    canvas.width = posterW;
    canvas.height = estHeight;
    const ctx = canvas.getContext('2d');
    drawDotBackground(ctx, posterW, estHeight);

    // Header Title
    ctx.fillStyle = INK;
    ctx.font = 'bold 42px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`✨ ${settings.boardTitle || 'REKAPAN HARI INI'} ✨`, posterW / 2, 34);

    ctx.fillStyle = '#5C534E';
    ctx.font = 'bold 20px Nunito, sans-serif';
    ctx.fillText(dateLabelText, posterW / 2, 88);

    let finalBottom = 150;

    if (settings.layoutMode === 'solo') {
      let yLeft = 148;
      let yRight = 148;
      for (let i = 0; i < entries.length; i++) {
        const isLeft = i % 2 === 0;
        const x = isLeft ? leftX : rightX;
        const y = isLeft ? yLeft : yRight;
        const angle = isLeft ? -0.015 : 0.015;
        const h = await drawCardOnCanvas(ctx, entries[i], x, y, colW, angle);
        if (isLeft) yLeft += h + 32;
        else yRight += h + 32;
      }
      finalBottom = Math.max(yLeft, yRight) + 28;
    } else {
      // Draw column badges
      const drawBadge = (cx, text, bg, rot) => {
        ctx.save();
        ctx.translate(cx, 152);
        ctx.rotate(rot);
        ctx.font = 'bold 26px Fredoka, Nunito, sans-serif';
        const bw = Math.max(150, ctx.measureText(text).width + 44);
        ctx.fillStyle = INK;
        roundRectPath(ctx, -bw / 2 + 4, -22 + 4, bw, 46, 14);
        ctx.fill();
        ctx.fillStyle = bg;
        roundRectPath(ctx, -bw / 2, -22, bw, 46, 14);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, 2);
        ctx.restore();
      };

      drawBadge(leftX + colW / 2, `${settings.leftName} ${settings.leftEmoji}`, PASTEL_COLORS.sky, -0.02);
      drawBadge(rightX + colW / 2, `${settings.rightName} ${settings.rightEmoji}`, PASTEL_COLORS.pink, 0.02);

      // Center dashed divider
      ctx.save();
      ctx.strokeStyle = 'rgba(35,31,32,0.28)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(posterW / 2, 140);
      ctx.lineTo(posterW / 2, estHeight - 40);
      ctx.stroke();
      ctx.restore();

      const leftEntries = entries.filter((e) => e.person === 'left');
      const rightEntries = entries.filter((e) => e.person !== 'left');

      let yLeft = 212;
      for (let i = 0; i < leftEntries.length; i++) {
        const angle = i % 2 === 0 ? -0.014 : 0.012;
        const h = await drawCardOnCanvas(ctx, leftEntries[i], leftX, yLeft, colW, angle);
        yLeft += h + 34;
      }

      let yRight = 212;
      for (let i = 0; i < rightEntries.length; i++) {
        const angle = i % 2 === 0 ? 0.014 : -0.012;
        const h = await drawCardOnCanvas(ctx, rightEntries[i], rightX, yRight, colW, angle);
        yRight += h + 34;
      }

      finalBottom = Math.max(yLeft, yRight, 260) + 26;
    }

    // Crop canvas to exact content height
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = posterW;
    finalCanvas.height = Math.min(estHeight, finalBottom + 24);
    const fctx = finalCanvas.getContext('2d');
    fctx.drawImage(canvas, 0, 0);

    // Subtle creator signature on exported poster (bottom-left corner)
    fctx.fillStyle = 'rgba(35, 31, 32, 0.62)';
    fctx.font = '700 15px Fredoka, Nunito, sans-serif';
    fctx.textAlign = 'left';
    fctx.textBaseline = 'bottom';
    fctx.fillText('RajaAp', 24, finalCanvas.height - 10);

    const dateTag = entries[0]?.date || 'hari-ini';
    triggerDownload(finalCanvas, `rekapan-${dateTag}.png`);
  }

  window.RekapanPoster = {
    exportSingleCard,
    exportDailyPoster,
  };
})();
