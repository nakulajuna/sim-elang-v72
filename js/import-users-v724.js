/* V7.2.4. Credentials are held only in memory until explicit private download. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.SimguruImportV724=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
 function parseSheet(ws,X){
  if(!ws?.["!ref"])throw Error("Sheet Akun kosong.");
  const range=X.utils.decode_range(ws["!ref"]);if(range.e.r>1500||range.e.c>8||range.s.r!==0||range.s.c!==0)throw Error("Gunakan template, maksimal 1500 baris.");
  const get=(r,c)=>ws[X.utils.encode_cell({r,c})];
  const header=(c)=>String(get(0,c)?.v||"").trim().toLowerCase();
  if(header(0)!=="jenis"||header(1)!=="username")throw Error("Kolom A harus jenis, kolom B username.");
  const result=[],seen=new Set();
  for(let i=1;i<=range.e.r;i++){
   const a=get(i,0),b=get(i,1);if(!a?.v&&!b?.v&&!a?.f&&!b?.f)continue;
   if(a?.f||b?.f||typeof a?.v!=="string"||typeof b?.v!=="string"||b?.t!=="s")throw Error("Baris "+(i+1)+": jenis dan username wajib teks, bukan angka/formula.");
   const kind=a.v.trim(),username=b.v.trim();
   if(!["Guru","Murid","Tendik"].includes(kind)||!/^\d{1,30}$/.test(username))throw Error("Baris "+(i+1)+": jenis atau NIS/NIP tidak valid.");
   if(seen.has(username))throw Error("Username ganda pada baris "+(i+1)+".");
   seen.add(username);result.push({kind,username});
  }
  if(!result.length)throw Error("Tidak ada akun pada file.");
  return result;
 }
 function exportSheet(X,rows,name){
  const ws=X.utils.aoa_to_sheet(rows.map(r=>r.map(v=>String(v??""))));
  // explicitly force every cell to a text value; never formula or numeric ID
  for(const k of Object.keys(ws))if(!k.startsWith("!")){ws[k].t="s";delete ws[k].f;ws[k].z="@";}
  ws["!cols"]=[{wch:18},{wch:32},{wch:36},{wch:48}];
  const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,name);return wb;
 }
 return {parseSheet,exportSheet};
});
const Import724={seq:0,handle:null,rows:[],credentials:[],busy:false,stop:false};
const $i724=id=>document.getElementById(id);
function importAlive724(seq=Import724.seq){return Import724.seq===seq&&Import724.handle===AppState.token&&!!AppState.token&&!!$i724("importUsersModalV724");}
function clearImportUsersV724(){
 Import724.seq++;Import724.stop=true;Import724.busy=false;Import724.rows=[];Import724.credentials=[];Import724.handle=null;
 const el=$i724("importUsersModalV724");if(el){try{bootstrap.Modal.getInstance(el)?.hide();}catch{}el.remove();}
}
const importLabels724={ready:"Siap dibuat",linked:"Sudah punya akun",missing:"Tidak ditemukan",duplicate_master:"NIS/NIP ganda di master",inactive:"Nonaktif",invalid_master:"Master tidak lengkap",review:"Perlu pemeriksaan admin",created:"Dibuat",not_sent:"Belum diproses",conflict:"Konflik"};
function importMessage724(t){const el=$i724("importMessage724");if(el)el.textContent=t;}
function drawImport724(){
 if(!importAlive724())return;
 const ready=Import724.rows.filter(r=>r.status==="ready").length;
 $i724("importTable724").innerHTML=Import724.rows.slice(0,50).map(r=>'<tr><td>'+esc(r.kind)+'</td><td>'+esc(r.username)+'</td><td>'+esc(r.nama||"—")+'</td><td>'+esc(importLabels724[r.status]||r.status)+'</td></tr>').join("");
 $i724("importCount724").textContent=Import724.rows.length+" baris · "+ready+" siap · "+Import724.rows.filter(r=>r.status==="created").length+" dibuat · "+Import724.rows.filter(r=>r.status==="review").length+" perlu pemeriksaan. Pratinjau 50 baris.";
 $i724("importRun724").disabled=Import724.busy||!ready||Import724.credentials.length>0;
 $i724("importFile724").disabled=Import724.busy||Import724.credentials.length>0;
 $i724("importTemplate724").disabled=Import724.busy;
 $i724("importStop724").disabled=!Import724.busy;
 $i724("importDownload724").disabled=Import724.busy||!Import724.credentials.length;
 $i724("importDiscard724").hidden=Import724.busy||!Import724.credentials.length;
 $i724("importSecrets724").textContent=Import724.credentials.length?Import724.credentials.length+" password sementara menunggu unduhan. Unduhan berisi data rahasia, bagikan satu per satu melalui kanal privat. Setelah unduh, password dihapus dari memori aplikasi.":"Tidak ada password menunggu unduhan.";
}
function openImportUsersV724(){
 if(!AppState.peran.includes("ADM"))return;
 if($i724("importUsersModalV724"))return;
 Import724.seq++;Import724.handle=AppState.token;Import724.rows=[];Import724.credentials=[];Import724.busy=false;Import724.stop=false;
 document.body.insertAdjacentHTML("beforeend",`<div id="importUsersModalV724" class="modal fade" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1"><div class="modal-dialog modal-xl modal-dialog-scrollable modal-dialog-centered"><div class="modal-content">
 <div class="modal-header"><h5 class="modal-title"><i class="bi bi-file-earmark-arrow-up"></i> Impor pengguna Excel</h5><button class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
 <div class="modal-body"><p class="small text-muted">Username sama persis dengan NIP guru, NIS siswa, atau NIP/nomor induk Tendik di master. Akun yang sudah ada dilewati. Password acak unik dibuat oleh server, wajib diganti saat login pertama. Akun lokal tidak menerima email reset. Impor membuat akun sungguhan di proyek ini; Mode Uji Coba tidak menghapus akun. Gunakan akun fiktif di staging.</p>
 <button id="importTemplate724" class="btn btn-ghost btn-sm" onclick="downloadTemplate724()"><i class="bi bi-download"></i> Unduh template dari master</button>
 <label for="importFile724" class="form-label d-block mt-3">Unggah Excel (.xlsx, maksimal 1.500 baris / 2 MB)</label><input id="importFile724" type="file" accept=".xlsx" class="form-control" onchange="readImport724(this)">
 <p id="importCount724" class="small mt-3"></p><div class="table-wrap"><table class="data-table"><thead><tr><th>Jenis</th><th>Username</th><th>Nama master</th><th>Status</th></tr></thead><tbody id="importTable724"></tbody></table></div>
 <label class="form-label mt-3" for="importConfirm724">Ketik BUAT AKUN untuk memproses semua baris yang siap</label><input class="form-control" id="importConfirm724" autocomplete="off">
 <p id="importMessage724" role="status" class="small mt-2"></p><progress id="importProgress724" value="0" max="1" style="width:100%"></progress>
 <p id="importSecrets724" class="small mt-2"></p></div>
 <div class="modal-footer"><button class="btn btn-secondary" id="importStop724" onclick="Import724.stop=true" disabled>Jeda setelah batch</button><button class="btn btn-outline-danger" id="importDiscard724" onclick="discardImport724()" hidden>Buang password</button><button class="btn btn-ghost" id="importDownload724" onclick="downloadSecrets724()" disabled>Unduh password sementara</button><button class="btn btn-primary" id="importRun724" onclick="runImport724()" disabled>Buat akun siap</button></div></div></div></div>`);
 const el=$i724("importUsersModalV724");
 el.addEventListener("hide.bs.modal",e=>{if(Import724.busy||Import724.credentials.length){e.preventDefault();importMessage724("Tunggu batch selesai dan unduh/buang password sebelum menutup.");}});
 el.addEventListener("hidden.bs.modal",()=>{if(el.isConnected){Import724.rows=[];Import724.seq++;Import724.handle=null;el.remove();}});
 bootstrap.Modal.getOrCreateInstance(el).show();drawImport724();
}
async function downloadTemplate724(){
 const seq=Import724.seq;if(!await excelReady()||!importAlive724(seq))return;
 const rows=[["jenis","username","nama (informasi)"],...UserState.guru.filter(r=>/^\d{1,30}$/.test(String(r.NIP||""))).map(r=>["Guru",String(r.NIP),r.nama]),...(UserState.tendik||[]).filter(r=>r.status_aktif==="Aktif"&&/^\d{1,30}$/.test(String(r.NIP||""))).map(r=>["Tendik",String(r.NIP),r.nama]),...UserState.murid.filter(r=>/^\d{1,30}$/.test(String(r.NIS||""))).map(r=>["Murid",String(r.NIS),r.nama])];
 const wb=SimguruImportV724.exportSheet(XLSX,rows,"Akun");XLSX.writeFile(wb,"Template_Impor_Pengguna.xlsx");
}
async function readImport724(input){
 const file=input.files?.[0];input.value="";const seq=Import724.seq;
 if(!file||Import724.busy||Import724.credentials.length||!importAlive724(seq))return;
 Import724.rows=[];drawImport724();
 if(!/\.xlsx$/i.test(file.name)||file.size>2*1024*1024)return importMessage724("File harus XLSX maksimal 2 MB.");
 Import724.busy=true;drawImport724();
 try{
  if(!await excelReady()||!importAlive724(seq))return;
  const wb=XLSX.read(await file.arrayBuffer(),{type:"array",sheetRows:1502,cellFormula:true});
  if(!wb.Sheets.Akun)throw Error("Sheet Akun tidak ditemukan.");
  if(wb.Sheets.Akun["!fullref"]&&XLSX.utils.decode_range(wb.Sheets.Akun["!fullref"]).e.r>1500)throw Error("Maksimal 1.500 baris.");
  const rows=SimguruImportV724.parseSheet(wb.Sheets.Akun,XLSX);
  const result=await callServer("previewImporPenggunaV724",[Import724.handle,{rows}],45000);
  if(!importAlive724(seq))return;
  if(!result.success)throw Error(result.message);
  if(!Array.isArray(result.data)||result.data.length!==rows.length)throw Error("Pratinjau tidak lengkap.");
  Import724.rows=result.data;importMessage724("Pratinjau selesai; tidak ada akun yang dibuat.");
 }catch(e){if(importAlive724(seq))importMessage724("Gagal: "+e.message);}
 finally{if(importAlive724(seq)){Import724.busy=false;drawImport724();}}
}
async function runImport724(){
 const seq=Import724.seq;if(!importAlive724(seq)||Import724.busy||Import724.credentials.length)return;
 if($i724("importConfirm724").value!=="BUAT AKUN")return importMessage724("Ketik BUAT AKUN untuk konfirmasi.");
 const queue=Import724.rows.filter(r=>r.status==="ready");if(!queue.length)return;
 Import724.busy=true;Import724.stop=false;drawImport724();
 const progress=$i724("importProgress724");progress.max=queue.length;progress.value=0;
 try{
  for(let i=0;i<queue.length;i+=5){
   if(Import724.stop||!importAlive724(seq))break;
   const batch=queue.slice(i,i+5);importMessage724("Memproses "+(i+1)+"–"+Math.min(i+5,queue.length)+" dari "+queue.length+" akun.");
   const res=await callServer("imporPenggunaV724",[Import724.handle,{rows:batch.map(r=>({kind:r.kind,username:r.username})),confirm:"BUAT AKUN"}],90000);
   if(!importAlive724(seq))return;
   if(!res.success||!Array.isArray(res.data?.results)){batch.forEach(r=>r.status="review");importMessage724("Status batch belum pasti. Pratinjau ulang dan periksa Auth; akun yang tercipta tanpa password unduhan perlu reset.");break;}
   let invalid=false;
   for(const r of batch){
    const matches=res.data.results.filter(x=>x.username===r.username);
    if(matches.length!==1){r.status="review";invalid=true;continue;}
    const x=matches[0];r.status=x.status==="not_sent"?"ready":x.status;
    if(x.status==="created"&&typeof x.temporary_password==="string"&&x.temporary_password.length>=12){Import724.credentials.push({username:r.username,kind:r.kind,nama:r.nama||x.nama||"",password:x.temporary_password});delete x.temporary_password;}
    else if(x.status==="created"){r.status="review";invalid=true;}
   }
   progress.value=Math.min(i+5,queue.length);drawImport724();
   if(invalid||res.data.stopped){importMessage724("Batch dijeda untuk pemeriksaan. Unduh password yang berhasil; jangan ulangi akun meragukan.");break;}
   if(i+5>=queue.length)importMessage724("Impor selesai. Unduh password sementara sebelum menutup.");
   await new Promise(r=>setTimeout(r,150));
  }
  if(Import724.stop)importMessage724("Dijeda. Unduh password sebelum melanjutkan.");
 }finally{if(importAlive724(seq)){Import724.busy=false;drawImport724();if(AppState.currentPage==="manajemenUser")loadUserTable();}}
}
function downloadSecrets724(){
 if(!importAlive724()||Import724.busy||!Import724.credentials.length)return;
 if(!confirm("Unduh file privat berisi password sementara? Bagikan hanya baris milik masing-masing pengguna. Jangan unggah ke GitHub, Drive publik, atau grup."))return;
 try{
  const rows=[["jenis","username","nama","password_sementara"],...Import724.credentials.map(x=>[x.kind,x.username,x.nama,x.password])];
  const wb=SimguruImportV724.exportSheet(XLSX,rows,"Password Sementara");XLSX.writeFile(wb,"Password_Sementara_SIMGURU_"+Date.now()+".xlsx");
  Import724.credentials=[];importMessage724("Unduhan dimulai. Password tidak dapat dilihat kembali; jika file hilang, reset akun.");drawImport724();
 }catch{importMessage724("Unduhan gagal. Coba lagi sebelum menutup.");}
}
function discardImport724(){if(!Import724.busy&&confirm("Buang password sementara yang belum diunduh? Anda perlu mereset akun satu per satu.")){Import724.credentials=[];drawImport724();}}
async function resetLocalPasswordV724(user){
 const handle=AppState.token;
 if(!AppState.peran.includes("ADM")||!await excelReady()||handle!==AppState.token)return;
 if(prompt("Reset password akun "+(user.login_username||user.nama)+"? Sesi lama tidak berlaku. Ketik RESET PASSWORD LOKAL.")!=="RESET PASSWORD LOKAL")return;
 const res=await callServer("resetLokalV724",[handle,{id:user.id_user,confirm:"RESET PASSWORD LOKAL"}],45000);
 if(handle!==AppState.token)return;
 if(!res.success)return showToast("Reset gagal",res.message,"danger");
 try{const d=res.data;const wb=SimguruImportV724.exportSheet(XLSX,[["username","nama","password_sementara"],[d.username,d.nama,d.temporary_password]],"Password Sementara");XLSX.writeFile(wb,"Reset_Password_SIMGURU_"+Date.now()+".xlsx");delete d.temporary_password;showToast("Reset berhasil","Password baru diunduh satu kali; pengguna wajib mengganti password.","success");loadUserTable();}
 catch{showToast("Unduhan gagal","Password tidak dapat ditampilkan lagi. Lakukan reset baru jika diperlukan.","warning");}
}
