/** Migra produtos do Google Sheets antigo para Supabase. Reexecutável sem duplicar por ID. */
import {createClient} from '@supabase/supabase-js';
import {google} from 'googleapis';
const env=process.env;
for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','GOOGLE_SHEET_ID','GOOGLE_SERVICE_ACCOUNT_JSON'])if(!env[k])throw Error('Variável ausente: '+k);
const supa=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const credentials=JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);credentials.private_key=credentials.private_key?.replace(/\\n/g,'\n');
const auth=new google.auth.GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']});
const sheet=google.sheets({version:'v4',auth});
async function check(p){const r=await p;if(r.error)throw r.error;return r.data}
async function values(range){const r=await sheet.spreadsheets.values.get({spreadsheetId:env.GOOGLE_SHEET_ID,range});return r.data.values||[]}
const slugify=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
const registry=await values("'_EMPRESAS'!A2:F");let count=0;
for(const c of registry){if(!c[0]||!c[1]||!c[2])continue;
 const name=c[1],slug=slugify(name);let company=await check(supa.from('companies').select('*').eq('slug',slug).maybeSingle());
 if(!company){company=await check(supa.from('companies').insert({name,slug}).select().single());await check(supa.from('company_settings').insert({company_id:company.id,commission_rate:6}));}
 let records=await values(`'${String(c[2]).replace(/'/g,"''")}'!A2:K`);
 for(const r of records){if(!r[0]||!r[1])continue;let detail;try{detail=JSON.parse(r[10]||'{}')}catch{console.warn('JSON inválido: '+r[1]);continue}
  const uid=/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(r[0])?r[0]:undefined;
  if(!uid){console.warn('ID não UUID, conferência manual necessária: '+r[1]);continue}
  await check(supa.from('pricing_products').upsert({id:uid,company_id:company.id,name:r[1],channel:r[2]||'',groups:detail.groups||{},margin:Number(detail.margin||r[6]||20),practiced_price:detail.practiced||null},{onConflict:'id'}));count++;
 }
 console.log(`${name}: ${records.filter(x=>x[0]).length} linhas na origem`);
}
console.log('Produtos importados/atualizados: '+count);
