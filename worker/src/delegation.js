export const FREE_MODEL_ID = '@cf/meta/llama-3.1-8b-instruct-fast';
export const FREE_IMAGE_MODEL_ID = '@cf/black-forest-labs/flux-1-schnell';
export const DEFAULT_ENRAI_BASE_URL = 'https://enrai.web.id/v1';
export const DEFAULT_ENRAI_MODEL = 'Chatgpt';

export const EMPLOYEE_ROSTER = {
  alex: { id: 'alex', name: 'Alex', role: 'CEO / Manager', department: 'Management', homeRoomId: 'ceo_office' },
  brian: { id: 'brian', name: 'Brian', role: 'Researcher', department: 'Research', homeRoomId: 'research_room' },
  clara: { id: 'clara', name: 'Clara', role: 'Researcher', department: 'Research', homeRoomId: 'research_room' },
  david: { id: 'david', name: 'David', role: 'Programmer', department: 'Development', homeRoomId: 'dev_room' },
  ethan: { id: 'ethan', name: 'Ethan', role: 'Programmer', department: 'Development', homeRoomId: 'dev_room' },
  fiona: { id: 'fiona', name: 'Fiona', role: 'Writer', department: 'Creative', homeRoomId: 'creative_room' },
  grace: { id: 'grace', name: 'Grace', role: 'Designer', department: 'Creative', homeRoomId: 'creative_room' },
};

let researchToggle = 0;
let devToggle = 0;

function pickEmployeesByKeywords(instruction) {
  const text = instruction.toLowerCase();
  const picks = [];

  if (/\b(riset|research|cari|analisis|banding|data|referensi|studi|cek|ide)\b/.test(text)) {
    researchToggle = (researchToggle + 1) % 2;
    picks.push({
      id: researchToggle === 1 ? 'brian' : 'clara',
      subInstruction: `Lakukan riset & ringkas poin penting untuk: ${instruction}`,
      titlePrefix: 'Riset: ',
    });
  }
  if (/(kode|code|coding|program|bug|api|backend|frontend|fitur|database|worker|web|script|aplikasi|html|js|javascript|canvas|animasi|video|motion|game|shorts|tiktok|reels|kartun|3d|voxel|minecraft|caption|subtitle)/.test(text)) {
    devToggle = (devToggle + 1) % 2;
    picks.push({
      id: devToggle === 1 ? 'david' : 'ethan',
      subInstruction: `Rancang dan tulis kode solusi untuk: ${instruction}`,
      titlePrefix: 'Teknis: ',
    });
  }
  if (/(desain|design|ui|ux|warna|logo|pixel|tampilan|layout|visual|gambar|ilustrasi|poster|banner|ikon|icon|artwork|foto|sketsa|draw|image)/.test(text)) {
    picks.push({
      id: 'grace',
      subInstruction: `Buat konsep desain dan ilustrasi visual untuk: ${instruction}`,
      titlePrefix: 'Desain: ',
    });
  }
  if (/(tulis|artikel|naskah|panduan|dokumen|copy|ringkasan|laporan|email|konten)/.test(text)) {
    picks.push({
      id: 'fiona',
      subInstruction: `Tulis naskah atau panduan yang mudah dipahami untuk: ${instruction}`,
      titlePrefix: 'Penulisan: ',
    });
  }

  if (picks.length === 0) {
    picks.push({
      id: 'alex',
      subInstruction: instruction,
      titlePrefix: '',
    });
  }

  return picks.slice(0, 3);
}

function summarizeTitle(text, prefix = '') {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  const combined = `${prefix}${clean}`;
  return combined.length > 68 ? `${combined.slice(0, 65)}...` : combined;
}

