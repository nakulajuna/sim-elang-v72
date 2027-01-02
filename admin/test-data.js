/* V7.2.2. All write access is rechecked inside restricted database RPCs. */
'use strict';
const testKindsV722={absensi_tendik:"Absensi Tendik",jurnal_tendik:"Jurnal kegiatan Tendik",absensi_guru:"Absensi guru",absensi_siswa:"Absensi siswa",piket_siswa:"Piket siswa (zonasi / kelas)",jurnal:"Jurnal pembelajaran",pelanggaran:"Pelanggaran manual",prestasi:"Prestasi",supervisi:"Supervisi"};
const testLabelsV722={...testKindsV722,pelanggaran_otomatis:"Pelanggaran otomatis terkait"};
let testStatusV722=null,testPreviewV722=null,testSeqV722=0,testPendingV722=false;
function testNoticeV722(t,error=false){const el=$("test-message");el.textContent=t||"";el.hidden=!t;el.classList.toggle("error",error);}
function clearPreviewV722(){testPreviewV722=null;$("test-preview-result").hidden=true;$("test-delete").disabled=true;$("test-groups").replaceChildren();$("test-rows").replaceChildren();}
function clearTestDataV722(){testSeqV722++;testPendingV722=false;testStatusV722=null;clearPreviewV722();testNoticeV722("");put("test-mode","—");put("test-count","—");put("test-year","—");$("test-clean-panel").hidden=true;}
function selectedTestKindsV722(){return [...$("test-kinds").querySelectorAll("input:checked")].map(el=>el.value);}
function renderTestModeV722(s){
 testStatusV722=s;const state=s.state;
 put("test-mode",state==="testing"?"Sedang uji coba":state==="cleanup"?"Pembersihan": "Normal");
 $("test-mode").className="chip "+(state==="normal"?"good":"warn");
 put("test-year",s.year?yearText(s.year):"—");put("test-count",amount(s.remaining));
 put("test-state-note",!s.enabled&&state==="normal"?"Fitur terkunci. Izin khusus staging perlu diaktifkan oleh pengelola Supabase.":state==="testing"?"Transaksi baru ditandai sebagai uji. Catatan asli tidak dapat ditimpa.":state==="cleanup"?"Pencatatan transaksi dijeda. Hapus data yang telah diperiksa, lalu kembali normal.":"Mode normal. Mulai sesi baru sebelum melakukan pengujian.");
 $("test-start").hidden=state!=="normal"||!s.enabled;
 $("test-pause").hidden=state!=="testing";$("test-resume").hidden=state!=="cleanup"||!s.enabled;
 $("test-finish").hidden=state!=="cleanup";$("test-finish").disabled=s.remaining!==0;
 $("test-clean-panel").hidden=state!=="cleanup";
}
function testControlsV722(disabled){for(const id of ["test-start","test-pause","test-resume","test-finish","test-reload","test-preview","test-delete","test-all","test-from","test-to"])$(id).disabled=disabled;for(const el of $("test-kinds").querySelectorAll("input"))el.disabled=disabled;if(!disabled){$("test-finish").disabled=!testStatusV722||testStatusV722.remaining!==0;$("test-delete").disabled=!testPreviewV722||testPreviewV722.total===0||testPreviewV722.limited;}}
async function testOperationV722(fn){
 if(!session||testPendingV722||busy)return;
 const seq=testSeqV722;testPendingV722=true;testControlsV722(true);testNoticeV722("");
 try{await fn(seq);}catch(e){if(seq===testSeqV722&&session){clearPreviewV722();testNoticeV722(e?.message||"Operasi tidak dapat dikonfirmasi. Muat ulang status.",true);}}finally{if(seq===testSeqV722){testPendingV722=false;testControlsV722(false);}}
}
async function loadTestDataV722(){
 return testOperationV722(async seq=>{clearPreviewV722();const s=await rpc("v722_test_status");if(seq===testSeqV722&&session)renderTestModeV722(s);});
}
const transitionsV722={
 start:["Mulai sesi uji coba","Mode berlaku untuk seluruh akun pada proyek STAGING. Jangan lanjutkan jika aplikasi sedang digunakan untuk data sekolah asli.","MULAI UJI COBA"],
 pause:["Jeda pengujian","Pencatatan transaksi dijeda supaya pratinjau penghapusan tidak berubah.","JEDA UJI COBA"],
 resume:["Lanjutkan pengujian","Transaksi baru kembali ditandai sebagai data uji.","LANJUT UJI COBA"],
 finish:["Akhiri sesi uji","Sistem hanya kembali normal jika semua transaksi bertanda uji sudah bersih. Tidak ada data master yang dihapus.","SELESAI UJI COBA"]
};
function transitionTestV722(action){
 if(testPendingV722||!testStatusV722||busy)return;
 const [title,msg,confirm]=transitionsV722[action],run=testStatusV722.run_id;
 ask(title,msg,confirm,()=>testOperationV722(async seq=>{
  clearPreviewV722();const s=await rpc("v722_test_transition",{p_action:action,p_run:run,p_confirm:confirm});
  if(seq!==testSeqV722||!session)return;
  renderTestModeV722(s);testNoticeV722("Status mode uji diperbarui.");await load();
 }));
}
function testFilterV722(){return {p_run:testStatusV722.run_id,p_kinds:selectedTestKindsV722(),p_from:$("test-from").value||null,p_to:$("test-to").value||null};}
function renderTestPreviewV722(r,filter){
 testPreviewV722={...r,filter};put("test-preview-total",amount(r.total)+" transaksi bertanda uji"+(r.limited?" • Terlalu banyak, persempit tanggal":""));
 const g=$("test-groups");g.replaceChildren();
 for(const item of r.groups||[]){const tr=node("tr");cell(tr,testLabelsV722[item.kind]||item.kind);cell(tr,amount(item.total));cell(tr,formatDate(item.from_date)+" – "+formatDate(item.to_date));g.append(tr);}
 const list=$("test-rows");list.replaceChildren();
 for(const item of r.rows||[]){const tr=node("tr");cell(tr,formatDate(item.tanggal));cell(tr,testLabelsV722[item.kind]||item.kind);cell(tr,item.nama||"—");cell(tr,item.detail||"—");list.append(tr);}
 $("test-preview-result").hidden=false;
 if(r.total===0)testNoticeV722("Tidak ada transaksi uji yang sesuai filter.");
}
$("test-preview").onclick=()=>testOperationV722(async seq=>{
 clearPreviewV722();const f=testFilterV722();
 if(!f.p_kinds.length)throw Error("Pilih minimal satu modul.");
 if(f.p_from&&f.p_to&&f.p_from>f.p_to)throw Error("Rentang tanggal tidak valid.");
 const r=await rpc("v722_test_preview",f);if(seq===testSeqV722&&session)renderTestPreviewV722(r,f);
});
$("test-delete").onclick=()=>{
 const p=testPreviewV722;if(!p||p.total<=0||p.limited||testPendingV722||busy)return;
 const code="HAPUS "+p.total+" DATA UJI";
 ask("Hapus "+amount(p.total)+" transaksi uji?","Penghapusan permanen hanya untuk transaksi bertanda uji yang tercantum pada pratinjau. Catatan asli, akun, data master dan file Drive tetap ada.",code,()=>testOperationV722(async seq=>{
  clearPreviewV722();
  const r=await rpc("v722_test_delete",{...p.filter,p_revision:p.revision,p_expected:p.total,p_confirm:code});
  if(seq!==testSeqV722||!session)return;
  renderTestModeV722(r.status);testNoticeV722(amount(r.deleted)+" transaksi uji berhasil dihapus. Jika data tersisa 0, pilih Selesai.");await load();
 }));
};
for(const [kind,label] of Object.entries(testKindsV722)){const l=node("label"),i=node("input");i.type="checkbox";i.checked=true;i.value=kind;l.append(i,document.createTextNode(" "+label));$("test-kinds").append(l);i.onchange=()=>{$("test-all").checked=selectedTestKindsV722().length===Object.keys(testKindsV722).length;clearPreviewV722();};}
$("test-all").onchange=()=>{for(const el of $("test-kinds").querySelectorAll("input"))el.checked=$("test-all").checked;clearPreviewV722();};
for(const id of ["test-from","test-to"])$(id).onchange=clearPreviewV722;
for(const action of Object.keys(transitionsV722))$("test-"+action).onclick=()=>transitionTestV722(action);
$("test-reload").onclick=loadTestDataV722;
