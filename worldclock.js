// Browser port of Elnath's crates/elnath_sim/src/clock.rs (MIT, see assets/elnath/LICENSE).
const wrap=n=>BigInt.asUintN(64,n);
function roll(seed,day,period){
  let z=seed^wrap(BigInt(day)*0x9e3779b97f4a7c15n)^wrap(BigInt(period+1)*0xd1b54a32d192ed03n);
  z=wrap((z^(z>>30n))*0xbf58476d1ce4e5b9n);
  z=wrap((z^(z>>27n))*0x94d049bb133111ebn);
  return Number((z^(z>>31n))&15n);
}
export function worldClock(second,seed=852n){
  const day=Math.floor(second/240),time=second%240;
  const r=roll(seed,day,0);
  let weather=r<8?0:r<13?1:r<15?2:3;
  for(let i=1;i<=Math.floor(time/30);i++){
    const k=roll(seed,day,i)%8;
    weather=Math.min(3,Math.max(0,weather+(k<3?-1:k<6?0:1)));
  }
  const phase=time<60?0:time<105?1:time<150?2:time<190?3:4;
  return {day,time,phase,weather,label:["夜明け","朝","昼","夕方","夜"][phase]+" ・ "+["晴れ","そよ風","雨","嵐"][weather]};
}

// A traveller walks the causeway between home and market. A storm sends them
// back to shelter. Compute positions analytically so offscreen regions need no updates.
export function commute(clock,index){
  const t=clock.time-index*9;
  const fraction=Math.max(0,Math.min(1,(t-40)/32,(192-t)/36));
  const visibility=clock.weather===3?0:clock.weather===2?.6:1;
  const x=-12+(8+index*1.2)*fraction*visibility;
  return {x:index%2?-x:x,z:2.24+index*.74};
}
