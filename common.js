// Helpers shared by index.html, zadaci.html and upload.html. Depends on config.js.

// Escapes text before it goes into an HTML string. Both pages build markup by
// concatenation, so every untrusted value has to pass through here.
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function fmtDate(ts) {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("sr-RS", { day: "2-digit", month: "short", year: "numeric" });
}

const GITHUB_ICON_SVG =
  '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
  '<path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>' +
  '</svg>';

// Inserts the GitHub profile link as the first item of the page header, so the
// icon markup and the profile URL are defined once instead of per page.
function mountGithubLink() {
  const host = document.querySelector(".head-actions");
  if (!host) return;
  host.insertAdjacentHTML("afterbegin",
    '<a class="icon-link" href="' + SITE.profileUrl + '" target="_blank" rel="noopener"' +
    ' title="Moj GitHub profil" aria-label="Otvori moj GitHub profil">' + GITHUB_ICON_SVG + '</a>');
}

// Fetches a public JSON index (entries.json or kod.json) and returns the
// entries that pass isValid, newest first. A missing file means no entries yet.
async function loadIndex(path, isValid) {
  const res = await fetch(path + "?t=" + Date.now(), { cache: "no-store" });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error("HTTP " + res.status);

  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("neispravan format");

  return data
    .filter(function (e) { return e && isValid(e); })
    .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
}

function loadEntries() {
  return loadIndex("entries.json", function (e) { return e.imagePath && e.title; });
}

// Code entries list their files in `files`. The first version of the upload
// stored one file in fileName/filePath, and entries in that shape still exist.
function codeFiles(e) {
  if (Array.isArray(e.files)) return e.files;
  return e.filePath ? [{ name: e.fileName, path: e.filePath }] : [];
}

// Images attached to a code task (text of the task, program output). Optional:
// older entries have none.
function codeImages(e) {
  return Array.isArray(e.images) ? e.images.filter(function (i) { return i && i.path; }) : [];
}

function loadCode() {
  return loadIndex("kod.json", function (e) { return e.title && codeFiles(e).length > 0; });
}

// Everything index.html shows: image tasks from entries.json plus code tasks
// that have images, as { id, title, subject, note, images: [path], createdAt,
// hasCode }. Each task stays stored where it was uploaded, so deleting it from
// upload.html removes it here too. Tasks 1-23 exist in both files under one
// id: they appear once, with hasCode so the lightbox can link to the code.
async function loadGallery() {
  const both = await Promise.all([loadEntries(), loadCode().catch(function () { return []; })]);
  const code = both[1];
  const codeIds = new Set(code.map(function (e) { return e.id; }));

  const fromImages = both[0].map(function (e) {
    return { id: e.id, title: e.title, subject: e.subject, note: e.note,
      images: [e.imagePath], createdAt: e.createdAt, hasCode: codeIds.has(e.id) };
  });
  const imageIds = new Set(fromImages.map(function (e) { return e.id; }));
  const fromCode = code
    .filter(function (e) { return !imageIds.has(e.id) && codeImages(e).length > 0; })
    .map(function (e) {
      return { id: e.id, title: e.title, subject: e.subject, note: e.note,
        images: codeImages(e).map(function (i) { return i.path; }), createdAt: e.createdAt, hasCode: true };
    });

  return fromImages.concat(fromCode)
    .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
}

// Serbian plural: plural(1, "fajl", "fajla", "fajlova") -> "1 fajl", 3 -> "3 fajla", 5 -> "5 fajlova".
function plural(n, one, few, many) {
  const d = n % 10;
  const dd = n % 100;
  const word = d === 1 && dd !== 11 ? one : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many;
  return n + " " + word;
}
