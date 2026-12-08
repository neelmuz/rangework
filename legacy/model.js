/* User content stays separate from the shipped exercise and routine defaults. */
const DEFAULT_EXERCISES=JSON.parse(JSON.stringify(EXERCISES));
const RoutineModel=(()=>{
 const KEY='kick-range-plan-v1';
 const clone=x=>JSON.parse(JSON.stringify(x));
 const defaultDay=d=>DAYS[d].ids.map(id=>({id,secs:DEFAULT_EXERCISES[id].secs,rest:0,rounds:2,sides:clone(DEFAULT_EXERCISES[id].sides)}));
 const fresh=()=>({version:1,custom:{},routines:DAYS.map((_,d)=>defaultDay(d))});
 let state=fresh();
 const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const validString=(s,max,empty=true)=>typeof s==='string'&&s.length<=max&&(empty||s.trim().length>0);
 function validate(raw){
  if(!raw||raw.version!==1||!raw.custom||typeof raw.custom!=='object'||Array.isArray(raw.custom)||!Array.isArray(raw.routines)||raw.routines.length!==7)throw Error('This is not a supported Kick Range backup.');
  if(Object.keys(raw.custom).length>200)throw Error('A backup can contain up to 200 custom exercises.');
  const custom={};
  for(const [id,e]of Object.entries(raw.custom)){
   if(!/^custom_[a-zA-Z0-9_-]{1,80}$/.test(id)||!e||!validString(e.name,100,false)||!validString(e.target,100)||!['Hold','Dynamic'].includes(e.kind)||!integer(e.secs,5,600)||!Array.isArray(e.sides)||!validSides(e.sides)||!Array.isArray(e.cues)||e.cues.length<1||e.cues.length>20||!e.cues.every(c=>validString(c,500,false))||!['feel','easy','avoid'].every(k=>validString(e[k],500))||!(e.pose==='custom'||Object.hasOwn(DEFAULT_EXERCISES,e.pose)))throw Error('A custom exercise contains missing or invalid fields.');
   custom[id]={name:e.name.trim(),target:e.target,kind:e.kind,secs:e.secs,sides:clone(e.sides),cues:clone(e.cues),feel:e.feel,easy:e.easy,avoid:e.avoid,pose:e.pose,source:null};
  }
  const routines=raw.routines.map(rows=>{
   if(!Array.isArray(rows)||rows.length>60)throw Error('Each day can contain up to 60 exercises.');
   return rows.map(r=>{
    if(!r||!(Object.hasOwn(DEFAULT_EXERCISES,r.id)||Object.hasOwn(custom,r.id))||!integer(r.secs,5,600)||!integer(r.rest,0,300)||!integer(r.rounds,1,10)||!validSides(r.sides))throw Error('A routine contains an unknown exercise or invalid timer settings.');
    return {id:r.id,secs:r.secs,rest:0,rounds:r.rounds,sides:clone(r.sides)};
   });
  });
  let adaptive=null;
  if(raw.adaptive){const a=raw.adaptive;if(!/^\d{4}-\d{2}-\d{2}$/.test(a.start)||!Number.isFinite(Date.parse(a.start))||!Array.isArray(a.levels)||a.levels.length!==7||!a.levels.every(n=>integer(n,0,3))||!integer(a.generatedWeek,1,10000)||!Array.isArray(a.manual)||a.manual.length!==7||!a.manual.every(n=>typeof n==='boolean')||!a.feedback||typeof a.feedback!=='object')throw Error('Invalid flexibility profile.');
   const feedback={};for(const [w,ratings] of Object.entries(a.feedback)){if(!/^\d+$/.test(w)||!integer(+w,1,10000)||!ratings||typeof ratings!=='object')throw Error('Invalid feedback week.');feedback[w]={};for(const [d,f] of Object.entries(ratings)){if(!integer(+d,0,6)||!f||!['easy','right','hard'].includes(f.rating)||typeof f.pain!=='boolean')throw Error('Invalid routine feedback.');feedback[w][d]={rating:f.rating,pain:f.pain};}}
   adaptive={start:a.start,levels:clone(a.levels),generatedWeek:a.generatedWeek,manual:clone(a.manual),feedback};
  }
  return{version:1,custom,routines,...(adaptive?{adaptive}:{})};
 }
 function validSides(s){return Array.isArray(s)&&(['Both','Alternate','30s each leg','30s each foot'].some(v=>s.length===1&&s[0]===v)||(s.length===2&&s[0]==='Left'&&s[1]==='Right'))}
 function apply(next){state=validate(next);Object.keys(EXERCISES).filter(k=>!Object.hasOwn(DEFAULT_EXERCISES,k)).forEach(k=>delete EXERCISES[k]);Object.assign(EXERCISES,clone(state.custom))}
 async function write(next){const safe=validate(next),text=JSON.stringify(safe);if(window.KickNative?.isNative)await window.KickNative.savePlan(text);else localStorage.setItem(KEY,text);apply(safe)}
 async function init(){const text=window.KickNative?.isNative?await window.KickNative.loadPlan():localStorage.getItem(KEY);if(text)apply(JSON.parse(text))}
 return{key:KEY,clone,defaultDay,fresh,validate,init,write,get:()=>clone(state),day:d=>clone(state.routines[d]),seconds:(d,rows=state.routines[d])=>300+rows.reduce((n,r)=>n+r.secs*r.sides.length*r.rounds,0),export:()=>JSON.stringify({...clone(state),app:'Kick Range',exportedAt:new Date().toISOString()},null,2)};
})();
