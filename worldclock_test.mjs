import assert from "node:assert/strict";
import {worldClock,commute} from "./worldclock.js";

const seen=new Set();
for(let day=0;day<64;day++){
  for(let t=0;t<240;t+=30){
    const start=day*240+t;
    const a=worldClock(start);
    assert.equal(a.weather,worldClock(start+29).weather);
    if(t)assert.ok(Math.abs(a.weather-worldClock(start-1).weather)<=1);
    seen.add(a.weather);
  }
}
assert.deepEqual([...seen].sort(),[0,1,2,3]);
assert.deepEqual([0,60,105,150,190,240].map(t=>worldClock(t).phase),[0,1,2,3,4,0]);
for(let i=0;i<3;i++){
  const position=(time,weather)=>commute({time,weather},i).x;
  assert.equal(position(0,0),position(210,0));
  assert.equal(position(120,3),position(0,0));
  assert.ok(Math.abs(position(120,2))>Math.abs(position(120,0)));
}
console.log("Clock phases, seeded weather and commuter schedules passed");
