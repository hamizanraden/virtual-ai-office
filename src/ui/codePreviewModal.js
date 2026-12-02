/**
 * Mengekstrak kode HTML/JS yang bisa dijalankan langsung dari hasil kerja pegawai AI.
 * Mendukung blok ```html ... ``` atau ```js / ```javascript ... ```.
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
      'canvas{max-width:100%;max-height:100%;display:block;}',
      '</style></head>',
      '<body>',
      '<canvas id="stage" width="800" height="450"></canvas>',
      '<script>',
      'const canvas = document.getElementById("stage");',
      'const ctx = canvas.getContext("2d");',
      safeJs,
      '<\/script>',
      '</body>',
      '</html>',
    ].join('\n');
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
  window.addEventListener('message', function (event) {
    if (!event.data || event.data.type !== 'START_RECORD') return;
    const durationMs = Number(event.data.durationMs) || 6000;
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

    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks = [];

      recorder.ondataavailable = function (e) {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = function () {
        const blob = new Blob(chunks, { type: 'video/webm' });
        window.parent.postMessage({ type: 'RECORD_DONE', blob: blob }, '*');
      };

      recorder.onerror = function () {
        window.parent.postMessage({
          type: 'RECORD_ERROR',
          message: 'Terjadi kendala saat merekam animasi kanvas.'
        }, '*');
      };

      recorder.start(250);
      setTimeout(function () {
        if (recorder.state !== 'inactive') recorder.stop();
      }, durationMs);
    } catch (err) {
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
  const frame = document.getElementById('code-preview-frame');
  const closeBtn = document.getElementById('code-modal-close-btn');
  const reloadBtn = document.getElementById('code-modal-reload-btn');
  const copyBtn = document.getElementById('code-modal-copy-btn');
  const recordBtn = document.getElementById('code-modal-record-btn');
  const durationSelect = document.getElementById('code-modal-duration');
  const statusEl = document.getElementById('code-modal-status');

  let currentTaskId = '';
  let currentHtml = '';
  let recording = false;

  function setStatus(msg, isError = false) {
    statusEl.textContent = msg;
    statusEl.style.color = isError ? '#fca5a5' : '#93c5fd';
  }

  function close() {
    recording = false;
    recordBtn.disabled = false;
    recordBtn.textContent = 'Rekam & Unduh Video (.webm)';
    frame.srcdoc = '';
    modal.hidden = true;
  }

  function open({ taskId, title, html }) {
    currentTaskId = taskId || 'animasi';
    currentHtml = html || '';
    recording = false;
    recordBtn.disabled = false;
    recordBtn.textContent = 'Rekam & Unduh Video (.webm)';
    titleEl.textContent = title || 'Pratinjau Kode & Video JS';
    frame.srcdoc = buildSandboxedSrcdoc(currentHtml);
    setStatus('Pratinjau aktif di kotak aman (sandbox). Klik Rekam untuk mengunduh video .webm.');
    modal.hidden = false;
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
    const durationSec = Number(durationSelect.value) || 6;
    recording = true;
    recordBtn.disabled = true;
    recordBtn.textContent = `Merekam (${durationSec} dtk)...`;
    setStatus(`Sedang merekam animasi selama ${durationSec} detik — jangan tutup jendela ini...`);
    frame.contentWindow.postMessage(
      { type: 'START_RECORD', durationMs: durationSec * 1000 },
      '*'
    );
  });

  window.addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow || !event.data) return;

    if (event.data.type === 'RECORD_DONE' && event.data.blob) {
      recording = false;
      recordBtn.disabled = false;
      recordBtn.textContent = 'Rekam & Unduh Video (.webm)';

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
      recording = false;
      recordBtn.disabled = false;
      recordBtn.textContent = 'Rekam & Unduh Video (.webm)';
      setStatus(event.data.message || 'Gagal merekam video.', true);
    }
  });

  return { open, close };
}
