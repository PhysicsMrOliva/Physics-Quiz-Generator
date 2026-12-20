// Usage: node tools/check-unit.js <project folder> <unit id, e.g. U8>
// Loads the generator's scripts in Node and checks every Energy group/variant over many seeds:
// values finite and sensible, every expr reproduces its value from the givens (so ECF works).
const fs=require("fs"), vm=require("vm"), path=process.argv[2];
const ctx={console,Math,Number,String,Object,Array,JSON,Set,Map,RegExp,Error,parseInt,parseFloat,isFinite};
vm.createContext(ctx);
const UF=[...fs.readFileSync(path+"/units/units.js","utf8").matchAll(/"([^"]+\.js)"/g)].map(m=>"units/"+m[1]);
for (const f of ["lib/qrcode.min.js","engine/core.js","engine/figures.js","standards/standards.js","course.js",...UF])
  vm.runInContext(fs.readFileSync(path+"/"+f,"utf8"),ctx,{filename:f});
vm.runInContext("this.QBx=QB; this.mk=makeRng; this.f3=fmt3; this.Gx=G;",ctx);
const QB=ctx.QBx, G=ctx.Gx;
function evalExpr(expr, givens, spec){
  let e=expr.replace(/\{(\w+)\}/g,(_,t)=>{const p=spec.find(x=>x.tag===t);return "("+p.value+")";});
  const keys=Object.keys(givens).sort((a,b)=>b.length-a.length);
  for(const k of keys){ let v=givens[k].value; e=e.replace(new RegExp("\\b"+k+"\\b","g"),"("+v+")"); }
  e=e.replace(/\bg\b/g,"("+G+")").replace(/\^/g,"**").replace(/\bsqrt\b/g,"Math.sqrt").replace(/\b(cos|sin|tan)\(([^)]*)\)/g,"Math.$1(($2)*Math.PI/180)");
  return Function("return "+e)();
}
const UID=process.argv[3]||"U8"; const unit=QB.units.find(u=>u.id===UID); let n=0, bad=[];
for(const g of unit.groups) for(const v of g.variants) for(let s=0;s<200;s++){
  const q=g.gen(ctx.mk(`t|${g.uid}|${v}|${s}`),v); n++;
  if(!q.html||!q.spec) bad.push([g.uid,v,"no html/spec"]);
  if(/undefined|NaN|Infinity/.test(q.html)) bad.push([g.uid,v,s,"html has undefined/NaN", q.html.match(/.{30}(undefined|NaN|Infinity).{10}/)?.[0]]);
  for(const p of q.spec){
    if(p.type==="num"){
      if(!isFinite(p.value)) bad.push([g.uid,v,s,p.tag,"value not finite"]);
      if(p.value<0 && !/b$/.test(p.tag)) bad.push([g.uid,v,s,p.tag,"negative",p.value]);
      let ev; try{ev=evalExpr(p.expr,q.givens,q.spec);}catch(e){bad.push([g.uid,v,s,p.tag,"expr error",p.expr,e.message]);continue;}
      if(Math.abs(ev-p.value)>1e-6*Math.max(1,Math.abs(p.value))) bad.push([g.uid,v,s,p.tag,"expr mismatch",p.expr,ev,p.value]);
    }
    if(p.type==="energy"){ for(const st of p.states) for(const m of ["GPE","KE","EPE"]) if(p.quantitative && (st[m]<-1e-9||!isFinite(st[m]))) bad.push([g.uid,v,s,"energy",st.label,m,st[m]]);
      if(p.quantitative){ // check conservation along the chain
        for(let i=0;i<p.flows.length;i++){const a=p.states[i],b=p.states[i+1],f=p.flows[i];const ea=a.GPE+a.KE+a.EPE, eb=b.GPE+b.KE+b.EPE;
          if(Math.abs(ea+(f.W||0)-(f.L||0)-eb)>1e-6*Math.max(1,ea,eb)) bad.push([g.uid,v,s,"energy not conserved",a.label,b.label,ea,f.W,f.L,eb]);}}
    }
    if(p.type==="choice" && !p.options.includes(p.answer)) bad.push([g.uid,v,s,p.tag,"answer not in options"]);
  }
  for(const [k,gv] of Object.entries(q.givens)) if(!isFinite(gv.value)) bad.push([g.uid,v,s,"given",k]);
}
// the generated standards.js must match the CSV master list
const csvSkills=fs.readFileSync(path+"/standards/skills.csv","utf8").trim().split(/\r?\n/).slice(1).map(l=>l.split(",")[0]);
const csvStd=fs.readFileSync(path+"/standards/standards.csv","utf8").trim().split(/\r?\n/).slice(1).map(l=>l.split(",")[0]);
if(JSON.stringify(csvSkills)!==JSON.stringify(Object.keys(QB.skills))||JSON.stringify(csvStd)!==JSON.stringify(Object.keys(QB.standards)))
  bad.push(["standards.js is out of date: run python3 tools/build.py"]);
if(unit.scoring==="standards") for(const pr of QB.checkStandards(unit,20)) bad.push(["standards",pr]);
console.log("checked",n,"questions; problems:",bad.length); console.log(JSON.stringify(bad.slice(0,15),null,0));
