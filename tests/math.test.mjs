import test from 'node:test';import assert from 'node:assert/strict';import {priceCalc,net,commission,periodTotals} from '../src/math.js';
test('precificacao margem sobre venda',()=>{let o=priceCalc({direto:[{value:100}],administrativo:[{value:10}],tributario:[{value:8}]},20);assert.equal(o.price,100/0.62)});
test('soma percentual inviavel',()=>{assert.equal(priceCalc({direto:[{value:100}],tributario:[{value:90}]},20).valid,false)});
test('venda descontos acrescimos',()=>{assert.equal(net(1500,200,50),1350)});
test('comissao 6 por cento',()=>{assert.equal(commission(1350,6),81)});
test('pedidos cancelados fora total',()=>{assert.equal(periodTotals([{net_amount:100,paid_amount:60,gross_amount:130,status:'aberto'},{net_amount:50,status:'cancelado'}]).net,100)});
