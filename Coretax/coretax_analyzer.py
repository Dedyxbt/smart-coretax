from __future__ import annotations
from collections import Counter, defaultdict
from io import BytesIO, StringIO
from pathlib import Path
import re
import pandas as pd
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter
from lxml import etree

FIELD_ALIASES = {
    "TIN": ["npwp pemotong", "tin pemotong"],
    "WorkForSecondEmployer": ["pemberi kerja selanjutnya"],
    "TaxPeriodMonthStart": ["masa pajak awal"],
    "TaxPeriodMonthEnd": ["masa pajak akhir"],
    "TaxPeriodYear": ["tahun pajak"],
    "CounterpartOpt": ["wni/wna"],
    "CounterpartPassport": ["no. paspor", "nomor paspor"],
    "CounterpartTin": ["npwp", "nik"],
    "TaxExemptOpt": ["status ptkp"],
    "CounterpartPosition": ["posisi", "jabatan"],
    "TaxObjectCode": ["kode objek pajak"],
    "StatusOfWithholding": ["status bukti potong"],
    "NumberOfMonths": ["jumlah bulan bekerja"],
    "SalaryPensionJhtTht": ["gaji"],
    "GrossUpOpt": ["opsi gross up"],
    "IncomeTaxBenefit": ["tunjangan pph"],
    "OtherBenefit": ["tunjangan lainnya", "lembur"],
    "Honorarium": ["honorarium"],
    "InsurancePaidByEmployer": ["asuransi"],
    "Natura": ["natura"],
    "TantiemBonusThr": ["tantiem", "bonus", "gratifikasi", "thr"],
    "PensionContributionJhtThtFee": ["iuran pensiun", "jht"],
    "Zakat": ["zakat"],
    "PrevWhTaxSlip": ["nomor bukti potong sebelumnya"],
    "TaxCertificate": ["fasilitas pajak"],
    "Article21IncomeTax": ["pph pasal 21", "pph21"],
    "IDPlaceOfBusinessActivity": ["id tku"],
    "WithholdingDate": ["tanggal pemotongan"],
}
LABELS = {k: v[0].replace("npwp", "NPWP").title() for k, v in FIELD_ALIASES.items()}
IDENTITY_TAGS = {"counterparttin", "employeetin", "npwp", "nik", "counterpartname", "employeename", "name"}
TIN_HEADERS = ("npwp", "nik", "nip", "tin", "identitas")
NAME_HEADERS = ("nama pegawai", "nama karyawan", "nama penerima", "nama", "employee name")


def local(tag):
    return str(tag).rsplit("}", 1)[-1].split(":")[-1]


def norm(value):
    return re.sub(r"[^a-z0-9]", "", str(value or "").lower())


def parse_errors(data, filename):
    ext = Path(filename).suffix.lower()
    if ext in (".xlsx", ".xls"):
        df = pd.read_excel(BytesIO(data))
    elif ext == ".csv":
        df = pd.read_csv(StringIO(data.decode("utf-8-sig")), sep=None, engine="python")
    else:
        records = []
        for raw in data.decode("utf-8-sig", errors="replace").splitlines():
            m = re.match(r"\s*(\d+)\s*[|;\t ]\s*(.*)", raw)
            if m:
                records.append({"line": m.group(1), "keterangan": m.group(2)})
        df = pd.DataFrame(records)
    if df.empty:
        raise ValueError("File error kosong atau formatnya tidak dikenali.")
    df.columns = [str(c).strip().lower() for c in df.columns]
    line_col = next((c for c in df.columns if any(x in c for x in ("line", "baris", "row", "no."))), None)
    if line_col is None:
        scores = {c: pd.to_numeric(df[c], errors="coerce").notna().sum() for c in df.columns}
        line_col = max(scores, key=scores.get)
        if scores[line_col] == 0:
            raise ValueError("Kolom Baris Ke / Line tidak ditemukan.")
    msg_col = next((c for c in df.columns if any(x in c for x in ("keterangan", "error", "pesan", "message", "deskripsi"))), None)
    field_col = next((c for c in df.columns if c.replace(" ", "") in ("fieldname", "namafield", "xmlfield")), None)
    out = pd.DataFrame({
        "line": pd.to_numeric(df[line_col], errors="coerce"),
        "keterangan": df[msg_col].fillna("").astype(str) if msg_col else "",
        "field_names": df[field_col].fillna("").astype(str) if field_col else "",
    }).dropna(subset=["line"])
    out["line"] = out["line"].astype(int)
    return out[out.line > 0].reset_index(drop=True)