function extractJsonObject(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function normalizeAssignments(rawList, instruction) {
  const seen = new Set();
  const normalized = [];

  for (const item of rawList) {
    const id = typeof item?.assigneeId === 'string' ? item.assigneeId.trim().toLowerCase() : '';
    const assignee = EMPLOYEE_ROSTER[id];
    if (!assignee || seen.has(assignee.id)) continue;
    seen.add(assignee.id);

    normalized.push({
      assigneeId: assignee.id,
      roomId: assignee.homeRoomId,
      taskTitle: summarizeTitle(item.taskTitle || instruction),
      subInstruction: String(item.subInstruction || instruction).slice(0, 600),
      priority: ['Tinggi', 'Sedang', 'Rendah'].includes(item.priority) ? item.priority : 'Sedang',
    });

    if (normalized.length >= 3) break;
  }

  return normalized;
}

/**
 * Menjalankan LLM teks dengan urutan prioritas:
 * 1) Enrai API (bila ENRAI_API_KEY dipasang di Cloudflare Secret)
 * 2) Gemini API Free Tier (bila GEMINI_API_KEY dipasang)
 * 3) Cloudflare Workers AI gratis sebagai cadangan otomatis.
 */
export async function runTextLlm(env, { systemPrompt, userPrompt, maxTokens = 768 }) {
  const enraiKey = typeof env.ENRAI_API_KEY === 'string' ? env.ENRAI_API_KEY.trim() : '';

  if (enraiKey) {
    const baseUrl = String(env.ENRAI_BASE_URL || DEFAULT_ENRAI_BASE_URL)
      .trim()
      .replace(/\/+$/, '');
    const model = String(env.ENRAI_MODEL || DEFAULT_ENRAI_MODEL).trim() || DEFAULT_ENRAI_MODEL;

    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${enraiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          max_tokens: maxTokens,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text =
          typeof data?.choices?.[0]?.message?.content === 'string'
            ? data.choices[0].message.content.trim()
            : '';
        if (text) {
          return { text, executionMode: 'enrai-ai' };
        }
      }
    } catch {
      // Lanjut ke penyedia cadangan bila Enrai rate limit / error
    }
  }

  const geminiKey = typeof env.GEMINI_API_KEY === 'string' ? env.GEMINI_API_KEY.trim() : '';

  if (geminiKey) {
    const models = [env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-flash-lite-latest'].filter(
      Boolean
    );

    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: { maxOutputTokens: maxTokens },
            }),
          }
        );
        if (!res.ok) continue;

        const data = await res.json();
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .map((part) => part?.text || '')
          .join('')
          .trim();

        if (text) {
          return { text, executionMode: 'gemini-ai' };
        }
      } catch {
        // Coba model cadangan atau fallback ke Workers AI
      }
    }
  }

  if (env.AI && env.ENABLE_WORKERS_AI !== 'false') {
    try {
      const response = await env.AI.run(FREE_MODEL_ID, {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: maxTokens,
      });

      const text = typeof response?.response === 'string' ? response.response.trim() : '';
      if (text) {
        return { text, executionMode: 'cloud-ai' };
      }
    } catch {
      // Jatuh ke null bila Workers AI tidak tersedia
    }
  }

  return null;
}

/**
 * Meminta Alex (CEO) memecah instruksi pengguna menjadi 1–3 tugas untuk pegawai yang cocok.
 */
export async function planDelegationsWithCeo(env, instruction) {
  const llm = await runTextLlm(env, {
    systemPrompt:
      'Kamu adalah Alex, CEO Virtual AI Office. Tim kamu: alex (CEO), brian (Researcher), clara (Researcher), david (Programmer), ethan (Programmer), fiona (Writer), grace (Designer). Pecah instruksi pengguna menjadi 1 sampai 3 tugas sesuai keahlian tim. Jika ada permintaan membuat kode, web, animasi, atau video dari kode/JavaScript, tugaskan ke david atau ethan. Jika ada permintaan gambar diam/ilustrasi/logo/poster, tugaskan ke grace. Balas HANYA JSON valid tanpa teks lain: {"ceoNote":"catatan singkat","assignments":[{"assigneeId":"...","taskTitle":"judul singkat bahasa Indonesia","subInstruction":"instruksi spesifik untuk pegawai ini","priority":"Tinggi|Sedang|Rendah"}]}',
    userPrompt: `Instruksi pengguna: ${instruction}`,
    maxTokens: 420,
  });

  if (llm?.text) {
    const parsed = extractJsonObject(llm.text);
    if (parsed) {
      const rawList = Array.isArray(parsed.assignments)
        ? parsed.assignments
        : parsed.assigneeId
          ? [parsed]
          : [];
      const assignments = normalizeAssignments(rawList, instruction);
      if (assignments.length > 0) {
        return {
          ceoNote: String(parsed.ceoNote || 'Alex memecah dan mendelegasikan tugas ke tim.').slice(0, 180),
          assignments,
          executionMode: llm.executionMode,
        };
      }
    }
  }

  const keywordPicks = pickEmployeesByKeywords(instruction);
  const assignments = keywordPicks.map((pick) => {
    const emp = EMPLOYEE_ROSTER[pick.id];
    return {
      assigneeId: emp.id,
      roomId: emp.homeRoomId,
      taskTitle: summarizeTitle(instruction, keywordPicks.length > 1 ? pick.titlePrefix : ''),
      subInstruction: pick.subInstruction,
      priority: 'Sedang',
    };
  });

  const names = assignments.map((a) => EMPLOYEE_ROSTER[a.assigneeId].name).join(', ');
  return {
    ceoNote: `Alex mengarahkan tugas ini ke ${names}.`,
    assignments,
    executionMode: 'worker-local',
  };
}

