import {createClient} from '@supabase/supabase-js';
const email=username=>`${username}@usuarios.mariajose.app`;
const json=(res,status,data)=>res.status(status).json(data);
export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Método inválido'});
 try{
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw Error('Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY na Vercel.');
  const adminDb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const jwt=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  if(!jwt)return json(res,401,{error:'Sessão necessária'});
  const {data:userData,error:userError}=await adminDb.auth.getUser(jwt);
  if(userError||!userData.user)return json(res,401,{error:'Sessão inválida'});
  const {data:actor,error:pe}=await adminDb.from('profiles').select('id,is_admin,active').eq('id',userData.user.id).single();
  if(pe||!actor?.is_admin||!actor.active)return json(res,403,{error:'Ação exclusiva da administradora'});
  const {action,username,password,display_name,company_id}=req.body||{};
  const clean=String(username||'').trim().toLowerCase();
  if(!/^[a-z][a-z0-9_.-]{2,31}$/.test(clean))return json(res,400,{error:'Usuário deve conter 3 a 32 caracteres'});
  const {data:existing,error:ee}=await adminDb.from('profiles').select('*').eq('username',clean).maybeSingle();
  if(ee)throw ee;
  if(action==='assign_company'){
    if(!existing)return json(res,404,{error:'Usuário não encontrado'});
    if(!/^[0-9a-f-]{36}$/i.test(String(company_id||'')))return json(res,400,{error:'Empresa inválida'});
    const {error}=await adminDb.from('company_members').upsert({company_id,user_id:existing.id},{onConflict:'company_id,user_id'});
    if(error)throw error;return json(res,200,{ok:true});
  }
  if(action==='disable'){
    if(!existing||existing.is_admin)return json(res,400,{error:'Usuário não encontrado ou protegido'});
    const {error}=await adminDb.from('profiles').update({active:false}).eq('id',existing.id);if(error)throw error;
    // Revoga sessões futuras ao bloquear login pela API; DB RLS já nega usuário inativo.
    return json(res,200,{ok:true});
  }
  if(action==='activate'){
    if(!existing)return json(res,404,{error:'Usuário não encontrado'});
    const {error}=await adminDb.from('profiles').update({active:true}).eq('id',existing.id);if(error)throw error;return json(res,200,{ok:true});
  }
  if(!['create','reset_password'].includes(action))return json(res,400,{error:'Ação inválida'});
  if(typeof password!=='string'||password.length<12)return json(res,400,{error:'Senha deve ter no mínimo 12 caracteres'});
  if(action==='reset_password'){
    if(!existing)return json(res,404,{error:'Usuário não encontrado'});
    const {error}=await adminDb.auth.admin.updateUserById(existing.id,{password});if(error)throw error;return json(res,200,{ok:true});
  }
  if(existing)return json(res,409,{error:'Nome de usuário já cadastrado'});
  const name=String(display_name||clean).trim().slice(0,80);
  const {data:created,error:ce}=await adminDb.auth.admin.createUser({email:email(clean),password,email_confirm:true});if(ce)throw ce;
  const {error:ins}=await adminDb.from('profiles').insert({id:created.user.id,username:clean,display_name:name,is_admin:false,active:true});if(ins)throw ins;
  if(company_id){const {error:me}=await adminDb.from('company_members').insert({company_id,user_id:created.user.id});if(me)throw me;}
  return json(res,200,{ok:true});
 }catch(e){console.error('users API',e.message);return json(res,500,{error:'Falha ao processar o usuário. Consulte os Logs da Vercel.'})}
}
