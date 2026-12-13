import React, {useCallback,useEffect,useRef,useState} from 'react';
import {View,Text,TextInput,ScrollView,Pressable,Modal,StyleSheet,StatusBar,SafeAreaView,ActivityIndicator,Alert,Linking,Share,Platform,KeyboardAvoidingView} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {C} from './src/theme.js';
import {request,normalizeServer,loadCredentials,saveCredentials,clearCredentials} from './src/api.js';
import {DAYS,recipes,workouts,localISO,dateAdd,dayIndex,dayName,weekDates,prettyDate,defaults,mealsFor,visibleMeals,plannedMacros,loggedMacros,hasFood,workoutProgress,weekReport,latestMeasurement,validISO,validNumber} from './src/utils.js';

const TABS=[['home','⌂','Home'],['diet','◴','Meals'],['train','▣','Workout'],['progress','↗','Progress'],['reports','▤','Reports']];
const asNum=v=>Math.round(Number(v)||0).toLocaleString('en-IN');
const clamp=(a,min=0,max=100)=>Math.max(min,Math.min(max,a));
function Label({children,style}){return <Text style={[styles.label,style]}>{children}</Text>}
function H2({children}){return <Text style={styles.h2}>{children}</Text>}
function Muted({children,style}){return <Text style={[styles.muted,style]}>{children}</Text>}
function Card({children,style}){return <View style={[styles.card,style]}>{children}</View>}
function Action({children,onPress,outline=false,disabled=false,style}){
 return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({pressed})=>[styles.action,outline?styles.actionOutline:null,disabled?{opacity:.45}:null,pressed?{transform:[{scale:.99}],opacity:.87}:null,style]}><Text style={[styles.actionText,outline?{color:C.green}:null]}>{children}</Text></Pressable>;
}
function ProgressBar({value,max,color=C.green,height=9}){return <View style={[styles.progressTrack,{height}]}><View style={{height:'100%',width:`${clamp(max>0?value/max*100:0)}%`,backgroundColor:color,borderRadius:99}}/></View>}
function Metric({label,value,unit,color}){return <View style={styles.metric}><Label>{label}</Label><Text style={[styles.metricVal,color?{color}:null]}>{value}<Text style={styles.metricUnit}> {unit||''}</Text></Text></View>}
function Field({label,value,onChangeText,placeholder='',numeric=false,multiline=false,secureTextEntry=false,autoCapitalize='sentences',keyboardType}){return <View style={{marginBottom:16}}><Label style={{marginBottom:8}}>{label}</Label><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#98A89E" keyboardType={keyboardType||(numeric?'decimal-pad':'default')} multiline={multiline} secureTextEntry={secureTextEntry} autoCapitalize={numeric||secureTextEntry?'none':autoCapitalize} autoCorrect={false} style={[styles.input,multiline?{minHeight:104,textAlignVertical:'top'}:null]}/></View>}
function DayStrip({selected,onSelect}){
 const today=localISO();
 return <View style={styles.dayRow}>{weekDates(selected).map((date,i)=>{
   const active=date===selected,now=date===today;
   return <Pressable key={date} accessibilityRole="button" accessibilityLabel={`Select ${DAYS[i]}, ${prettyDate(date)}`} accessibilityState={{selected:active}} onPress={()=>onSelect(date)} style={({pressed})=>[styles.dayItem,active?styles.dayItemActive:null,pressed?{opacity:.75}:null]}>
     <Text style={[styles.dayLabel,active?styles.dayLabelActive:null]}>{DAYS[i].slice(0,3)}</Text>
     <Text style={[styles.dayNumber,active?styles.dayNumberActive:null]}>{Number(date.slice(-2))}</Text>
     <View style={[styles.dayDot,now?{backgroundColor:active?C.white:C.green}:{backgroundColor:'transparent'}]}/>
   </Pressable>;
 })}</View>;
}
function NavHeader({title,subtitle,onSettings,selected,onSelect,showDays=false}){
 return <View style={styles.header}>
  <View style={styles.headerTop}>
   <View style={styles.brandGroup}><View style={styles.brandGlyph}><Text style={styles.brandGlyphText}>✳</Text></View><View><Text style={styles.brand}>FORMA<Text style={styles.brandLight}>  FITNESS</Text></Text><Text style={styles.brandTagline}>YOUR WELLNESS SPACE</Text></View></View>
   <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={onSettings} style={({pressed})=>[styles.settingsButton,pressed?{opacity:.7}:null]}><Text style={{fontSize:20,color:C.ink}}>⚙</Text></Pressable>
  </View>
  <View style={styles.pageHeading}><Text style={styles.pageTitle}>{title}</Text><Muted>{subtitle}</Muted></View>
  {showDays&&<><View style={styles.weekHeading}><Text style={styles.weekHeadingLabel}>SELECT A DAY</Text><Pressable accessibilityRole="button" onPress={()=>onSelect(localISO())} style={styles.todayButton}><Text style={styles.todayButtonText}>Jump to today  ↗</Text></Pressable></View><DayStrip selected={selected} onSelect={onSelect}/></>}
 </View>;
}
function ModalBox({visible,onClose,title,children}){
 return <Modal visible={Boolean(visible)} animationType="slide" transparent onRequestClose={onClose}>
  <View style={styles.modalShade}><Pressable accessibilityLabel="Close dialog" onPress={onClose} style={{flex:1}}/>
   <View style={styles.modalSheet}><View style={styles.sheetHandle}/><View style={styles.modalHead}><Text style={styles.modalTitle}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}><Text style={{fontSize:23,color:C.ink}}>×</Text></Pressable></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:40}}>{children}</ScrollView>
   </View>
  </View>
 </Modal>;
}
function SwitchCheck({done,onPress,label}){
 return <Pressable accessibilityRole="checkbox" accessibilityState={{checked:done}} accessibilityLabel={label?`Set ${label}`:'Completed'} onPress={onPress} style={({pressed})=>[styles.check,done?styles.checkDone:null,pressed?{opacity:.7}:null]}><Text style={[styles.checkIcon,done?styles.checkIconDone:null]}>{done?'✓':label||'○'}</Text></Pressable>;
}
function SectionHeading({title,subtitle,action,onAction}){
 return <View style={styles.sectionHeading}><View style={{flex:1}}><H2>{title}</H2>{subtitle?<Muted style={{marginTop:4}}>{subtitle}</Muted>:null}</View>{action?<Pressable accessibilityRole="button" onPress={onAction} style={styles.textAction}><Text style={styles.link}>{action}</Text></Pressable>:null}</View>;
}
function QuickLink({icon,title,detail,onPress,tint=C.soft}){
 return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({pressed})=>[styles.quickTile,pressed?{opacity:.8,transform:[{scale:.985}]}:null]}>
  <View style={[styles.quickIcon,{backgroundColor:tint}]}><Text style={styles.quickIconText}>{icon}</Text></View>
  <Text style={styles.quickTitle}>{title}</Text><Text style={styles.quickDetail} numberOfLines={2}>{detail}</Text>
  <Text style={styles.quickArrow}>↗</Text>
 </Pressable>;
}
function GraphBars({values,labels,max,color=C.green}){const ceiling=Math.max(max||0,...values,1);return <View style={styles.graph}>{values.map((v,i)=><View key={i} style={styles.graphColumn}><View style={styles.graphBarTrack}><View style={{width:'100%',height:`${Math.max(v>0?5:0,clamp(v/ceiling*100))}%`,backgroundColor:color,borderRadius:7}}/></View><Text style={styles.graphText}>{labels[i]}</Text></View>)}</View>}
const safeMsg=e=>String(e?.message||'Unexpected error');