export async function delegateWithCeo(env, instruction) {
  const plan = await planDelegationsWithCeo(env, instruction);
  const first = plan.assignments[0];
  return {
    ...first,
    ceoNote: plan.ceoNote,
    executionMode: plan.executionMode,
  };
}

export function shouldGenerateImage(employee, task) {
  if (!employee || employee.id !== 'grace') return false;
  const text = `${task?.title || ''} ${task?.instruction || ''}`.toLowerCase();
  return /(gambar|ilustrasi|poster|logo|desain|visual|banner|ikon|icon|pixel|karakter|artwork|foto|gambarin|draw|image|sketsa)/.test(
    text
  );
}

async function generateImageForGrace(env, task) {
  if (!env.AI || env.ENABLE_WORKERS_AI === 'false') {
    return null;
  }

  let visualPrompt = String(task.instruction || task.title || '').trim();
  const promptLlm = await runTextLlm(env, {
    systemPrompt:
      'Convert the user request into one concise, vivid English image generation prompt (max 45 words). Include subject, style, lighting, and colors. Output ONLY the prompt text.',
    userPrompt: `Request: ${visualPrompt}`,
    maxTokens: 120,
  });

  if (promptLlm?.text) {
    visualPrompt = promptLlm.text.replace(/^["']|["']$/g, '').slice(0, 500);
  }

  try {
    const imgResponse = await env.AI.run(FREE_IMAGE_MODEL_ID, {
      prompt: visualPrompt.slice(0, 1000),
      steps: 4,
    });

    if (typeof imgResponse?.image === 'string' && imgResponse.image.length > 0) {
      return {
        base64Data: imgResponse.image,
        mimeType: 'image/jpeg',
        promptUsed: visualPrompt,
      };
    }
  } catch {
    // Abaikan kegagalan gambar agar hasil teks tetap tersimpan rapi
  }

  return null;
}

function isCodeOrVideoTask(employee, task) {
  if (!employee || employee.department !== 'Development') return false;
  const text = `${task?.title || ''} ${task?.instruction || ''}`.toLowerCase();
  return /(kode|code|html|js|javascript|canvas|animasi|video|motion|game|kalkulator|aplikasi|web|demo|intro|grafik|shorts|tiktok|reels|kartun|3d|voxel|minecraft|caption|subtitle)/.test(
    text
  );
}

function isVideoAnimationTask(task) {
  const text = `${task?.title || ''} ${task?.instruction || ''}`.toLowerCase();
  return /(video|animasi|motion|intro|canvas|loop|shorts|tiktok|reels|kartun|3d|minecraft|voxel|caption|subtitle)/.test(
    text
  );
}

function isVerticalShortsTask(task) {
  const text = `${task?.title || ''} ${task?.instruction || ''}`.toLowerCase();
  return /(shorts|tiktok|reels|vertikal|vertical|9:16|cerita pendek|story)/.test(text);
}

/**
 * Menjalankan pekerjaan pegawai pada Queue Consumer.
 * Mendukung Enrai API, Gemini AI, Cloudflare Workers AI, FLUX gambar (Grace), dan kode/animasi JS (Dev).
 */
export async function executeTaskForEmployee(env, task, employee) {
  const codeTask = isCodeOrVideoTask(employee, task);
  const videoAnimTask = codeTask && isVideoAnimationTask(task);
  const verticalShorts = videoAnimTask && isVerticalShortsTask(task);

  const systemPrompt = verticalShorts
    ? `Kamu adalah ${employee.name} (${employee.role}) di Virtual AI Office. Buat video animasi pendek vertikal (format Shorts/Reels/TikTok 9:16) dari HTML5 Canvas + JavaScript yang langsung bisa diputar dan direkam menjadi video. Tulis 1-2 kalimat penjelasan singkat bahasa Indonesia, lalu berikan SATU blok kode lengkap \`\`\`html ... \`\`\` berisi dokumen HTML utuh mandiri (tanpa library/CDN eksternal) dengan <canvas id="stage" width="540" height="960"></canvas>, CSS body gelap & canvas max-width:100%;max-height:100%;object-fit:contain, timeline multi-adegan (2-4 adegan berbasis waktu elapsed di requestAnimationFrame), visual kartun/voxel/pseudo-3D berlapis dengan efek partikel, serta caption/subtitle tebal yang berubah sinkron dengan adegan dan berada di zona aman Shorts (di atas 20% bagian bawah dan di bawah 12% bagian atas).`
    : videoAnimTask
      ? `Kamu adalah ${employee.name} (${employee.role}) di Virtual AI Office. Buat animasi visual dari kode HTML5 Canvas + JavaScript yang langsung bisa diputar dan direkam menjadi video. Tulis 1-2 kalimat penjelasan singkat bahasa Indonesia, lalu berikan SATU blok kode lengkap \`\`\`html ... \`\`\` berisi dokumen HTML utuh (tanpa library/CDN eksternal) dengan <canvas id="stage" width="960" height="540"></canvas>, CSS body gelap & canvas responsif, timeline multi-adegan atau animasi berlapis dengan pencahayaan/partikel/judul animasi yang mulus menggunakan requestAnimationFrame.`
      : codeTask
        ? `Kamu adalah ${employee.name} (${employee.role}) di Virtual AI Office. Tulis 1-2 kalimat penjelasan singkat bahasa Indonesia, lalu berikan SATU blok kode lengkap \`\`\`html ... \`\`\` berisi dokumen HTML+CSS+JS mandiri yang langsung bisa dijalankan di browser (tanpa CDN eksternal).`
        : `Kamu adalah ${employee.name} (${employee.role}, departemen ${employee.department}) di Virtual AI Office. Berikan hasil kerja yang lengkap, ringkas, dan mudah dipahami pemula dalam bahasa Indonesia (maksimal 5 poin atau 2 paragraf singkat). Pastikan setiap kalimat selesai utuh tanpa terpotong.`;

  const llm = await runTextLlm(env, {
    systemPrompt,
    userPrompt: `Tugas: ${task.title}\nDetail instruksi: ${task.instruction}`,
    maxTokens: videoAnimTask ? 2200 : codeTask ? 1600 : 768,
  });

  let resultText = llm?.text || '';
  let executionMode = llm?.executionMode || 'worker-local';
  let generatedImage = null;

  if (shouldGenerateImage(employee, task)) {
    generatedImage = await generateImageForGrace(env, task);
    if (generatedImage && executionMode === 'worker-local') {
      executionMode = 'cloud-ai';
    }
  }

  if (!resultText) {
    resultText = generatedImage
      ? `Grace telah membuat gambar desain untuk tugas "${task.title}" menggunakan FLUX.1-schnell.`
      : `[Mode Worker Lokal — Workers AI cloud aktif setelah deploy] ${employee.name} (${employee.role}) telah menerima dan mencatat tugas "${task.title}" ke database D1 untuk departemen ${employee.department}.`;
  }

  return {
    resultText,
    executionMode,
    generatedImage,
  };
}
