export type FinancialBankRow={
  id:string;
  occurred_at:string;
  amount_cents:number;
  direction:string;
  tx_status:string;
  institution:string|null;
  description:string|null;
  category:string|null;
  foreign_charge:boolean|null;
  operation_type?:string|null;
};
export type HousingLine={label:string;amountCents:number;count:number};
const housingLabels:Record<string,string>={
  rent:'Aluguel',
  condominium:'Condomínio',
  electricity:'Energia',
  'electricity bills':'Energia',
  'water and sewage':'Água e esgoto',
  'water bills':'Água',
  'natural gas':'Gás',
  'home insurance':'Seguro residencial',
  'home maintenance':'Manutenção residencial',
  'property tax':'Impostos do imóvel',
};
export type BankMovementKind='external'|'internal'|'cardSettlement'|'investment';
export function bankMovementKind(row:FinancialBankRow):BankMovementKind {
  const category=(row.category??'').trim().toLowerCase();
  const operation=(row.operation_type??'').trim().toUpperCase();
  const description=(row.description??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  if(operation==='PAGAMENTO_FATURA'||category==='credit card payment'||description.startsWith('pagamento de fatura')||description==='pagamento com saldo')return 'cardSettlement';
  if(operation==='TRANSFERENCIA_SALDO_RESERVADO'||category==='same person transfer'||category.startsWith('same person transfer -')||category==='transfer - internal')return 'internal';
  if(category==='investments'||operation==='RESGATE_APLIC_FINANCEIRA'||operation==='RENDIMENTO_APLIC_FINANCEIRA')return 'investment';
  return 'external';
}
export function summarizeFinancialDashboard(rows:readonly FinancialBankRow[],month:string,throughDate?:string){
  if(month&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new Error('INVALID_MONTH');
  const posted=rows.filter(row=>row.tx_status==='POSTED'&&row.foreign_charge!==true&&
    (!month||row.occurred_at.startsWith(month))&&(!throughDate||row.occurred_at<=throughDate)&&Number.isSafeInteger(row.amount_cents)&&row.amount_cents>0);
  const housing=new Map<string,HousingLine>();
  const recent=[...posted].sort((a,b)=>b.occurred_at.localeCompare(a.occurred_at)).slice(0,7);
  let incomingCents=0,outgoingCents=0,rawIncomingCents=0,rawOutgoingCents=0;
  const excluded={internal:{incoming:0,outgoing:0},cardSettlement:{incoming:0,outgoing:0},investment:{incoming:0,outgoing:0}};
  const monthly=new Map<string,{month:string;incomingCents:number;outgoingCents:number}>();
  for(const row of posted){
    if(row.direction!=='incoming'&&row.direction!=='outgoing')continue;
    if(row.direction==='incoming')rawIncomingCents+=row.amount_cents;else rawOutgoingCents+=row.amount_cents;
    const kind=bankMovementKind(row);
    if(kind!=='external'){excluded[kind][row.direction]+=row.amount_cents;continue;}
    const key=row.occurred_at.slice(0,7),bucket=monthly.get(key)??{month:key,incomingCents:0,outgoingCents:0};
    monthly.set(key,bucket);
    if(row.direction==='incoming'){incomingCents+=row.amount_cents;bucket.incomingCents+=row.amount_cents;}
    if(row.direction==='outgoing'){
      outgoingCents+=row.amount_cents;bucket.outgoingCents+=row.amount_cents;
      const label=housingLabels[(row.category??'').trim().toLowerCase()];
      if(label){
        const line=housing.get(label)??{label,amountCents:0,count:0};
        line.amountCents+=row.amount_cents;
        line.count++;
        housing.set(label,line);
      }
    }
  }
  return {
    incomingCents,outgoingCents,rawIncomingCents,rawOutgoingCents,excluded,monthly:[...monthly.values()].sort((a,b)=>b.month.localeCompare(a.month)),
    housing:[...housing.values()].sort((a,b)=>b.amountCents-a.amountCents),
    housingCents:[...housing.values()].reduce((sum,value)=>sum+value.amountCents,0),
    recent,postedCount:posted.length,
  };
}
