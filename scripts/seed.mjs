/** Executar APENAS localmente com SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY. */
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!key)throw Error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no terminal LOCAL.');
const db=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
async function ok(p){const r=await p;if(r.error)throw r.error;return r.data}
const slug='alternativa-capas';
let company=await ok(db.from('companies').select('*').eq('slug',slug).maybeSingle());
if(!company)company=await ok(db.from('companies').insert({name:'ALTERNATIVA CAPAS',slug}).select().single());
await ok(db.from('company_settings').upsert({company_id:company.id,commission_rate:6},{onConflict:'company_id',ignoreDuplicates:true}));
const users=[['maria','Maria José',true,'ADMIN_INITIAL_PASSWORD'],['thalia','Thalia',false,'STAFF_THALIA_PASSWORD'],['marcos','Marcos',false,'STAFF_MARCOS_PASSWORD']];
for(const [username,display_name,is_admin,passKey] of users){
 let p=await ok(db.from('profiles').select('*').eq('username',username).maybeSingle());
 if(!p){const pass=process.env[passKey];if(!pass||pass.length<12)throw Error('Defina '+passKey+' com ao menos 12 caracteres, SOMENTE no terminal local.');
   const created=await ok(db.auth.admin.createUser({email:`${username}@usuarios.mariajose.app`,password:pass,email_confirm:true}));
   p=await ok(db.from('profiles').insert({id:created.user.id,username,display_name,is_admin,active:true}).select().single());
 }
 await ok(db.from('company_members').upsert({company_id:company.id,user_id:p.id},{onConflict:'company_id,user_id'}));
}
const items=JSON.parse(fs.readFileSync(new URL('../seed/pedidos_alternativa_capas.json',import.meta.url),'utf8'));
const rows=items.map(p=>({company_id:company.id,order_number:String(p.numero_pedido),order_date:p.data_pedido,customer:p.cliente,gross_amount:p.valor_bruto,discount_amount:p.desconto||0,addition_amount:p.acrescimo||0,paid_amount:0,status:'aberto',seller_id:null,created_by:null,source:'PEDIDOS DE FATURAMENTO EM ANDAMENTO.xlsx',source_details:{tipo_original:p.tipo_original,nfe_original:p.nfe_original,pago_original:p.pago_original,encerrado_original:p.encerrado_original,linha_origem:p.linha_origem},payment_due:p.previsao_pagamento||null,delivery_due:p.previsao_entrega||null}));
// Upsert seguro: não sobrescreve alterações realizadas após a importação.
const existing=await ok(db.from('orders').select('order_number').eq('company_id',company.id));
const seen=new Set(existing.map(x=>x.order_number));const pending=rows.filter(x=>!seen.has(x.order_number));
if(pending.length)await ok(db.from('orders').insert(pending));
const imported=await ok(db.from('orders').select('order_number,gross_amount,discount_amount,net_amount').eq('company_id',company.id).eq('source','PEDIDOS DE FATURAMENTO EM ANDAMENTO.xlsx'));
const total=k=>Number(imported.reduce((acc,r)=>acc+Number(r[k]||0),0).toFixed(2));
console.log(JSON.stringify({empresa:company.name,linhasFonte:items.length,inseridosAgora:pending.length,registrosHistoricos:imported.length,bruto:total('gross_amount'),descontos:total('discount_amount'),liquido:total('net_amount')},null,2));
if(imported.length!==19||total('net_amount')!==35455.88)console.warn('ATENÇÃO: Divergência no histórico. Confira manualmente antes de publicar.');
