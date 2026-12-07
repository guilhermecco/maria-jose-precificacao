import {createClient} from '@supabase/supabase-js';
import {randomBytes,randomUUID} from 'node:crypto';
const email=username=>`${username}@usuarios.mariajose.app`;
const json=(res,status,data)=>res.status(status).json(data);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Método inválido'});
 try{
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return json(res,503,{error:'Servidor sem conexão administrativa com Supabase. Verifique as variáveis da Vercel.'});
  const adminDb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const jwt=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  if(!jwt)return json(res,401,{error:'Entre no aplicativo novamente.'});
  const {data:userData,error:userError}=await adminDb.auth.getUser(jwt);
  if(userError||!userData?.user)return json(res,401,{error:'Sessão expirada. Entre novamente.'});
  const actorId=userData.user.id;
  const {data:actor,error:pe}=await adminDb.from('profiles').select('id,username,is_admin,active,login_enabled,can_manage_sellers').eq('id',actorId).maybeSingle();
  if(pe)throw pe;
  if(!actor?.active||actor.login_enabled===false)return json(res,403,{error:'Perfil sem autorização de acesso.'});
  const isAdmin=actor.is_admin===true,manager=actor.can_manage_sellers===true&&['marcos','thalia'].includes(String(actor.username||'').toLowerCase());
  const {action,username,password,display_name,company_id}=req.body||{};
  if(!uuid.test(String(company_id||'')))return json(res,400,{error:'Empresa inválida.'});
  const {data:membership,error:me}=await adminDb.from('company_members').select('company_id').eq('company_id',company_id).eq('user_id',actorId).maybeSingle();
  if(me)throw me;
  if(!isAdmin&&!membership)return json(res,403,{error:'Você não pertence a esta empresa.'});
  // Maria, Marcos e Thalia podem criar vendedores sem login. Outras ações continuam exclusivas de Maria.
  if(!isAdmin&&!(manager&&action==='create_offline'))return json(res,403,{error:'Ação exclusiva da administradora.'});
  if(action==='create_offline'){
    const name=String(display_name||'').trim().replace(/\s+/g,' ');
    if(name.length<2||name.length>80)return json(res,400,{error:'Informe nome de vendedor com 2 a 80 caracteres.'});
    const synthetic='offline_'+randomUUID().replaceAll('-','');
    const secret=randomBytes(48).toString('base64url'); // Não exibido nem transmitido ao funcionário.
    const {data:created,error:ce}=await adminDb.auth.admin.createUser({email:email(synthetic),password:secret,email_confirm:true});
    if(ce)throw ce;
    try{
      const {error:ins}=await adminDb.from('profiles').upsert({id:created.user.id,username:synthetic,display_name:name,is_admin:false,active:true,login_enabled:false,can_manage_sellers:false},{onConflict:'id'});if(ins)throw ins;
      const {error:memberError}=await adminDb.from('company_members').upsert({company_id,user_id:created.user.id},{onConflict:'company_id,user_id'});if(memberError)throw memberError;
    }catch(e){await adminDb.auth.admin.deleteUser(created.user.id).catch(()=>{});throw e;}
    return json(res,200,{ok:true,id:created.user.id});
  }
  const clean=String(username||'').trim().toLowerCase();
  if(!/^[a-z][a-z0-9_.-]{2,31}$/.test(clean))return json(res,400,{error:'Usuário deve conter 3 a 32 caracteres.'});
  const {data:existing,error:ee}=await adminDb.from('profiles').select('*').eq('username',clean).maybeSingle();
  if(ee)throw ee;
  if(action==='assign_company'){
    if(!existing||existing.login_enabled===false)return json(res,404,{error:'Usuário com login não encontrado.'});
    const {error}=await adminDb.from('company_members').upsert({company_id,user_id:existing.id},{onConflict:'company_id,user_id'});
    if(error)throw error;return json(res,200,{ok:true});
  }
  if(action==='disable'||action==='activate'){
    if(!existing||existing.is_admin)return json(res,400,{error:'Usuário não encontrado ou protegido.'});
    const {error}=await adminDb.from('profiles').update({active:action==='activate'}).eq('id',existing.id);if(error)throw error;
    return json(res,200,{ok:true});
  }
  if(!['create','reset_password'].includes(action))return json(res,400,{error:'Ação desconhecida.'});
  if(typeof password!=='string'||password.length<12)return json(res,400,{error:'Senha deve ter no mínimo 12 caracteres.'});
  if(action==='reset_password'){
    if(!existing||existing.login_enabled===false)return json(res,404,{error:'Conta com login não encontrada.'});
    const {error}=await adminDb.auth.admin.updateUserById(existing.id,{password});if(error)throw error;return json(res,200,{ok:true});
  }
  if(existing)return json(res,409,{error:'Nome de usuário já cadastrado.'});
  const name=String(display_name||clean).trim().slice(0,80);
  const {data:created,error:ce}=await adminDb.auth.admin.createUser({email:email(clean),password,email_confirm:true});if(ce)throw ce;
  try{
    const {error:ins}=await adminDb.from('profiles').insert({id:created.user.id,username:clean,display_name:name,is_admin:false,active:true,login_enabled:true,can_manage_sellers:false});if(ins)throw ins;
    const {error:memberError}=await adminDb.from('company_members').upsert({company_id,user_id:created.user.id},{onConflict:'company_id,user_id'});if(memberError)throw memberError;
  }catch(e){await adminDb.auth.admin.deleteUser(created.user.id).catch(()=>{});throw e;}
  return json(res,200,{ok:true});
 }catch(e){console.error('users API',e.message);return json(res,500,{error:'Falha ao cadastrar ou administrar vendedor. Verifique os Logs da Vercel.'})}
}
