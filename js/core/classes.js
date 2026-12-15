/* =========================================================
   Classes: which children share a class's own material (class
   sheets, homework, Fix my test, checkpoints: `sheet: true`
   topics). Grown-ups → Classes edits data/uploads/classes.json
   (track.php op "classes", upload password); every device reads
   it. A child may be in several classes. A sheet topic belongs to
   `topic.class` (default: the first class, Finn's).
   File: { updated, classes: [{ id, school, name, members: [childId…] }] } — a school groups classes
   (children from other schools join later); a class without one is "Our school". The public file has
   no schools (state/classes.json keeps them, Grown-ups only) and no child names — only ids.
   ========================================================= */

export const DEFAULT_CLASSES = [{ id: "finn-y7", school: "", name: "7P", members: ["finn"] }];   // Finn's form (the school is set in Grown-ups → Classes, server-side)
export const schoolOf = c => (c?.school || "").trim() || "Our school";

let loaded = null;
let current = DEFAULT_CLASSES;

export function loadClasses({ fresh = false } = {}) {
  if (loaded && !fresh) return loaded;
  loaded = fetch("data/uploads/classes.json", { cache: "no-cache" })
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)
    .then(f => {
      current = Array.isArray(f?.classes) && f.classes.length ? f.classes : DEFAULT_CLASSES;
      return current;
    });
  return loaded;
}

export const classes = () => current;
export const classById = id => current.find(c => c.id === id) || current[0];
/* the class a sheet topic belongs to */
export const classOf = topic => classById(topic?.class || current[0]?.id);
export const inClass = (childId, cls) => !!cls && !!childId && (cls.members || []).includes(childId);
export const classesOf = childId => current.filter(c => inClass(childId, c));
