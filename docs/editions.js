(() => {
  const date = document.querySelector('.masthead-date');
  const tabs = [...document.querySelectorAll('.category-nav [role="tab"]')];
  if (!date || !tabs.length) return;

  const requestedTab = new URLSearchParams(location.search).get('tab');
  if (requestedTab !== null && /^\d+$/.test(requestedTab)) tabs[Number(requestedTab)]?.click();

  const button = document.createElement('button');
  button.className = 'edition-entry';
  button.type = 'button';
  button.textContent = /^\/edition-/.test(location.pathname) ? '往期 · 换日期' : '往期';
  button.setAttribute('aria-haspopup', 'dialog');
  date.after(button);

  const dialog = document.createElement('dialog');
  dialog.className = 'edition-dialog';
  dialog.setAttribute('aria-labelledby', 'editions-title');
  dialog.innerHTML = `
    <div class="edition-actions"><h2 id="editions-title">往期回顾</h2><button type="button" data-close aria-label="关闭">×</button></div>
    <label>选择日期 <input type="date" data-date></label>
    <p role="status"></p>
    <div class="edition-actions edition-links">
      <button type="button" data-yesterday>看昨天</button>
      <button type="button" data-open>打开该期</button>
      <a href="./" data-latest>返回最新一期</a>
    </div>`;
  document.body.append(dialog);

  const input = dialog.querySelector('[data-date]');
  const status = dialog.querySelector('[role="status"]');
  const latest = dialog.querySelector('[data-latest]');
  const selected = () => Math.max(0, tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true'));
  const tabQuery = () => '?tab=' + selected();
  let editions;
  const archived = /^\/edition-/.test(location.pathname);
  const publishedDate = date.textContent.trim().replaceAll('.', '-');

  // A Home Screen app can resume a live document without navigating again.
  if (/^\/(?:index\.html)?$/.test(location.pathname)) {
    const update = document.createElement('a');
    update.className = 'edition-entry';
    update.textContent = '有新版 · 查看最新一期';
    update.hidden = true;
    update.setAttribute('aria-label', '有新版，查看最新一期');
    button.after(update);

    let lastCheckAt = 0;
    let checking = false;
    const editionDate = value => {
      const day = value?.trim().replaceAll('.', '-');
      return /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') ? day : '';
    };
    async function checkLatestEdition() {
      if (document.visibilityState !== 'visible' || checking || Date.now() - lastCheckAt < 30000) return;
      const current = editionDate(date.textContent);
      if (!current) return;
      checking = true;
      lastCheckAt = Date.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch('./', {
          cache: 'no-store', signal: controller.signal, headers: {Accept: 'text/html'},
        });
        if (!response.ok) return;
        const next = new DOMParser().parseFromString(await response.text(), 'text/html');
        const latestDay = editionDate(next.querySelector('.masthead-date')?.textContent);
        if (latestDay && latestDay > current) {
          update.href = './' + tabQuery();
          update.hidden = false;
        }
      } catch {
        // Offline or timed out: keep the current edition and retry on a later return.
      } finally {
        clearTimeout(timeout);
        checking = false;
      }
    }
    update.addEventListener('click', () => { update.href = './' + tabQuery(); });
    document.addEventListener('visibilitychange', checkLatestEdition);
    window.addEventListener('pageshow', event => { if (event.persisted) checkLatestEdition(); });
  }

  function yesterday() {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date(Date.now() - 86400000));
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return [values.year, values.month, values.day].join('-');
  }

  async function openEdition(day) {
    if (!day) { status.textContent = '请选择日期。'; return; }
    try {
      if (!editions) {
        const response = await fetch('./editions.json', {cache: 'no-cache'});
        if (!response.ok) throw Error('Catalog unavailable');
        editions = await response.json();
      }
      if (!editions.includes(day)) {
        status.textContent = !archived && day === publishedDate ? '当前已是该期。' : '该日暂无可回顾的版本。';
        return;
      }
      location.href = 'edition-' + day + '.html' + tabQuery();
    } catch {
      status.textContent = '往期目录暂时无法加载，请稍后再试。';
    }
  }

  button.addEventListener('click', () => {
    input.value = archived ? publishedDate : yesterday();
    status.textContent = '';
    latest.href = './' + tabQuery();
    dialog.showModal();
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('[data-yesterday]').addEventListener('click', () => {
    input.value = yesterday();
    openEdition(input.value);
  });
  dialog.querySelector('[data-open]').addEventListener('click', () => openEdition(input.value));
})();
