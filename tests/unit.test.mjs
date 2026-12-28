import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('index.html','utf8');
const expected=JSON.parse(fs.readFileSync('tests/calibrations.json','utf8'));
const source=html.slice(html.indexOf('const data='),html.indexOf('function refreshProgress'));
function setup(input=source){const c=vm.createContext({localStorage:{getItem:()=>null}});vm.runInContext(input,c);return {run:s=>vm.runInContext(s,c),set:(i,e)=>{c.patch=e;vm.runInContext('Object.assign(state.entries['+i+'],patch)',c)}}}
test('script syntax',()=>new vm.Script(html.split('<script>')[1].split('</script>')[0]));
test('all verified defaults',()=>assert.deepEqual(JSON.parse(setup().run('JSON.stringify(data)')),expected));
for(const [i,d] of expected.entries())test('calculation: '+i+' '+d[0],()=>{const a=setup();const net=d[4]==='EA'?100*d[3]:d[4]==='lbs'?160:10;a.set(i,{unit:'oz',weight:d[2]+net,extra:i===25?32:2});assert.ok(Math.abs(a.run('value('+i+')')-(i===25?10+(32-30.5)/16:i===38?10+2*124/6/16:d[4]==='EA'?102:12))<1e-9)});
for(const [name,patch,want] of [['blank with extra',{weight:'',extra:500},null],['zero loose',{weight:8.8,extra:500},500],['below tare',{weight:8},null],['negative extra',{weight:10,extra:-1},null],['fractional extra',{weight:10,extra:.5},null],['zero factor',{weight:10,factor:0},null],['pounds conversion',{unit:'lbs',weight:14.8/16},100]])test(name,()=>{const a=setup();a.set(0,patch);assert.equal(a.run('value(0)'),want)});
test('completion and combined counts',()=>{const a=setup();assert.equal(a.run('count()'),0);a.set(4,{weight:101.1});assert.equal(a.run('total([4,5])'),null);a.set(5,{weight:0,extra:10});assert.equal(a.run('total([4,5])'),10);assert.equal(a.run('count()'),2)});
test('deliberate regression is detected',()=>{const a=setup(source.replace('Math.round(n/f)','Math.round(n/f)+1'));a.set(0,{weight:14.8});assert.throws(()=>assert.equal(a.run('value(0)'),100))});

test('exact tare and tiny positive net',()=>{const a=setup();a.set(0,{weight:8.8});assert.equal(a.run('value(0)'),0);a.set(0,{weight:8.801});assert.equal(a.run('value(0)'),0)});
test('negative tare and nonnumeric weight rejected',()=>{const a=setup();a.set(0,{weight:10,tare:-1});assert.equal(a.run('value(0)'),null);a.set(0,{weight:'invalid',tare:8.8});assert.equal(a.run('value(0)'),null)});
test('weight based ounces and pounds agree',()=>{const a=setup();a.set(18,{unit:'oz',weight:56.8});assert.equal(a.run('value(18)'),1);a.set(18,{unit:'lbs',weight:56.8/16});assert.equal(a.run('value(18)'),1)});
test('malformed backup shape rejected',()=>{const a=setup();assert.equal(a.run('validate({...state,selected:39})'),false);assert.equal(a.run('validate({...state,entries:state.entries.slice(1)})'),false);assert.equal(a.run('validate({...state,history:[{date:123,report:null}]})'),false)});

for(const [name,patch] of [['negative tare',{tare:-1}],['blank tare',{tare:' '}],['zero factor',{factor:0}],['negative factor',{factor:-1}],['nonnumeric factor',{factor:'oops'}],['infinite factor',{factor:'Infinity'}],['boolean tare',{tare:true}],['invalid weight',{weight:'oops'}]])test('backup rejects '+name,()=>{const a=setup();a.set(0,patch);assert.equal(a.run('validate(state)'),false)});
test('backup rejects changed weight-only factor',()=>{const a=setup();a.set(18,{factor:2});assert.equal(a.run('validate(state)'),false)});
test('backup validates actual calendar dates',()=>{const a=setup();for(const d of ['2026-02-29','2026-04-31','2026-13-01'])assert.equal(a.run('validate({...state,date:'+JSON.stringify(d)+'})'),false);assert.equal(a.run("validate({...state,date:'2028-02-29'})"),true);assert.equal(a.run("validate({...state,history:[{date:'2026-02-30',report:'test'}]})"),false)});
test('backup accepts legacy numeric strings and unfinished numeric counts',()=>{const a=setup();a.set(0,{tare:'8.8',factor:'0.06',weight:'1',extra:'-1'});assert.equal(a.run('validate(state)'),true)});

