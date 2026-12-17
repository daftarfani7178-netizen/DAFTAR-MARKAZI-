import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import book from '../shared/contract-price-book.cjs';
const p=book.createPriceBook(),raw={list:'فهرست کارگاهی',year:'۱۴۰۵',code:'۰۰۱',desc:'اجرای دیوار',unit:'مترمربع',price:150000};
test('rate versions retain historical snapshots and preserve leading zero codes',()=>{
 const id=randomUUID(),a=p.put(undefined,raw,id),row=p.snapshot(a,id,1,12.5,randomUUID());
 const b=p.put(a,{...raw,year:'1405',code:'001',price:160000},randomUUID());
 assert.equal(b.rows.length,2);assert.equal(b.rows[0].archived,true);assert.equal(b.rows[1].id,id);assert.equal(b.rows[1].revision,2);
 assert.equal(row.price,150000);assert.equal(row.dmPriceRef.code,'۰۰۱');assert.equal(p.amount(row.price,row.qty),1875000);
 assert.throws(()=>p.snapshot(b,id,1,1,randomUUID()),/فعال/);
 const c=p.archive(b,id);assert.equal(c.rows.filter(r=>!r.archived).length,0);
 const d=p.put(c,{...raw,code:'1'},randomUUID());assert.equal(d.rows.length,3);assert.notEqual(d.rows[2].id,id);
});
test('rate validation rejects negative, noninteger or duplicate active rates',()=>{
 assert.throws(()=>p.put(undefined,{...raw,price:-1},randomUUID()));
 assert.throws(()=>p.put(undefined,{...raw,price:1.5},randomUUID()));
 const b=p.put(undefined,raw,randomUUID());assert.throws(()=>p.validate({version:1,rows:[...b.rows,{...b.rows[0],id:randomUUID()}]}));
 assert.throws(()=>p.amount(Number.MAX_SAFE_INTEGER,2));
});
