/* =========================================================
   Teachers (client): the signed-in teacher on this device and
   calls to api/teach.php. A teacher is not a child profile —
   nothing here touches a child's progress, and teachers get
   nothing about children from the server.
   Device key: studyden_teacher = { id, name, token }.
   ========================================================= */

const KEY = "studyden_teacher";

export function teacherSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    return s && typeof s.id === "string" && typeof s.token === "string" ? s : null;
  } catch { return null; }
}

export function setTeacherSession(s) {
  localStorage.setItem(KEY, JSON.stringify({ id: s.id, name: s.name, token: s.token }));
}

export function signOutTeacher() {
  localStorage.removeItem(KEY);
}

/* POST to api/teach.php; throws {message, code}. A signed-out answer clears the session. */
export async function teach(op, payload = {}) {
  let res;
  try {
    res = await fetch("api/teach.php", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, ...payload })
    });
  } catch {
    throw Object.assign(new Error("Can't reach the server — check the internet connection and try again."), { code: "offline" });
  }
  const body = await res.json().catch(() => null);
  if (!body?.ok) {
    const code = body?.error?.code;
    if (code === "signed_out" && payload.token) signOutTeacher();
    throw Object.assign(new Error(body?.error?.message || `The server answered HTTP ${res.status}`), { code });
  }
  return body.data;
}

/* The same, as the signed-in teacher. */
export function teachAs(op, payload = {}) {
  const s = teacherSession();
  if (!s) return Promise.reject(Object.assign(new Error("Please sign in again"), { code: "signed_out" }));
  return teach(op, { teacher: s.id, token: s.token, ...payload });
}

export const PLAN_STATUS = {
  new: ["Sent", "We have it and will look soon"],
  seen: ["Read", "Read — not started yet"],
  preparing: ["Being prepared", "Practice is being made from it"],
  "needs-info": ["Needs a little more", "Please read the reply and change the plan"],
  live: ["Live for pupils", "Pupils can practise it now"],
  declined: ["Not used", "Not added this time — see the reply"]
};
