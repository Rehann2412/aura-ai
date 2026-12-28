"""Extract readable text and 3D mesh metadata from uploaded documents (PDF, DOCX, CSV, STL, OBJ)."""

from __future__ import annotations

import base64
import io
import os
import struct
from typing import Any


TEXT_EXTENSIONS = {
    ".txt", ".md", ".markdown", ".json", ".yaml", ".yml", ".toml", ".ini", ".env",
    ".py", ".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".scss", ".sql", ".sh",
    ".bat", ".ps1", ".xml", ".log", ".c", ".cpp", ".h", ".java", ".go", ".rs",
}


def _parse_pdf(raw: bytes) -> str:
    try:
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(raw))
        pages = []
        for idx, page in enumerate(reader.pages[:25], start=1):
            txt = (page.extract_text() or "").strip()
            if txt:
                pages.append(f"[Page {idx}]\n{txt}")
        return "\n\n".join(pages) or "[PDF contained no selectable text]"
    except Exception:
        import pymupdf
        doc = pymupdf.open(stream=raw, filetype="pdf")
        pages = []
        for idx, page in enumerate(doc, start=1):
            if idx > 25:
                break
            txt = (page.get_text() or "").strip()
            if txt:
                pages.append(f"[Page {idx}]\n{txt}")
        return "\n\n".join(pages) or "[PDF contained no selectable text]"


MAX_DOCX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024  # 50 MB zip-bomb cap


def _parse_docx(raw: bytes) -> str:
    import zipfile

    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        total_uncompressed = sum(info.file_size for info in zf.infolist())
        if total_uncompressed > MAX_DOCX_UNCOMPRESSED_BYTES:
            return "[DOCX rejected: uncompressed content exceeds 50 MB safety limit]"

    import docx
    doc = docx.Document(io.BytesIO(raw))
    lines = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
    for table in doc.tables[:10]:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells]
            if any(cells):
                lines.append(" | ".join(cells))
    return "\n".join(lines) or "[DOCX document was empty]"


def _parse_stl(raw: bytes) -> str:
    # Check ASCII vs Binary STL
    is_ascii = raw.lstrip().startswith(b"solid") and b"\n" in raw[:256]
    if is_ascii:
        text = raw.decode("utf-8", errors="ignore")
        verts = []
        for line in text.splitlines():
            s = line.strip()
            if s.startswith("vertex "):
                parts = s.split()
                if len(parts) == 4:
                    verts.append((float(parts[1]), float(parts[2]), float(parts[3])))
        tris = len(verts) // 3
    else:
        if len(raw) < 84:
            return "[Invalid STL mesh file]"
        tris = struct.unpack("<I", raw[80:84])[0]
        verts = []
        offset = 84
        limit = min(tris, (len(raw) - 84) // 50)
        for _ in range(limit):
            # normal (12B) + 3 vertices (36B) + attr (2B)
            floats = struct.unpack("<9f", raw[offset + 12:offset + 48])
            verts.append((floats[0], floats[1], floats[2]))
            verts.append((floats[3], floats[4], floats[5]))
            verts.append((floats[6], floats[7], floats[8]))
            offset += 50

    if not verts:
        return f"[STL Mesh: {tris} triangles, no vertices parsed]"

    xs = [v[0] for v in verts]
    ys = [v[1] for v in verts]
    zs = [v[2] for v in verts]
    dx, dy, dz = max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)
    return (
        f"3D STL Mesh Summary:\n"
        f"- Format: {'ASCII STL' if is_ascii else 'Binary STL'}\n"
        f"- Triangles: {tris}\n"
        f"- Vertices: {len(verts)}\n"
        f"- Bounding Box (mm): {dx:.2f} x {dy:.2f} x {dz:.2f}\n"
        f"- Bounds X:[{min(xs):.2f}, {max(xs):.2f}] Y:[{min(ys):.2f}, {max(ys):.2f}] Z:[{min(zs):.2f}, {max(zs):.2f}]"
    )


def _parse_obj(raw: bytes) -> str:
    text = raw.decode("utf-8", errors="ignore")
    verts = []
    faces = 0
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("v "):
            parts = s.split()
            if len(parts) >= 4:
                verts.append((float(parts[1]), float(parts[2]), float(parts[3])))
        elif s.startswith("f "):
            faces += 1
    if not verts:
        return f"[OBJ Mesh: {faces} faces]"
    xs = [v[0] for v in verts]
    ys = [v[1] for v in verts]
    zs = [v[2] for v in verts]
    return (
        f"3D OBJ Mesh Summary:\n"
        f"- Vertices: {len(verts)}, Faces: {faces}\n"
        f"- Dimensions: {max(xs)-min(xs):.2f} x {max(ys)-min(ys):.2f} x {max(zs)-min(zs):.2f}"
    )


MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024  # 20 MB decoded cap

def extract_attachment_text(att: dict[str, Any], max_chars: int = 12000) -> str:
    """Return clean text for an uploaded file attachment (plain text, PDF, DOCX, CSV, STL, OBJ)."""
    if att.get("text"):
        return str(att["text"])[:max_chars]

    b64 = att.get("data_b64")
    if not b64:
        return ""

    name = str(att.get("name") or "")
    ext = os.path.splitext(name)[1].lower()
    # Guard before decoding base64 to prevent excessive memory allocation
    if len(b64) > (MAX_ATTACHMENT_BYTES * 4 // 3) + 16:
        return f"[Attachment '{name}' rejected: exceeds 20 MB size limit]"
    raw = base64.b64decode(b64)
    if len(raw) > MAX_ATTACHMENT_BYTES:
        return f"[Attachment '{name}' rejected: exceeds 20 MB size limit]"

    try:
        if ext == ".pdf":
            return _parse_pdf(raw)[:max_chars]
        if ext == ".docx":
            return _parse_docx(raw)[:max_chars]
        if ext == ".stl":
            return _parse_stl(raw)[:max_chars]
        if ext == ".obj":
            return _parse_obj(raw)[:max_chars]
        if ext in {".csv", ".tsv"} or ext in TEXT_EXTENSIONS:
            return raw.decode("utf-8", errors="replace")[:max_chars]
        return f"[Binary file '{name}' ({len(raw)} bytes) attached]"
    except Exception as exc:
        return f"[Could not parse '{name}': {exc}]"
