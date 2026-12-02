import { EMPLOYEE_ROSTER, executeTaskForEmployee, planDelegationsWithCeo } from './delegation.js';

function formatTimeWib(date = new Date()) {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  })
    .format(date)
    .replace(/\./g, ':');
}

function corsHeaders(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Office-Pin',
  };
}

function getRequiredPin(env) {
  return typeof env.OFFICE_ACCESS_PIN === 'string' ? env.OFFICE_ACCESS_PIN.trim() : '';
}

function timingSafeEqualStr(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  const maxLen = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;
  for (let i = 0; i < maxLen; i += 1) {
    const ca = i < strA.length ? strA.charCodeAt(i) : 0;
    const cb = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function isPinValid(request, env) {
  const requiredPin = getRequiredPin(env);
  if (!requiredPin) return true;
  const providedPin = (request.headers.get('X-Office-Pin') || '').trim();
  return timingSafeEqualStr(providedPin, requiredPin);
}

function jsonResponse(env, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(env),
    },
  });
}

function mapEmployeeRow(row) {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    department: row.department,
    homeRoomId: row.home_room_id,
    currentStatus: row.current_status,
    currentTaskId: row.current_task_id,
    currentTaskTitle: row.current_task_title,
    currentLocation: row.current_location,
    supervisorId: row.supervisor_id,
  };
}

function mapTaskRow(row) {
  const hasImage = Boolean(row.has_image);
  return {
    id: row.id,
    title: row.title,
    instruction: row.instruction,
    status: row.status,
    assigneeId: row.assignee_id,
    roomId: row.room_id,
    priority: row.priority,
    delegatedBy: row.delegated_by,
    resultText: row.result_text,
    executionMode: row.execution_mode,
    hasImage,
    imageUrl: hasImage ? `/api/tasks/${encodeURIComponent(row.id)}/image` : null,
    isDemo: false,
  };
}

function mapActivityRow(row) {
  return {
    id: row.id,
    time: row.time,
    employeeId: row.employee_id,
    roomId: row.room_id,
    message: row.message,
    source: row.source,
    isDemo: false,
  };
}

async function insertActivity(env, { employeeId = null, roomId = null, message, source = 'worker-local' }) {
  const id = `act-${crypto.randomUUID().slice(0, 8)}`;
  const time = formatTimeWib();
  await env.DB.prepare(
    `INSERT INTO activity_logs (id, time, employee_id, room_id, message, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`
  )
    .bind(id, time, employeeId, roomId, message, source)
    .run();
}

