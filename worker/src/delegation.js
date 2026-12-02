export const FREE_MODEL_ID = '@cf/meta/llama-3.1-8b-instruct-fast';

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

  if (/(riset|research|cari|analisis|banding|data|referensi|studi|cek|ide)/.test(text)) {
    researchToggle = (researchToggle + 1) % 2;
    picks.push({
      id: researchToggle === 1 ? 'brian' : 'clara',
      subInstruction: `Lakukan riset & ringkas poin penting untuk: ${instruction}`,
      titlePrefix: 'Riset: ',
    });
  }
  if (/(kode|coding|program|bug|api|backend|frontend|fitur|database|worker|web|script|aplikasi)/.test(text)) {
    devToggle = (devToggle + 1) % 2;
    picks.push({
      id: devToggle === 1 ? 'david' : 'ethan',
      subInstruction: `Rancang solusi teknis/implementasi untuk: ${instruction}`,
      titlePrefix: 'Teknis: ',
    });
  }
  if (/(desain|design|ui|ux|warna|logo|pixel|tampilan|layout|visual|gambar|mockup)/.test(text)) {
    picks.push({
      id: 'grace',
      subInstruction: `Susun konsep visual/desain untuk: ${instruction}`,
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
 * Meminta Alex (CEO) memecah instruksi pengguna menjadi 1–3 tugas untuk pegawai yang cocok.
 */
export async function planDelegationsWithCeo(env, instruction) {
  if (env.AI && env.ENABLE_WORKERS_AI !== 'false') {
    try {
      const response = await env.AI.run(FREE_MODEL_ID, {
        messages: [
          {
            role: 'system',
            content:
              'Kamu adalah Alex, CEO Virtual AI Office. Tim kamu: alex (CEO), brian (Researcher), clara (Researcher), david (Programmer), ethan (Programmer), fiona (Writer), grace (Designer). Pecah instruksi pengguna menjadi 1 sampai 3 tugas sesuai keahlian tim. Balas HANYA JSON valid tanpa teks lain: {"ceoNote":"catatan singkat","assignments":[{"assigneeId":"...","taskTitle":"judul singkat bahasa Indonesia","subInstruction":"instruksi spesifik untuk pegawai ini","priority":"Tinggi|Sedang|Rendah"}]}',
          },
          {
            role: 'user',
            content: `Instruksi pengguna: ${instruction}`,
          },
        ],
        max_tokens: 420,
      });

      const parsed = extractJsonObject(response?.response);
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
            executionMode: 'cloud-ai',
          };
        }
      }
    } catch {
      // Jatuh ke mode worker-local jika Workers AI belum aktif atau JSON tidak valid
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

/**
 * Menjalankan pekerjaan pegawai pada Queue Consumer.
 * Menggunakan Workers AI di cloud dengan batas token lebih lega agar kalimat selesai utuh.
 */
export async function executeTaskForEmployee(env, task, employee) {
  if (env.AI && env.ENABLE_WORKERS_AI !== 'false') {
    try {
      const response = await env.AI.run(FREE_MODEL_ID, {
        messages: [
          {
            role: 'system',
            content: `Kamu adalah ${employee.name} (${employee.role}, departemen ${employee.department}) di Virtual AI Office. Berikan hasil kerja yang lengkap, ringkas, dan mudah dipahami pemula dalam bahasa Indonesia (maksimal 5 poin atau 2 paragraf singkat). Pastikan setiap kalimat selesai utuh tanpa terpotong.`,
          },
          {
            role: 'user',
            content: `Tugas: ${task.title}\nDetail instruksi: ${task.instruction}`,
          },
        ],
        max_tokens: 768,
      });

      const text = typeof response?.response === 'string' ? response.response.trim() : '';
      if (text) {
        return {
          resultText: text,
          executionMode: 'cloud-ai',
        };
      }
    } catch {
      // Jatuh ke ringkasan worker-local
    }
  }

  return {
    resultText: `[Mode Worker Lokal — Workers AI cloud aktif setelah deploy] ${employee.name} (${employee.role}) telah menerima dan mencatat tugas "${task.title}" ke database D1 untuk departemen ${employee.department}.`,
    executionMode: 'worker-local',
  };
}
