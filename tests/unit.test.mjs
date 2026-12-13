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
for(const [i,d] of expected.entries())test('calculation: '+i+' '+d[0],()=>{const a=setup();const net=d[4]==='EA'?100*d[3]:d[4]==='lbs'?160:10;a.set(i,{unit:'oz',weight:d[2]+net,extra:2});assert.equal(a.run('value('+i+')'),d[4]==='EA'?102:12)});
for(const [name,patch,want] of [['blank with extra',{weight:'',extra:500},null],['zero loose',{weight:8.8,extra:500},500],['below tare',{weight:8},null],['negative extra',{weight:10,extra:-1},null],['fractional extra',{weight:10,extra:.5},null],['zero factor',{weight:10,factor:0},null],['pounds conversion',{unit:'lbs',weight:14.8/16},100]])test(name,()=>{const a=setup();a.set(0,patch);assert.equal(a.run('value(0)'),want)});
test('completion and combined counts',()=>{const a=setup();assert.equal(a.run('count()'),0);a.set(4,{weight:101.1});assert.equal(a.run('total([4,5])'),null);a.set(5,{weight:0,extra:10});assert.equal(a.run('total([4,5])'),10);assert.equal(a.run('count()'),2)});
test('deliberate regression is detected',()=>{const a=setup(source.replace('Math.round(n/f)','Math.round(n/f)+1'));a.set(0,{weight:14.8});assert.throws(()=>assert.equal(a.run('value(0)'),100))});

test('exact tare and tiny positive net',()=>{const a=setup();a.set(0,{weight:8.8});assert.equal(a.run('value(0)'),0);a.set(0,{weight:8.801});assert.equal(a.run('value(0)'),0)});
test('negative tare and nonnumeric weight rejected',()=>{const a=setup();a.set(0,{weight:10,tare:-1});assert.equal(a.run('value(0)'),null);a.set(0,{weight:'invalid',tare:8.8});assert.equal(a.run('value(0)'),null)});
test('weight based ounces and pounds agree',()=>{const a=setup();a.set(18,{unit:'oz',weight:59.84});assert.equal(a.run('value(18)'),1);a.set(18,{unit:'lbs',weight:59.84/16});assert.equal(a.run('value(18)'),1)});
test('malformed backup shape rejected',()=>{const a=setup();assert.equal(a.run('validate({...state,selected:37})'),false);assert.equal(a.run('validate({...state,entries:state.entries.slice(1)})'),false);assert.equal(a.run('validate({...state,history:[{date:123,report:null}]})'),false)});
