import test from 'node:test';
import assert from 'node:assert/strict';
import {DAYS,recipes,workouts,defaults,dayName,weekDates,plannedMacros,loggedMacros,workoutProgress,weekReport,latestMeasurement,validNumber,validISO} from '../src/utils.js';

test('preserves 21 distinct vegetarian recipes: breakfast, lunch, dinner every day',()=>{
 assert.equal(recipes.length,21);
 assert.equal(new Set(recipes.map(x=>x.id)).size,21);
 for(const day of DAYS){
  const meals=recipes.filter(r=>r.day===day);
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
