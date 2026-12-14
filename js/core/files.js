/* =========================================================
   Photos and PDFs for the server (Word lists, kids' sheet uploads):
   photos are shrunk to JPEG in the browser so everything fits the
   server's post_max_size (reported by the proxy's ping).
   ========================================================= */

export function parseSize(s) {
  const m = String(s || "").trim().match(/^(\d+)\s*([KMG]?)/i);
  if (!m) return 0;
  return Number(m[1]) * ({ "": 1, K: 1024, M: 1024 ** 2, G: 1024 ** 3 }[m[2].toUpperCase()]);
}

/* Photos are shrunk to JPEG; PDFs go as they are. Total base64 must fit the server's limit. */
export async function prepareFiles(files, budget) {
  const pdfs = files.filter(f => f.type === "application/pdf");
  const images = files.filter(f => f.type !== "application/pdf");
  const pdfData = await Promise.all(pdfs.map(async f => ({ media_type: "application/pdf", data: await toBase64(f), name: f.name })));
  const pdfSize = pdfData.reduce((s, f) => s + f.data.length, 0);
  if (pdfSize > budget) throw new Error("That PDF is too large for the server — take photos of the pages instead.");

  for (const [maxSide, quality] of [[2000, 0.85], [1600, 0.75], [1200, 0.7]]) {
    const imgData = [];
    for (const f of images) imgData.push({ media_type: "image/jpeg", data: await shrink(f, maxSide, quality), name: f.name });
    const total = pdfSize + imgData.reduce((s, f) => s + f.data.length, 0);
    if (total <= budget) return [...pdfData, ...imgData];
  }
  throw new Error("Those pages are too large together — try fewer at a time.");
}

export function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = () => reject(new Error(`Couldn't read ${blob.name || "a file"}`));
    r.readAsDataURL(blob);
  });
}

export async function shrink(file, maxSide, quality) {
  const img = await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => { URL.revokeObjectURL(url); resolve(i); };
    i.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} isn't a photo this browser can open — try JPEG or PDF.`)); };
    i.src = url;
  });
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality).split(",")[1];
}
