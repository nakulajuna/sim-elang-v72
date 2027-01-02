/* V7.2.3: logical export client, self-contained OOXML/ZIP writer; no CDN, upload, or cache of data. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ExportCoreV723=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const enc=new TextEncoder(), LEGACY=['Guru','Murid','Kelas','Mapel','Jadwal','JadwalPiket','AbsensiGuru','AbsensiMurid','PiketSiswa','Jurnal','Pelanggaran','JenisPelanggaran','Prestasi','JenisPrestasi','Supervisi','IndikatorSupervisi','TahunAjaran','Pengaturan'];
 const caps={rows:250000,bytes:70*1024*1024,zip:230*1024*1024};
 const value=v=>v===null||v===undefined?'':typeof v==='object'?JSON.stringify(v):String(v);
 async function sha(text){const data=typeof text==='string'?enc.encode(text):text;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');}
 function equal(a,b){return JSON.stringify(a)===JSON.stringify(b);}
 function validCount(n){return Number.isSafeInteger(n)&&n>=0;}
 function legacyOK(m,sheets){return m?.legacy_eligible===true&&m.scope_year===null&&LEGACY.every(s=>sheets.includes(s));}
 function validateLegacy(sheets){
  const keys={Tendik:"id_guru",Guru:'id_guru',Murid:'id_murid',Kelas:'id_kelas',Mapel:'id_mapel',Jadwal:'id_jadwal',JadwalPiket:'id_piket',JenisPelanggaran:'id_jenis',JenisPrestasi:'id_jenis',IndikatorSupervisi:'kode',TahunAjaran:'id_ta',Pengaturan:'kunci'};
  for(const name of LEGACY){const s=sheets[name];if(!s)throw Error('Sheet '+name+' tidak lengkap.');const ix=s.columns.indexOf(keys[name]||'id'), seen=new Set();
   for(const row of s.rows){const id=String(row[ix]||'').trim();if(ix<0||!id||seen.has(id))throw Error('ID kosong/ganda pada '+name+'. Periksa data sebelum ekspor pemulihan.');seen.add(id);}
  }
 }
 async function collect({manifest,selected,schema,page,finish,cancel=()=>false,progress=()=>{},limits=caps}){
  if(!manifest?.fingerprint||!manifest.counts||!selected.length||new Set(selected).size!==selected.length||selected.some(s=>!Object.hasOwn(schema,s)))throw Error('Pratinjau/daftar sheet tidak valid.');
  const wanted=selected.reduce((n,s)=>{const k=manifest.counts[s]??0;if(!validCount(k))throw Error('Jumlah baris tidak valid.');return n+k;},0);
  if(wanted>limits.rows)throw Error('Melebihi '+limits.rows+' baris. Pilih tahun atau sebagian modul, lalu gabungkan dengan alat offline.');
  let bytes=0,done=0;const sheets={};const check=()=>{if(cancel())throw Error('Ekspor dibatalkan. Tidak ada file parsial diunduh.');};
  for(const s of selected){check();const columns=schema[s],rows=[],seen=new Set(),expected=manifest.counts[s]??0;let key=null,year=null;
   while(rows.length<expected){
    check();const r=await page({p_year:manifest.scope_year,p_sheet:s,p_fingerprint:manifest.fingerprint,p_after_key:key,p_after_year:year,p_limit:Math.min(300,expected-rows.length)});check();
    if(r.fingerprint!==manifest.fingerprint||r.sheet!==s||!equal(r.columns,columns)||!Array.isArray(r.rows)||r.rows.length<1||r.rows.length>Math.min(300,expected-rows.length))throw Error('Respons halaman tidak cocok dengan pratinjau: '+s);
    for(const item of r.rows){
     if(typeof item.key!=='string'||!item.key||!item.data||typeof item.data!=='object'||Array.isArray(item.data)||Object.keys(item.data).some(k=>!columns.includes(k)))throw Error('Kolom/kunci tak dikenal pada '+s);
     const k=String(item.year??'')+':'+item.key;if(seen.has(k))throw Error('Baris ganda saat ekspor '+s);seen.add(k);
     const row=columns.map(c=>value(item.data[c]));bytes+=enc.encode(JSON.stringify(row)).byteLength+1;
     if(bytes>limits.bytes)throw Error('Ukuran data melebihi batas browser. Ekspor per tahun/modul lalu gabungkan secara offline.');
     rows.push(row);done++;
    }
    const last=r.rows.at(-1);if(r.last_key!==last.key||String(r.last_year??'')!==String(last.year??'')||(key===r.last_key&&String(year??'')===String(r.last_year??'')))throw Error('Cursor ekspor tidak valid.');
    key=r.last_key;year=r.last_year===null||r.last_year===undefined?null:Number(r.last_year);
    if(year!==null&&!Number.isInteger(year))throw Error('Cursor tahun tidak valid.');
    progress({sheet:s,done,total:wanted});
   }
   // Fixed columns and all cell values stored as strings: deterministic Unicode JSON digest.
   const digest=await sha(JSON.stringify([columns,rows]));sheets[s]={columns,rows,count:rows.length,sha256:digest};
   progress({sheet:s,done,total:wanted});
  }
  check();const after=await finish(manifest.scope_year);check();
  if(after.fingerprint!==manifest.fingerprint||!equal(after.counts,manifest.counts)||!equal(after.reset_years,manifest.reset_years)||after.legacy_eligible!==manifest.legacy_eligible||after.excluded_test!==manifest.excluded_test)throw Error('Data berubah selama ekspor. Tidak ada file parsial diunduh; ulangi pratinjau.');
  return {format:'SIMGURU-LOGICAL-7.2.3',manifest,selected,total_rows:done,sheets,verified_at:new Date().toISOString(),notes:['Data logis, bukan dump PostgreSQL/Auth.','Data master, akun mapping, saldo arsip dan metadata file berlaku global. Transaksi tersaring tahun.','Arsip reset tidak digabung otomatis; file Drive tidak disalin.','Semua nilai sel dipertahankan sebagai teks; kredensial dikecualikan.']};
 }
 const xmlHeader='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const xmlns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 function xml(s){
  const t=String(s);
  if(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/.test(t)||t.length>32767)throw Error('Ada nilai yang tidak dapat ditulis utuh ke Excel (batas/karakter XML). Unduh JSON lalu periksa datanya.');
  // Escape literal OOXML escape sequences so text remains literal on Excel/Sheets import.
  return t.replace(/_x[0-9a-f]{4}_/gi,m=>'_x005F_'+m.slice(1)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;').replace(/\r/g,'&#13;');
 }
 function col(i){let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;}
 function rowXml(row,i,head=false){return '<row r="'+i+'">'+row.map((v,j)=>'<c r="'+col(j)+i+'" s="'+(head?2:1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>';}
 function sheetParts(s){if(s.rows.length+1>1048576||s.columns.length>16384)throw Error('Batas sheet Excel terlampaui.');
  const last=col(s.columns.length-1)+(s.rows.length+1),parts=[enc.encode(xmlHeader+'<worksheet xmlns="'+xmlns+'"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="'+s.columns.length+'" width="20" customWidth="1"/></cols><sheetData>'+rowXml(s.columns,1,true))];
  let buf=[];for(let i=0;i<s.rows.length;i++){buf.push(rowXml(s.rows[i],i+2));if(buf.length===300){parts.push(enc.encode(buf.join('')));buf=[];}}
  if(buf.length)parts.push(enc.encode(buf.join('')));
  parts.push(enc.encode('</sheetData><autoFilter ref="A1:'+last+'"/></worksheet>'));return parts;
 }
 const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
 function crc32(parts){let c=0xffffffff;for(const a of parts)for(let j=0;j<a.length;j++)c=crcTable[(c^a[j])&255]^(c>>>8);return (c^0xffffffff)>>>0;}
 function binary(n){const a=new Uint8Array(n),d=new DataView(a.buffer);return {a,u16:(i,v)=>d.setUint16(i,v,true),u32:(i,v)=>d.setUint32(i,v,true)};}
 function zipStore(files,limit=caps.zip){
  const local=[],central=[];let offset=0,centralBytes=0;
  for(const f of files){const name=enc.encode(f.name),parts=typeof f.content==='string'?[enc.encode(f.content)]:f.content,num=parts.reduce((n,a)=>n+a.length,0);
   if(num>limit||offset+num+name.length+30>limit)throw Error('Ukuran Excel melebihi batas ekspor browser.');
   const crc=crc32(parts),h=binary(30);h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x0800);h.u16(8,0);h.u16(12,33);h.u32(14,crc);h.u32(18,num);h.u32(22,num);h.u16(26,name.length);
   const c=binary(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x0800);c.u16(10,0);c.u16(14,33);c.u32(16,crc);c.u32(20,num);c.u32(24,num);c.u16(28,name.length);c.u32(42,offset);
   local.push(h.a,name,...parts);central.push(c.a,name);offset+=30+name.length+num;centralBytes+=46+name.length;
  }
  const e=binary(22);e.u32(0,0x06054b50);e.u16(8,files.length);e.u16(10,files.length);e.u32(12,centralBytes);e.u32(16,offset);
  return new Blob([...local,...central,e.a],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 function workbook(bundle,legacy=false){
  if(legacy&&!legacyOK(bundle.manifest,Object.keys(bundle.sheets)))throw Error('Ekspor pemulihan V5.8.3.2 memerlukan seluruh tahun/modul, tanpa arsip reset atau saldo carry.');
  if(legacy)validateLegacy(bundle.sheets);
  const infoRows=[['Versi',bundle.format],['Tahun',bundle.manifest.scope_year===null?'Semua tersimpan':String(bundle.manifest.scope_year)],['Fingerprint',bundle.manifest.fingerprint],['Waktu verifikasi',bundle.verified_at],['Tahun reset (tidak disertakan)',(bundle.manifest.reset_years||[]).join(', ')],['Jumlah transaksi uji dikecualikan',String(bundle.manifest.excluded_test??0)],['Catatan','Cadangan logis; bukan backup Auth, arsip reset, dan file Drive.']];
  for(const [n,s] of Object.entries(bundle.sheets))infoRows.push([n,s.count+' baris | SHA-256 '+s.sha256]);
  const names=legacy?LEGACY:Object.keys(bundle.sheets).concat('InfoEkspor');
  const files=[],add=(name,content)=>files.push({name,content});
  add('[Content_Types].xml',xmlHeader+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>');
  add('_rels/.rels',xmlHeader+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  add('xl/workbook.xml',xmlHeader+'<workbook xmlns="'+xmlns+'" xmlns:r="'+rel+'"><sheets>'+names.map((n,i)=>'<sheet name="'+xml(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
  add('xl/_rels/workbook.xml.rels',xmlHeader+'<Relationships xmlns="'+pkg+'">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(names.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>');
  add('xl/styles.xml',xmlHeader+'<styleSheet xmlns="'+xmlns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF23456A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  names.forEach((n,i)=>{
    let sh=n==='InfoEkspor'?{columns:['Keterangan','Nilai'],rows:infoRows}:bundle.sheets[n];
    // V5.8.3.2 cannot interpret effective-dated work schedules. Keep its exact legacy schema.
    if(legacy&&n==='Guru'){const ix=sh.columns.indexOf('hari_kerja_riwayat');if(ix!==-1)sh={columns:sh.columns.filter((_,j)=>j!==ix),rows:sh.rows.map(r=>r.filter((_,j)=>j!==ix))};}
    add('xl/worksheets/sheet'+(i+1)+'.xml',sheetParts(sh));
  });
  return zipStore(files);
 }
 return {collect,workbook,sha,legacyOK,validateLegacy,LEGACY,caps};
});