def read_excel(data, preferred, header_row, data_start):
    wb = load_workbook(BytesIO(data), data_only=True)
    ws = next((wb[n] for n in preferred if n in wb.sheetnames), wb.active)
    headers = {c: str(ws.cell(header_row, c).value).strip()
               for c in range(1, ws.max_column + 1) if ws.cell(header_row, c).value is not None}
    rows = []
    for r in range(data_start, ws.max_row + 1):
        vals = {c: ws.cell(r, c).value for c in headers}
        if any(v is not None and str(v).strip() for v in vals.values()):
            rows.append({"row": r, "values": vals})
    if not rows:
        raise ValueError("Tidak ada baris data pada sheet Excel yang dipilih.")
    return ws, headers, rows


def parse_xml(data, strict):
    parser = etree.XMLParser(recover=not strict, resolve_entities=False, no_network=True)
    root = etree.fromstring(data, parser)
    by_line, parents = defaultdict(list), {}
    for node in root.iter():
        for child in node:
            parents[child] = node
        if node.sourceline:
            by_line[int(node.sourceline)].append(node)
    return root, by_line, parents, list(parser.error_log)


def node_values(node):
    vals = {}
    for child in node.iter():
        if len(child) == 0:
            vals.setdefault(local(child.tag).lower(), (child.text or "").strip())
    return vals


def find_records(root):
    records = []
    for node in root.iter():
        if node is root or len(node) == 0:
            continue
        vals = node_values(node)
        if any(k in vals and vals[k] for k in IDENTITY_TAGS):
            parent = node.getparent()
            if parent is not None and sum(1 for c in parent if c.tag == node.tag) > 1:
                records.append(node)
    # If repeated record wrappers are not obvious, use the deepest identity-bearing containers.
    if not records:
        for node in root.iter():
            if node is not root and len(node) and any(k in node_values(node) for k in IDENTITY_TAGS):
                records.append(node)
    selected = set(records)
    return [n for n in records if not any(d in selected for d in n.iterdescendants())] or records


def record_for(node, records, parents):
    cur = node
    while cur is not None:
        if cur in records:
            return cur
        cur = parents.get(cur)
    return None


def identities(record):
    vals = node_values(record) if record is not None else {}
    tin = next((vals[k] for k in ("counterparttin", "employeetin", "npwp", "nik", "tin") if vals.get(k)), "")
    name = next((vals[k] for k in ("counterpartname", "employeename", "name", "fullname") if vals.get(k)), "")
    return tin, name


def match_row(record, rows, headers):
    tin_xml, name_xml = identities(record)
    if not tin_xml and not name_xml:
        return None, "", "", 0
    matches = []
    for row in rows:
        tin = name = ""
        for col, header in headers.items():
            h, value = header.lower(), row["values"].get(col)
            if value is None:
                continue
            if not tin and any(x in h for x in TIN_HEADERS) and not any(x in h for x in ("pemotong", "perusahaan", "pemberi kerja")):
                tin = str(value).strip()
            if not name and any(x in h for x in NAME_HEADERS):
                name = str(value).strip()
        score = (100 if tin_xml and norm(tin_xml) == norm(tin) else 0) + (60 if name_xml and norm(name_xml) == norm(name) else 0)
        if score:
            matches.append((score, row, tin, name))
    matches.sort(key=lambda x: x[0], reverse=True)
    if not matches or (len(matches) > 1 and matches[0][0] == matches[1][0]):
        return None, name_xml, tin_xml, 0
    score, row, tin, name = matches[0]
    return row, name or name_xml, tin or tin_xml, min(score, 100)


def column_for(field, headers):
    aliases = FIELD_ALIASES.get(field, [])
    scored = []
    for col, header in headers.items():
        h = header.lower()
        if field == "CounterpartTin" and any(x in h for x in ("pemotong", "perusahaan", "pemberi kerja")):
            continue
        score = max((100 - i for i, a in enumerate(aliases) if a in h), default=0)
        if score:
            scored.append((score, col, header))
    scored.sort(reverse=True)
    return scored


