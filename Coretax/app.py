import streamlit as st
import pandas as pd
from datetime import datetime
from coretax_analyzer import analyze_files, build_excel_report, REQUIRED_UPLOADS_NOTE

st.set_page_config(page_title="Smart Coretax Error Analyzer", page_icon="🧾", layout="wide")
st.title("🧾 Smart Coretax Error Analyzer")
st.caption("Analisis Error Coretax: XML → Pegawai → Excel Cell")

with st.sidebar:
    st.header("Pengaturan Analisis")
    st.info("Versi 2 menggunakan lokasi elemen XML, pencocokan identitas pegawai, dan kolom Field Name dari file error. Tidak menggunakan asumsi jumlah baris XML tetap per pegawai.")
    sheets = st.text_input("Prioritas nama sheet", "DATA,Sheet1,BPA1", help="Pisahkan dengan koma.")
    header_row = st.number_input("Baris header Excel", min_value=1, value=3, step=1)
    data_start = st.number_input("Baris pertama data pegawai", min_value=1, value=4, step=1)
    threshold = st.slider("Ambang keyakinan mapping (%)", 30, 100, 75, 5)
    strict = st.checkbox("Tolak XML tidak valid", value=True)

st.subheader("Upload file")
c1, c2, c3 = st.columns(3)
with c1:
    excel = st.file_uploader("📊 Excel BPA1", type=["xlsx"])
with c2:
    xml = st.file_uploader("🧩 XML hasil konversi", type=["xml"])
with c3:
    error = st.file_uploader("⚠️ File Error Coretax", type=["xlsx", "xls", "csv", "txt"])
st.caption(REQUIRED_UPLOADS_NOTE)

if st.button("🚀 Analisis Sekarang", type="primary", use_container_width=True):
    if not all([excel, xml, error]):
        st.error("Silakan upload ketiga file terlebih dahulu.")
        st.stop()
    try:
        with st.spinner("Membaca Excel, XML, dan file error..."):
            result = analyze_files(
                excel_bytes=excel.getvalue(), excel_name=excel.name,
                xml_bytes=xml.getvalue(), error_bytes=error.getvalue(), error_name=error.name,
                preferred_sheets=[x.strip() for x in sheets.split(",") if x.strip()],
                header_row=int(header_row), data_start_row=int(data_start),
                confidence_threshold=int(threshold), strict_xml=bool(strict),
            )
        st.success("Analisis selesai.")
        a, b, c, d = st.columns(4)
        a.metric("Total hasil field", result["total_errors"])
        b.metric("Mapped", result["mapped"])
        c.metric("Perlu verifikasi", result["review"])
        d.metric("Belum terpetakan", result["unmapped"])
        if result["warnings"]:
            with st.expander("Peringatan pembacaan XML", expanded=True):
                for warning in result["warnings"]:
                    st.warning(warning)
        view = result["results"]
        st.subheader("Hasil analisis")
        st.caption("Satu baris error dengan beberapa Field Name akan ditampilkan sebagai beberapa kandidat sel.")
        columns = ["status", "confidence", "line_no", "employee_name", "employee_identifier", "xml_field", "field_names_asli", "cell_excel", "nilai_cell", "keterangan", "catatan_mapping"]
        st.dataframe(view[columns], use_container_width=True, hide_index=True)
        statuses = st.multiselect("Filter status", sorted(view.status.dropna().unique()), default=sorted(view.status.dropna().unique()))
        filtered = view[view.status.isin(statuses)]
        st.dataframe(filtered[columns], use_container_width=True, hide_index=True)
        report = build_excel_report(result)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        st.download_button("📥 Download laporan Excel", report, f"smart_coretax_analysis_{stamp}.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", use_container_width=True)
        st.download_button("📥 Download CSV", view.to_csv(index=False).encode("utf-8-sig"), f"smart_coretax_analysis_{stamp}.csv", "text/csv", use_container_width=True)
        with st.expander("Detail teknis"):
            st.write(f"Sheet Excel: **{result['sheet_name']}**")
            st.write(f"Record XML terdeteksi: **{result['xml_records']}**")
            st.write(f"Baris data Excel: **{result['excel_rows']}**")
            st.write("Pemetaan pegawai baru bisa divalidasi jika file XML berasal dari proses ekspor yang sama dengan Excel dan file error.")
    except Exception as exc:
        st.error(f"Analisis gagal: {exc}")
        with st.expander("Detail error"):
            st.exception(exc)

st.divider()
st.caption("© 2026 Dedy (Dedyxbt) | Smart Coretax Error Analyzer")
