/**
 * Mendeteksi rasio aspek kanvas dari kode HTML/JS yang dihasilkan pegawai AI.
 * Mengembalikan '9:16', '1:1', atau '16:9'.
 */
export function detectCanvasAspect(html) {
  if (!html || typeof html !== 'string') return '16:9';

  let width = 0;
  let height = 0;

  const canvasTagMatch = html.match(/<canvas\b[^>]*>/i);
  if (canvasTagMatch) {
    const tag = canvasTagMatch[0];
    const wMatch = tag.match(/\bwidth\s*=\s*["']?(\d+)/i);
    const hMatch = tag.match(/\bheight\s*=\s*["']?(\d+)/i);
    if (wMatch) width = Number(wMatch[1]);
    if (hMatch) height = Number(hMatch[1]);
  }

  if (!width || !height) {
    const jsW = html.match(/\.width\s*=\s*(\d+)/i);
    const jsH = html.match(/\.height\s*=\s*(\d+)/i);
    if (jsW) width = Number(jsW[1]);
    if (jsH) height = Number(jsH[1]);
  }

  if (width > 0 && height > 0) {
    if (height > width * 1.1) return '9:16';
    if (Math.abs(width - height) <= Math.max(width, height) * 0.1) return '1:1';
  }

  return '16:9';
}

/**
 * Mengekstrak kode HTML/JS yang bisa dijalankan langsung dari hasil kerja pegawai AI.
 * Mendukung blok ```html ... ```, ```js / ```javascript ... ```, atau dokumen <!doctype html>.
 */
export function extractRunnableHtml(resultText) {
  if (!resultText || typeof resultText !== 'string') return null;

  const htmlMatch = resultText.match(/```html\s*([\s\S]*?)```/i);
  if (htmlMatch && htmlMatch[1].trim()) {
    return htmlMatch[1].trim();
  }

  const jsMatch = resultText.match(/```(?:javascript|js)\s*([\s\S]*?)```/i);
  if (jsMatch && jsMatch[1].trim()) {
    const safeJs = jsMatch[1].trim().replace(/<\/script>/gi, '<\\/script>');
    return [
      '<!doctype html>',
      '<html lang="id">',
      '<head><meta charset="UTF-8"><style>',
      'html,body{margin:0;padding:0;width:100%;height:100%;background:#0b0f17;display:flex;align-items:center;justify-content:center;overflow:hidden;}',
      'canvas{max-width:100%;max-height:100%;object-fit:contain;display:block;}',
      '</style></head>',
      '<body>',
      '<canvas id="stage" width="960" height="540"></canvas>',
      '<script>',
      'const canvas = document.getElementById("stage");',
      'const ctx = canvas.getContext("2d");',
      safeJs,
      '<\/script>',
      '</body>',
      '</html>',
    ].join('\n');
  }

  const rawDoctypeMatch = resultText.match(/<!doctype html[\s\S]*<\/html>/i);
  if (rawDoctypeMatch && rawDoctypeMatch[0].trim()) {
    return rawDoctypeMatch[0].trim();
  }

  return null;
}

/**
 * Menyisipkan jembatan perekaman kanvas (MediaRecorder -> Blob .webm) ke dalam srcdoc iframe sandbox.
 */
export function buildSandboxedSrcdoc(rawHtml) {
  const bridgeScript = `
<script>
(function () {
  let activeRecorder = null;
  let activeTimer = null;

  function stopActiveRecording() {
    if (activeTimer) {
      clearTimeout(activeTimer);
      activeTimer = null;
    }
    if (activeRecorder && activeRecorder.state !== 'inactive') {
      activeRecorder.stop();
    }
  }

  window.addEventListener('message', function (event) {
    if (!event.data) return;

    if (event.data.type === 'STOP_RECORD') {
      stopActiveRecording();
      return;
    }

    if (event.data.type !== 'START_RECORD') return;
    const durationMs = Number(event.data.durationMs) || 8000;
    const fps = Number(event.data.fps) || 30;
    const canvas = document.querySelector('canvas');

    if (!canvas || typeof canvas.captureStream !== 'function') {
      window.parent.postMessage({
        type: 'RECORD_ERROR',
        message: 'Kode ini belum memakai elemen <canvas> yang bisa direkam menjadi video.'
      }, '*');
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      window.parent.postMessage({
        type: 'RECORD_ERROR',
        message: 'Browser ini belum mendukung perekaman video MediaRecorder.'
      }, '*');
      return;
    }

    stopActiveRecording();

    try {
      const stream = canvas.captureStream(fps);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4000000 });
      } catch {
        try {
          recorder = new MediaRecorder(stream, { mimeType });
        } catch {
          recorder = new MediaRecorder(stream);
        }
      }

      activeRecorder = recorder;
      const chunks = [];

      recorder.ondataavailable = function (e) {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = function () {
        if (activeTimer) {
          clearTimeout(activeTimer);
          activeTimer = null;
        }
        activeRecorder = null;
        const blob = new Blob(chunks, { type: 'video/webm' });
        window.parent.postMessage({ type: 'RECORD_DONE', blob: blob }, '*');
      };

      recorder.onerror = function () {
        if (activeTimer) {
          clearTimeout(activeTimer);
          activeTimer = null;
        }
        activeRecorder = null;
        window.parent.postMessage({
          type: 'RECORD_ERROR',
          message: 'Terjadi kendala saat merekam animasi kanvas.'
        }, '*');
      };

      recorder.start(250);
      window.parent.postMessage({ type: 'RECORD_STARTED' }, '*');
      activeTimer = setTimeout(function () {
        stopActiveRecording();
      }, durationMs);
    } catch (err) {
      activeRecorder = null;
      window.parent.postMessage({
        type: 'RECORD_ERROR',
        message: err && err.message ? err.message : 'Gagal memulai perekaman kanvas.'
      }, '*');
    }
  });
})();
<\/script>`;

  if (/<\/body>/i.test(rawHtml)) {
    return rawHtml.replace(/<\/body>/i, `${bridgeScript}\n</body>`);
  }
  return `${rawHtml}\n${bridgeScript}`;
}

/**
 * Mengelola modal pratinjau kode aman (sandbox="allow-scripts") & perekam video .webm.
 */
export function initCodePreviewModal() {
  const modal = document.getElementById('code-preview-modal');
  const titleEl = document.getElementById('code-modal-title');
  const stageEl = document.getElementById('code-modal-stage');
  const frame = document.getElementById('code-preview-frame');
  const closeBtn = document.getElementById('code-modal-close-btn');
  const reloadBtn = document.getElementById('code-modal-reload-btn');
  const copyBtn = document.getElementById('code-modal-copy-btn');
  const recordBtn = document.getElementById('code-modal-record-btn');
  const stopBtn = document.getElementById('code-modal-stop-btn');
  const aspectSelect = document.getElementById('code-modal-aspect');
  const durationSelect = document.getElementById('code-modal-duration');
  const fpsSelect = document.getElementById('code-modal-fps');
  const safezoneWrap = document.getElementById('code-modal-safezone-wrap');
  const safezoneCheckbox = document.getElementById('code-modal-safezone');
  const safezoneOverlay = document.getElementById('code-modal-safezone-overlay');
  const statusEl = document.getElementById('code-modal-status');

  let currentTaskId = '';
  let currentHtml = '';
  let recording = false;
  let countdownInterval = null;

  function setStatus(msg, isError = false) {
    statusEl.textContent = msg;
    statusEl.style.color = isError ? '#fca5a5' : '#93c5fd';
  }

  function clearCountdown() {
    if (countdownInterval) {
      window.clearInterval(countdownInterval);
      countdownInterval = null;
    }
  }

  function resetRecordingUi() {
    clearCountdown();
    recording = false;
    recordBtn.disabled = false;
    recordBtn.textContent = 'Rekam & Unduh Video (.webm)';
    if (stopBtn) {
      stopBtn.hidden = true;
      stopBtn.disabled = false;
    }
  }

  function applyAspectUi(aspect) {
    if (stageEl) {
      stageEl.classList.toggle('code-modal__stage--portrait', aspect === '9:16');
      stageEl.classList.toggle('code-modal__stage--square', aspect === '1:1');
    }
    const isPortrait = aspect === '9:16';
    if (safezoneWrap) {
      safezoneWrap.hidden = !isPortrait;
    }
    if (safezoneOverlay) {
      safezoneOverlay.hidden = !(isPortrait && safezoneCheckbox?.checked);
    }
  }

  function close() {
    resetRecordingUi();
    frame.srcdoc = '';
    if (safezoneOverlay) safezoneOverlay.hidden = true;
    modal.hidden = true;
  }

  function open({ taskId, title, html }) {
    currentTaskId = taskId || 'animasi';
    currentHtml = html || '';
    resetRecordingUi();

    const detectedAspect = detectCanvasAspect(currentHtml);
    if (aspectSelect) {
      aspectSelect.value = detectedAspect;
    }
    if (safezoneCheckbox) {
      safezoneCheckbox.checked = detectedAspect === '9:16';
    }
    applyAspectUi(detectedAspect);

    titleEl.textContent = title || 'Pratinjau Kode & Video JS';
    frame.srcdoc = buildSandboxedSrcdoc(currentHtml);
    setStatus(
      detectedAspect === '9:16'
        ? 'Mode Shorts 9:16 terdeteksi. Garis zona aman tidak ikut terekam ke video .webm.'
        : 'Pratinjau aktif di kotak aman (sandbox). Klik Rekam untuk mengunduh video .webm.'
    );
    modal.hidden = false;
  }

  if (aspectSelect) {
    aspectSelect.addEventListener('change', () => {
      const nextAspect = aspectSelect.value;
      if (nextAspect === '9:16' && safezoneCheckbox && !safezoneCheckbox.checked) {
        safezoneCheckbox.checked = true;
      }
      applyAspectUi(nextAspect);
    });
  }

  if (safezoneCheckbox) {
    safezoneCheckbox.addEventListener('change', () => {
      applyAspectUi(aspectSelect ? aspectSelect.value : '16:9');
    });
  }

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) close();
  });

  reloadBtn.addEventListener('click', () => {
    if (!currentHtml || recording) return;
    frame.srcdoc = buildSandboxedSrcdoc(currentHtml);
    setStatus('Animasi dimuat ulang.');
  });

  copyBtn.addEventListener('click', async () => {
    if (!currentHtml || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(currentHtml);
      copyBtn.textContent = 'Tersalin!';
      window.setTimeout(() => {
        copyBtn.textContent = 'Salin Kode';
      }, 1800);
    } catch {
      setStatus('Gagal menyalin kode ke clipboard.', true);
    }
  });

  recordBtn.addEventListener('click', () => {
    if (recording || !frame.contentWindow) return;
    const durationSec = Number(durationSelect.value) || 8;
    const fps = Number(fpsSelect?.value) || 30;
    let elapsed = 0;

    recording = true;
    recordBtn.disabled = true;
    recordBtn.textContent = `Merekam 0/${durationSec} dtk...`;
    if (stopBtn) {
      stopBtn.hidden = false;
      stopBtn.disabled = false;
    }

    setStatus(`Sedang merekam ${fps} FPS (${durationSec} detik) — jangan tutup jendela ini...`);

    clearCountdown();
    countdownInterval = window.setInterval(() => {
      elapsed += 1;
      if (recording && elapsed <= durationSec) {
        recordBtn.textContent = `Merekam ${elapsed}/${durationSec} dtk...`;
      }
    }, 1000);

    frame.contentWindow.postMessage(
      { type: 'START_RECORD', durationMs: durationSec * 1000, fps },
      '*'
    );
  });

  if (stopBtn) {
    stopBtn.addEventListener('click', () => {
      if (!recording || !frame.contentWindow) return;
      stopBtn.disabled = true;
      setStatus('Menghentikan rekaman dan menyiapkan file .webm...');
      frame.contentWindow.postMessage({ type: 'STOP_RECORD' }, '*');
    });
  }

  window.addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow || !event.data) return;

    if (event.data.type === 'RECORD_STARTED') {
      return;
    }

    if (event.data.type === 'RECORD_DONE' && event.data.blob) {
      resetRecordingUi();

      const blobUrl = URL.createObjectURL(event.data.blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `virtual-ai-office-${currentTaskId}.webm`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);

      setStatus('Video .webm berhasil direkam dan diunduh!');
      return;
    }

    if (event.data.type === 'RECORD_ERROR') {
      resetRecordingUi();
      setStatus(event.data.message || 'Gagal merekam video.', true);
    }
  });

  return { open, close };
}
