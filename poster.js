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
    const pad = frame === 'film' ? 16 : frame === 'notebook' ? 28 : frame === 'ticket' ? 18 : 14;
    const topExtra =
      frame === 'browser'
        ? 36
        : frame === 'ticket' || frame === 'digicam'
        ? 22
        : frame === 'film'
        ? 18
        : 6;

    ctx.font = 'bold 21px Nunito, sans-serif';
    const captionLines = wrapLines(ctx, entry.caption || '', w - pad - 22);
    const captionH = captionLines.length * 26 + 12;
    const bottomExtra =
      frame === 'film'
        ? 16
        : frame === 'polaroid' || frame === 'gingham' || frame === 'bear'
        ? 28
        : 12;
    const cardH = pad + topExtra + photoH + 12 + captionH + bottomExtra;
    const cornerRadius = ['washi', 'stamp', 'polaroid', 'browser', 'notebook', 'gingham', 'bear'].includes(frame)
      ? 10
      : 20;

    ctx.save();
    ctx.translate(x + w / 2, y + cardH / 2);
    ctx.rotate(angleRad);
    ctx.translate(-w / 2, -cardH / 2);

    // Shadow
    if (frame !== 'stamp') {
      ctx.fillStyle =
        frame === 'film'
          ? '#D97706'
          : frame === 'doodle'
          ? '#BBF7D0'
          : frame === 'browser'
          ? '#BAE6FD'
          : INK;
      roundRectPath(ctx, 5, 5, w, cardH, cornerRadius);
      ctx.fill();
    }

    // Card background
    let cardBg = '#FFFFFF';
    if (frame === 'washi' || frame === 'stamp') cardBg = '#FFFDF7';
    if (frame === 'film') cardBg = INK;
    if (frame === 'pastel') cardBg = PASTEL_COLORS[entry.pastelColor || 'sky'] || PASTEL_COLORS.sky;
    if (frame === 'ticket') cardBg = '#FDA4AF';
    if (frame === 'browser' || frame === 'bear') cardBg = '#FEF9C3';
    if (frame === 'tv') cardBg = '#FDE047';
    if (frame === 'digicam') cardBg = '#FEF08A';

    ctx.fillStyle = cardBg;
    roundRectPath(ctx, 0, 0, w, cardH, cornerRadius);
    ctx.fill();

    // Gingham pink checkered background
    if (frame === 'gingham') {
      ctx.save();
      roundRectPath(ctx, 0, 0, w, cardH, cornerRadius);
      ctx.clip();
      ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
      for (let gx = 0; gx < w; gx += 20) {
        ctx.fillRect(gx, 0, 10, cardH);
      }
      for (let gy = 0; gy < cardH; gy += 20) {
        ctx.fillRect(0, gy, w, 10);
      }
      ctx.restore();
    }

    // Digicam polka dots
    if (frame === 'digicam') {
      ctx.save();
      roundRectPath(ctx, 0, 0, w, cardH, cornerRadius);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (let gy = 10; gy < cardH; gy += 16) {
        for (let gx = 10; gx < w; gx += 16) {
          ctx.beginPath();
          ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Notebook grid & binder holes
    if (frame === 'notebook') {
      ctx.save();
      roundRectPath(ctx, 0, 0, w, cardH, cornerRadius);
      ctx.clip();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 1;
      for (let gx = 16; gx < w; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, cardH);
        ctx.stroke();
      }
      for (let gy = 16; gy < cardH; gy += 16) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(24, cardH);
      ctx.stroke();
      ctx.fillStyle = INK;
      for (let hy = 22; hy < cardH - 14; hy += 28) {
        ctx.beginPath();
        ctx.arc(12, hy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Ticket dashed inner border
    if (frame === 'ticket') {
      ctx.save();
      ctx.strokeStyle = 'rgba(35,31,32,0.55)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      roundRectPath(ctx, 8, 7, w - 16, cardH - 14, 10);
      ctx.stroke();
      ctx.restore();
    }

    // Browser title bar
    if (frame === 'browser') {
      ctx.save();
      roundRectPath(ctx, 0, 0, w, cardH, cornerRadius);
      ctx.clip();
      ctx.fillStyle = '#E9D5FF';
      ctx.fillRect(0, 0, w, 34);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 34);
      ctx.lineTo(w, 34);
      ctx.stroke();

      const dots = ['#FDA4AF', '#FDE047', '#86EFAC'];
      dots.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(16 + i * 16, 17, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.fillStyle = INK;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('OUR DAY.exe', w - 14, 17);
      ctx.restore();
    }

    // Card outer border
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    if (frame === 'doodle') ctx.setLineDash([8, 6]);
    roundRectPath(ctx, 0, 0, w, cardH, cornerRadius);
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
    const photoY =
      frame === 'film'
        ? 24
        : frame === 'browser'
        ? 44
        : frame === 'ticket' || frame === 'digicam'
        ? 30
        : frame === 'polaroid'
        ? 20
        : 16;
    const rightSideReserve = frame === 'tv' || frame === 'digicam' ? 48 : frame === 'notebook' ? 14 : pad;
    const photoW = w - pad - rightSideReserve;

    ctx.save();
    roundRectPath(
      ctx,
      photoX,
      photoY,
      photoW,
      photoH,
      ['film', 'polaroid', 'browser', 'notebook', 'gingham', 'bear', 'digicam'].includes(frame) ? 6 : 14
    );
    ctx.clip();
    drawCoverImage(ctx, img, photoX, photoY, photoW, photoH);
    ctx.restore();

    ctx.strokeStyle = frame === 'film' ? BG_PAPER : INK;
    ctx.lineWidth = 2.5;
    roundRectPath(
      ctx,
      photoX,
      photoY,
      photoW,
      photoH,
      ['film', 'polaroid', 'browser', 'notebook', 'gingham', 'bear', 'digicam'].includes(frame) ? 6 : 14
    );
    ctx.stroke();

    // TV knobs & Digicam D-pad on the right side
    if (frame === 'tv') {
      const panelX = photoX + photoW + 10;
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      roundRectPath(ctx, panelX, photoY, 32, photoH, 8);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      [photoY + 34, photoY + 76].forEach((ky) => {
        ctx.fillStyle = '#57534E';
        ctx.beginPath();
        ctx.arc(panelX + 16, ky, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    } else if (frame === 'digicam') {
      ctx.fillStyle = INK;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('REC ●', photoX, 18);
      ctx.beginPath();
      ctx.arc(w - 28, 18, 7, 0, Math.PI * 2);
      ctx.fill();

      const wheelX = photoX + photoW + 24;
      const wheelY = photoY + photoH / 2;
      ctx.fillStyle = '#E7E5E4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wheelX, wheelY, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(wheelX, wheelY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Washi / Polaroid tape strips
    if (frame === 'washi' || frame === 'polaroid') {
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
      if (frame === 'polaroid') {
        drawTape(w * 0.42, 0, -0.18, 'rgba(251, 207, 232, 0.94)');
        drawTape(w - 42, 2, 0.34, 'rgba(254, 215, 170, 0.94)');
      } else {
        drawTape(42, 0, -0.22, 'rgba(253, 230, 138, 0.92)');
        drawTape(w - 42, 0, 0.2, 'rgba(186, 230, 253, 0.92)');
      }
    }

    // Ticket top label
    if (frame === 'ticket') {
      ctx.fillStyle = INK;
      ctx.font = 'bold 12px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♥ ADMIT ONE • LOVE ♥', w / 2, 18);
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
    const pillX =
      frame === 'washi'
        ? (w - pillW) / 2
        : frame === 'browser'
        ? w - pillW - 14
        : frame === 'notebook'
        ? 26
        : 14;
    const pillY = frame === 'washi' ? 10 : frame === 'browser' ? 38 : -13;
    ctx.fillStyle =
      frame === 'film'
        ? '#F59E0B'
        : entry.person === 'right'
        ? PASTEL_COLORS.pink
        : entry.person === 'third'
        ? PASTEL_COLORS.mint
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
    if (['pastel', 'ticket', 'gingham', 'tv', 'digicam'].includes(frame)) {
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      roundRectPath(ctx, photoX, capStartY - 4, w - pad - (frame === 'notebook' ? 14 : pad), captionH, 10);
      ctx.fill();
    }

    ctx.fillStyle = frame === 'film' ? '#FEF3C7' : INK;
    ctx.font = frame === 'film' ? 'bold 19px monospace' : 'bold 21px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    captionLines.forEach((line, idx) => {
      ctx.fillText(line, photoX + 6, capStartY + idx * 26);
    });

    if (frame === 'polaroid') {
      ctx.font = '18px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillText('💗✨', photoX + 4, cardH - 26);
      ctx.textAlign = 'right';
      ctx.fillText('⭐💖', w - pad - 4, cardH - 26);
    } else if (frame === 'gingham') {
      ctx.font = '20px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillText('🦋', photoX + 4, cardH - 28);
      ctx.textAlign = 'right';
      ctx.fillText('🌷', w - pad - 4, cardH - 28);
    } else if (frame === 'bear') {
      ctx.font = '20px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillText('🐻', photoX + 4, cardH - 28);
      ctx.textAlign = 'right';
      ctx.fillText('❤️⭐', w - pad - 4, cardH - 28);
    }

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

    const isThree = settings.layoutMode === 'three';
    const posterW = isThree ? 1240 : 920;
    const colW = isThree ? 360 : 390;
    const gap = isThree ? 34 : 38;
    const leftX = isThree ? (posterW - (colW * 3 + gap * 2)) / 2 : (posterW - (colW * 2 + gap)) / 2;
    const midX = leftX + colW + gap;
    const rightX = isThree ? midX + colW + gap : leftX + colW + gap;

    // Estimate height generously first, then crop to exact used height
    const maxRows = Math.max(
      entries.filter((e) => e.person === 'left').length,
      entries.filter((e) => e.person === 'right').length,
      entries.filter((e) => e.person === 'third').length,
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

      const drawVerticalDivider = (dx) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(35,31,32,0.28)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(dx, 140);
        ctx.lineTo(dx, estHeight - 40);
        ctx.stroke();
        ctx.restore();
      };

      const renderColumn = async (colEntries, colX, startAngleSign) => {
        let cy = 212;
        for (let i = 0; i < colEntries.length; i++) {
          const angle = (i % 2 === 0 ? 1 : -1) * startAngleSign * 0.013;
          const h = await drawCardOnCanvas(ctx, colEntries[i], colX, cy, colW, angle);
          cy += h + 34;
        }
        return cy;
      };

      if (isThree) {
        drawBadge(leftX + colW / 2, `${settings.leftName} ${settings.leftEmoji}`, PASTEL_COLORS.sky, -0.02);
        drawBadge(
          midX + colW / 2,
          `${settings.rightName} ${settings.rightEmoji}`,
          PASTEL_COLORS.pink,
          0.015
        );
        drawBadge(
          rightX + colW / 2,
          `${settings.thirdName || 'TEMAN'} ${settings.thirdEmoji || '🧑'}`,
          PASTEL_COLORS.mint,
          -0.015
        );

        drawVerticalDivider(leftX + colW + gap / 2);
        drawVerticalDivider(midX + colW + gap / 2);

        const y1 = await renderColumn(entries.filter((e) => e.person === 'left'), leftX, -1);
        const y2 = await renderColumn(entries.filter((e) => e.person === 'right'), midX, 1);
        const y3 = await renderColumn(entries.filter((e) => e.person === 'third'), rightX, -1);
        finalBottom = Math.max(y1, y2, y3, 260) + 26;
      } else {
        drawBadge(leftX + colW / 2, `${settings.leftName} ${settings.leftEmoji}`, PASTEL_COLORS.sky, -0.02);
        drawBadge(rightX + colW / 2, `${settings.rightName} ${settings.rightEmoji}`, PASTEL_COLORS.pink, 0.02);

        drawVerticalDivider(posterW / 2);

        const yLeft = await renderColumn(entries.filter((e) => e.person === 'left'), leftX, -1);
        const yRight = await renderColumn(entries.filter((e) => e.person !== 'left'), rightX, 1);
        finalBottom = Math.max(yLeft, yRight, 260) + 26;
      }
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