def analyze_files(excel_bytes, excel_name, xml_bytes, error_bytes, error_name,
                  preferred_sheets, header_row, data_start_row, confidence_threshold, strict_xml=True):
    ws, headers, excel_rows = read_excel(excel_bytes, preferred_sheets, header_row, data_start_row)
    root, by_line, parents, xml_log = parse_xml(xml_bytes, strict_xml)
    errors = parse_errors(error_bytes, error_name)
    records = find_records(root)
    results = []
    warnings = [f"Parser XML mencatat {len(xml_log)} peringatan/error; periksa struktur file." ] if xml_log else []
    for _, err in errors.iterrows():
        line, message = int(err.line), str(err.keterangan)
        exact = line in by_line
        node = by_line[line][0] if exact else next((by_line[k][0] for k in sorted(by_line, reverse=True) if k <= line), None)
        rec = record_for(node, records, parents) if node is not None else None
        row, emp_name, emp_id, id_score = match_row(rec, excel_rows, headers)
        raw_fields = str(err.field_names or "").strip()
        fields = [x.strip() for x in re.split(r"[,;|]", raw_fields) if x.strip()]
        if not fields:
            fields = [local(node.tag) if node is not None else "Unknown"]
        for field in fields:
            candidates = column_for(field, headers)
            col = candidates[0][1] if candidates else None
            ambiguous = len(candidates) > 1 and candidates[0][0] == candidates[1][0]
            excel_row = cell = value = None
            confidence = 0
            if row is not None and col is not None:
                excel_row = row["row"]
                cell = f"{get_column_letter(col)}{excel_row}"
                value = row["values"].get(col)
                confidence = min(id_score, candidates[0][0])
            if field == "TIN" and "npwp" in str(ws["A1"].value or "").lower():
                excel_row, cell, value, confidence = 1, "C1", ws["C1"].value, 100
            if not exact:
                confidence = min(confidence, 60)
            if ambiguous:
                confidence = min(confidence, 50)
            status = "Mapped" if cell and confidence >= confidence_threshold and exact and not ambiguous else ("Perlu Verifikasi" if cell else "Belum Terpetakan")
            results.append({
                "status": status, "confidence": confidence, "line_no": line,
                "employee_name": emp_name, "employee_identifier": emp_id,
                "xml_field": field, "field_label": LABELS.get(field, field),
                "cell_excel": cell or "", "nilai_cell": "" if value is None else str(value),
                "excel_row": excel_row, "keterangan": message, "field_names_asli": raw_fields,
                "catatan_mapping": ("Baris XML tepat. " if exact else "Baris XML memakai node terdekat sebelumnya. ")
                    + ("Field berasal dari kolom Field Name. " if raw_fields else "")
                    + ("Kolom Excel ambigu." if ambiguous else ("Identitas pegawai tidak cocok/tidak ditemukan." if row is None else "")),
            })
    df = pd.DataFrame(results)
    counts = Counter(df.status.tolist())
    return {"results": df, "errors_original": errors, "total_errors": len(df),
            "mapped": counts.get("Mapped", 0), "review": counts.get("Perlu Verifikasi", 0),
            "unmapped": counts.get("Belum Terpetakan", 0), "sheet_name": ws.title,
            "xml_records": len(records), "excel_rows": len(excel_rows),
            "warnings": warnings, "excel_name": excel_name}


def build_excel_report(result):
    output = BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        result["results"].to_excel(writer, index=False, sheet_name="Hasil_Analisis")
        result["errors_original"].to_excel(writer, index=False, sheet_name="Error_Original")
        pd.DataFrame([
            ("Total Error", result["total_errors"]), ("Mapped", result["mapped"]),
            ("Perlu Verifikasi", result["review"]), ("Belum Terpetakan", result["unmapped"]),
            ("Record XML", result["xml_records"]), ("Baris Excel", result["excel_rows"]),
            ("Sheet Excel", result["sheet_name"]), ("File Excel", result["excel_name"]),
        ], columns=["Parameter", "Nilai"]).to_excel(writer, index=False, sheet_name="Summary")
        for sh in writer.book.worksheets:
            sh.freeze_panes = "A2"
            sh.auto_filter.ref = sh.dimensions
            for cells in sh.columns:
                width = max((len(str(c.value)) if c.value is not None else 0) for c in cells)
                sh.column_dimensions[get_column_letter(cells[0].column)].width = min(max(width + 2, 12), 55)
    return output.getvalue()


REQUIRED_UPLOADS_NOTE = "Upload Excel BPA1, XML, dan file error dari satu proses yang sama. File sumber tidak diubah."
