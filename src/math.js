export function money(v){return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(v)||0)}
export function n(v){const a=Number(v);return Number.isFinite(a)?a:0}
export function priceCalc(groups={},margin=0,practiced=null){
  const ids=['direto','administrativo','financeiro','tributario','comercial'];
  const totals=Object.fromEntries(ids.map(k=>[k,(groups[k]||[]).reduce((s,r)=>s+n(r.value),0)]));
  const cost=totals.direto,expenses=totals.administrativo+totals.financeiro+totals.tributario+totals.comercial;
  const marginN=n(margin);const valid=cost>=0&&marginN>=0&&expenses>=0&&expenses+marginN<100&&ids.every(k=>(groups[k]||[]).every(r=>n(r.value)>=0));
  const price=valid?cost/(1-(expenses+marginN)/100):null;
  const actual=practiced===''||practiced==null?null:n(practiced);
  return {totals,cost,expenses,margin:marginN,price,valid,profit:valid?price*marginN/100:null,markup:valid&&cost>0?price/cost:null,actual,actualProfit:actual==null?null:actual*(1-expenses/100)-cost};
}
export const net=(gross=0,discount=0,addition=0)=>Math.max(0,Math.round((n(gross)-n(discount)+n(addition))*100)/100);
export const commission=(netAmount,rate)=>Math.round(n(netAmount)*n(rate))/100;
export function periodTotals(rows){return rows.reduce((a,r)=>{if(r.status==='cancelado')return a;a.gross+=n(r.gross_amount);a.net+=n(r.net_amount);a.paid+=n(r.paid_amount);a.count++;return a},{gross:0,net:0,paid:0,count:0})}
