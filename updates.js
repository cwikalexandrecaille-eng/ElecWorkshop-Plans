(() => {
  'use strict';
  if (window.parent !== window && new URLSearchParams(location.search).has('ew-view')) return;
  const current = document.querySelector('meta[name="ew-build"]')?.content;
  if (!/^[a-f0-9]{40}$/.test(current || '')) return;
  const opened = new URL(location.href);
  if (opened.searchParams.get('ew-update') === current) {
    opened.searchParams.delete('ew-update');
    opened.searchParams.delete('ew-update-attempt');
    if (opened.searchParams.get('ew-release') === current) opened.searchParams.delete('ew-release');
    history.replaceState(history.state, '', opened.href);
  }
  const retryDelay = 2000;
  const maxUpdateAttempts = 6;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const isBuild = value => /^[a-f0-9]{40}$/.test(value || '');
  const root = new URL('./', location.href);
  const workSelector = '.ew-editor-backdrop, .ew-symbol-manager, .ew-profile-dialog[open], form[data-ew-update-dirty="true"]';
  const hasWork = () => !!document.querySelector(workSelector);
  let available, screen, action, message, editorNotice, noticeTimer, checking = false, applying = false;
  let presentationFrame = 0;

  document.addEventListener('input', trackForm, true);
  document.addEventListener('change', trackForm, true);
  function trackForm(event) {
    const form = event.target.closest?.('form');
    if (form) form.dataset.ewUpdateDirty = 'true';
  }

  async function request(url, json = true) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(url, { cache: 'no-store', credentials: 'same-origin', signal: controller.signal });
      if (!response.ok) throw Error('Publication indisponible.');
      return json ? await response.json() : await response.text();
    } finally { clearTimeout(timeout); }
  }

  function installStyles() {
    if (document.getElementById('ew-update-styles')) return;
    const style = document.createElement('style');
    style.id = 'ew-update-styles';
    style.textContent = `
      .ew-update-screen:not([open]){display:none}
      .ew-update-screen{position:fixed;inset:0;box-sizing:border-box;margin:0;width:100%;height:100%;max-width:none;max-height:none;overflow:auto;border:0;background:#132941;color:#fff;padding:max(24px,env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left));font:16px/1.5 system-ui,sans-serif}
      .ew-update-screen::backdrop{background:#132941}
      .ew-update-content{min-height:100%;max-width:480px;margin:auto;display:flex;flex-direction:column;justify-content:center;gap:22px}
      .ew-update-brand{display:flex;align-items:center;gap:12px;font-size:17px;font-weight:650}
      .ew-update-brand img{border-radius:8px}
      .ew-update-panel{box-sizing:border-box;background:#fff;color:#132941;padding:clamp(20px,7vw,34px);border-radius:20px}
      .ew-update-panel h1{color:#132941;font-size:clamp(26px,8vw,40px);line-height:1.15;margin:0 0 16px}
      .ew-update-panel p{margin:0 0 18px;color:#425870}
      body .ew-update-panel button.ew-update-action{width:100%;min-height:52px;padding:12px 16px;background:#f4bc6d!important;color:#132941!important;border:1px solid #e8aa58!important;font-size:16px;font-weight:750}
      body .ew-update-panel button:disabled{opacity:.68}
      .ew-update-message:not(:empty){margin:12px 0 0}
      .ew-editor-update-notice[hidden]{display:none}
      .ew-editor-update-notice{position:absolute;z-index:3;top:8px;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);box-sizing:border-box;padding:7px 10px;margin:0;border:1px solid #e8c67d;border-radius:8px;background:#fff3cd;color:#493611;box-shadow:0 2px 6px #0001;text-align:center;pointer-events:none;font:13px/1.3 system-ui,sans-serif}

    `;
    document.head.append(style);
  }

  function buildScreen() {
    installStyles();
    screen = document.createElement('dialog');
    screen.className = 'ew-update-screen';
    screen.setAttribute('aria-labelledby', 'ew-update-title');
    screen.innerHTML = `<div class="ew-update-content">
      <div class="ew-update-brand"><img src="./icon.svg" width="36" height="36" alt="">ElecWorkshop Plans</div>
      <section class="ew-update-panel">
        <h1 id="ew-update-title">Mise à jour obligatoire</h1>
        <p>Installe la dernière version de Plans pour continuer. Tes schémas téléchargés restent disponibles.</p>
        <button class="ew-update-action" type="button" autofocus>Mettre à jour</button>
        <div class="ew-update-message" role="status" aria-live="polite"></div>
      </section>
    </div>`;
    document.body.append(screen);
    action = screen.querySelector('button');
    message = screen.querySelector('[role=status]');
    action.onclick = apply;
    screen.addEventListener('cancel', event => event.preventDefault());
  }

  function remindEditor() {
    const viewport = document.querySelector('.ew-editor-backdrop:has(.ew-editor-toolbar) .ew-editor-viewport');
    if (!available || !navigator.onLine || !viewport) {
      clearTimeout(noticeTimer);
      editorNotice?.remove();
      editorNotice = null;
      return;
    }
    if (document.hidden || editorNotice?.parentElement === viewport) return;
    clearTimeout(noticeTimer);
    editorNotice?.remove();
    installStyles();
    editorNotice = document.createElement('p');
    editorNotice.className = 'ew-editor-update-notice';
    editorNotice.setAttribute('role', 'status');
    viewport.append(editorNotice);
    editorNotice.textContent = 'Mise à jour prête. Pense à enregistrer avant de fermer le schéma.';
    const currentNotice = editorNotice;
    noticeTimer = setTimeout(() => { currentNotice.hidden = true; }, 12000);
  }

  function present() {
    presentationFrame = 0;
    remindEditor();
    if (!available || !navigator.onLine || document.hidden || hasWork()) {
      if (screen?.open) screen.close();
      return;
    }
    if (!screen) buildScreen();
    if (!screen.open) screen.showModal();
  }

  function schedulePresentation() {
    if ((!available && !screen?.open && !editorNotice) || presentationFrame) return;
    presentationFrame = requestAnimationFrame(present);
  }

  async function check() {
    if (checking || applying || !navigator.onLine || document.hidden) return;
    checking = true;
    try {
      const result = await request(new URL('version.json', root));
      if (!isBuild(result.version)) return;
      available = result.version === current ? null : result.version;
      schedulePresentation();
    } catch (_) {
      // A slow connection preserves the current session and offline work.
    } finally { checking = false; }
  }

  async function apply() {
    if (!available || applying || hasWork() || !navigator.onLine) return;
    applying = true;
    action.disabled = true;
    message.textContent = 'Vérification de la mise à jour…';
    let navigating = false;
    try {
      for (let attempt = 0; attempt < maxUpdateAttempts; attempt++) {
        if (hasWork() || !navigator.onLine) return;
        try {
          const result = await request(new URL('version.json', root));
          if (isBuild(result.version) && result.version !== current) {
            const target = new URL(location.href);
            target.searchParams.set('ew-update', result.version);
            // Old workers already bypass their cache for a different build in ew-release.
            target.searchParams.set('ew-release', result.version);
            target.searchParams.set('ew-update-attempt', String(Date.now()));
            const html = await request(target, false);
            const expected = new DOMParser().parseFromString(html, 'text/html').querySelector('meta[name="ew-build"]')?.content;
            if (expected === result.version && !hasWork() && navigator.onLine) {
              message.textContent = 'Ouverture de la nouvelle version…';
              location.replace(target.href);
              navigating = true;
              return;
            }
          }
        } catch (_) {
          // A deployment and its files can become visible at different times.
        }
        if (attempt + 1 < maxUpdateAttempts && navigator.onLine) {
          message.textContent = 'La nouvelle version arrive. L’application va se rouvrir automatiquement.';
          await pause(retryDelay);
        }
      }
      message.textContent = 'La version tarde à arriver. Touche Mettre à jour pour réessayer.';
    } finally {
      if (!navigating) { applying = false; action.disabled = false; }
    }
  }

  const observer = new MutationObserver(schedulePresentation);
  observer.observe(document.body, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['open', 'data-ew-update-dirty'],
  });
  window.EW_UPDATES = { check, apply };
  setInterval(check, 60000);
  window.addEventListener('offline', schedulePresentation);
  window.addEventListener('online', () => { schedulePresentation(); check(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { schedulePresentation(); check(); } });
  window.addEventListener('pageshow', () => { schedulePresentation(); check(); });
  check();
})();
