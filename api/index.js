// Rota antiga DESATIVADA: evita que as chamadas públicas legadas exponham dados do Google Sheets.
export default function handler(req,res){res.status(410).json({error:'API antiga desativada. Use autenticação e o banco Supabase.'})}