test('new weight modes and box tare',()=>{const a=setup();a.set(10,{boxType:'without',weight:89.1,extraMode:'oz',extra:32.4});assert.equal(a.run('value(10)'),1250);a.set(9,{boxType:'without',weight:20});assert.equal(a.run('value(9)'),191);a.set(4,{weight:161.9,extraMode:'oz',extra:15.2});assert.equal(a.run('value(4)'),1250);a.set(37,{weight:21});assert.equal(a.run('value(37)'),30)});
test('legacy migration keeps item indexes and EA counts',()=>{const a=setup();a.run('state.entries.pop();state.entries[10].extra=25;state.entries[10].weight=10.9;state=migrate(state)');assert.equal(a.run('validate(state)'),true);assert.equal(a.run('value(10)'),25);assert.equal(a.run('order[6]'),37)});

test('verified little fry full case and flap options',()=>{const a=setup();a.set(9,{weight:141.9});assert.equal(a.run('value(9)'),2000);a.set(9,{boxType:'without',weight:137.4});assert.equal(a.run('value(9)'),2000);a.set(11,{boxType:'without',weight:9.9});assert.equal(a.run('value(11)'),0)});
test('fry migration preserves custom values and counts',()=>{const a=setup();const old=JSON.parse(a.run('JSON.stringify(state)'));delete old.fryCalibrationRevision;old.entries[9].tare=7.2;old.entries[9].factor=.068;old.entries[9].weight='141.9';old.entries[11].factor=.11;old.altTares={9:null,10:8,11:null};const c=vm.createContext({localStorage:{getItem:()=>JSON.stringify(old)}});vm.runInContext(source,c);assert.equal(vm.runInContext('value(9)',c),2000);assert.equal(vm.runInContext('state.entries[11].factor',c),.11);assert.equal(vm.runInContext('state.altTares[10]',c),8);assert.equal(vm.runInContext('state.altTares[11]',c),9.9)});

for(const i of [32,33,34,35,36])test('lid tare '+i,()=>{const a=setup();a.set(i,{unit:'oz',weight:i<=33?20.2:22.1,boxType:'without'});assert.ok(Math.abs(a.run('value('+i+')')-(i===33?16:1))<1e-8);a.set(i,{boxType:'with'});assert.ok(a.run('value('+i+')')<(i===33?16:1))});

test('Cajun measured case, opened bottle, whole bottles and order',()=>{const a=setup();a.set(38,{unit:'oz',weight:2.2,extra:6});assert.equal(a.run('value(38)'),7.75);a.set(38,{weight:18.2});assert.equal(a.run('value(38)'),8.75);a.set(38,{extra:1.5});assert.equal(a.run('value(38)'),null);a.set(38,{unit:'lbs',weight:2.2/16,extra:6});assert.equal(a.run('value(38)'),7.75);assert.equal(a.run('order[order.indexOf(38)+1]'),16)});

test('Onion gross bag and separate tare in both units',()=>{const a=setup();a.set(25,{unit:'oz',weight:96.8,extra:543.7});assert.ok(Math.abs(a.run('value(25)')-37.075)<1e-9);a.set(25,{unit:'lbs',weight:96.8/16,extra:543.7/16});assert.ok(Math.abs(a.run('value(25)')-37.075)<1e-9);a.set(25,{extra:0});assert.equal(a.run('value(25)'),5);a.set(25,{extra:1});assert.equal(a.run('value(25)'),null)});

