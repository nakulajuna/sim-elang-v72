/* V7.2.3: export results are held in memory for a single download; no localStorage. */
'use strict';
let exportManifestV723=null,exportBusyV723=false,exportCanceledV723=false,exportSequenceV723=0;
const exportNamesV723=Object.keys(EXPORT_SCHEMA_V723);
const exportSelectedV723=()=>[...$('export-kinds').querySelectorAll('input:checked')].map(i=>i.value);
function exportNoticeV723(t,error=false){const e=$('export-message');e.textContent=t||'';e.hidden=!t;e.classList.toggle('error',error);}
function exportControlsV723(){
 const m=exportManifestV723,selected=exportSelectedV723(),rows=selected.reduce((n,s)=>n+(m?.counts?.[s]||0),0);
 put('export-total',m?amount(rows):'—');put('export-sheets',m?amount(selected.length):'—');put('export-reset',m?amount(m.reset_years.length):'—');
 const ready=!!m&&!exportBusyV723&&selected.length>0&&rows<=ExportCoreV723.caps.rows;
 $('export-json').disabled=$('export-excel').disabled=!ready;
 $('export-legacy').disabled=exportBusyV723||!m||!ExportCoreV723.legacyOK(m,exportNamesV723)||ExportCoreV723.LEGACY.reduce((n,s)=>n+(m?.counts?.[s]||0),0)>ExportCoreV723.caps.rows;
 $('export-refresh').disabled=$('export-year').disabled=$('export-all').disabled=exportBusyV723;
 for(const i of $('export-kinds').querySelectorAll('input'))i.disabled=exportBusyV723;
 $('export-cancel').disabled=!exportBusyV723;
 put('export-legacy-note',m?.legacy_eligible?'Ekspor V5.8.3.2 menggunakan seluruh sheet operasional, tanpa Pengguna, log atau metadata internal. Tidak memakai pilihan modul. Riwayat hari kerja individual tidak didukung V5.8.3.2; simpan juga JSON lengkap sebelum pemulihan.':'Ekspor V5.8.3.2 tidak mendukung data Tendik; ekspor pemulihan juga dikunci bila periode sebagian, ada arsip reset, saldo carry, atau data uji.');
}
function clearExportV723(){exportSequenceV723++;exportCanceledV723=true;exportManifestV723=null;exportBusyV723=false;exportNoticeV723('');$('export-counts').replaceChildren();$('export-progress').hidden=true;put('export-state','Belum diperiksa');put('export-warning','Muat pratinjau ulang setelah masuk.');exportControlsV723();}
async function loadExportV723(){
 if(!session||exportBusyV723)return;const seq=++exportSequenceV723;exportBusyV723=true;exportCanceledV723=false;exportManifestV723=null;exportControlsV723();exportNoticeV723('Memeriksa data…');
 const y=$('export-year').value?Number($('export-year').value):null;
 try{
  const m=await rpc('v723_export_manifest',{p_year:y});if(seq!==exportSequenceV723||!session||exportCanceledV723)return;
  if(!m?.fingerprint||!Array.isArray(m.years)||!Array.isArray(m.reset_years)||!m.counts)throw Error('Migrasi database V7.2.3 belum siap.');
  exportManifestV723=m;const select=$('export-year');select.replaceChildren();const all=node('option','Semua tahun tersimpan');all.value='';select.append(all);
  for(const yr of m.years){const o=node('option',yearText(yr.id)+(yr.state==='reset'?' (arsip, tidak tersedia)':''));o.value=String(yr.id);o.disabled=yr.state==='reset';select.append(o);}select.value=y===null?'':String(y);
  const tbody=$('export-counts');tbody.replaceChildren();for(const s of exportNamesV723){const tr=node('tr');cell(tr,s);cell(tr,amount(m.counts[s]||0));tbody.append(tr);}
  for(const i of $('export-kinds').querySelectorAll('input'))i.parentNode.querySelector('small').textContent=amount(m.counts[i.value]||0);
  put('export-state','Pratinjau siap');$('export-state').className='chip good';
  put('export-warning',m.reset_years.length?'Tahun '+m.reset_years.map(yearText).join(', ')+' telah direset. Ekspor ini TIDAK mencakup data historis tersebut. Unduh arsip Drive terpisah.':m.scope_year!==null?'Hanya transaksi tahun '+yearText(m.scope_year)+'. Workbook ini bukan untuk mengganti seluruh database lama.':'Seluruh transaksi yang masih tersimpan. Data bertanda uji dan kredensial tidak disertakan. File Drive tidak disalin.');
  exportNoticeV723('Pratinjau siap. Pilih format unduhan.');
 }catch(e){if(seq===exportSequenceV723&&session){put('export-state','Tidak tersedia');$('export-state').className='chip warn';put('export-warning','Ekspor belum siap. Selesaikan Mode Uji Coba dan pastikan migrasi 007 sudah terpasang.');exportNoticeV723(e.message,true);}}finally{if(seq===exportSequenceV723){exportBusyV723=false;exportControlsV723();}}
}
function exportDownloadV723(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportRequestV723(mode){
 const m=exportManifestV723;if(!m||exportBusyV723||!session)return;
 const selected=mode==='legacy'?ExportCoreV723.LEGACY.slice():exportSelectedV723();
 if(!selected.length)return;
 if(mode==='legacy'&&!ExportCoreV723.legacyOK(m,selected))return exportNoticeV723('Pemulihan versi lama belum aman.',true);
 ask('Unduh database privat','File berisi data sekolah yang sensitif. Simpan hanya pada perangkat pengelola yang berwenang. Ini ekspor baca-saja, tidak mengubah database.','UNDUH DATA PRIVAT',()=>runExportV723(mode,m,selected));
}
async function runExportV723(mode,m,selected){
 if(!session||exportBusyV723||m!==exportManifestV723)return;
 const seq=++exportSequenceV723;exportBusyV723=true;exportCanceledV723=false;exportControlsV723();const prog=$('export-progress');prog.hidden=false;prog.value=0;prog.max=1;
 const canceled=()=>seq!==exportSequenceV723||exportCanceledV723||!session;
 try{
  const bundle=await ExportCoreV723.collect({manifest:m,selected,schema:EXPORT_SCHEMA_V723,page:p=>rpc('v723_export_page',p),finish:y=>rpc('v723_export_manifest',{p_year:y}),cancel:canceled,
   progress:({sheet,done,total})=>{if(!canceled()){prog.max=Math.max(1,total);prog.value=done;exportNoticeV723('Memeriksa '+sheet+' · '+amount(done)+' / '+amount(total)+' baris…');}}});
  if(canceled())return;
  exportNoticeV723('Jumlah baris dan konsistensi data telah diperiksa. Menyiapkan file…');
  await new Promise(r=>setTimeout(r,30));if(canceled())return;
  const blob=mode==='json'?new Blob([JSON.stringify(bundle)],{type:'application/json'}):ExportCoreV723.workbook(bundle,mode==='legacy');
  if(canceled())return;
  const stamp=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const name='SIMGURU-'+(mode==='legacy'?'V5.8.3.2':'V7.2.3')+'-'+(m.scope_year===null?'semua-tersimpan':m.scope_year)+'-'+stamp+'.'+(mode==='json'?'json':'xlsx');
  exportDownloadV723(blob,name);exportNoticeV723('File disiapkan: '+amount(bundle.total_rows)+' baris. Periksa unduhan pada browser. SHA-256 setiap sheet tersedia dalam JSON/InfoEkspor Excel.');
 }catch(e){if(!canceled()){exportNoticeV723(e.message,true);exportManifestV723=null;put('export-state','Pratinjau perlu diulang');}}finally{if(seq===exportSequenceV723){if(exportCanceledV723)exportNoticeV723('Ekspor dibatalkan; tidak ada file parsial.');exportBusyV723=false;prog.hidden=true;exportControlsV723();}}
}
for(const name of exportNamesV723){const label=node('label'),input=node('input'),desc=node('span',name),badge=node('small','—','muted');input.type='checkbox';input.checked=true;input.value=name;label.append(input,desc,badge);$('export-kinds').append(label);input.onchange=()=>{$('export-all').checked=exportSelectedV723().length===exportNamesV723.length;exportControlsV723();};}
$('export-all').onchange=()=>{for(const i of $('export-kinds').querySelectorAll('input'))i.checked=$('export-all').checked;exportControlsV723();};
$('export-year').onchange=loadExportV723;$('export-refresh').onclick=loadExportV723;
for(const mode of ['json','excel','legacy'])$('export-'+mode).onclick=()=>exportRequestV723(mode);
$('export-cancel').onclick=()=>{exportCanceledV723=true;exportNoticeV723('Membatalkan setelah halaman yang sedang dimuat selesai…');};