export async function processTaskById(env, taskId) {
  const taskRow = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
  if (!taskRow) return;

  const empRow = await env.DB.prepare('SELECT * FROM employees WHERE id = ?')
    .bind(taskRow.assignee_id)
    .first();
  const employee = empRow ? mapEmployeeRow(empRow) : EMPLOYEE_ROSTER[taskRow.assignee_id];
  if (!employee) return;

  const workingStatus = employee.department === 'Research' ? 'researching' : 'working';

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE tasks SET status = 'in_progress', updated_at = datetime('now') WHERE id = ?`
    ).bind(taskId),
    env.DB.prepare(
      `UPDATE employees
       SET current_status = ?, current_location = ?, current_task_id = ?, current_task_title = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).bind(workingStatus, taskRow.room_id, taskId, taskRow.title, employee.id),
  ]);

  await insertActivity(env, {
    employeeId: employee.id,
    roomId: taskRow.room_id,
    message: `${employee.name} mulai mengerjakan "${taskRow.title}".`,
    source: taskRow.execution_mode,
  });

  try {
    const execution = await executeTaskForEmployee(env, mapTaskRow(taskRow), employee);

    const completionBatch = [
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'completed', result_text = ?, execution_mode = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).bind(execution.resultText, execution.executionMode, taskId),
      env.DB.prepare(
        `UPDATE employees SET current_status = 'completed', updated_at = datetime('now') WHERE id = ?`
      ).bind(employee.id),
      env.DB.prepare(
        `UPDATE employees SET current_status = 'idle', updated_at = datetime('now') WHERE id = 'alex' AND current_task_id IS NULL`
      ),
    ];

    if (execution.generatedImage?.base64Data) {
      completionBatch.push(
        env.DB.prepare(
          `INSERT OR REPLACE INTO task_images (task_id, mime_type, base64_data, prompt_used, created_at)
           VALUES (?, ?, ?, ?, datetime('now'))`
        ).bind(
          taskId,
          execution.generatedImage.mimeType || 'image/jpeg',
          execution.generatedImage.base64Data,
          execution.generatedImage.promptUsed || null
        )
      );
    }

    await env.DB.batch(completionBatch);

    await insertActivity(env, {
      employeeId: employee.id,
      roomId: taskRow.room_id,
      message: execution.generatedImage
        ? `${employee.name} menyelesaikan "${taskRow.title}" beserta gambar AI.`
        : `${employee.name} menyelesaikan "${taskRow.title}".`,
      source: execution.executionMode,
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Gagal memproses tugas';
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE tasks SET status = 'failed', result_text = ?, updated_at = datetime('now') WHERE id = ?`
      ).bind(errMsg, taskId),
      env.DB.prepare(
        `UPDATE employees SET current_status = 'error', updated_at = datetime('now') WHERE id = ?`
      ).bind(employee.id),
    ]);

    await insertActivity(env, {
      employeeId: employee.id,
      roomId: taskRow.room_id,
      message: `${employee.name} mengalami kendala saat memproses "${taskRow.title}": ${errMsg}`,
      source: 'worker-local',
    });
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/api/health') {
      return jsonResponse(env, {
        ok: true,
        service: 'virtual-ai-office-api',
        hasDb: Boolean(env.DB),
        hasQueue: Boolean(env.TASK_QUEUE),
        hasAi: Boolean(env.AI),
        hasEnraiKey: Boolean(typeof env.ENRAI_API_KEY === 'string' && env.ENRAI_API_KEY.trim()),
        hasGeminiKey: Boolean(typeof env.GEMINI_API_KEY === 'string' && env.GEMINI_API_KEY.trim()),
        pinRequired: Boolean(getRequiredPin(env)),
        timestamp: new Date().toISOString(),
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/auth/verify') {
      const required = Boolean(getRequiredPin(env));
      if (!required) {
        return jsonResponse(env, { ok: true, pinRequired: false });
      }
      if (isPinValid(request, env)) {
        return jsonResponse(env, { ok: true, pinRequired: true });
      }
      return jsonResponse(
        env,
        { ok: false, pinRequired: true, error: 'PIN pemilik salah.' },
        401
      );
    }

    if (request.method === 'GET' && url.pathname === '/api/office') {
      const [empRes, taskRes, logRes] = await env.DB.batch([
        env.DB.prepare('SELECT * FROM employees ORDER BY rowid ASC'),
        env.DB.prepare(
          `SELECT t.*, (ti.task_id IS NOT NULL) AS has_image
           FROM tasks t
           LEFT JOIN task_images ti ON ti.task_id = t.id
           ORDER BY t.created_at DESC, t.rowid DESC
           LIMIT 40`
        ),
        env.DB.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC, rowid DESC LIMIT 60'),
      ]);

      return jsonResponse(env, {
        mode: 'backend',
        pinRequired: Boolean(getRequiredPin(env)),
        employees: (empRes.results || []).map(mapEmployeeRow),
        tasks: (taskRes.results || []).map(mapTaskRow),
        activityLog: (logRes.results || []).map(mapActivityRow),
      });
    }

    const imageMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)\/image$/);
    if (request.method === 'GET' && imageMatch) {
      const taskId = decodeURIComponent(imageMatch[1]);
      const imgRow = await env.DB.prepare(
        'SELECT mime_type, base64_data FROM task_images WHERE task_id = ?'
      )
        .bind(taskId)
        .first();

      if (!imgRow || !imgRow.base64_data) {
        return jsonResponse(env, { ok: false, error: 'Gambar tidak ditemukan.' }, 404);
      }

      const binary = atob(imgRow.base64_data);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': imgRow.mime_type || 'image/jpeg',
          'Cache-Control': 'public, max-age=86400',
          ...corsHeaders(env),
        },
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/instructions') {
      if (!isPinValid(request, env)) {
        return jsonResponse(
          env,
          {
            ok: false,
            authError: true,
            error: 'Akses terkunci. Masukkan PIN pemilik untuk memberi instruksi.',
          },
          401
        );
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(env, { ok: false, error: 'Format JSON tidak valid.' }, 400);
      }

      const instruction = typeof body?.instruction === 'string' ? body.instruction.trim() : '';
      if (!instruction) {
        return jsonResponse(env, { ok: false, error: 'Instruksi tidak boleh kosong.' }, 400);
      }
      if (instruction.length > 600) {
        return jsonResponse(
          env,
          { ok: false, error: 'Instruksi terlalu panjang (maksimal 600 karakter).' },
          400
        );
      }

      await insertActivity(env, {
        employeeId: 'alex',
        roomId: 'ceo_office',
        message: `Alex menerima instruksi baru: "${instruction.slice(0, 90)}"`,
        source: 'worker-local',
      });

      const plan = await planDelegationsWithCeo(env, instruction);
      const createdTasks = [];

      for (const item of plan.assignments) {
        const assignee = EMPLOYEE_ROSTER[item.assigneeId] || EMPLOYEE_ROSTER.alex;
        const taskId = `task-${crypto.randomUUID().slice(0, 8)}`;

        await env.DB.batch([
          env.DB.prepare(
            `INSERT INTO tasks (
              id, title, instruction, status, assignee_id, room_id, priority,
              delegated_by, result_text, execution_mode, created_at, updated_at
            ) VALUES (?, ?, ?, 'queued', ?, ?, ?, 'alex', NULL, ?, datetime('now'), datetime('now'))`
          ).bind(
            taskId,
            item.taskTitle,
            item.subInstruction,
            assignee.id,
            item.roomId,
            item.priority,
            plan.executionMode
          ),
          env.DB.prepare(
            `UPDATE employees
             SET current_status = 'walking', current_task_id = ?, current_task_title = ?, current_location = ?, updated_at = datetime('now')
             WHERE id = ?`
          ).bind(taskId, item.taskTitle, item.roomId, assignee.id),
        ]);

        await insertActivity(env, {
          employeeId: 'alex',
          roomId: 'ceo_office',
          message: `Alex menugaskan "${item.taskTitle}" kepada ${assignee.name} (${assignee.role}).`,
          source: plan.executionMode,
        });

        if (env.TASK_QUEUE) {
          await env.TASK_QUEUE.send({ taskId });
        } else {
          ctx.waitUntil(processTaskById(env, taskId));
        }

        createdTasks.push({
          id: taskId,
          title: item.taskTitle,
          instruction: item.subInstruction,
          status: 'queued',
          assigneeId: assignee.id,
          roomId: item.roomId,
          priority: item.priority,
          executionMode: plan.executionMode,
        });
      }

      const alexHasTask = createdTasks.some((t) => t.assigneeId === 'alex');
      if (!alexHasTask) {
        await env.DB.prepare(
          `UPDATE employees SET current_status = 'working', current_task_id = NULL, updated_at = datetime('now') WHERE id = 'alex'`
        ).run();
      }

      return jsonResponse(
        env,
        {
          ok: true,
          tasks: createdTasks,
          task: createdTasks[0],
          delegation: plan,
        },
        201
      );
    }

    const retryMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)\/retry$/);
    if (request.method === 'POST' && retryMatch) {
      if (!isPinValid(request, env)) {
        return jsonResponse(
          env,
          {
            ok: false,
            authError: true,
            error: 'Akses terkunci. Masukkan PIN pemilik untuk mengulang tugas.',
          },
          401
        );
      }
      const taskId = decodeURIComponent(retryMatch[1]);
      const taskRow = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
      if (!taskRow) {
        return jsonResponse(env, { ok: false, error: 'Tugas tidak ditemukan.' }, 404);
      }

      const assignee = EMPLOYEE_ROSTER[taskRow.assignee_id] || EMPLOYEE_ROSTER.alex;

      await env.DB.batch([
        env.DB.prepare('DELETE FROM task_images WHERE task_id = ?').bind(taskId),
        env.DB.prepare(
          `UPDATE tasks SET status = 'queued', result_text = NULL, updated_at = datetime('now') WHERE id = ?`
        ).bind(taskId),
        env.DB.prepare(
          `UPDATE employees
           SET current_status = 'walking', current_task_id = ?, current_task_title = ?, current_location = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).bind(taskId, taskRow.title, taskRow.room_id, assignee.id),
      ]);

      await insertActivity(env, {
        employeeId: assignee.id,
        roomId: taskRow.room_id,
        message: `Tugas "${taskRow.title}" diulang untuk ${assignee.name}.`,
        source: 'worker-local',
      });

      if (env.TASK_QUEUE) {
        await env.TASK_QUEUE.send({ taskId });
      } else {
        ctx.waitUntil(processTaskById(env, taskId));
      }

      return jsonResponse(env, { ok: true, taskId });
    }

    const empMatch = url.pathname.match(/^\/api\/employees\/([^/]+)$/);
    if (request.method === 'PATCH' && empMatch) {
      if (!isPinValid(request, env)) {
        return jsonResponse(
          env,
          {
            ok: false,
            authError: true,
            error: 'Akses terkunci. Masukkan PIN pemilik untuk mengubah profil pegawai.',
          },
          401
        );
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(env, { ok: false, error: 'Format JSON tidak valid.' }, 400);
      }

      const employeeId = decodeURIComponent(empMatch[1]);
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      const role = typeof body?.role === 'string' ? body.role.trim() : '';

      if (!name || name.length > 32) {
        return jsonResponse(
          env,
          { ok: false, error: 'Nama pegawai wajib diisi (maksimal 32 karakter).' },
          400
        );
      }
      if (!role || role.length > 48) {
        return jsonResponse(
          env,
          { ok: false, error: 'Jabatan wajib diisi (maksimal 48 karakter).' },
          400
        );
      }

      const existingEmp = await env.DB.prepare('SELECT id, home_room_id FROM employees WHERE id = ?')
        .bind(employeeId)
        .first();
      if (!existingEmp) {
        return jsonResponse(env, { ok: false, error: 'Pegawai tidak ditemukan.' }, 404);
      }

      await env.DB.prepare(
        `UPDATE employees SET name = ?, role = ?, updated_at = datetime('now') WHERE id = ?`
      )
        .bind(name, role, employeeId)
        .run();

      await insertActivity(env, {
        employeeId,
        roomId: existingEmp.home_room_id,
        message: `Profil pegawai diperbarui menjadi ${name} (${role}).`,
        source: 'worker-local',
      });

      return jsonResponse(env, { ok: true, employee: { id: employeeId, name, role } });
    }

    const taskDeleteMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)$/);
    if (request.method === 'DELETE' && taskDeleteMatch) {
      if (!isPinValid(request, env)) {
        return jsonResponse(
          env,
          {
            ok: false,
            authError: true,
            error: 'Akses terkunci. Masukkan PIN pemilik untuk menghapus tugas.',
          },
          401
        );
      }

      const taskId = decodeURIComponent(taskDeleteMatch[1]);
      const existingTask = await env.DB.prepare('SELECT id FROM tasks WHERE id = ?')
        .bind(taskId)
        .first();
      if (!existingTask) {
        return jsonResponse(env, { ok: false, error: 'Tugas tidak ditemukan.' }, 404);
      }

      await env.DB.batch([
        env.DB.prepare('DELETE FROM task_images WHERE task_id = ?').bind(taskId),
        env.DB.prepare('DELETE FROM tasks WHERE id = ?').bind(taskId),
        env.DB.prepare(
          `UPDATE employees
           SET current_task_id = NULL, current_task_title = NULL, updated_at = datetime('now')
           WHERE current_task_id = ?`
        ).bind(taskId),
      ]);

      return jsonResponse(env, { ok: true, taskId });
    }

    return jsonResponse(env, { ok: false, error: 'Endpoint tidak ditemukan.' }, 404);
  },

  async queue(batch, env) {
    for (const message of batch.messages) {
      const taskId = message.body?.taskId;
      if (taskId) {
        await processTaskById(env, taskId);
      }
      message.ack();
    }
  },
};
