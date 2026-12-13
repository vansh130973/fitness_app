import test from 'node:test';
import assert from 'node:assert/strict';
import {DAYS,recipes,workouts,defaults,mealsFor,visibleMeals,dayName,weekDates,plannedMacros,loggedMacros,workoutProgress,weekReport,latestMeasurement,validNumber,validISO} from '../src/utils.js';

test('preserves 21 distinct vegetarian recipes: breakfast, lunch, dinner every day',()=>{
 const legacy=recipes.filter(r=>!r.id.startsWith('v2-'));
 assert.equal(legacy.length,21);
 assert.equal(recipes.length,56);
 assert.equal(new Set(recipes.map(x=>x.id)).size,56);
 for(const day of DAYS){
  const meals=legacy.filter(r=>r.day===day);
  assert.equal(meals.length,3,day);
  assert.deepEqual(new Set(meals.map(x=>x.slot)),new Set(['breakfast','lunch','dinner']));
  for(const r of meals){assert(r.steps.length>=3);assert(r.ingredients.length>=4);assert(r.kcal>0);assert(r.protein>0);}
 }
});
test('workout catalogue preserves the full seven-day program and beginner references',()=>{
 assert.deepEqual(Object.keys(workouts),DAYS);
 assert.equal(Object.values(workouts).reduce((n,x)=>n+x.exercises.length,0),35);
 assert.equal(workouts.Tuesday.exercises.find(x=>x.id==='pulldown').start,'10 kg stack');
 assert.match(workouts.Friday.exercises.find(x=>x.id==='fri-bench').start,/2.5 kg/);
 assert.equal(workouts.Wednesday.kind,'class');
 assert.equal(workouts.Thursday.kind,'class');
 assert.equal(workouts.Sunday.kind,'rest');
 assert.equal(workouts.Saturday.exercises.find(x=>x.id==='squat').start,'0 kg added');
});
test('local calendar mapping and week edges are correct',()=>{
 assert.deepEqual(weekDates('2026-11-25'),['2026-11-23','2026-11-24','2026-11-25','2026-11-26','2026-11-27','2026-11-28','2026-11-29']);
 assert.equal(dayName('2026-11-25'),'Wednesday');
 assert.equal(dayName('2026-11-29'),'Sunday');
 assert.equal(validISO('2026-02-30'),false);
 assert.equal(validISO('2026-11-25'),true);
});
test('daily totals, optional foods, workout log and weekly averages only include tracked dates',()=>{
 const s=defaults();const date='2026-11-23';const r=recipes.find(x=>x.day==='Monday'&&x.slot==='breakfast');
 s.meals[date]=[r.id];
 s.extras[date]=[{id:'id-milk',name:'Milk',kcal:120,protein:8,carbs:12,fat:4}];
 s.exerciseSets[date]={plank:[true,false,false]};
 s.sessions['2026-11-25']=true;
 assert.equal(loggedMacros(s,date).calories,r.kcal+120);
 assert(plannedMacros(date).calories>2000);
 assert.equal(workoutProgress(s,date).done,1);
 const report=weekReport(s,'2026-11-25');
 assert.equal(report.tracked.length,1);
 assert.equal(report.avg.calories,r.kcal+120);
 assert.equal(report.trained.length,2);
 assert.equal(report.complete.length,1);
});
test('measurements and value guards',()=>{
 const state=defaults();
 assert.equal(latestMeasurement(state),null);
 state.progress=[{date:'2026-11-12',weight:98},{date:'2026-11-25',weight:96}];
 assert.equal(latestMeasurement(state).weight,96);
 assert.equal(validNumber('2.5',0,20),2.5);
 assert.equal(validNumber('bad',0,20),null);
});

test('five-meal rotation, recipe videos, historical meal values and mixed logs',()=>{
 const s=defaults(); const date='2026-12-14'; const old=recipes.find(r=>r.id==='monday-breakfast');
 const current=mealsFor(date,s); assert.equal(current.length,5);
 assert.deepEqual(current.map(r=>r.time),['6:00 AM','8:15 AM','1:00 PM','4:30 PM','7:00 PM']);
 assert.equal(mealsFor('2026-12-12',s).length,3);
 for(const d of weekDates(date)){const m=mealsFor(d,s);assert.equal(m.length,5);assert(m.every(r=>r.kcal>0&&r.steps.length>0));}
 const links=new Set(recipes.filter(r=>r.id.startsWith('v2-')).flatMap(r=>r.videos.map(v=>v.url)));assert.equal(links.size,18);
 s.meals[date]=[old.id];assert.equal(mealsFor(date,s).length,3);assert.equal(loggedMacros(s,date).calories,old.kcal);
 s.meals[date]=[old.id,current[0].id];assert.equal(visibleMeals(date,s).length,6);assert.equal(loggedMacros(s,date).calories,old.kcal+current[0].kcal);
 s.meals[date]=current.map(r=>r.id);assert.deepEqual(loggedMacros(s,date),plannedMacros(date,s));
});
