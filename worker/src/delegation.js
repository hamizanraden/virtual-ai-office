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

function pickEmployeeByKeywords(instruction) {
  const text = instruction.toLowerCase();

  if (/(riset|research|cari|analisis|banding|data|referensi|studi|cek)/.test(text)) {
    researchToggle = (researchToggle + 1) % 2;
    return researchToggle === 1 ? 'brian' : 'clara';
  }
  if (/(kode|coding|program|bug|api|backend|frontend|fitur|database|worker|web|script)/.test(text)) {
    devToggle = (devToggle + 1) % 2;
    return devToggle === 1 ? 'david' : 'ethan';
  }
  if (/(desain|design|ui|ux|warna|logo|pixel|tampilan|layout|visual|gambar)/.test(text)) {
    return 'grace';
  }
  if (/(tulis|artikel|naskah|panduan|dokumen|copy|ringkasan|laporan|email)/.test(text)) {
    return 'fiona';
  }
  return 'alex';
}

function summarizeTitle(instruction) {
  const clean = instruction.trim().replace(/\s+/g, ' ');
  return clean.length > 58 ? `${clean.slice(0, 55)}...` : clean;
}

function extractJsonObject(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const start = rawText.indexOf('{');
  const end = rawText.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(rawText.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Meminta Alex (CEO) memilih pegawai yang paling cocok untuk instruksi pengguna.
 * Memakai Workers AI (model gratis ringan) saat tersedia di cloud, dengan fallback lokal yang jujur.
 */
export async function delegateWithCeo(env, instruction) {
  if (env.AI && env.ENABLE_WORKERS_AI !== 'false') {
    try {
      const response = await env.AI.run(FREE_MODEL_ID, {
        messages: [
          {
            role: 'system',
            content:
              'Kamu adalah Alex, CEO Virtual AI Office. Pilih SATU assigneeId dari daftar: alex, brian, clara, david, ethan, fiona, grace. Balas HANYA JSON valid: {"assigneeId":"...","taskTitle":"judul singkat bahasa Indonesia","priority":"Tinggi|Sedang|Rendah","ceoNote":"catatan singkat"}',
          },
          {
            role: 'user',
            content: `Instruksi pengguna: ${instruction}`,
          },
        ],
        max_tokens: 180,
      });

      const parsed = extractJsonObject(response?.response);
      if (parsed && EMPLOYEE_ROSTER[parsed.assigneeId]) {
        const assignee = EMPLOYEE_ROSTER[parsed.assigneeId];
        return {
          assigneeId: assignee.id,
          roomId: assignee.homeRoomId,
          taskTitle: String(parsed.taskTitle || summarizeTitle(instruction)).slice(0, 80),
          priority: ['Tinggi', 'Sedang', 'Rendah'].includes(parsed.priority)
            ? parsed.priority
            : 'Sedang',
          ceoNote: String(parsed.ceoNote || `Didelegasikan ke ${assignee.name}`).slice(0, 140),
          executionMode: 'cloud-ai',
        };
      }
    } catch {
      // Jatuh ke mode worker-local jika Workers AI belum aktif/offline
    }
  }

  const assigneeId = pickEmployeeByKeywords(instruction);
  const assignee = EMPLOYEE_ROSTER[assigneeId];
  return {
    assigneeId: assignee.id,
    roomId: assignee.homeRoomId,
    taskTitle: summarizeTitle(instruction),
    priority: 'Sedang',
    ceoNote: `Alex mengarahkan tugas ini ke ${assignee.name} (${assignee.role}).`,
    executionMode: 'worker-local',
  };
}

/**
 * Menjalankan pekerjaan pegawai pada Queue Consumer.
 * Menggunakan Workers AI di cloud jika tersedia, atau ringkasan Mode Worker Lokal.
 */
export async function executeTaskForEmployee(env, task, employee) {
  if (env.AI && env.ENABLE_WORKERS_AI !== 'false') {
    try {
      const response = await env.AI.run(FREE_MODEL_ID, {
        messages: [
          {
            role: 'system',
            content: `Kamu adalah ${employee.name} (${employee.role}, departemen ${employee.department}) di Virtual AI Office. Berikan hasil kerja yang ringkas, jelas, dan mudah dipahami pemula dalam bahasa Indonesia (maksimal 5 poin atau 1 paragraf singkat).`,
          },
          {
            role: 'user',
            content: `Tugas: ${task.title}\nInstruksi asli: ${task.instruction}`,
          },
        ],
        max_tokens: 320,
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
    resultText: `[Mode Worker Lokal — Workers AI cloud aktif setelah deploy Tahap 4B] ${employee.name} (${employee.role}) telah menerima dan mencatat tugas "${task.title}" ke database D1 untuk departemen ${employee.department}.`,
    executionMode: 'worker-local',
  };
}