export default function App(){
 const [phase,setPhase]=useState('loading');
 const [server,setServer]=useState('');const [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const [data,setData]=useState(defaults()); const dataRef=useRef(defaults());
 const [sync,setSync]=useState('');const [tab,setTab]=useState('home');
 const [selected,setSelected]=useState(localISO());const [reportAnchor,setReportAnchor]=useState(localISO());
 const [recipe,setRecipe]=useState(null);const [exercise,setExercise]=useState(null);const [extraOpen,setExtraOpen]=useState(false);
 const [newFood,setNewFood]=useState({name:'',kcal:'',protein:'',carbs:'',fat:''});
 const [measureOpen,setMeasureOpen]=useState(false);
 const [measure,setMeasure]=useState({date:localISO(),weight:'98',waist:'37',bodyFat:'',energy:'',recovery:''});
 const [loads,setLoads]=useState({load:'',reps:''});
 const [goals,setGoals]=useState({calories:'2400',protein:'150',carbs:'300',fat:'70'});
 const [pendingCount,setPendingCount]=useState(0);
 const serverRef=useRef(''),tokenRef=useRef(''),demoRef=useRef(false),pendingRef=useRef([]),flushingRef=useRef(false);
 const api=useCallback((path,options={})=>request(serverRef.current,path,{...options,token:tokenRef.current}),[]);
 const loadState=useCallback(async()=>{const result=await api('/api/state');dataRef.current=result.state;setData(result.state);setGoals(Object.fromEntries(Object.entries(result.state.targets).map(([k,v])=>[k,String(v)])));return result;},[api]);
 useEffect(()=>{let alive=true;(async()=>{try{const c=await loadCredentials();if(!alive)return;if(c.base)setServer(c.base);if(c.base&&c.token){serverRef.current=c.base;tokenRef.current=c.token;const session=await request(c.base,'/api/mobile/session',{token:c.token});if(session.authenticated){const state=await request(c.base,'/api/state',{token:c.token});if(!alive)return;dataRef.current=state.state;setData(state.state);setGoals(Object.fromEntries(Object.entries(state.state.targets).map(([k,v])=>[k,String(v)])));setPhase('ready');setSync('Cloud synced');return;}await clearCredentials();}setPhase('login');}catch(e){if(alive){setError(safeMsg(e));setPhase('login');}}})();return ()=>{alive=false};},[]);
 const signIn=async()=>{setBusy(true);setError('');try{const base=normalizeServer(server),result=await request(base,'/api/mobile/login',{method:'POST',body:{password}});serverRef.current=base;tokenRef.current=result.token;const state=await request(base,'/api/state',{token:result.token});await saveCredentials(base,result.token);demoRef.current=false;dataRef.current=state.state;setData(state.state);setGoals(Object.fromEntries(Object.entries(state.state.targets).map(([k,v])=>[k,String(v)])));setServer(base);setPassword('');setPhase('ready');setTab('home');setSync('Cloud synced');}catch(e){setError(e.status===404?'Update your Render backend first. The mobile login endpoint is missing.':safeMsg(e));}finally{setBusy(false)}};
 const enterDemo=()=>{demoRef.current=true;dataRef.current=defaults();setData(defaults());setSync('Preview mode · not saved');setPhase('ready');setTab('home');};
 const flush=useCallback(async()=>{
   if(demoRef.current||flushingRef.current||!pendingRef.current.length)return;
   flushingRef.current=true;let failed=false;
   try{
     while(pendingRef.current.length){
       const transform=pendingRef.current[0];let success=false;
       for(let attempt=0;attempt<3;attempt++){
         const latest=await api('/api/state');const next=transform(latest.state);
         try{await api('/api/state',{method:'PUT',body:{revision:latest.revision,state:next}});success=true;break;}
         catch(e){if(e.status!==409||attempt===2)throw e;}
       }
       if(!success)throw Error('Could not resolve a simultaneous update');
       pendingRef.current.shift();setPendingCount(pendingRef.current.length);
     }
     const latest=await api('/api/state');
     if(!pendingRef.current.length){dataRef.current=latest.state;setData(latest.state);setSync('Cloud synced');setError('');}
   }catch(e){failed=true;setError('Unsaved change: '+safeMsg(e)+'. Tap Retry save.');setSync('Save failed');}
   finally{flushingRef.current=false;if(!failed&&pendingRef.current.length)flush();}
 },[api]);
 const change=useCallback(transform=>{const next=transform(dataRef.current);dataRef.current=next;setData(next);if(demoRef.current){setSync('Preview mode · not saved');return;}pendingRef.current.push(transform);setPendingCount(pendingRef.current.length);setSync('Saving…');flush();},[flush]);
 const logout=()=>Alert.alert('Sign out?', 'Your cloud records stay in MongoDB.',[{text:'Cancel',style:'cancel'},{text:'Sign out',style:'destructive',onPress:async()=>{if(pendingRef.current.length){Alert.alert('Unsaved records','Retry saving before signing out.');return;}try{if(!demoRef.current)await api('/api/mobile/logout',{method:'POST',body:{}});}catch{}await clearCredentials();tokenRef.current='';demoRef.current=false;setPhase('login');setTab('home');setSync('');}}]);
 const toggleMeal=id=>change(s=>{const old=s.meals[selected]||[];return {...s,meals:{...s.meals,[selected]:old.includes(id)?old.filter(x=>x!==id):[...old,id]}}});
 const toggleSet=(id,i)=>change(s=>{const old=s.exerciseSets[selected]||{},flags=[...(old[id]||[])];flags[i]=!flags[i];return {...s,exerciseSets:{...s.exerciseSets,[selected]:{...old,[id]:flags}}}});
 const toggleClass=()=>change(s=>({...s,sessions:{...s.sessions,[selected]:!s.sessions[selected]}}));
 const saveExercise=()=>{if(!exercise)return;if(!/^[0-9.,\s-]*$/.test(loads.load)||!/^[0-9,\s-]*$/.test(loads.reps)){Alert.alert('Invalid entry','Use numeric weights and repetitions separated by commas.');return;}const date=selected,id=exercise.id,entry={load:loads.load.slice(0,30),reps:loads.reps.slice(0,35)};change(s=>({...s,exerciseDetails:{...s.exerciseDetails,[date]:{...(s.exerciseDetails[date]||{}),[id]:entry}}}));setExercise(null);};
 const openExercise=e=>{const d=data.exerciseDetails[selected]?.[e.id]||{load:'',reps:''};setLoads(d);setExercise(e)};
 const saveFood=()=>{const name=newFood.name.trim(),kcal=validNumber(newFood.kcal,0,5000),protein=validNumber(newFood.protein,0,350),carbs=validNumber(newFood.carbs,0,600),fat=validNumber(newFood.fat,0,300);if(!name||name.length>80||[kcal,protein,carbs,fat].some(x=>x===null)){Alert.alert('Invalid food','Enter a name and all non-negative macros.');return;}const entry={id:'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),name,kcal,protein,carbs,fat},date=selected;change(s=>({...s,extras:{...s.extras,[date]:[...(s.extras[date]||[]),entry]}}));setExtraOpen(false);setNewFood({name:'',kcal:'',protein:'',carbs:'',fat:''});};
 const removeFood=id=>Alert.alert('Remove food?','This food entry will be deleted from the selected day.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>{const date=selected;change(s=>({...s,extras:{...s.extras,[date]:(s.extras[date]||[]).filter(x=>x.id!==id)}}));}}]);
 const saveMeasurement=()=>{const w=validNumber(measure.weight,30,350),waist=measure.waist.trim()?validNumber(measure.waist,10,90):'',fat=measure.bodyFat.trim()?validNumber(measure.bodyFat,2,75):'';if(!validISO(measure.date)||w===null||waist===null||fat===null){Alert.alert('Check measurements','Enter a valid date and realistic weight, waist and body-fat values.');return;}const item={date:measure.date,weight:w,waist,bodyFat:fat,energy:measure.energy.slice(0,100),recovery:measure.recovery.slice(0,100)};change(s=>({...s,progress:[...s.progress.filter(p=>p.date!==item.date),item].sort((a,b)=>a.date.localeCompare(b.date))}));setMeasureOpen(false)};
 const saveGoals=()=>{const rules={calories:[800,7000],protein:[0,350],carbs:[0,900],fat:[0,250]};const vals={};for(const [key,[min,max]] of Object.entries(rules)){let n=validNumber(goals[key],min,max);if(n===null){Alert.alert('Invalid goal',`${key} must be between ${min} and ${max}.`);return;}vals[key]=n;}change(s=>({...s,targets:vals}));Alert.alert('Goals updated',demoRef.current?'This is preview-only and will not be saved.':'Your new targets are being synced to MongoDB.');};
 const openVideo=(name)=>Linking.openURL('https://www.youtube.com/results?search_query='+encodeURIComponent(name+' beginner exercise correct form')).catch(()=>Alert.alert('Cannot open video','Check your internet connection.'));
 const statusColor=sync==='Cloud synced'?C.green:sync==='Save failed'?C.warn:C.sub;
 const dateMacros=loggedMacros(data,selected),todayPlan=plannedMacros(selected,data),latest=latestMeasurement(data),report=weekReport(data,reportAnchor);
 const currentWeight=latest?.weight??data.baseline.weight;
 const sessionsDone=DAYS.filter((_,i)=>{const d=weekDates(selected)[i],w=workouts[DAYS[i]],p=workoutProgress(data,d);return w.kind==='rest'?false:w.kind==='class'?Boolean(data.sessions[d]):p.done>0}).length;

 const welcome=<KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={styles.full}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.welcome}>
   <View style={styles.logoCircle}><Text style={{fontSize:44}}>✳</Text></View>
   <Text style={styles.welcomeKicker}>WELCOME TO FORMA</Text><Text style={styles.welcomeTitle}>Your health,\nmade simpler.</Text>
   <Muted style={{fontSize:15,lineHeight:24,marginBottom:28}}>A calmer way to plan meals, follow workouts, and see your progress, one day at a time.</Muted>
   <Card><H2>Connect to your Forma account</H2><Muted style={{marginBottom:18}}>Use the HTTPS URL of your updated Render website. Your MongoDB password stays on the server.</Muted>
     <Field label="Backend URL" autoCapitalize="none" value={server} onChangeText={setServer} placeholder="https://your-app.onrender.com"/>
     <Field label="Forma website password" value={password} onChangeText={setPassword} placeholder="APP_PASSWORD from Render" secureTextEntry/>
     {Boolean(error)&&<Text style={styles.error}>{error}</Text>}
     <Action onPress={signIn} disabled={busy||!server.trim()||!password.trim()}>{busy?'Connecting…':'Connect securely  →'}</Action>
   </Card>
   <Pressable onPress={enterDemo} style={{padding:18,alignItems:'center'}}><Text style={{fontWeight:'800',color:C.green}}>Preview the app without connecting</Text><Muted>Preview entries will not be saved</Muted></Pressable>
 </ScrollView></KeyboardAvoidingView>;
 if(phase==='loading')return <SafeAreaView style={[styles.full,styles.center]}><ActivityIndicator color={C.green} size="large"/><Muted>Opening Forma Fitness…</Muted></SafeAreaView>;
 if(phase==='login')return <SafeAreaView style={styles.full}><StatusBar backgroundColor={C.bg} barStyle="dark-content"/>{welcome}</SafeAreaView>;
 return <SafeAreaView style={styles.full}><StatusBar backgroundColor={C.bg} barStyle="dark-content"/>
   <NavHeader title={{home:'Good to see you!',diet:'Meal planner',train:'Workout planner',progress:'Your progress',reports:'Weekly insights',settings:'Settings'}[tab]} subtitle={tab==='settings'?'Your private fitness profile':prettyDate(selected)} selected={selected} onSelect={setSelected} showDays={['home','diet','train'].includes(tab)} onSettings={()=>setTab(tab==='settings'?'home':'settings')}/>
   <ScrollView key={tab} style={{flex:1}} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
     <View style={[styles.syncLine,{backgroundColor:sync==='Save failed'?C.rose:C.soft}]}><View style={[styles.syncDot,{backgroundColor:statusColor}]}/><Text style={{fontSize:12,fontWeight:'700',color:statusColor,flex:1}}>{sync} {pendingCount>0?` · ${pendingCount} pending`:''}</Text>{sync==='Save failed'&&<Pressable onPress={flush}><Text style={{fontWeight:'900',color:C.warn}}>Retry save</Text></Pressable>}</View>
     {Boolean(error)&&sync==='Save failed'&&<Text style={[styles.error,{marginBottom:12}]}>{error}</Text>}
     {tab==='home'&&<>
       <View style={styles.hero}>
         <View style={styles.between}><Text style={styles.heroKicker}>YOUR DAILY NUTRITION</Text><Text style={styles.heroDate}>{dayName(selected).toUpperCase()}</Text></View>
         <View style={styles.heroEnergy}><Text style={styles.heroTitle}>{asNum(dateMacros.calories)}</Text><View style={{paddingBottom:7}}><Text style={styles.heroEnergyUnit}>kcal eaten</Text><Text style={styles.heroGoal}>of {asNum(data.targets.calories)} kcal goal</Text></View></View>
         <ProgressBar value={dateMacros.calories} max={data.targets.calories} color={C.mint} height={11}/>
         <View style={styles.heroCircles}>
           <View style={styles.heroCircle}><Text style={styles.heroCircleVal}>{asNum(dateMacros.protein)}<Text style={styles.heroCircleUnit}>g</Text></Text><Text style={styles.heroCircleText}>Protein logged</Text></View>
           <View style={styles.heroCircle}><Text style={styles.heroCircleVal}>{mealsFor(selected,data).filter(r=>(data.meals[selected]||[]).includes(r.id)).length}<Text style={styles.heroCircleUnit}> / {mealsFor(selected,data).length}</Text></Text><Text style={styles.heroCircleText}>Meals complete</Text></View>
         </View>
       </View>
       <SectionHeading title="Your next step" subtitle="Everything you need, one tap away"/>
       <View style={styles.quickGrid}>
         <QuickLink icon="🥗" title="Log meals" detail="Recipes and macros" onPress={()=>setTab('diet')} tint="#E4F2DF"/>
         <QuickLink icon="💪" title="Start training" detail={workouts[dayName(selected)].title} onPress={()=>setTab('train')} tint="#E5ECFD"/>
         <QuickLink icon="⚖" title="Track weight" detail={`${currentWeight} kg currently`} onPress={()=>{setTab('progress');setMeasure({...measure,date:localISO(),weight:String(currentWeight),waist:String(latest?.waist||data.baseline.waist)});setMeasureOpen(true)}} tint="#FBECE1"/>
         <QuickLink icon="▥" title="Week report" detail="Review your consistency" onPress={()=>setTab('reports')} tint="#F4EAF7"/>
       </View>
       <View style={styles.metricRow}><Metric label="CURRENT WEIGHT" value={currentWeight} unit="kg"/><Metric label="MIDDLE ABDOMEN" value={latest?.waist||data.baseline.waist} unit="in"/></View>
       <Card>
         <SectionHeading title="Nutrition breakdown" action="See meals  ↗" onAction={()=>setTab('diet')}/>
         {[['Calories',dateMacros.calories,data.targets.calories,'kcal',C.green],['Protein',dateMacros.protein,data.targets.protein,'g','#ED9D55'],['Carbs',dateMacros.carbs,data.targets.carbs,'g','#739CC6'],['Fats',dateMacros.fat,data.targets.fat,'g','#AA87C8']].map(([name,v,max,unit,color])=><View key={name} style={styles.macroRow}>
           <View style={styles.between}><Text style={styles.statName}>{name}</Text><Muted>{asNum(v)} / {max} {unit}</Muted></View>
           <ProgressBar value={v} max={max} color={color}/>
         </View>)}
         {dateMacros.calories===0?<Muted style={{marginTop:14}}>Meals appear here after you mark them as eaten.</Muted>:null}
       </Card>
       <Card>
         <SectionHeading title="Training today" action="Open workout  ↗" onAction={()=>setTab('train')}/>
         <View style={styles.todayWorkout}><View style={styles.todayWorkoutIcon}><Text style={{fontSize:25}}>{workouts[dayName(selected)].emoji}</Text></View><View style={{flex:1}}><Text style={styles.trainingTitle}>{workouts[dayName(selected)].title}</Text><Muted>{workouts[dayName(selected)].sub}</Muted></View></View>
         <ProgressBar value={workoutProgress(data,selected).done} max={workoutProgress(data,selected).total||1}/>
         <Muted style={{marginTop:9}}>{workoutProgress(data,selected).done} of {workoutProgress(data,selected).total} sets recorded</Muted>
       </Card>
       <Card style={styles.weekCard}><View style={styles.between}><View><H2>Keep the momentum</H2><Muted style={{marginTop:4}}>{sessionsDone} of 6 activity days recorded this week</Muted></View><Text style={{fontSize:28}}>✳</Text></View><View style={styles.metricRowFlat}><Metric label="TARGET WEIGHT" value="92–94" unit="kg"/><Metric label="WEEKLY SESSIONS" value={sessionsDone} unit="/ 6"/></View></Card>
     </>}
     {tab==='diet'&&<>
       <View style={styles.sectionLead}><Text style={styles.eyebrow}>YOUR DAILY FOOD PLAN</Text><Text style={styles.bigTitle}>Eat to feel stronger.</Text><Muted>Your weekly vegetarian plan. Open any meal for portions, cooking steps and YouTube tutorials. Older dates retain their original meals.</Muted></View>
       <Card style={styles.planCard}><Text style={styles.planTitle}>CALORIES LOGGED TODAY</Text><Text style={styles.planBig}>{asNum(dateMacros.calories)} <Text style={styles.unit}>/ {data.targets.calories} kcal</Text></Text><ProgressBar value={dateMacros.calories} max={data.targets.calories} color={C.mint} height={10}/><Text style={styles.planSub}>{asNum(dateMacros.protein)}g protein · {asNum(dateMacros.carbs)}g carbs · {asNum(dateMacros.fat)}g fats</Text><Muted style={{color:'#D4EDE0',marginTop:8}}>Planned meals: {asNum(todayPlan.calories)} kcal, {asNum(todayPlan.protein)}g protein</Muted></Card>
       {visibleMeals(selected,data).map((r,i)=>{const done=(data.meals[selected]||[]).includes(r.id);return <Card key={r.id} style={[styles.mealCard,done?styles.mealCardDone:null]}>
          <View style={styles.between}><View style={styles.mealIcon}><Text style={{fontSize:27}}>{r.emoji||'🥗'}</Text></View><View style={{flex:1,marginLeft:13}}><Label>{r.slot.toUpperCase()}  ·  {r.time}</Label><Text style={styles.cardTitle}>{r.name}</Text></View></View>
          <View style={styles.mealSummary}><Text style={styles.mealCalorie}>{r.kcal}<Text style={styles.mealCalorieUnit}> kcal</Text></Text><Text style={styles.mealMacros}>P {r.protein}g  ·  C {r.carbs}g  ·  F {r.fat}g</Text></View>
          <View style={styles.mealFooter}><Pressable accessibilityRole="button" onPress={()=>setRecipe(r)} style={styles.recipeButton}><Text style={styles.link}>View recipe & steps  ↗</Text></Pressable><Pressable accessibilityRole="checkbox" accessibilityState={{checked:done}} onPress={()=>toggleMeal(r.id)} style={[styles.mealDoneButton,done?styles.mealDoneActive:null]}><Text style={[styles.mealDoneText,done?{color:C.white}:null]}>{done?'✓ Eaten':'+ Log meal'}</Text></Pressable></View>
        </Card>})}
       <View style={styles.sectionLabelRow}><H2>Extra foods logged</H2><Pressable onPress={()=>setExtraOpen(true)}><Text style={styles.link}>+ Add food</Text></Pressable></View>
       {(data.extras[selected]||[]).length?data.extras[selected].map(x=><Card key={x.id} style={styles.extraRow}><View style={{flex:1}}><Text style={styles.cardTitle}>{x.name}</Text><Muted>{x.kcal} kcal · P {x.protein}g · C {x.carbs}g · F {x.fat}g</Muted></View><Pressable onPress={()=>removeFood(x.id)} style={{padding:7}}><Text style={{color:C.warn,fontWeight:'900'}}>Remove</Text></Pressable></Card>):<Muted>No extra foods recorded for this date.</Muted>}
       <Muted style={{marginTop:15}}>Estimates depend on ingredient brands and portions. The 2,400 kcal and 140–160 g protein goals are not guaranteed by this menu. If your actual portions differ, use Add food instead of logging the planned meal. Sunday banana is optional. Soak legumes in the fridge and cook thoroughly.</Muted>
     </>}
     {tab==='train'&&(()=>{const w=workouts[dayName(selected)],p=workoutProgress(data,selected);return <>
       <View style={styles.sectionLead}><Text style={styles.eyebrow}>TODAY’S TRAINING PLAN</Text><Text style={styles.bigTitle}>{w.emoji} {w.title}</Text><Muted>{w.sub} · {w.time}</Muted></View>
       <Card style={styles.trainingBanner}><Text style={{color:C.mint,fontSize:11,fontWeight:'900',letterSpacing:1.5}}>BUILT FOR YOUR LEVEL</Text><Text style={{color:C.white,fontSize:16,fontWeight:'800',marginTop:7}}>{w.kind==='class'?'Let your instructor lead the session':w.kind==='rest'?'Your recovery day':`${p.done} / ${p.total} sets recorded`}</Text><Muted style={{color:'#D6E6DB',marginTop:6}}>{w.kind==='strength'?'The plan shows 3 sets as requested. Start with 2 sets for your main 4–5 exercises during weeks 1–2, and add more only when recovering well.':w.kind==='cardio'?'Keep cardio moderate. Scale down core exercises if form or recovery suffers.':w.desc}</Muted></Card>
       {w.kind==='class'?<><Card><H2>Coach-led session</H2><Muted style={{marginTop:6,marginBottom:16}}>{w.desc}</Muted><Action onPress={toggleClass} outline={Boolean(data.sessions[selected])}>{data.sessions[selected]?'✓ Class completed · Undo':'✓ Mark class completed'}</Action></Card><H2>Possible class movements</H2>{w.examples.map(([name,cue])=><Card key={name} style={styles.exerciseCard}><View style={styles.between}><View style={{flex:1}}><Text style={styles.cardTitle}>{name}</Text><Muted>{cue}</Muted></View><Pressable onPress={()=>openVideo(name)} style={styles.videoIcon}><Text style={{color:C.green,fontWeight:'900'}}>▶</Text></Pressable></View></Card>)}</>:
       w.kind==='rest'?<Card><H2>Rest and recharge</H2><Muted style={{marginTop:10}}>{w.desc}</Muted>{w.examples.map(([x,c])=><View key={x} style={{marginTop:12}}><Text style={{fontWeight:'800',color:C.ink}}>{x}</Text><Muted>{c}</Muted></View>)}</Card>:
       <><Muted style={styles.setsHint}>Tap each numbered set when finished. Open the guide to record actual weight and repetitions.</Muted>{w.exercises.map((e,i)=>{const flags=data.exerciseSets[selected]?.[e.id]||[],details=data.exerciseDetails[selected]?.[e.id],optional=/optional/i.test(e.name+' '+e.start);return <Card key={e.id} style={[styles.exerciseCard,optional?styles.optionalExercise:null]}>
          <View style={styles.exerciseTop}>
            <View style={styles.exerciseNumberCircle}><Text style={styles.exerciseNumber}>{String(i+1).padStart(2,'0')}</Text></View>
            <View style={{flex:1}}><Text style={styles.cardTitle}>{e.name}</Text>{optional&&<Text style={styles.optionalLabel}>OPTIONAL · ASK YOUR COACH</Text>}<Muted style={{marginTop:4}}>{e.cue}</Muted></View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Open ${e.name} guide`} style={styles.videoIcon} onPress={()=>openExercise(e)}><Text style={{color:C.green,fontSize:18,fontWeight:'900'}}>↗</Text></Pressable>
          </View>
          <View style={styles.exerciseMeta}><Text style={styles.chip}>{e.type==='time'?e.reps:`${e.sets} sets × ${e.reps}`}</Text><Text style={styles.chip}>Rest {e.rest}</Text>{e.start?<Text style={styles.chip}>{e.start}</Text>:null}</View>
          <View style={styles.line}/>
          <View style={styles.setsHeader}><Label>MARK COMPLETED SETS</Label>{details?.load?<Text style={styles.savedLoad}>{details.load} kg · {details.reps||'reps not logged'}</Text>:null}</View>
          <View style={styles.between}><View style={styles.setButtons}>{Array.from({length:e.sets},(_,i)=><SwitchCheck key={i} label={String(i+1)} done={Boolean(flags[i])} onPress={()=>toggleSet(e.id,i)}/>)}</View><Pressable accessibilityRole="button" onPress={()=>openExercise(e)} style={styles.logButton}><Text style={styles.link}>Guide & log  ↗</Text></Pressable></View>
        </Card>})}</>}
       {w.kind!=='rest'&&w.kind!=='class'&&<Muted style={{marginTop:10}}>Warm up 5–10 minutes. Stop if you feel sharp pain. Deadlifts, swings, burpees and thrusters are higher-skill movements and are optional until your coach approves them.</Muted>}
     </>})()}
     {tab==='progress'&&<>
       <View style={styles.sectionLead}><Text style={styles.eyebrow}>BODY COMPOSITION</Text><Text style={styles.bigTitle}>Progress, not perfection.</Text><Muted>Check your weight trend and middle-abdomen measurements over time.</Muted></View>
       <View style={styles.metricRow}><Metric label="WEIGHT" value={currentWeight} unit="kg"/><Metric label="WAIST" value={latest?.waist||data.baseline.waist} unit="in"/></View>
       <Card><View style={styles.between}><H2>Weight history</H2><Text style={styles.link}>Target: 92–94 kg</Text></View>{data.progress.length?<GraphBars values={data.progress.slice(-7).map(x=>x.weight)} labels={data.progress.slice(-7).map(x=>x.date.slice(5))} max={Math.max(102,...data.progress.map(x=>x.weight))} />:<Muted style={{marginTop:14}}>No dated entries yet. Your starting reference is 98 kg.</Muted>}</Card>
       <Card><H2>Body-fat readings</H2><Text style={styles.metricVal}>{latest?.bodyFat!==''&&latest?.bodyFat!==undefined?latest.bodyFat+'%':data.baseline.bodyFatReference+'%'} <Text style={styles.metricUnit}>{latest?.bodyFat!==''&&latest?.bodyFat!==undefined?'latest entry':'starting machine estimate'}</Text></Text><Muted>Machine readings vary with hydration. Weight, waist, strength and recovery together give a fuller picture.</Muted></Card>
       <Action onPress={()=>{setMeasure({date:localISO(),weight:String(currentWeight),waist:String(latest?.waist||data.baseline.waist),bodyFat:'',energy:'',recovery:''});setMeasureOpen(true)}}>+ Record a new measurement</Action>
       <H2>Measurement journal</H2>
       {data.progress.length?[...data.progress].sort((a,b)=>b.date.localeCompare(a.date)).map(p=><Card key={p.date} style={styles.journal}><Text style={styles.cardTitle}>{prettyDate(p.date)}</Text><Text style={styles.mealMacros}>{p.weight} kg · Waist {p.waist||'—'} in · Fat {p.bodyFat||'—'}%</Text>{Boolean(p.energy||p.recovery)&&<Muted>Energy: {p.energy||'—'} · Recovery: {p.recovery||'—'}</Muted>}</Card>):<Muted>No measurements saved yet.</Muted>}
     </>}
     {tab==='reports'&&<>
       <View style={styles.sectionLead}><Text style={styles.eyebrow}>YOUR WEEKLY CHECK-IN</Text><Text style={styles.bigTitle}>Small steps add up.</Text><Muted>Only days with recorded food contribute to nutrition averages.</Muted></View>
       <Card><View style={styles.between}><Pressable onPress={()=>setReportAnchor(dateAdd(reportAnchor,-7))} style={styles.arrow}><Text style={styles.arrowText}>‹</Text></Pressable><View style={{alignItems:'center'}}><Label>WEEK OF</Label><Text style={styles.cardTitle}>{prettyDate(report.days[0])}</Text></View><Pressable disabled={reportAnchor>=localISO()} onPress={()=>setReportAnchor(dateAdd(reportAnchor,7))} style={styles.arrow}><Text style={styles.arrowText}>›</Text></Pressable></View></Card>
       <View style={styles.metricRow}><Metric label="LOGGED CALORIES" value={report.avg?.calories??'—'} unit="kcal/day"/><Metric label="LOGGED PROTEIN" value={report.avg?.protein??'—'} unit="g/day"/></View>
       <View style={styles.metricRow}><Metric label="FOOD LOG DAYS" value={report.tracked.length} unit="/ 7"/><Metric label="WORKOUT DAYS" value={report.trained.length} unit="/ 6"/></View>
       <Card><H2>Calories by day</H2><GraphBars values={report.days.map(x=>hasFood(data,x)?loggedMacros(data,x).calories:0)} labels={DAYS.map(x=>x.slice(0,3))} max={data.targets.calories} color={C.green}/><Muted style={{marginTop:13}}>An empty bar indicates a day with no logged food, not zero calories eaten.</Muted></Card>
       <Card><H2>Daily food and workout summary</H2>{report.days.map((d,i)=><View key={d} style={[styles.summaryRow,i>0?{borderTopWidth:1,borderTopColor:C.border}:null]}><View><Text style={{fontWeight:'800',color:C.ink}}>{DAYS[i]}</Text><Muted>{d.slice(5)}</Muted></View><View style={{alignItems:'flex-end'}}><Text style={{fontWeight:'800',color:C.ink}}>{hasFood(data,d)?`${asNum(loggedMacros(data,d).calories)} kcal`:'Not logged'}</Text><Muted>{workouts[DAYS[i]].kind==='rest'?'Recovery':workouts[DAYS[i]].kind==='class'?(data.sessions[d]?'Class done':'Class not logged'):`${workoutProgress(data,d).done} sets logged`}</Muted></View></View>)}</Card>
       <Card style={{backgroundColor:C.soft}}><H2>Weekly reflection</H2><Muted style={{marginTop:9}}>{report.complete.length} of 6 training sessions have been fully marked complete. Full completion isn't required on beginner or optional-exercise days. Focus on good movement, sufficient food, and sleep.</Muted></Card>
     </>}
     {tab==='settings'&&<>
       <View style={styles.sectionLead}><Text style={styles.eyebrow}>YOUR PERSONAL TARGETS</Text><Text style={styles.bigTitle}>Make Forma yours.</Text><Muted>Set nutrition targets and manage your private cloud account.</Muted></View>
       <Card><H2>Nutrition goals</H2><View style={{marginTop:17}}><Field label="Daily calories (kcal)" numeric value={goals.calories} onChangeText={x=>setGoals(g=>({...g,calories:x}))}/><Field label="Daily protein (g)" numeric value={goals.protein} onChangeText={x=>setGoals(g=>({...g,protein:x}))}/><Field label="Daily carbs (g)" numeric value={goals.carbs} onChangeText={x=>setGoals(g=>({...g,carbs:x}))}/><Field label="Daily fats (g)" numeric value={goals.fat} onChangeText={x=>setGoals(g=>({...g,fat:x}))}/></View><Action onPress={saveGoals}>Save nutrition goals</Action></Card>
       <Card><H2>Cloud connection</H2><Muted style={{marginTop:10,marginBottom:8}}>{demoRef.current?'Preview mode. Your changes are not permanent.':serverRef.current}</Muted><Text style={{fontWeight:'800',color:statusColor,marginBottom:15}}>{sync}</Text>{!demoRef.current&&<Action outline onPress={async()=>{try{await loadState();setSync('Cloud synced')}catch(e){Alert.alert('Refresh failed',safeMsg(e))}}}>Refresh cloud records</Action>}<View style={{height:10}}/>{demoRef.current?<Action onPress={()=>{demoRef.current=false;setPhase('login')}}>Connect to my Render website</Action>:<Action outline onPress={async()=>{try{await Share.share({message:JSON.stringify(data,null,2),title:'Forma Fitness JSON backup'})}catch(e){Alert.alert('Share failed',safeMsg(e))}}}>Share JSON backup</Action>}</Card>
       <Card><H2>Account security</H2><Muted style={{marginVertical:12}}>Your app stores a seven-day session token using secure device storage. The MongoDB connection string and its password never enter the Android app.</Muted><Action outline onPress={logout}>{demoRef.current?'Exit preview':'Sign out securely'}</Action></Card>
       <Muted style={{textAlign:'center',marginTop:5}}>Forma Fitness · Personal tracking, not a medical device.</Muted>
     </>}
   </ScrollView>
   <View style={styles.tabbar}>{TABS.map(([id,icon,label])=><Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{selected:tab===id}} key={id} onPress={()=>setTab(id)} style={({pressed})=>[styles.tab,tab===id?styles.activeTab:null,pressed?{opacity:.65}:null]}><Text style={[styles.tabIcon,tab===id?styles.tabIconActive:null]}>{icon}</Text><Text numberOfLines={1} style={[styles.tabText,tab===id?styles.tabTextActive:null]}>{label}</Text></Pressable>)}</View>

   <ModalBox visible={Boolean(recipe)} onClose={()=>setRecipe(null)} title={recipe?.name||'Recipe'}>
     {recipe&&<><View style={styles.modalMacros}><Text style={styles.modalMacrosText}>{recipe.kcal} kcal · P {recipe.protein}g · C {recipe.carbs}g · F {recipe.fat}g</Text><Muted>Prep {recipe.prep} · Cook {recipe.cook}</Muted></View><H2>Ingredients · 1 serving</H2>{recipe.ingredients.map((x,i)=><View key={i} style={styles.ingredient}><Text style={{color:C.ink,flex:1,fontWeight:'600'}}>{x.name}</Text><Text style={{color:C.green,fontWeight:'700',flex:1,textAlign:'right',flexShrink:1}}>{x.amount}</Text></View>)}<H2>Step-by-step recipe</H2>{recipe.steps.map((x,i)=><View key={i} style={styles.step}><View style={styles.stepNum}><Text style={{fontWeight:'900',color:C.green}}>{i+1}</Text></View><Text style={{flex:1,color:C.ink,lineHeight:22}}>{x}</Text></View>)}<Card style={{backgroundColor:C.soft,marginTop:15}}><Text style={{color:C.green,fontWeight:'800'}}>Cook's note</Text><Muted style={{marginTop:5}}>{recipe.tip}</Muted></Card>{Boolean(recipe.videos?.length)&&<><H2>Cooking tutorials</H2>{recipe.videos.map(v=><Action key={v.url} outline style={{marginTop:8}} onPress={()=>Linking.openURL(v.url).catch(()=>Alert.alert('Cannot open YouTube','Check your internet connection.'))}>▶ {v.name} · {v.direct?'Video':'Search'}</Action>)}</>}<Action style={{marginTop:15}} onPress={()=>{toggleMeal(recipe.id);setRecipe(null)}}>{(data.meals[selected]||[]).includes(recipe.id)?'Undo meal check-off':'✓ I ate this meal'}</Action></>}
   </ModalBox>
   <ModalBox visible={Boolean(exercise)} onClose={()=>setExercise(null)} title={exercise?.name||'Exercise'}>
     {exercise&&<><Card style={{backgroundColor:C.soft}}><Text style={{fontWeight:'900',color:C.green}}>{exercise.sets} sets · {exercise.reps} · {exercise.rest} rest</Text><Muted style={{marginTop:7}}>{exercise.cue}</Muted>{Boolean(exercise.start)&&<Muted style={{marginTop:6}}>Starting point: {exercise.start}</Muted>}</Card><Action onPress={()=>openVideo(exercise.name)} style={{marginTop:16}}>▶ Watch exercise demonstration</Action><Muted style={{marginTop:8,marginBottom:21}}>Opens an online YouTube search. Check the exercise form with your trainer.</Muted><H2>Log your actual performance</H2><View style={{marginTop:13}}><Field label="Weight in kg (use numeric value)" value={loads.load} onChangeText={x=>setLoads(o=>({...o,load:x}))} placeholder="e.g., 2.5" numeric/><Field label="Repetitions per set" keyboardType="numbers-and-punctuation" value={loads.reps} onChangeText={x=>setLoads(o=>({...o,reps:x}))} placeholder="e.g., 10, 10, 12"/></View><Action onPress={saveExercise}>Save weight and repetitions</Action></>}
   </ModalBox>
   <ModalBox visible={extraOpen} onClose={()=>setExtraOpen(false)} title="Add a food entry"><Muted style={{marginBottom:15}}>For snacks, substitutions, or food outside your planned meals. Use approximate label/recipe values.</Muted><Field label="Food name" value={newFood.name} onChangeText={v=>setNewFood(x=>({...x,name:v}))} placeholder="e.g., fruit and curd"/><Field label="Calories (kcal)" numeric value={newFood.kcal} onChangeText={v=>setNewFood(x=>({...x,kcal:v}))}/><Field label="Protein (g)" numeric value={newFood.protein} onChangeText={v=>setNewFood(x=>({...x,protein:v}))}/><Field label="Carbs (g)" numeric value={newFood.carbs} onChangeText={v=>setNewFood(x=>({...x,carbs:v}))}/><Field label="Fats (g)" numeric value={newFood.fat} onChangeText={v=>setNewFood(x=>({...x,fat:v}))}/><Action onPress={saveFood}>Add food to {prettyDate(selected)}</Action></ModalBox>
   <ModalBox visible={measureOpen} onClose={()=>setMeasureOpen(false)} title="Record your measurements"><Field label="Date (YYYY-MM-DD)" value={measure.date} onChangeText={v=>setMeasure(x=>({...x,date:v}))} placeholder="2026-11-25"/><Field label="Body weight (kg)" numeric value={measure.weight} onChangeText={v=>setMeasure(x=>({...x,weight:v}))}/><Field label="Middle abdomen / waist (inches)" numeric value={measure.waist} onChangeText={v=>setMeasure(x=>({...x,waist:v}))}/><Field label="Body fat % (optional)" numeric value={measure.bodyFat} onChangeText={v=>setMeasure(x=>({...x,bodyFat:v}))}/><Field label="Energy (optional)" value={measure.energy} onChangeText={v=>setMeasure(x=>({...x,energy:v}))} placeholder="e.g., Good"/><Field label="Recovery (optional)" value={measure.recovery} onChangeText={v=>setMeasure(x=>({...x,recovery:v}))} placeholder="e.g., Slept 8 hours"/><Action onPress={saveMeasurement}>Save measurements</Action></ModalBox>
 </SafeAreaView>;
}

const styles=StyleSheet.create({
 full:{flex:1,backgroundColor:C.bg},center:{alignItems:'center',justifyContent:'center',gap:18},
 welcome:{paddingHorizontal:24,paddingTop:46,paddingBottom:72,flexGrow:1},
 logoCircle:{width:76,height:76,borderRadius:25,backgroundColor:C.soft,justifyContent:'center',alignItems:'center',marginBottom:30,borderWidth:1,borderColor:'#CFE8D9'},
 welcomeKicker:{fontSize:12,letterSpacing:2,fontWeight:'900',color:C.green},welcomeTitle:{fontSize:41,lineHeight:49,fontWeight:'900',letterSpacing:-1.7,color:C.ink,marginTop:13,marginBottom:14},
 header:{paddingTop:Platform.OS==='android'?15:12,paddingHorizontal:20,paddingBottom:17,backgroundColor:C.bg,borderBottomWidth:1,borderBottomColor:C.border},
 headerTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:18},
 brandGroup:{flexDirection:'row',alignItems:'center',gap:9},brandGlyph:{width:38,height:38,borderRadius:13,backgroundColor:C.green,alignItems:'center',justifyContent:'center'},brandGlyphText:{color:C.white,fontSize:26},
 brand:{fontSize:14,fontWeight:'900',letterSpacing:1.3,color:C.ink},brandLight:{fontWeight:'600',color:C.green},brandTagline:{fontSize:9,letterSpacing:1.2,color:C.sub,fontWeight:'800',marginTop:3},
 pageHeading:{marginBottom:13},pageTitle:{color:C.ink,fontSize:28,letterSpacing:-.9,fontWeight:'900',marginBottom:4},
 settingsButton:{width:45,height:45,borderRadius:15,backgroundColor:C.white,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:C.border},
 weekHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:10},weekHeadingLabel:{fontSize:10,color:C.sub,letterSpacing:1.4,fontWeight:'900'},todayButton:{paddingHorizontal:6,paddingVertical:6,minHeight:34,justifyContent:'center'},todayButtonText:{fontSize:12,fontWeight:'900',color:C.green},
 dayRow:{flexDirection:'row',gap:6,justifyContent:'space-between'},dayItem:{flex:1,alignItems:'center',justifyContent:'center',height:63,borderRadius:16,backgroundColor:C.white,borderWidth:1,borderColor:C.border},dayItemActive:{backgroundColor:C.green,borderColor:C.green},
 dayLabel:{fontSize:10,color:C.sub,fontWeight:'800'},dayLabelActive:{color:'#D4F9E5'},dayNumber:{fontSize:18,fontWeight:'900',color:C.ink,marginTop:3},dayNumberActive:{color:C.white},dayDot:{height:4,width:4,borderRadius:3,marginTop:5},
 screen:{paddingHorizontal:18,paddingTop:18,paddingBottom:54,gap:18},syncLine:{borderRadius:14,paddingHorizontal:14,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:9},syncDot:{height:8,width:8,borderRadius:8},
 label:{color:C.sub,fontSize:11,letterSpacing:.7,fontWeight:'800'},muted:{fontSize:13,color:C.sub,lineHeight:20},h2:{fontSize:18,color:C.ink,fontWeight:'900',letterSpacing:-.4},
 card:{backgroundColor:C.card,borderRadius:22,padding:18,borderColor:C.border,borderWidth:1},
 action:{minHeight:51,paddingVertical:15,paddingHorizontal:16,alignItems:'center',justifyContent:'center',borderRadius:16,backgroundColor:C.green,marginTop:5},actionOutline:{backgroundColor:C.soft,borderWidth:1,borderColor:'#CBE4D5'},actionText:{fontSize:14,fontWeight:'900',color:C.white},
 input:{borderWidth:1,borderColor:'#D8E4DC',backgroundColor:'#FFFFFF',borderRadius:14,paddingHorizontal:15,paddingVertical:13,fontSize:15,color:C.ink,minHeight:52},error:{fontSize:12,color:C.warn,fontWeight:'700',lineHeight:20,marginBottom:12},
 hero:{backgroundColor:C.black,borderRadius:28,paddingHorizontal:22,paddingTop:22,paddingBottom:24},heroKicker:{fontSize:10,color:'#BDE6CD',fontWeight:'900',letterSpacing:1.6},heroDate:{fontSize:10,color:C.white,fontWeight:'900',letterSpacing:1.3,backgroundColor:'#285743',overflow:'hidden',paddingHorizontal:10,paddingVertical:6,borderRadius:9},
 heroEnergy:{flexDirection:'row',alignItems:'flex-end',gap:13,marginTop:17,marginBottom:14},heroTitle:{fontSize:45,fontWeight:'900',color:C.white,letterSpacing:-1.6,lineHeight:51},heroEnergyUnit:{fontSize:14,color:C.white,fontWeight:'800'},heroGoal:{fontSize:11,color:'#BFDDCF',marginTop:5},
 heroCircles:{flexDirection:'row',gap:12,marginTop:22},heroCircle:{backgroundColor:'#234B3D',borderColor:'#356451',borderWidth:1,flex:1,borderRadius:18,padding:14},heroCircleVal:{color:C.white,fontSize:26,fontWeight:'900'},heroCircleUnit:{fontSize:13,fontWeight:'700'},heroCircleText:{color:'#C3E4D1',fontSize:11,fontWeight:'700',marginTop:5},
 quickGrid:{flexDirection:'row',flexWrap:'wrap',gap:11},quickTile:{width:'48%',minHeight:143,flexGrow:1,borderRadius:21,backgroundColor:C.white,borderWidth:1,borderColor:C.border,padding:16,justifyContent:'flex-start'},quickIcon:{height:42,width:42,borderRadius:14,alignItems:'center',justifyContent:'center',marginBottom:12},quickIconText:{fontSize:23,color:C.green,fontWeight:'900'},quickTitle:{fontSize:14,fontWeight:'900',color:C.ink},quickDetail:{fontSize:11,color:C.sub,lineHeight:16,marginTop:5,paddingRight:10},quickArrow:{position:'absolute',right:15,top:17,fontSize:17,fontWeight:'800',color:C.green},
 metricRow:{flexDirection:'row',gap:11},metricRowFlat:{flexDirection:'row',gap:11,marginTop:16},metric:{flex:1,backgroundColor:C.white,padding:16,borderRadius:19,borderColor:C.border,borderWidth:1},metricVal:{fontWeight:'900',color:C.ink,fontSize:26,marginTop:11},metricUnit:{fontSize:12,fontWeight:'700',color:C.sub},
 between:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},sectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},textAction:{minHeight:44,justifyContent:'center',paddingLeft:8},link:{color:C.green,fontSize:12,fontWeight:'900'},statName:{color:C.ink,fontWeight:'800',fontSize:13},progressTrack:{backgroundColor:'#E2EBE4',borderRadius:99,overflow:'hidden',marginTop:9},macroRow:{marginTop:18},
 todayWorkout:{flexDirection:'row',gap:13,alignItems:'center',marginTop:15,marginBottom:16},todayWorkoutIcon:{width:53,height:53,borderRadius:16,backgroundColor:C.soft,alignItems:'center',justifyContent:'center'},trainingTitle:{fontSize:15,fontWeight:'900',color:C.ink,marginBottom:4},weekCard:{backgroundColor:'#F2F7F0'},
 sectionLead:{paddingVertical:5},eyebrow:{color:C.green,fontSize:11,letterSpacing:1.6,fontWeight:'900',marginBottom:10},bigTitle:{fontSize:27,fontWeight:'900',letterSpacing:-.8,color:C.ink,marginBottom:8},
 planCard:{backgroundColor:C.green,borderColor:C.green,paddingVertical:22},planTitle:{color:'#C7EDD8',fontSize:11,fontWeight:'900',letterSpacing:1.2},planBig:{fontSize:39,fontWeight:'900',color:C.white,marginTop:9,marginBottom:10},planSub:{color:C.white,fontSize:13,fontWeight:'800',marginTop:13},unit:{fontSize:14,color:'#D8F1DF'},
 mealCard:{padding:17},mealCardDone:{borderColor:'#BEDFC8'},mealIcon:{height:55,width:55,borderRadius:17,backgroundColor:C.soft,alignItems:'center',justifyContent:'center'},cardTitle:{fontSize:15,color:C.ink,fontWeight:'900',lineHeight:22,marginTop:5},
 mealSummary:{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',flexWrap:'wrap',gap:9,marginTop:17},mealCalorie:{fontSize:21,fontWeight:'900',color:C.ink},mealCalorieUnit:{fontSize:12,fontWeight:'700',color:C.sub},mealMacros:{color:C.sub,fontSize:12,fontWeight:'700',marginTop:3},
 mealFooter:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:7,borderTopWidth:1,borderTopColor:C.border,marginTop:17,paddingTop:12},recipeButton:{minHeight:44,flex:1,justifyContent:'center'},mealDoneButton:{paddingHorizontal:12,minHeight:43,alignItems:'center',justifyContent:'center',backgroundColor:C.soft,borderRadius:13,minWidth:91},mealDoneActive:{backgroundColor:C.green},mealDoneText:{fontSize:12,color:C.green,fontWeight:'900'},
 check:{minWidth:43,height:43,backgroundColor:'#EDF6F0',borderRadius:13,alignItems:'center',justifyContent:'center',flexDirection:'row',paddingHorizontal:5,borderWidth:1,borderColor:'#D3E8DA'},checkDone:{backgroundColor:C.green,borderColor:C.green},checkIcon:{fontWeight:'900',fontSize:15,color:C.green},checkIconDone:{color:C.white},
 line:{height:1,backgroundColor:C.border,marginTop:16,marginBottom:14},sectionLabelRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:7},extraRow:{flexDirection:'row',alignItems:'center'},
 trainingBanner:{backgroundColor:C.black,borderColor:C.black},setsHint:{backgroundColor:'#EDF4F0',padding:14,borderRadius:15,color:C.sub},exerciseCard:{padding:17},optionalExercise:{borderColor:'#EEC8A9'},exerciseTop:{flexDirection:'row',gap:12,alignItems:'flex-start'},exerciseNumberCircle:{width:38,height:38,borderRadius:13,backgroundColor:C.soft,justifyContent:'center',alignItems:'center'},exerciseNumber:{fontSize:13,color:C.green,fontWeight:'900'},optionalLabel:{fontSize:10,fontWeight:'900',color:C.warn,marginTop:4,letterSpacing:.4},
 exerciseMeta:{flexDirection:'row',gap:7,flexWrap:'wrap',marginTop:17},chip:{fontSize:11,fontWeight:'800',color:C.green,backgroundColor:C.soft,paddingHorizontal:10,paddingVertical:8,borderRadius:11,overflow:'hidden'},videoIcon:{width:44,height:44,borderRadius:13,backgroundColor:C.soft,alignItems:'center',justifyContent:'center'},setsHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:5,marginBottom:11},setButtons:{flexDirection:'row',gap:8,flexWrap:'wrap',flexShrink:1},logButton:{minHeight:44,justifyContent:'center'},savedLoad:{fontSize:11,color:C.green,fontWeight:'900',flexShrink:1},
 journal:{padding:17},graph:{flexDirection:'row',gap:9,height:158,alignItems:'flex-end',paddingTop:18},graphColumn:{flex:1,alignItems:'center',height:'100%'},graphBarTrack:{flex:1,width:'80%',justifyContent:'flex-end',borderRadius:9,backgroundColor:'#F0F4F0'},graphText:{fontSize:10,color:C.sub,fontWeight:'800',marginTop:10},
 summaryRow:{paddingVertical:14,flexDirection:'row',justifyContent:'space-between'},arrow:{width:45,height:45,backgroundColor:C.soft,borderRadius:13,justifyContent:'center',alignItems:'center'},arrowText:{fontSize:25,color:C.green,fontWeight:'900'},
 tabbar:{minHeight:75,paddingHorizontal:10,paddingTop:6,paddingBottom:Platform.OS==='ios'?12:7,backgroundColor:C.white,borderTopWidth:1,borderColor:C.border,flexDirection:'row',justifyContent:'space-between'},tab:{flex:1,alignItems:'center',justifyContent:'center',minHeight:58,borderRadius:16},activeTab:{backgroundColor:C.soft},tabIcon:{fontSize:23,color:C.sub,fontWeight:'800'},tabIconActive:{color:C.green},tabText:{fontSize:10,color:C.sub,marginTop:4,fontWeight:'700'},tabTextActive:{color:C.green,fontWeight:'900'},
 modalShade:{flex:1,justifyContent:'flex-end',backgroundColor:'#10291FA3'},modalSheet:{backgroundColor:C.bg,borderTopLeftRadius:29,borderTopRightRadius:29,paddingTop:10,paddingHorizontal:21,maxHeight:'92%',minHeight:240},sheetHandle:{width:39,height:5,backgroundColor:'#CAD8CE',borderRadius:9,alignSelf:'center',marginBottom:16},modalHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:17},modalTitle:{fontSize:22,fontWeight:'900',color:C.ink,flex:1,paddingRight:12},close:{width:44,height:44,backgroundColor:C.white,borderRadius:15,alignItems:'center',justifyContent:'center'},modalMacros:{marginBottom:18},modalMacrosText:{fontWeight:'900',color:C.green,fontSize:14,marginBottom:5},
 ingredient:{paddingVertical:13,flexDirection:'row',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:C.border,gap:12},step:{flexDirection:'row',gap:13,marginTop:17},stepNum:{backgroundColor:C.soft,width:33,height:33,borderRadius:11,alignItems:'center',justifyContent:'center'}
});
