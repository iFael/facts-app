import {describe,it,expect} from 'vitest';
import {summarizeFinancialDashboard,type FinancialBankRow} from './dashboard-data';

const base:FinancialBankRow={
  id:'a',occurred_at:'2026-11-05',amount_cents:120000,
  direction:'outgoing',tx_status:'POSTED',institution:'Mercado Pago',
  description:null,category:'Rent',foreign_charge:false,
};
describe('Financial dashboard classification',()=>{
  it('includes only explicit housing categories for the selected month',()=>{
    const result=summarizeFinancialDashboard([
      base,
      {...base,id:'b',category:'Condominium',amount_cents:50000},
      {...base,id:'c',category:'Clothing',amount_cents:70000},
      {...base,id:'d',category:'Same person transfer',amount_cents:90000},
    ],'2026-11');
    expect(result.housingCents).toBe(170000);
    expect(result.housing.map(x=>x.label)).toEqual(['Aluguel','Condomínio']);
    expect(result.outgoingCents).toBe(240000);
    expect(result.rawOutgoingCents).toBe(330000);
    expect(result.excluded.internal.outgoing).toBe(90000);
  });
  it('excludes pending, foreign, wrong month and nonpositive entries',()=>{
    const result=summarizeFinancialDashboard([
      base,{...base,id:'b',tx_status:'PENDING'},
      {...base,id:'c',foreign_charge:true},
      {...base,id:'d',occurred_at:'2026-10-30'},
      {...base,id:'e',amount_cents:0},
    ],'2026-11');
    expect(result.postedCount).toBe(1);
  });
  it('does not count incoming transfers as housing expenses',()=>{
    const result=summarizeFinancialDashboard([
      {...base,direction:'incoming'},
    ],'2026-11');
    expect(result.housingCents).toBe(0);
    expect(result.incomingCents).toBe(120000);
  });
  it('rejects invalid month',()=>{
    expect(()=>summarizeFinancialDashboard([],'2026-13')).toThrow('INVALID_MONTH');
  });
});

it('separa reservas, faturas, investimentos e débitos externos sem perder o bruto',()=>{
 const rows=[
  {...base,id:'1',amount_cents:300000,category:'Clothing',operation_type:'TRANSFERENCIA_SALDO_RESERVADO'},
  {...base,id:'2',amount_cents:300000,category:'Same person transfer - CASH',direction:'incoming'},
  {...base,id:'3',amount_cents:12345,category:'Services',description:'Pagamento de fatura Cartão de crédito'},
  {...base,id:'4',amount_cents:12345,category:'Transfers',description:'PAGAMENTO COM SALDO',direction:'incoming'},
  {...base,id:'5',amount_cents:500,category:'Investments'},
  {...base,id:'6',amount_cents:12345,category:'Groceries'},
  {...base,id:'7',amount_cents:20000,category:'Transfer - PIX',direction:'incoming',occurred_at:'2026-10-02'},
  {...base,id:'8',amount_cents:90000,occurred_at:'2026-12-02'}
 ];
 const result=summarizeFinancialDashboard(rows,'','2026-11-30');
 expect(result.incomingCents).toBe(20000);
 expect(result.outgoingCents).toBe(12345);
 expect(result.rawIncomingCents).toBe(332345);
 expect(result.rawOutgoingCents).toBe(325190);
 expect(result.excluded.cardSettlement).toEqual({incoming:12345,outgoing:12345});
 expect(result.monthly).toEqual([{month:'2026-11',incomingCents:0,outgoingCents:12345},{month:'2026-10',incomingCents:20000,outgoingCents:0}]);
 expect(summarizeFinancialDashboard(rows,'2026-11').incomingCents).toBe(0);
});
