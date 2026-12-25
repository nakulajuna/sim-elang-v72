'use strict';
(() => {
 const $=id=>document.getElementById(id),status=t=>$('status').textContent=t;
 const hash=new URLSearchParams(location.hash.slice(1)), type=hash.get('type');
 let access=hash.get('access_token');
 history.replaceState(null,'',location.pathname);
 const expire=()=>{access=null;$('password-form').hidden=true;status('Tautan tidak valid atau telah kedaluwarsa. Hubungi administrator sekolah untuk undangan atau reset baru.');};
 const valid=()=>typeof SIMGURU_PROJECT_URL==='string'&&/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(SIMGURU_PROJECT_URL)&&typeof SIMGURU_PUBLIC_KEY==='string'&&!SIMGURU_PUBLIC_KEY.startsWith('sb_secret_');
 async function req(path,method='GET',body){
  const r=await fetch(SIMGURU_PROJECT_URL.replace(/\/$/,'')+'/auth/v1/'+path,{method,headers:{apikey:SIMGURU_PUBLIC_KEY,Authorization:'Bearer '+access,'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!r.ok)throw Object.assign(Error('Permintaan gagal'),{status:r.status});
  return r;
 }
 async function init(){
  if(!access||!['invite','recovery'].includes(type)||!valid())return expire();
  try{const user=await (await req('user')).json();if(!user.id||!user.email_confirmed_at)return expire();$('heading').textContent=type==='recovery'?'Atur ulang password':'Aktifkan akun';status('Akun terverifikasi: '+user.email+'. Pastikan email ini milik Anda sebelum membuat password.');$('password-form').hidden=false;}catch{expire();}
 }
 $('password-form').onsubmit=async e=>{
  e.preventDefault();if(!access)return expire();const pw=$('password').value,repeat=$('repeat').value;
  if(pw.length<12||pw!==repeat){status('Password minimal 12 karakter dan kedua isian harus sama.');return;}
  $('save').disabled=true;
  try{await req('user','PUT',{password:pw});try{await req('logout?scope=local','POST',{});}catch{}access=null;$('password').value=$('repeat').value='';$('password-form').hidden=true;status('Password berhasil disimpan. Kembali ke halaman masuk dan gunakan email serta password baru.');}
  catch(e){if(e.status===401||e.status===403)expire();else status('Password belum dapat dikonfirmasi tersimpan. Periksa koneksi dan coba masuk dengan password baru sebelum meminta reset lagi.');}
  finally{$('save').disabled=false;}
 };
 init();
})();
