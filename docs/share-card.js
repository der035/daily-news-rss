(() => {
  const dialog = document.getElementById('share-card-dialog');
  const preview = dialog.querySelector('.share-card-preview');
  const status = dialog.querySelector('.share-card-status');
  const nativeShare = dialog.querySelector('.share-card-send');
  const download = dialog.querySelector('.share-card-download');
  let activeCard = null;

  function storyData(story) {
    const primary = story.querySelector('.source-mark a');
    const source = primary?.querySelector('.source-wordmark')?.textContent.trim()
      || story.querySelector('.source-links a')?.textContent.trim() || '';
    const panel = story.closest('.category-panel');
    const category = document.getElementById(panel.getAttribute('aria-labelledby')).textContent.trim();
    return {
      number: story.id.slice('story-'.length),
      title: story.querySelector('h2').textContent.trim(),
      summary: story.querySelector('.standard-block p').textContent.trim(),
      context: story.querySelector('.deep-block p').textContent.trim(),
      date: document.querySelector('.masthead-date').textContent.trim(),
      category,
      source,
      photo: story.querySelector('figure img')?.getAttribute('src'),
      credit: story.querySelector('figcaption a')?.textContent.trim(),
      links: [primary, ...story.querySelectorAll('.source-links a')].filter(Boolean),
    };
  }

  function wrappedLines(ctx, text, width) {
    const lines = [];
    let line = '';
    const tokens = text.match(/[\x21-\x7e]+|[^\x00-\x7f]|\s/g) || [];
    for (const token of tokens) {
      const parts = ctx.measureText(token).width > width ? Array.from(token) : [token];
      for (const part of parts) {
        if (line && ctx.measureText(line + part).width > width) {
          lines.push(line.trimEnd());
          line = '';
        }
        if (line || part.trim()) line += part;
      }
    }
    if (line) lines.push(line.trimEnd());
    return lines;
  }

  async function loadPhoto(src) {
    if (!src) return null;
    const url = new URL(src, location.href);
    if (url.origin !== location.origin) return null;
    const photo = new Image();
    let timeout;
    try {
      photo.src = url.href;
      await Promise.race([
        photo.decode(),
        new Promise((_, reject) => { timeout = setTimeout(reject, 4500); }),
      ]);
      return photo.naturalWidth > 0 ? photo : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function makeCard(data) {
    const photo = await loadPhoto(data.photo);
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    const font = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    const left = 68;
    const usable = canvas.width - left * 2;
    const titleFont = '750 56px ' + font;
    const summaryFont = '400 32px ' + font;
    ctx.font = titleFont;
    const titleLines = wrappedLines(ctx, data.title, usable);
    ctx.font = summaryFont;
    const summaryLines = wrappedLines(ctx, data.summary, usable);
    const photoHeight = photo ? Math.min(390, Math.round(usable * photo.naturalHeight / photo.naturalWidth)) : 0;
    canvas.height = 360 + titleLines.length * 69 + summaryLines.length * 51 + (photo ? photoHeight + 52 : 0);

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#eef2fa';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(22, 22, canvas.width - 44, canvas.height - 44, 27);
    ctx.fill();
    ctx.fillStyle = '#234bdb';
    ctx.fillRect(left, 66, 45, 5);
    ctx.fillStyle = '#101827';
    ctx.font = '800 21px ' + font;
    ctx.fillText('THE DAILY', left, 86);
    ctx.font = '800 25px ' + font;
    ctx.fillText('NOISE', left, 109);
    ctx.fillStyle = '#234bdb';
    ctx.beginPath();
    ctx.arc(left + ctx.measureText('NOISE').width + 5, 130, 3.3, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = '#536176';
    ctx.textAlign = 'right';
    ctx.font = '600 22px ' + font;
    ctx.fillText(data.date, canvas.width - left, 88);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#234bdb';
    ctx.font = '700 23px ' + font;
    ctx.fillText(data.category, left, 147);

    let y = 191;
    ctx.font = titleFont;
    ctx.fillStyle = '#101827';
    for (const line of titleLines) {
      ctx.fillText(line, left, y);
      y += 69;
    }
    if (photoHeight) {
      y += 12;
      const scale = Math.min(usable / photo.naturalWidth, photoHeight / photo.naturalHeight);
      const width = photo.naturalWidth * scale;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(left, y, usable, photoHeight, 13);
      ctx.clip();
      ctx.fillStyle = '#f1f4f9';
      ctx.fillRect(left, y, usable, photoHeight);
      ctx.drawImage(photo, left + (usable - width) / 2, y, width, photo.naturalHeight * scale);
      ctx.restore();
      y += photoHeight + 9;
      if (data.credit) {
        ctx.font = '400 17px ' + font;
        ctx.fillStyle = '#536176';
        ctx.fillText('图片来源 · ' + data.credit, left, y, usable);
      }
      y += 31;
    }
    y += 19;
    ctx.font = summaryFont;
    ctx.fillStyle = '#202735';
    for (const line of summaryLines) {
      ctx.fillText(line, left, y);
      y += 51;
    }
    y = canvas.height - 97;
    ctx.fillStyle = '#dce3ed';
    ctx.fillRect(left, y, usable, 1);
    ctx.fillStyle = '#536176';
    ctx.font = '500 19px ' + font;
    ctx.fillText('报道来源 · ' + data.source, left, y + 20, usable * .52);
    ctx.textAlign = 'right';
    ctx.fillText('the-daily-noise.pages.dev', canvas.width - left, y + 20, usable * .46);

    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png');
    });
  }

  function clearCard() {
    if (activeCard?.url) URL.revokeObjectURL(activeCard.url);
    activeCard = null;
    preview.hidden = true;
    preview.removeAttribute('src');
    nativeShare.hidden = true;
    download.hidden = true;
    download.removeAttribute('href');
  }

  document.querySelector('.category-rail').addEventListener('click', async event => {
    const button = event.target.closest('.share-image, .copy-story');
    if (!button) return;
    const data = storyData(button.closest('.story'));
    if (button.classList.contains('copy-story')) {
      const links = data.links.map(a => a.textContent.trim().replace(/^来源\s*/, '') + '：' + a.href);
      const text = [data.title, '', '新闻速览', data.summary, '', '背景与影响', data.context,
        '', ...links, '', 'THE DAILY NOISE · https://the-daily-noise.pages.dev/'].join('\n');
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = '已复制';
      } catch {
        const field = document.createElement('textarea');
        field.value = text;
        field.style.cssText = 'position:fixed;left:-9999px';
        document.body.append(field);
        field.select();
        try {
          button.textContent = document.execCommand('copy') ? '已复制' : '复制失败';
        } catch {
          button.textContent = '复制失败';
        } finally {
          field.remove();
          button.focus({preventScroll: true});
        }
      }
      clearTimeout(button.copyReset);
      button.copyReset = setTimeout(() => { button.textContent = '复制文字'; }, 1800);
      return;
    }
    clearCard();
    const request = {};
    activeCard = request;
    status.textContent = '正在生成分享图片…';
    dialog.showModal();
    try {
      const blob = await makeCard(data);
      if (activeCard !== request || !dialog.open) return;
      const filename = 'Daily-Noise-' + data.date.replaceAll('.', '-') + '-' + data.number + '.png';
      request.file = new File([blob], filename, {type: 'image/png'});
      request.url = URL.createObjectURL(blob);
      preview.src = request.url;
      preview.hidden = false;
      download.href = request.url;
      download.download = filename;
      download.hidden = false;
      nativeShare.hidden = !navigator.canShare?.({files: [request.file]});
      status.textContent = '';
    } catch {
      if (activeCard === request) status.textContent = '图片生成失败，请关闭后重试。';
    }
  });

  nativeShare.addEventListener('click', async () => {
    if (!activeCard?.file) return;
    try {
      await navigator.share({files: [activeCard.file]});
    } catch (error) {
      if (error.name !== 'AbortError') {
        status.textContent = '系统分享暂不可用，可以保存图片后发送。';
      }
    }
  });
  dialog.querySelector('.share-card-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { if (!dialog.open) clearCard(); });
})();
