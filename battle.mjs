// Server-only. Inputs are drawn from the save, never from the learner's transcript.
import {actionCommand, turnBattleAction} from './vendor/rpgjs/actions.ts';

const state = JSON.parse(process.argv[2]);
const damage = (power, hits=1) => ({type:'damage', power, hits});
const heal = amount => ({type:'heal', target:'self', amount});
const skills = {
  strike: {effects:[damage(2), {type:'sp', target:'self', amount:1}]},
  burst: {spCost:2, effects:[damage(state.bond==='blade'?5:4)]},
  ward: {effects:[damage(1), ...(state.bond==='pact'?[heal(1)]:[])]},
  potion: {scope:'self', effects:[heal(6)]},
  echo: {effects:[damage(2,2)]}
};
const command=actionCommand(turnBattleAction({name:state.action,...skills[state.action]}));
const actor={hp:state.hp, sp:state.mana, stats:{maxHp:state.maxhp}};
const enemy={hp:state.enemy};
const target=command.scope==='self'?actor:enemy;
const cost=command.spCost??0;
if(actor.sp<cost) throw Error('Insufficient mana');
actor.sp-=cost;
const hits=[];
command.resolve({
  actor, target, targets:[target],
  act:{
    damage(unit,{power}){
      unit.hp=Math.max(0,unit.hp-power);
      hits.push(power);
      return {amount:power};
    },
    nextWave(){},
    heal(unit,n){unit.hp=Math.min(unit.stats.maxHp,unit.hp+n);},
    sp(unit,n){unit.sp=Math.min(3,unit.sp+n);}
  }
});
console.log(JSON.stringify({hp:actor.hp,mana:actor.sp,enemy:enemy.hp,hits}));
