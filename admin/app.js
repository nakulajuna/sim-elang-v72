"use strict";
const $=id=>document.getElementById(id), cfg=window.SIMGURU_CONFIG, fmt=new Intl.NumberFormat("id-ID");
const yearText=y=>y+"/"+(Number(y)+1), amount=n=>fmt.format(Number(n)||0), mb=n=>new Intl.NumberFormat("id-ID",{maximumFractionDigits:1}).format(Number(n)/1e6)+" MB";
const states={planned:"Siap diaktifkan",active:"Aktif",closed:"Ditutup",archiving:"Sedang diarsipkan",archived:"Arsip siap",reset:"Sudah direset"};
let session=null, snapshot=null, busy=false, stopped=false, verifiedYear=null, sequence=0, confirmAction=null;
function validConfig(){if(!cfg?.url?.startsWith("https://")||cfg.url.includes("YOUR-")||!cfg?.key||cfg.key.includes("YOUR-")||cfg.key.startsWith("sb_secret_"))return false;
 if(cfg.key.startsWith("sb_publishable_"))return true;
 try{return JSON.parse(atob(cfg.key.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).role==="anon";}catch{return false;}
}
function node(tag,content,cls){const n=document.createElement(tag);if(content!==undefined)n.textContent=content;if(cls)n.className=cls;return n;}
function put(id,content){$(id).textContent=content;}
function notice(message,error=false){const n=$("notice");n.hidden=!message;n.textContent=message||"";n.classList.toggle("error",error);}
function fail(e){notice(e?.message||"Operasi gagal",true);}
function formatDate(s){if(!s)return "—";const d=new Date(s.length===10?s+"T00:00:00+07:00":s);return new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",...(s.length>10?{timeStyle:"short"}:{}),timeZone:"Asia/Jakarta"}).format(d);}
async function request(path,body,token=null,method="POST"){
 const headers={apikey:cfg.key,"Content-Type":"application/json"};if(token)headers.Authorization="Bearer "+token;
 const timeout=path.includes("admin-archive")?120000:(path.includes("system-health")||path.includes("v72_health_history")||path.includes("v723_export_")?40000:30000);
 let r;try{r=await fetch(cfg.url.replace(/\/$/,"")+path,{method,headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(timeout),...(method==="GET"?{}:{body:JSON.stringify(body)})});}catch(e){if(e?.name==="TimeoutError"||e?.name==="AbortError")throw Error("Waktu permintaan habis. Status operasi belum pasti; periksa data sebelum mencoba kembali.");throw e;}
 const raw=await r.text();let data;try{data=JSON.parse(raw);}catch{data=raw;}
 if(!r.ok)throw Object.assign(Error(data?.error_description||data?.message||data?.msg||data?.error||"Permintaan gagal ("+r.status+")"),{status:r.status,data});
 return data;
}
const adminAuthV721=SimguruSession.create({url:cfg?.url||"",key:cfg?.key||"",onChange:s=>{session=s;},onExpired:()=>{clearSession();put("login-status","Sesi berakhir. Masuk kembali. Operasi yang belum pasti tidak diulang otomatis.");}});
async function authorizedRequest(path,body){
 const result=await adminAuthV721.run(async token=>{try{return {value:await request(path,body,token),authRejected:false};}catch(e){if(SimguruSession.rejected(e.status,e.data))return {authRejected:true};throw e;}});
 return result.value;
}
const rpc=async(name,args={})=>authorizedRequest("/rest/v1/rpc/"+name,args);
const edge=async(action,args={})=>authorizedRequest("/functions/v1/admin-archive",{action,...args});
function switchView(id){for(const el of document.querySelectorAll(".view"))el.hidden=el.id!==id;for(const el of document.querySelectorAll("[data-view]"))el.classList.toggle("active",el.dataset.view===id);put("page-title",({dashboard:"Dashboard administrator",years:"Tahun pelajaran",archives:"Arsip & reset",audit:"Riwayat aktivitas",health:"Kesehatan sistem",testdata:"Data uji coba",exportdata:"Ekspor database"})[id]);if(id==="health"&&session)loadHealth();if(id==="testdata"&&session&&typeof loadTestDataV722==="function")loadTestDataV722();if(id==="exportdata"&&session&&typeof loadExportV723==="function")loadExportV723();}
document.querySelectorAll("[data-view],[data-go]").forEach(e=>e.addEventListener("click",()=>switchView(e.dataset.view||e.dataset.go)));
function status(state){return node("span",states[state]||state,"chip "+(state==="active"||state==="archived"?"good":state==="archiving"||state==="closed"?"warn":""));}
function action(label,fn,variant="secondary",disabled=false){const b=node("button",label,variant);b.type="button";b.disabled=disabled||busy;b.addEventListener("click",fn);return b;}
function cell(tr,content){const t=node("td");if(content instanceof Node)t.append(content);else t.textContent=content;tr.append(t);}
function render(d){
 snapshot=d;put("school",d.school);put("admin-name",d.name);const active=d.years.find(y=>y.state==="active");
 put("current-year", "Kalender "+yearText(d.calendar_year)+" • Semester "+d.semester+(active?.id===d.calendar_year?" • Aktif":" • Periksa aktivasi tahun"));
 for(const k of ["students","teachers","tendik","classes","accounts"])put(k,amount(d[k]));
 put("db-bytes",mb(d.db_bytes));put("db-limit","dari ambang "+mb(d.storage_limit));put("transaction-bytes","Tabel transaksi: "+mb(d.transaction_bytes));const percent=Math.round(100*d.db_bytes/d.storage_limit);
 put("capacity-status",percent+"%");$("capacity-status").className="chip "+(percent>=95?"dangerous":percent>=70?"warn":"good");
 $("meter-fill").style.width=Math.min(100,Math.max(0,percent))+"%";$("meter-fill").className=percent>=95?"full":percent>=70?"warn":"";document.querySelector(".meter").setAttribute("aria-valuenow",String(Math.min(100,Math.max(0,percent))));
 $("year-summary").replaceChildren(node("p",active?"Tahun aktif: "+yearText(active.id):"Belum ada tahun aktif"),node("small",active?amount(active.row_count)+" transaksi pada periode aktif":"Aktifkan periode berjalan dari menu Tahun pelajaran."));
 const table=$("year-table");table.replaceChildren();for(const y of d.years){const tr=node("tr");cell(tr,yearText(y.id));cell(tr,formatDate(y.starts_on)+" – "+formatDate(y.ends_on));cell(tr,status(y.state));cell(tr,amount(y.row_count));if(y.state==="planned"&&y.id===d.calendar_year)cell(tr,action("Aktifkan",()=>ask("Aktifkan tahun pelajaran "+yearText(y.id),"Tahun aktif sebelumnya akan dikunci. Tidak ada data yang dihapus.","AKTIFKAN "+yearText(y.id),()=>once(()=>rpc("v7_activate_year",{p_year:y.id,p_confirm:"AKTIFKAN "+yearText(y.id)}),"Tahun pelajaran aktif.")),"primary"));else cell(tr,"—");table.append(tr);}
 $("next-year").disabled=busy||d.years.some(y=>y.id===d.calendar_year+1);
 const list=$("archive-list");list.replaceChildren();if(!d.reset_enabled)list.append(node("p","Reset dikunci oleh pengelola database. Aktifkan hanya setelah uji pemulihan arsip dan backup penuh berhasil.","muted"));const eligible=d.years.filter(y=>["closed","archiving","archived","reset"].includes(y.state));put("archive-count",eligible.length+" periode");
 if(!eligible.length)list.append(node("p","Belum ada tahun tertutup. Tahun aktif tidak dapat diarsipkan atau direset.","muted"));
 for(const y of eligible){const row=node("div",undefined,"archive-row"), info=node("div"), title=node("h4",yearText(y.id));info.append(title,status(y.state),node("small",amount(y.row_count)+" transaksi tersimpan • "+amount(y.archived_count)+" terarsip"));const actions=node("div",undefined,"actions");
   if(y.state==="closed")actions.append(action("Buat arsip",()=>archive(y.id,true),"primary",!y.row_count));
   if(y.state==="archiving")actions.append(action("Lanjutkan arsip",()=>archive(y.id,false),"primary"));
   if(y.state==="archived"||y.state==="reset")actions.append(action("Lihat arsip",()=>openArchive(y),"secondary"));
   if(y.state==="archived"){actions.append(action("Verifikasi arsip",()=>verify(y.id),"secondary"));actions.append(action("Reset transaksi",()=>ask("Reset tahun "+yearText(y.id),"Hanya "+amount(y.row_count)+" transaksi tahun ini yang akan dihapus. Data master, saldo, akun, arsip, dan foto/file Drive tetap ada. Pastikan pemulihan dari arsip sudah diuji.","RESET "+yearText(y.id),()=>once(async()=>{const r=await edge("reset",{year:y.id,confirm:"RESET "+yearText(y.id)});verifiedYear=null;return r;},"Reset transaksi berhasil.")),"danger",verifiedYear!==y.id||!d.reset_enabled));}
   if(y.state==="reset")actions.append(node("small","Reset "+formatDate(y.reset_at)));
   row.append(info,actions);list.append(row);}
 const a=$("audit-table");a.replaceChildren();for(const item of d.audit){const row=node("tr");cell(row,formatDate(item.at));cell(row,item.action);cell(row,item.year_id?yearText(item.year_id):"—");a.append(row);}if(!d.audit.length){const row=node("tr"),td=node("td","Belum ada aktivitas.");td.colSpan=3;row.append(td);a.append(row);}
}
async function load(){const id=++sequence, started=performance.now(), d=await rpc("v7_dashboard");if(!session||id!==sequence)return;render(d);put("loaded",new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Jakarta",hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date())+" WIB");put("latency","Permintaan: "+Math.round(performance.now()-started)+" ms");}
function setBusy(value){busy=value;$("refresh").disabled=value;$("probe").disabled=value;if(snapshot)render(snapshot);if($("health-check"))$("health-check").disabled=value||healthRunning;}
async function once(fn,message){if(busy)return;setBusy(true);notice("");try{await fn();notice(message);await load();}catch(e){fail(e);}finally{setBusy(false);}}
async function archive(year,begin){if(busy)return;setBusy(true);stopped=false;verifiedYear=null;$("stop").hidden=false;notice("");try{if(begin)await edge("begin",{year});let rows=0;while(!stopped){const r=await edge("next",{year});if(r.done){put("archive-progress","Arsip lengkap. Verifikasi ulang diperlukan sebelum reset.");break;}rows+=r.saved;put("archive-progress","Bagian "+r.part+" tersimpan dan terbaca • "+amount(rows)+" transaksi pada sesi ini.");}if(stopped)put("archive-progress","Pengarsipan dijeda. Lanjutkan dari bagian terakhir yang tercatat.");await load();}catch(e){fail(e);put("archive-progress","Operasi dihentikan dengan aman; tidak ada penghapusan transaksi.");try{await load();}catch{}}finally{$("stop").hidden=true;setBusy(false);}}
async function verify(year){if(busy)return;setBusy(true);stopped=false;verifiedYear=null;$("stop").hidden=false;notice("");try{await edge("verify_start",{year});let checked=0;while(!stopped){const r=await edge("verify",{year});if(r.done){verifiedYear=year;put("archive-progress","Semua "+r.parts+" bagian dan manifest terbaca, cocok, serta bisa didekripsi. Reset tersedia.");break;}checked++;put("archive-progress","Verifikasi "+checked+" dari "+(r.parts+1)+" file.");}if(stopped)put("archive-progress","Verifikasi dijeda. Mulai verifikasi ulang untuk mengaktifkan reset.");await load();}catch(e){fail(e);put("archive-progress","Verifikasi gagal; reset tetap terkunci.");}finally{$("stop").hidden=true;setBusy(false);}}
$("stop").onclick=()=>{stopped=true;put("archive-progress","Menunggu langkah saat ini selesai…");};
function ask(title,message,code,fn){put("confirm-title",title);put("confirm-text",message);put("confirm-code",code);$("confirm-input").value="";$("do-confirm").disabled=true;confirmAction=fn;$("confirm-dialog").showModal();}
$("confirm-input").oninput=()=>{$("do-confirm").disabled=$("confirm-input").value!==$("confirm-code").textContent;};
$("cancel-confirm").onclick=()=>{$("confirm-dialog").close();confirmAction=null;};
$("confirm-form").onsubmit=e=>{e.preventDefault();if($("confirm-input").value!==$("confirm-code").textContent)return;const f=confirmAction;$("confirm-dialog").close();confirmAction=null;if(f)f();};
$("refresh").onclick=async()=>{await once(()=>Promise.resolve(),"Data diperbarui.");if(session)loadHealth();};
$("next-year").onclick=()=>once(()=>rpc("v7_prepare_year",{p_year:snapshot.calendar_year+1}),"Tahun berikutnya telah disiapkan.");
$("probe").onclick=()=>once(async()=>{try{const r=await edge("probe");put("drive-status","Terhubung");$("drive-status").className="chip good";put("drive-note",r.message);}catch(e){put("drive-status","Belum siap");$("drive-status").className="chip dangerous";put("drive-note",e.message);throw e;}},"Pemeriksaan selesai.");
function clearSession(){if(typeof clearExportV723==="function")clearExportV723();if(typeof clearTestDataV722==="function")clearTestDataV722();adminAuthV721.clear();confirmAction=null;for(const id of ["confirm-dialog","archive-reader"]){if($(id)?.open)$(id).close();}session=null;verifiedYear=null;snapshot=null;stopped=true;$("drive-status").textContent="Belum diperiksa";$("drive-status").className="chip";put("drive-note","");put("archive-progress","");sequence++;clearHealth();$("shell").hidden=true;$("login").hidden=false;$("password").value="";$("year-table").replaceChildren();$("archive-list").replaceChildren();$("audit-table").replaceChildren();}
document.querySelector(".logout").onclick=async()=>{if(busy){stopped=true;notice("Jeda operasi terlebih dahulu sebelum keluar.");return;}const t=session?.access_token;clearSession();if(t)try{await request("/auth/v1/logout?scope=local",{},t);}catch{};put("login-status","Anda telah keluar.");};
$("login-form").onsubmit=async e=>{e.preventDefault();const b=$("login-button");if(!validConfig()){put("login-status","Isi URL dan publishable key proyek baru di config.js terlebih dahulu.");return;}b.disabled=true;put("login-status","Memeriksa akses…");try{const r=await request("/auth/v1/token?grant_type=password",{email:$("email").value.trim(),password:$("password").value});adminAuthV721.replace(r);await load();$("login").hidden=true;$("shell").hidden=false;$("password").value="";switchView(location.hash==="#testdata"?"testdata":location.hash==="#exportdata"?"exportdata":"dashboard");notice("");loadHealth();}catch(e){clearSession();put("login-status",e.message);}finally{b.disabled=false;}};
if(!validConfig())put("login-status","Konfigurasi Supabase belum diisi.");
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(()=>{});

let readingYear=null;
function openArchive(y){readingYear=y.id;put("archive-reader-title","Arsip "+yearText(y.id));$("archive-part").value="1";$("archive-part").max=String(Math.max(1,y.parts));$("archive-page").value="1";$("archive-reader-rows").replaceChildren();$("archive-reader").showModal();readArchive(false);}
async function readArchive(download){if(!readingYear)return;const btn=$("archive-read"),dl=$("archive-download");btn.disabled=dl.disabled=true;put("archive-reader-status","Memeriksa integritas dan membaca arsip…");try{const r=await edge("read_part",{year:readingYear,part:Number($("archive-part").value),page:Number($("archive-page").value),csv:download});const tbody=$("archive-reader-rows");tbody.replaceChildren();for(const x of r.rows){const tr=node("tr");cell(tr,x.kind==="master_snapshot"?String(x.payload?.sheet||"Snapshot"):x.kind);cell(tr,x.event_date);cell(tr,JSON.stringify(x.payload?.data||x.payload));tbody.append(tr);}put("archive-reader-status","Bagian "+r.part+"/"+r.parts+" • Halaman "+r.page+"/"+r.pages+" • "+r.total+" baris");$("archive-page").max=r.pages;$("archive-page").value=r.page;if(download){for(const [name,csv] of Object.entries(r.csv||{})){const a=document.createElement("a"),u=URL.createObjectURL(new Blob(["﻿",csv],{type:"text/csv;charset=utf-8"}));a.href=u;a.download="SIMGURU-"+readingYear+"-part-"+r.part+"-"+name.replace(/[^a-zA-Z0-9_-]/g,"_")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}}}catch(e){put("archive-reader-status",e.message);}finally{btn.disabled=dl.disabled=false;}}
$("archive-reader-close").onclick=()=>{$("archive-reader").close();readingYear=null;$("archive-reader-rows").replaceChildren();};$("archive-read").onclick=()=>readArchive(false);$("archive-download").onclick=()=>readArchive(true);

/* V7.2: read-only health dashboard; all probes and secrets stay server-side. */
const healthLabels={database:"Database PostgreSQL",api:"API SIMGURU",auth:"Supabase Auth",drive:"Google Shared Drive",capacity:"Kapasitas database",archive:"Arsip tahunan",automation:"Job otomatisasi",history:"Penyimpanan riwayat"};
const healthText={
 DB_OK:"Database dapat dibaca.",DB_FAILED:"Query database gagal atau melewati batas waktu.",
 API_OK:"Permintaan pengaturan publik berhasil.",API_FAILED:"API tidak memberikan respons valid.",
 AUTH_OK:"Endpoint konfigurasi Auth merespons.",AUTH_FAILED:"Endpoint Auth gagal merespons.",
 DRIVE_CONFIG:"Credential atau folder belum lengkap.",DRIVE_PERMISSION:"Folder bukan Shared Drive yang dapat ditulisi.",DRIVE_READABLE:"Kedua folder terbaca; izin tambah file tersedia.",DRIVE_FAILED:"Autorisasi atau akses Drive gagal.",
 CAPACITY_UNKNOWN:"Ukuran atau ambang tidak tersedia.",CAPACITY_CRITICAL:"Ukuran mencapai 95% ambang. Segera tinjau kapasitas.",CAPACITY_HIGH:"Ukuran mencapai 85%. Persiapkan pengarsipan.",CAPACITY_WARNING:"Ukuran mencapai 70%. Pantau pertumbuhan.",CAPACITY_OK:"Ukuran masih di bawah 70% ambang.",
 ARCHIVE_UNKNOWN:"Catatan arsip tidak tersedia.",ARCHIVE_PENDING:"Ada tahun tertutup atau pekerjaan arsip belum selesai.",ARCHIVE_RECORDED:"Arsip siap/reset tercatat. Ini bukan backup penuh.",ARCHIVE_NOT_YET:"Belum ada arsip siap atau tahun tertutup.",ARCHIVE_KEY:"Kunci enkripsi arsip belum valid.",
 AUTOMATION_UNKNOWN:"Catatan job tidak tersedia.",AUTOMATION_NOT_CONFIGURED:"Jam job yang diharapkan belum ditentukan.",AUTOMATION_CONFIG:"Konfigurasi jam job tidak valid.",CALENDAR_UNKNOWN:"Kalender efektif tidak dapat dibaca.",AUTOMATION_HOLIDAY:"Bukan hari kerja efektif.",AUTOMATION_NOT_DUE:"Belum lewat jam job + toleransi 30 menit.",AUTOMATION_MISSED:"Tidak ditemukan eksekusi job sesuai jadwal hari ini.",AUTOMATION_OK:"Eksekusi job terakhir berhasil, termasuk bila tidak ada perubahan.",AUTOMATION_FAILED:"Eksekusi job terakhir gagal.",HISTORY_FAILED:"Hasil tidak berhasil disimpan ke database."
};
const healthStatus={healthy:"Baik",warning:"Perhatian",critical:"Kritis",unknown:"Belum dinilai"};
const healthClasses={healthy:"good",warning:"warn",critical:"dangerous",unknown:""};
let healthRunning=false,healthLoading=false,healthSequence=0,latestHealth=null,lastScheduled=null;
function healthChip(state){return node("span",healthStatus[state]||"Belum dinilai","chip "+(healthClasses[state]||""));}
function healthMessage(t){put("health-message",t||"");$("health-message").hidden=!t;}
function clearHealth(){healthSequence++;healthLoading=false;healthRunning=false;latestHealth=null;lastScheduled=null;for(const id of ["health-services","health-history"])$(id).replaceChildren();for(const id of ["health-db","health-count","health-duration","health-last-scheduled"])put(id,"—");put("health-summary","Belum diperiksa");put("health-title","Belum diperiksa");put("health-time","Pemeriksaan pertama belum dijalankan.");put("health-summary-status","—");$("health-summary-status").className="chip";put("health-archive","");put("health-automation","");put("health-scheduler-note","Belum ada riwayat.");$("health-check").disabled=false;healthMessage("");}
function renderHealthReport(r){
 if(!r||!Array.isArray(r.checks))return;
 latestHealth=r;const stale=Date.now()-Date.parse(r.checked_at)>45*60000;
 const statusText=stale?"Data kedaluwarsa":healthStatus[r.overall]||"Belum dinilai";
 put("health-title",statusText);put("health-time","Terakhir diperiksa: "+formatDate(r.checked_at)+" WIB · "+(r.source==="scheduled"?"Otomatis":"Manual"));
 put("health-summary",formatDate(r.checked_at)+" WIB"+(stale?" • Pemeriksaan sudah lama":""));put("health-summary-status",statusText);$("health-summary-status").className="chip "+(stale?"warn":healthClasses[r.overall]||"");
 put("health-db",r.db_bytes==null?"—":mb(r.db_bytes)+" / "+mb(r.storage_limit));put("health-duration",Number.isFinite(r.duration_ms)?amount(r.duration_ms)+" ms":"—");
 const root=$("health-services");root.replaceChildren();
 for(const c of r.checks){const el=node("div",undefined,"health-service"), head=node("div",undefined,"section-head");head.append(node("strong",healthLabels[c.id]||"Layanan"),healthChip(c.status));el.append(head,node("p",healthText[c.code]||"Status belum dikenali"),node("small",Number.isFinite(c.ms)?amount(c.ms)+" ms":""));root.append(el);}
 put("health-archive","Verifikasi ulang manifest terakhir: "+(r.archive_verified_at?formatDate(r.archive_verified_at)+" WIB":"belum tercatat")+".");
 put("health-automation","Eksekusi job terakhir: "+(r.automation_at?formatDate(r.automation_at)+" WIB":"belum tercatat")+".");
}
function renderHealthHistory(d){
 lastScheduled=d.last_scheduled;put("health-last-scheduled",lastScheduled?formatDate(lastScheduled)+" WIB":"—");put("health-count",amount(d.scheduled_count));
 put("health-scheduler-note",!lastScheduled?"Jadwal belum berjalan / belum dikonfigurasi.":Date.now()-Date.parse(lastScheduled)>45*60000?"Tidak ada catatan lebih dari 45 menit. Periksa Actions.":"Jadwal tercatat; keterlambatan runner mungkin terjadi.");
 if(d.latest?.report&&(!latestHealth||Date.parse(d.latest.report.checked_at)>=Date.parse(latestHealth.checked_at)))renderHealthReport(d.latest.report);else if(latestHealth)renderHealthReport(latestHealth);
 const tbody=$("health-history");tbody.replaceChildren();for(const item of d.history||[]){const row=node("tr"),r=item.report;cell(row,formatDate(item.checked_at));cell(row,item.source==="scheduled"?"Otomatis":"Manual");cell(row,healthChip(item.overall));cell(row,Number.isFinite(r?.duration_ms)?amount(r.duration_ms)+" ms":"—");cell(row,(r?.checks||[]).filter(c=>["critical","warning"].includes(c.status)).map(c=>healthLabels[c.id]||"Layanan").join(", ")||"—");tbody.append(row);}
 if(!tbody.childNodes.length){const row=node("tr"),td=node("td","Belum ada pemeriksaan tersimpan.");td.colSpan=5;row.append(td);tbody.append(row);}
}
async function loadHealth(){if(!session||healthLoading||healthRunning)return;const seq=++healthSequence;healthLoading=true;try{const d=await rpc("v72_health_history");if(session&&seq===healthSequence){renderHealthHistory(d);if(!latestHealth||latestHealth.stored!==false)healthMessage("");}}
 catch{if(session&&seq===healthSequence){healthMessage("Riwayat tidak dapat dimuat. Periksa koneksi dan migrasi V7.2.");put("health-summary-status","Tidak tersedia");$("health-summary-status").className="chip warn";}}finally{if(seq===healthSequence)healthLoading=false;}}
$("health-refresh").onclick=()=>loadHealth();
$("health-check").onclick=async()=>{if(!session||healthRunning||busy)return;healthRunning=true;healthLoading=false;const seq=++healthSequence;$("health-check").disabled=true;healthMessage("Memeriksa layanan. Mohon tunggu…");try{const r=await authorizedRequest("/functions/v1/system-health",{});if(session&&seq===healthSequence){renderHealthReport(r);healthMessage(r.stored?"Pemeriksaan selesai.":"Pemeriksaan selesai, tetapi hasil gagal disimpan. Lihat status di bawah.");}}catch{if(session&&seq===healthSequence)healthMessage("Pemeriksaan tidak berhasil. Coba lagi setelah 60 detik; periksa koneksi, fungsi dan migrasi V7.2.");}finally{if(seq===healthSequence){healthRunning=false;$("health-check").disabled=busy;await loadHealth();}}};
setInterval(()=>{if(session&&!$("health").hidden)loadHealth();},60000);

document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&session)adminAuthV721.access().catch(()=>{});});
