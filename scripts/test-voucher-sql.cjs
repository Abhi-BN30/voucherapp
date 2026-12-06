const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const name = `voucher-sql-test-${process.pid}-${Date.now()}`;
let started = false;
function docker(...args) { return execFileSync('docker', args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim(); }
function query(text) { return execFileSync('docker', ['exec', '-i', name, 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1'], {input: text, encoding:'utf8', stdio:['pipe','pipe','pipe']}).trim(); }
function quote(value) {
 if (value === null) return 'NULL';
 if (Array.isArray(value)) return `ARRAY[${value.map(quote).join(',')}]`;
 if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
 if (typeof value === 'number') return String(value);
 return "'" + String(value).replaceAll("'", "''") + "'";
}
function extract(path, contains, index=0) {
 const text=readFileSync(path,'utf8');
 const queries=[...text.matchAll(/\bsql`([\s\S]*?)`/g)].map(x=>x[1]).filter(x=>x.includes(contains));
 if (!queries[index]) throw new Error(`Query not found: ${path} ${contains} ${index}`);
 return queries[index];
}
function bind(text, params) {
 return text.replace(/\$\{([\s\S]*?)\}/g, (_, raw)=>{
  const key=raw.trim().replace(/\s+/g,' ');
  if (!(key in params)) throw new Error(`Missing test binding: ${key}`);
  return quote(params[key]);
 });
}
try {
 docker('run','-d','--name',name,'-e','POSTGRES_PASSWORD=local-test-only','postgres:16-alpine'); started=true;
 let ready=false; for(let i=0;i<30;i++){try{if(query('SELECT 1;') !== '1') throw new Error('Not ready');ready=true;break;}catch{execFileSync('node',['-e','setTimeout(()=>{},500)']);}}
 if(!ready) throw new Error('Test PostgreSQL container did not start');
 query(readFileSync('scripts/schema.sql','utf8'));
 query(`ALTER TABLE vouchers ADD COLUMN attachment_data BYTEA, ADD COLUMN attachment_mime_type TEXT, ADD COLUMN attachment_file_name TEXT;`);
 query(readFileSync('scripts/voucher-bills.sql','utf8'));
 query(readFileSync('scripts/voucher-audit.sql','utf8'));
 query(`INSERT INTO users(username,name,pin_hash) VALUES ('test','Test User','hash'),('other','Other','hash');`);
 const create=extract('app/api/vouchers/route.ts','WITH saved_voucher AS');
 const update=extract('app/api/vouchers/[id]/route.ts','WITH old_voucher AS');
 const archive=extract('app/api/vouchers/[id]/route.ts','WITH changed AS',0);
 const restore=extract('app/api/vouchers/[id]/route.ts','WITH changed AS',1);
 const base={ 'session.userId':1, payee:'Ram',amount:100,amountInWords:'One hundred',typeOfPayee:'Civil',
  'typeOfPayee === "Custom" ? customPayeeType : null':null, modeOfPayment:'Cash',towards:'Materials',payeePan:null,tds:null,
  voucherDate:'2026-01-02','attachment.data':'\\x0102','attachment.mimeType':'image/png','attachment.fileName':'proof.png',
  bills:JSON.stringify([{file_name:'old.pdf',mime_type:'application/pdf',data:'JVBERg=='}]) };
 query(bind(create,base));
 assert.equal(query(`SELECT count(*) FROM voucher_audit WHERE action='created' AND actor_id=1 AND after_data->>'payee'='Ram' AND details->'bills_added' ? 'old.pdf' AND details->>'proof_action'='added'`),'1');
 const changes={...base,id:1,payee:'Ram updated',amount:120,amountInWords:'One hundred twenty',removeAttachment:true,
  'attachmentData !== undefined':false,'attachmentData ?? null':null,'attachmentMimeType ?? null':null,'attachmentFileName ?? null':null,
  removeBillIds:[1],bills:JSON.stringify([{file_name:'new.jpg',mime_type:'image/jpeg',data:'AQID'}])};
 query(bind(update,changes));
 query(bind(update,{...changes,id:1,'session.userId':2}));
 assert.equal(query(`SELECT count(*) FROM voucher_audit WHERE action='updated'`),'1');
 assert.equal(query(`SELECT count(*) FROM voucher_audit WHERE action='updated' AND before_data->>'payee'='Ram' AND after_data->>'payee'='Ram updated' AND details->'bills_removed' ? 'old.pdf' AND details->'bills_added' ? 'new.jpg' AND details->>'proof_action'='removed'`),'1');
 assert.equal(query(`SELECT count(*) FROM voucher_bills WHERE voucher_id=1 AND file_name='new.jpg'`),'1');
 query(`ALTER TABLE voucher_audit ADD CONSTRAINT fail_test CHECK (action <> 'updated') NOT VALID;`);
 assert.throws(() => query(bind(update, {...changes, payee:'Must roll back'})));
 assert.equal(query(`SELECT payee FROM vouchers WHERE voucher_id=1`),'Ram updated');
 assert.equal(query(`SELECT count(*) FROM voucher_bills WHERE voucher_id=1 AND file_name='new.jpg'`),'1');
 query(`ALTER TABLE voucher_audit DROP CONSTRAINT fail_test;`);
 query(`INSERT INTO vouchers(created_by,payee,amount,amount_in_words,type_of_payee,mode_of_payment,towards,voucher_date) VALUES (1,'Other',40,'Forty','Steel','UPI','Work','2025-12-31'),(2,'Private',999,'Private','Civil','Cash','Work','2026-01-01');`);
 const list=extract('app/api/vouchers/route.ts','u.username AS created_by_username');
 const exp=extract('app/api/vouchers/export/route.ts','SELECT voucher_id,voucher_date,payee,type_of_payee');
 const common={'session.userId':1,'s.userId':1,archived:false,p:null,fromDate:null,toDate:null,f:null,t:null,
  types:['Civil','Steel'],modes:['Cash','UPI'],'today || null':null,'filters.payee':null,'filters.minAmount':null,'filters.maxAmount':null,'filters.bills':'','filters.proof':''};
 function count(sql,params){return query(`SELECT count(*) FROM (${bind(sql,params)}) AS matches;`)}
 for (const sql of [list,exp]) {
  assert.equal(count(sql,common),'2');
  assert.equal(count(sql,{...common,'filters.bills':'present','filters.proof':'missing','filters.minAmount':'100'}),'1');
  assert.equal(count(sql,{...common,'filters.bills':'missing','filters.proof':'missing',types:['Steel'],modes:['UPI']}),'1');
  assert.equal(count(sql,{...common,'filters.payee':'%Ram%','filters.maxAmount':'100'}),'0');
 }
 const top=extract('app/api/dashboard/route.ts','SELECT MIN(BTRIM(payee))');
 assert.equal(query(`SELECT string_agg(payee, ',' ORDER BY amount DESC) FROM (${bind(top,common)}) p;`),'Ram updated,Other');
 const cmp=extract('app/api/dashboard/route.ts','WITH bounds AS');
 const comparison=query(`SELECT current_amount,previous_amount,previous_start,previous_end FROM (${bind(cmp,{...common,fromDate:'2026-01-01',toDate:'2026-01-03'})}) c;`);
 assert.equal(comparison,'120.00|40.00|2025-12-29|2025-12-31');
 const defaultComparison=query(`SELECT current_start,current_end,previous_start,previous_end FROM (${bind(cmp,{...common,fromDate:null,toDate:null})}) c;`);
 assert.match(defaultComparison, /^\d{4}-\d{2}-01\|\d{4}-\d{2}-\d{2}\|\d{4}-\d{2}-01\|\d{4}-\d{2}-\d{2}$/);
 const leapComparison=query(`SELECT current_start,current_end,previous_start,previous_end FROM (${bind(cmp,{...common,fromDate:null,toDate:null,'today || null':'2024-03-15'})}) c;`);
 assert.equal(leapComparison,'2024-03-01|2024-03-31|2024-02-01|2024-02-29');
 query(bind(archive,{'session.userId':1,id:1}));
 assert.equal(query(`SELECT count(*) FROM voucher_audit WHERE voucher_id=1 AND action='archived'`),'1');
 assert.equal(count(list,{...common,archived:true}),'1');
 assert.equal(count(exp,{...common,archived:true}),'1');
 query(bind(restore,{'session.userId':1,id:1}));
 assert.equal(query(`SELECT count(*) FROM voucher_audit WHERE voucher_id=1 AND action='restored'`),'1');
 assert.equal(query(`SELECT count(*) FROM voucher_audit WHERE voucher_id=1`),'4');
 console.log('Disposable PostgreSQL: creation, edits, attachments, audit, filters, exports, comparison and archive/restore passed.');
} catch(e) { console.error(e.stderr?.toString() || e.stack || e.message); process.exitCode=1; }
finally { if(started) { try{docker('rm','-f',name);}catch(e){console.error(`Remove test container ${name} manually:`,e.message);process.exitCode=1;} } }

