import { delegateWithCeo, EMPLOYEE_ROSTER, executeTaskForEmployee } from './delegation.js';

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
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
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

    await env.DB.batch([
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'completed', result_text = ?, execution_mode = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).bind(execution.resultText, execution.executionMode, taskId),
      env.DB.prepare(
        `UPDATE employees SET current_status = 'completed', updated_at = datetime('now') WHERE id = ?`
      ).bind(employee.id),
      env.DB.prepare(
        `UPDATE employees SET current_status = 'idle', updated_at = datetime('now') WHERE id = 'alex'`
      ),
    ]);

    await insertActivity(env, {
      employeeId: employee.id,
      roomId: taskRow.room_id,
      message: `${employee.name} menyelesaikan "${taskRow.title}".`,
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
        timestamp: new Date().toISOString(),
      });
    }

    if (request.method === 'GET' && url.pathname === '/api/office') {
      const [empRes, taskRes, logRes] = await env.DB.batch([
        env.DB.prepare('SELECT * FROM employees ORDER BY rowid ASC'),
        env.DB.prepare('SELECT * FROM tasks ORDER BY created_at DESC, rowid DESC LIMIT 40'),
        env.DB.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC, rowid DESC LIMIT 60'),
      ]);

      return jsonResponse(env, {
        mode: 'backend',
        employees: (empRes.results || []).map(mapEmployeeRow),
        tasks: (taskRes.results || []).map(mapTaskRow),
        activityLog: (logRes.results || []).map(mapActivityRow),
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/instructions') {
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

      const delegation = await delegateWithCeo(env, instruction);
      const assignee = EMPLOYEE_ROSTER[delegation.assigneeId] || EMPLOYEE_ROSTER.alex;
      const taskId = `task-${crypto.randomUUID().slice(0, 8)}`;

      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO tasks (
            id, title, instruction, status, assignee_id, room_id, priority,
            delegated_by, result_text, execution_mode, created_at, updated_at
          ) VALUES (?, ?, ?, 'queued', ?, ?, ?, 'alex', NULL, ?, datetime('now'), datetime('now'))`
        ).bind(
          taskId,
          delegation.taskTitle,
          instruction,
          assignee.id,
          delegation.roomId,
          delegation.priority,
          delegation.executionMode
        ),
        env.DB.prepare(
          `UPDATE employees
           SET current_status = 'walking', current_task_id = ?, current_task_title = ?, current_location = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).bind(taskId, delegation.taskTitle, delegation.roomId, assignee.id),
        env.DB.prepare(
          `UPDATE employees SET current_status = 'working', updated_at = datetime('now') WHERE id = 'alex'`
        ),
      ]);

      await insertActivity(env, {
        employeeId: 'alex',
        roomId: 'ceo_office',
        message: `Alex menugaskan "${delegation.taskTitle}" kepada ${assignee.name} (${assignee.role}).`,
        source: delegation.executionMode,
      });

      if (env.TASK_QUEUE) {
        await env.TASK_QUEUE.send({ taskId });
      } else {
        ctx.waitUntil(processTaskById(env, taskId));
      }

      return jsonResponse(
        env,
        {
          ok: true,
          task: {
            id: taskId,
            title: delegation.taskTitle,
            instruction,
            status: 'queued',
            assigneeId: assignee.id,
            roomId: delegation.roomId,
            priority: delegation.priority,
            executionMode: delegation.executionMode,
          },
          delegation,
        },
        201
      );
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
