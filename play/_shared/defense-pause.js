// Keep the simulation intact while the modal blocks input to the battlefield.
function setupDefensePause(canvas, isPlaying, setPaused) {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = 'Pause (P)';
  button.setAttribute('aria-label', 'Pause game');
  button.textContent = 'Ⅱ';
  button.style.cssText = 'position:absolute;top:6px;right:6px;z-index:6;background:#102236ee;color:#fff0bb;border:1px solid #ffdf99;border-radius:10px;width:44px;height:44px;font:bold 18px system-ui;cursor:pointer';
  canvas.after(button);
  const modal = document.createElement('dialog');
  modal.style.cssText = 'background:#102236;color:white;border:1px solid #ffdf99;border-radius:18px;text-align:center;padding:24px 36px';
  modal.innerHTML = '<h2 style="margin:0 0 16px">Paused</h2><button type="button" class="btn primary">Resume</button>';
  modal.setAttribute('aria-label', 'Game paused');
  document.body.append(modal);
  function pause() {
    if (!isPlaying() || modal.open) return;
    setPaused(true);
    modal.showModal();
  }
  function resume() {
    if (!modal.open) return;
    modal.close();
    setPaused(false);
    canvas.focus({ preventScroll: true });
  }
  button.onclick = pause;
  modal.querySelector('button').onclick = resume;
  modal.oncancel = e => { e.preventDefault(); resume(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      modal.open ? resume() : pause();
    }
    if (modal.open) e.stopImmediatePropagation();
  }, true);
  return button;
}