// Multi-container totals: all calibrated locations, all three inventory units, and eligibility.
for(const [i,d] of expected.entries())test('multi-container eligibility and calculation: '+i+' '+d[0],()=>{
 const a=setup(),net=d[4]==='EA'?100*d[3]:d[4]==='lbs'?160:10;
 a.set(i,{unit:'oz',weight:d[2]+net});
 assert.equal(a.run('containerEligible('+i+')'),d[2]>0);
 if(!d[2]){assert.equal(a.run('addContainer('+i+')'),false);return}
 assert.equal(a.run('addContainer('+i+')'),true);
 assert.equal(a.run('state.entries['+i+'].weight'),'');
 assert.equal(a.run('addContainer('+i+')'),false);
 assert.ok(Math.abs(a.run('value('+i+')')-(d[4]==='EA'?100:10))<1e-9);
 a.set(i,{unit:'lbs',weight:(d[2]+net)/16});
 assert.ok(Math.abs(a.run('value('+i+')')-(d[4]==='EA'?200:20))<1e-9);
 assert.equal(a.run('addContainer('+i+')'),true);
 assert.ok(Math.abs(a.run('value('+i+')')-(d[4]==='EA'?200:20))<1e-9);
 assert.equal(a.run('validate(state)'),true);
});
test('multi-container lids round once, not per container, extra counted once',()=>{
 const a=setup();a.set(0,{weight:8.8+.024,extra:3});assert.equal(a.run('value(0)'),3);
 a.run('addContainer(0)');a.set(0,{weight:8.8+.024});assert.equal(a.run('value(0)'),4);
 a.run('addContainer(0)');assert.equal(a.run('value(0)'),4);
 a.set(0,{weight:8.7});assert.equal(a.run('value(0)'),null);assert.equal(a.run('addContainer(0)'),false);
 a.set(0,{weight:'',extra:1.5});assert.equal(a.run('value(0)'),null);
});
test('mixed fry flap tares and in-use stock',()=>{
 const a=setup();a.set(9,{weight:12.1+64.9,boxType:'with',extraMode:'oz',extra:12.4+6.49});
 a.run('addContainer(9)');a.set(9,{boxType:'without',weight:7.6+64.9});
 assert.equal(a.run('value(9)'),2100);a.run('addContainer(9)');assert.equal(a.run('value(9)'),2100);
 a.run('state.altTares[9]=null');assert.equal(a.run('containerEligible(9)'),false);assert.equal(a.run('value(9)'),2100);
});
test('mixed milkshake lid tares, ounces and pounds',()=>{
 const a=setup();a.set(33,{weight:17.1,boxType:'with'});a.run('addContainer(33)');
 a.set(33,{weight:14.2/16,unit:'lbs',boxType:'without'});assert.ok(Math.abs(a.run('value(33)')-20)<1e-8);
 a.run('addContainer(33)');assert.ok(Math.abs(a.run('value(33)')-20)<1e-8);
});
test('onion opened bag and Cajun full bottles are not repeated',()=>{
 const a=setup();a.set(25,{unit:'oz',weight:96.8,extra:46.5});a.run('addContainer(25)');
 a.set(25,{weight:96.8});assert.equal(a.run('value(25)'),11);a.run('addContainer(25)');assert.equal(a.run('value(25)'),11);
 a.set(38,{unit:'oz',weight:18.2,extra:6});a.run('addContainer(38)');a.set(38,{weight:18.2});
 assert.equal(a.run('value(38)'),9.75);
});
test('undo recovers last weight in current unit and keeps any active weight',()=>{
 const a=setup();a.set(0,{weight:23.9,extra:5});a.run('addContainer(0)');
 a.set(0,{unit:'lbs'});assert.equal(a.run('undoContainer(0)'),true);
 assert.equal(a.run('Number(state.entries[0].weight)'),23.9/16);assert.equal(a.run('value(0)'),257);
 a.run('addContainer(0)');a.set(0,{weight:20.8/16});a.run('undoContainer(0)');
 assert.equal(a.run('state.entries[0].weight'),20.8/16);assert.equal(a.run('value(0)'),205);
});
test('saved gross and tare are immutable snapshots, changed factor remains consistent',()=>{
 const a=setup();a.set(0,{weight:14.8});a.run('addContainer(0)');
 a.set(0,{tare:10,factor:.12});assert.equal(a.run('value(0)'),50);
 a.set(0,{weight:22});assert.equal(a.run('value(0)'),150);
});
test('reject malformed container records and malformed history payloads',()=>{
 const a=setup();const valid={grossOz:14.8,tareOz:8.8,boxType:null};
 for(const bad of [null,{},[null],[{...valid,tareOz:0}],[{...valid,grossOz:8}], [{...valid,grossOz:'14.8'}],[{...valid,tareOz:-1}],[{...valid,boxType:'with'}],Array(1001).fill(valid)]){
  a.set(0,{containers:bad});assert.equal(a.run('validate(state)'),false);
 }
 a.set(0,{containers:[valid]});assert.equal(a.run('validate(state)'),true);
 assert.equal(a.run("histValid({date:today(),report:'test',items:[{name:'21 oz Lids',category:'Disposables',quantity:100,unit:'EA',containers:[{grossOz:14.8,tareOz:8.8,boxType:null}]}]})"),true);
 assert.equal(a.run("histValid({date:today(),report:'test',items:[{name:'21 oz Lids',category:'Disposables',quantity:100,unit:'EA',containers:[null]}]})"),false);
});
test('multi-container backup format protects older readers and round trips in new app',()=>{
 const a=setup();assert.equal(a.run('fullBackupPayload(state).version'),1);
 a.set(0,{weight:14.8});a.run('addContainer(0)');
 assert.equal(a.run('fullBackupPayload(state).version'),2);
 assert.equal(a.run('validate(fullBackupPayload(state))'),false);
 assert.equal(a.run('validate(decodeFullBackup(JSON.parse(JSON.stringify(fullBackupPayload(state)))))'),true);
 assert.equal(a.run('JSON.stringify(decodeFullBackup(JSON.parse(JSON.stringify(fullBackupPayload(state)))))'),a.run('JSON.stringify(state)'));
 assert.throws(()=>a.run("decodeFullBackup({version:2,format:'other'})"));
});
