/* V7.2.1: one rotating refresh token per tab; no persistent localStorage or credentials in logs. */
(function (root,factory) {
 const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api; else root.SimguruSession=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 class SessionError extends Error {constructor(message,code){super(message);this.code=code;}}
 function claims(token){try{let s=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');s=s.padEnd(Math.ceil(s.length/4)*4,'=');return JSON.parse(atob(s));}catch{return {};}}
 function dataFrom(r,now){const access=r?.access_token||r?.token, c=claims(access||'');const subject=r?.user?.id||r?.user_id||c.sub;const expiration=Number(c.exp)*1000||now()+Number(r?.expires_in||0)*1000;
  if(typeof access!=='string'||!subject||!Number.isFinite(expiration)||expiration<=0)throw new SessionError('Respons autentikasi tidak valid.','SESSION_INVALID');
  return {access_token:access,refresh_token:typeof r.refresh_token==='string'?r.refresh_token:null,subject:String(subject),expiration,email:String(r?.user?.email||r?.email||'')};
 }
 function rejected(status,data){return status===401 && (data?.code==='AUTH_REQUIRED'||data?.code==='AUTH_EXPIRED'||data?.code==='PGRST301'||data?.code==='PGRST303'||/jwt|token|session|sesi|unauthorized/i.test(String(data?.message||data?.msg||data?.error_description||data?.error||'')));}
 function create({url,key,fetcher=globalThis.fetch.bind(globalThis),now=()=>Date.now(),onChange=()=>{},onExpired=()=>{}}){
  let state=null, generation=0, pending=null, expired=false;
  function snapshot(){return state?{...state}:null;}
  function emit(){onChange(snapshot());}
  function replace(r,expected=null){
   const next=dataFrom(r,now);
   if(!next.refresh_token||next.expiration<=now())throw new SessionError('Respons sesi tidak lengkap. Perbarui backend V7.2.1 dan masuk kembali.','SESSION_INVALID');
   if(expected&&next.subject!==expected)throw new SessionError('Gunakan akun yang sama untuk melanjutkan.','ACCOUNT_CHANGED');
   generation++;pending=null;expired=false;state=next;emit();return snapshot();
  }
  function restore(s){if(!s?.access_token||!s.refresh_token||!s.subject||!Number.isFinite(s.expiration)||claims(s.access_token).sub!==s.subject)return false;generation++;pending=null;expired=false;state={...s};return true;}
  function clear(){generation++;pending=null;state=null;expired=false;emit();}
  function lock(message='Sesi sudah berakhir. Masuk kembali dengan akun yang sama.'){
   if(!expired){expired=true;if(state){state.access_token=null;state.refresh_token=null;state.expiration=0;}emit();onExpired(message);}
   return new SessionError(message,'SESSION_EXPIRED');
  }
  async function refresh(rejectedAccess=null){
   if(!state||expired)throw new SessionError('Silakan masuk kembali.','SESSION_EXPIRED');
   if(rejectedAccess&&state.access_token!==rejectedAccess&&state.expiration>now())return state.access_token;
   if(pending)return pending;
   if(!state.refresh_token)throw lock();
   const gen=generation,old=state;
   const task=(async()=>{
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
    try{
     const res=await fetcher(url.replace(/\/$/,'')+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:old.refresh_token}),cache:'no-store',redirect:'error',signal:ctrl.signal});
     const data=await res.json().catch(()=>null);
     if(gen!==generation||!state)throw new SessionError('Sesi berubah.','SESSION_CHANGED');
     if(!res.ok){
      if([400,401,403].includes(res.status))throw lock();
      throw new SessionError('Layanan autentikasi sibuk atau tidak tersedia. Coba lagi.','SESSION_TEMPORARY');
     }
     const next=dataFrom(data,now);
     if(next.subject!==old.subject||!next.refresh_token||next.expiration<=now())throw lock();
     state={...next,email:next.email||old.email};emit();return state.access_token;
    }catch(e){if(e instanceof SessionError)throw e;throw new SessionError('Koneksi untuk memperbarui sesi gagal. Isian belum dikirim; coba kembali.','SESSION_TEMPORARY');}
    finally{clearTimeout(timer);}
   })();
   pending=task;try{return await task;}finally{if(pending===task)pending=null;}
  }
  async function access(){if(!state||expired)throw new SessionError('Masuk kembali untuk melanjutkan.','SESSION_EXPIRED');const remaining=state.expiration-now();const margin=60000;if(remaining<=margin)return refresh();return state.access_token;}
  async function run(send){
   const gen=generation, first=await access();
   if(gen!==generation)throw new SessionError('Sesi berubah.','SESSION_CHANGED');
   let result=await send(first);
   if(gen!==generation)throw new SessionError('Sesi berubah.','SESSION_CHANGED');
   // Only a verified pre-dispatch auth rejection is retried, never timeouts or arbitrary write failures.
   if(result.authRejected){const token=await refresh(first);if(gen!==generation)throw new SessionError('Sesi berubah.','SESSION_CHANGED');result=await send(token);if(gen!==generation)throw new SessionError('Sesi berubah.','SESSION_CHANGED');if(result.authRejected)throw lock();}
   return result;
  }
  return {replace,restore,clear,snapshot,access,refresh,run,rejected,isExpired:()=>expired};
 }
 return {create,claims,rejected,SessionError};
});
