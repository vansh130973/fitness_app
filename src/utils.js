import recipes from './data/recipes.js';
import workouts from './data/workouts.js';

export const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export { recipes, workouts };
export function localISO(d=new Date()) { return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); }
export function parseDate(day){const [y,m,d]=day.split('-').map(Number); return new Date(y,m-1,d);}
export function dateAdd(iso,days){const d=parseDate(iso);d.setDate(d.getDate()+days);return localISO(d);}
export function dayIndex(iso){return (parseDate(iso).getDay()+6)%7;}
export function dayName(iso){return DAYS[dayIndex(iso)];}
export function weekDates(iso){const monday=dateAdd(iso,-dayIndex(iso));return DAYS.map((_,i)=>dateAdd(monday,i));}
export function prettyDate(iso){const d=parseDate(iso);return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;}
export function defaults(){return {version:1,targets:{calories:2400,protein:150,carbs:300,fat:70},baseline:{weight:98,waist:37,bodyFatReference:33.5},meals:{},extras:{},exerciseSets:{},exerciseDetails:{},sessions:{},progress:[],notes:{}};}
export const DIET_START='2026-12-13';
export function mealsFor(iso,state){const logged=state?.meals?.[iso]||[];const legacy=logged.some(id=>!id.startsWith('v2-'))&&!logged.some(id=>id.startsWith('v2-'));const useNew=logged.some(id=>id.startsWith('v2-'))||(!legacy&&iso>=DIET_START);return recipes.filter(r=>r.day===dayName(iso)&&r.id.startsWith('v2-')===useNew);}
export function visibleMeals(iso,state){const planned=mealsFor(iso,state);const ids=state?.meals?.[iso]||[];return [...planned,...recipes.filter(r=>ids.includes(r.id)&&!planned.some(p=>p.id===r.id))];}
export function plannedMacros(iso,state){return accumulate(mealsFor(iso,state));}
export function loggedMacros(state,iso){const ids=state.meals?.[iso]||[];return accumulate([...recipes.filter(r=>ids.includes(r.id)),...(state.extras?.[iso]||[])]);}
export function accumulate(rows){return rows.reduce((v,r)=>({calories:v.calories+Number(r.kcal||0),protein:v.protein+Number(r.protein||0),carbs:v.carbs+Number(r.carbs||0),fat:v.fat+Number(r.fat||0)}),{calories:0,protein:0,carbs:0,fat:0});}
export function hasFood(state,iso){return Boolean((state.meals?.[iso]||[]).length||(state.extras?.[iso]||[]).length);}
export function workoutProgress(state,iso){const w=workouts[dayName(iso)];if(w.kind==='class')return {done:state.sessions?.[iso]?1:0,total:1};if(w.kind==='rest')return {done:0,total:0};return w.exercises.reduce((v,x)=>{const flags=state.exerciseSets?.[iso]?.[x.id]||[];v.done+=flags.filter(Boolean).length;v.total+=x.sets;return v;},{done:0,total:0});}
export function weekReport(state,iso){const days=weekDates(iso),tracked=days.filter(d=>hasFood(state,d));const totals=tracked.map(d=>loggedMacros(state,d));const averages=totals.length?accumulate(totals.map(m=>({kcal:m.calories,protein:m.protein,carbs:m.carbs,fat:m.fat}))):null;
 const trained=days.filter(d=>{const w=workouts[dayName(d)];return w.kind==='class'?Boolean(state.sessions?.[d]):w.kind==='rest'?false:workoutProgress(state,d).done>0;});
 const complete=days.filter(d=>{const w=workouts[dayName(d)];return w.kind==='class'?Boolean(state.sessions?.[d]):w.kind==='rest'?false:(p=>p.total>0&&p.done===p.total)(workoutProgress(state,d));});
 return {days,tracked,trained,complete,avg:averages?{calories:Math.round(averages.calories/totals.length),protein:Math.round(averages.protein/totals.length),carbs:Math.round(averages.carbs/totals.length),fat:Math.round(averages.fat/totals.length)}:null};}
export function latestMeasurement(state){return [...(state.progress||[])].sort((a,b)=>a.date.localeCompare(b.date)).at(-1)||null;}
export function validISO(v){return /^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;}
export function validNumber(text,min,max){if(text===null||text===undefined||String(text).trim()==='')return null;const x=Number(text);return Number.isFinite(x)&&x>=min&&x<=max?x:null;}
