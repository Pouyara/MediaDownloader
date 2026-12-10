/* MyAIFit hub: Home, Workouts browser, Meals, Advice, programs, reminders.
   Loaded before the main app script; HUB.init() runs once the app's state and actions exist.
   All copy, program names, recipes and articles here are original to MyAIFit. */
(function(){
const H = window.HUB = {};
const ESC = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- extra moves for quick sessions (mobility + cardio) ---------- */
const EXTRA = [
 ['jacks','Jumping Jacks','cardio',['calves'],['shoulders'],['bodyweight'],'time',1,0,[0,0,0],'Light on your feet, arms all the way up, steady rhythm.'],
 ['high_knees','High Knees','cardio',['quads'],['core'],['bodyweight'],'time',1,0,[0,0,0],'Run in place, knees to hip height, pump your arms.'],
 ['burpee','Burpee','cardio',['quads','chest'],['core'],['bodyweight'],'bodyweight',2,1,[0,0,0],'Squat, jump feet back, chest to floor, jump up with arms overhead.'],
 ['skater','Skater Jumps','cardio',['glutes','quads'],[],['bodyweight'],'time',2,0,[0,0,0],'Leap side to side, land softly on one leg, swing your arms.'],
 ['squat_thrust','Squat Thrust','cardio',['quads','core'],[],['bodyweight'],'bodyweight',1,1,[0,0,0],'Hands down, jump feet back to plank, jump them in, stand.'],
 ['shadow_box','Shadow Boxing','cardio',['shoulders'],['core'],['bodyweight'],'time',1,0,[0,0,0],'Guard up, quick straight punches, stay light on your feet.'],
 ['kb_swing_c','Kettlebell Swing Intervals','cardio',['glutes','hamstrings'],['core'],['kettlebell'],'time',2,0,[0,0,0],'Hinge and snap the hips; 30 seconds on, keep your back flat.'],
 ['ww_greatest','World\'s Greatest Stretch','mobility',['hamstrings','glutes'],['back'],['bodyweight'],'time',1,0,[0,0,0],'Lunge, hand down inside the front foot, rotate the other arm to the sky.'],
 ['cat_cow','Cat-Cow','mobility',['back'],['core'],['bodyweight'],'time',1,0,[0,0,0],'On all fours, round then arch your spine slowly with your breath.'],
 ['hip_flexor','Kneeling Hip Flexor Stretch','mobility',['quads'],['glutes'],['bodyweight'],'time',1,0,[0,0,0],'Half kneel, squeeze the back glute, shift forward gently.'],
 ['ham_stretch','Standing Hamstring Stretch','mobility',['hamstrings'],[],['bodyweight'],'time',1,0,[0,0,0],'Heel forward, flat back, hinge until you feel the back of the leg.'],
 ['chest_doorway','Doorway Chest Stretch','mobility',['chest'],['shoulders'],['bodyweight'],'time',1,0,[0,0,0],'Forearm on a door frame, step through until the chest opens.'],
 ['thread_needle','Thread the Needle','mobility',['back','shoulders'],[],['bodyweight'],'time',1,0,[0,0,0],'On all fours, slide one arm under your body and rest the shoulder down.'],
 ['childs_pose','Child\'s Pose','mobility',['back'],[],['bodyweight'],'time',1,0,[0,0,0],'Knees wide, hips to heels, arms long, breathe into your back.'],
 ['pigeon','Pigeon Stretch','mobility',['glutes'],[],['bodyweight'],'time',1,0,[0,0,0],'Front shin across, back leg long, sink your hips toward the floor.'],
 ['ankle_rock','Ankle Rocks','mobility',['calves'],[],['bodyweight'],'time',1,0,[0,0,0],'Half kneel, drive the front knee over the toes and back, heel down.'],
 ['arm_circles','Arm Circles','mobility',['shoulders'],[],['bodyweight'],'time',1,0,[0,0,0],'Big slow circles forward, then backward.'],
].map(a=>({id:a[0],name:a[1],pattern:a[2],muscles:a[3],secondary:a[4],needs:a[5],load:a[6],level:a[7],compound:!!a[8],start:a[9],cue:a[10]}));

/* ---------- browse model ---------- */
const CATS = [
 {id:'strength',name:'Strength',c1:'#1f4fd1',c2:'#3a2fb8',icon:'M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11'},
 {id:'hiit',name:'HIIT',c1:'#c8262b',c2:'#e5652b',icon:'M13 2L4 14h7l-1 8 9-12h-7z'},
 {id:'core',name:'Core',c1:'#16804a',c2:'#0f9b8e',icon:'M12 3v18M7 7h10M7 12h10M7 17h10'},
 {id:'upper',name:'Upper body',c1:'#7a3fc8',c2:'#1f4fd1',icon:'M4 8c3 3 5 3 8 0 3 3 5 3 8 0M8 9v11M16 9v11'},
 {id:'lower',name:'Lower body',c1:'#e5b100',c2:'#e5652b',icon:'M9 3v8l-3 10M15 3v8l3 10'},
 {id:'nokit',name:'No equipment',c1:'#0f6b9b',c2:'#16804a',icon:'M12 21s-7-4.5-7-11a7 7 0 0 1 14 0c0 6.5-7 11-7 11z'},
 {id:'mobility',name:'Stretch & mobility',c1:'#0f9b8e',c2:'#7a3fc8',icon:'M4 18c4-10 12-10 16 0M12 4v4'},
 {id:'cardio',name:'Cardio burn',c1:'#e5652b',c2:'#c8262b',icon:'M3 12h4l2-5 4 10 2-5h6'},
];
const AREAS = {full:['Full body',null],abs:['Abs & core',['core']],arms:['Arms',['biceps','triceps']],chest:['Chest',['chest']],back:['Back',['back']],shoulders:['Shoulders',['shoulders']],legs:['Legs',['quads','hamstrings','calves']],glutes:['Glutes',['glutes']]};
const TIMES = [[10,'5–10 min'],[20,'10–20 min'],[30,'20–30 min'],[45,'30+ min']];
const INTENS = [['low','Low'],['med','Medium'],['high','High']];

function kitList(){ const p=S.profile||{}; return EQUIP_SETS[p.equip]||EQUIP_SETS.body; }
function catFilter(cat){
  return {strength:e=>!['cardio','mobility','core'].includes(e.pattern), hiit:e=>e.pattern==='cardio'||(e.compound&&e.needs.every(n=>['bodyweight','kettlebell','dumbbell'].includes(n))),
    core:e=>e.pattern==='core', upper:e=>['hpush','vpush','hpull','vpull','iso_upper'].includes(e.pattern), lower:e=>['squat','hinge','iso_legs'].includes(e.pattern),
    nokit:e=>e.needs.every(n=>n==='bodyweight'), mobility:e=>e.pattern==='mobility', cardio:e=>e.pattern==='cardio'}[cat]||(()=>true);
}
/* Build a one-off session from filters, using the same prescription engine as the main plan. */
function quickSession(f){
  const kit = f.equip==='none' ? ['bodyweight'] : kitList();
  const area = AREAS[f.area||'full'][1];
  const minutes = f.time||20, inten = f.int||'med';
  const lvl={beginner:1,intermediate:2,advanced:3}[(S.profile||{}).exp]||1;
  let pool = EX.filter(e=>hasEquip(e,kit) && catFilter(f.cat||'strength')(e) && !(S.profile.exclude||[]).includes(e.id) && e.level<=Math.max(lvl, inten==='high'?3:1));
  if(area) pool = pool.filter(e=>e.muscles.some(m=>area.includes(m)) || (f.cat==='mobility'||f.cat==='cardio'));
  if(!pool.length) return null;
  const per = f.cat==='mobility'?2 : inten==='high'?4 : inten==='low'?6 : 5;   // minutes per exercise
  const n = Math.max(2, Math.min(9, Math.round(minutes/per)));
  // spread across muscles: round-robin by primary muscle, compounds first
  pool.sort((a,b)=>(b.compound-a.compound)||(a.level-b.level)||a.name.localeCompare(b.name));
  const seed = (f.seed||0); const byM={}; pool.forEach(e=>(byM[e.muscles[0]]=byM[e.muscles[0]]||[]).push(e));
  const groups=Object.values(byM); const pick=[]; let r=0;
  while(pick.length<n && r<20){ for(const g of groups){ const e=g[(r+seed)%g.length]; if(e && !pick.includes(e) && pick.length<n) pick.push(e); } r++; }
  if(f.cat==='hiit'){ // alternate a cardio burst with a strength move
    const c=pool.filter(e=>e.pattern==='cardio'), m=pool.filter(e=>e.pattern!=='cardio'); pick.length=0;
    for(let i=0;pick.length<n && i<n*2;i++){ const src=i%2?m:c; const e=src.length?src[(Math.floor(i/2)+seed)%src.length]:null; if(e&&!pick.includes(e)) pick.push(e); } }
  const ready = readiness(S.history, Date.now());
  const exs = pick.map((e,i)=>{ const b=buildExercise(e, S, i<2&&e.compound, ready);
    const sets = inten==='low'?2:inten==='high'?4:3; const work=b.sets.filter(s=>!s.warm);
    const rest = f.cat==='mobility'?15 : inten==='high'?30 : inten==='low'?75 : 60;
    while(work.length>sets) work.pop(); while(work.length<sets) work.push({...work[work.length-1], done:false});
    b.sets = (inten==='high'||f.cat!=='strength') ? work : b.sets.filter(s=>s.warm).concat(work);
    b.target = {...b.target, rest}; return b; });
  const cat = CATS.find(c=>c.id===(f.cat||'strength'));
  const name = (f.area&&f.area!=='full'?AREAS[f.area][0]+' ':'')+cat.name;
  return {id:'q'+Date.now(), quick:true, name, splitName:'Quick session', date:Date.now(), started:null, exercises:exs, minutes, inten};
}

/* ---------- programs (original) ---------- */
const PROGRAMS = [
 {id:'foundation',name:'Foundation',weeks:4,goal:'general',days:3,split:'full',focus:[],for:'New to lifting or coming back',blurb:'Three full-body days a week. Learn the main lifts, build the habit, add weight every week.',c1:'#1f4fd1',c2:'#0f9b8e'},
 {id:'leanphase',name:'Lean Phase',weeks:8,goal:'lean',days:4,split:'ul',focus:['core'],for:'Lose fat, keep your muscle',blurb:'Heavy lifting four days a week with a small calorie deficit. Pairs with the Meals targets.',c1:'#c8262b',c2:'#e5652b'},
 {id:'buildblock',name:'Build Block',weeks:8,goal:'muscle',days:5,split:'ppl',focus:[],for:'Add size',blurb:'Push, pull and legs with more weekly sets for every muscle and a small calorie surplus.',c1:'#7a3fc8',c2:'#1f4fd1'},
 {id:'strongbase',name:'Strong Base',weeks:6,goal:'strength',days:4,split:'ul',focus:[],for:'Lift heavier',blurb:'Low reps on the big lifts, longer rests, steady weekly increases.',c1:'#141b26',c2:'#1f4fd1'},
 {id:'chestcore',name:'Chest & Core Reshape',weeks:6,goal:'lean',days:5,split:'ppl',focus:['chest','core'],for:'Firmer chest, flatter middle',blurb:'Incline pressing and fly work plus core every session, with a fat-loss calorie target.',c1:'#e5b100',c2:'#c8262b'},
 {id:'homefit',name:'Home Fit',weeks:4,goal:'general',days:3,split:'full',focus:[],equip:'home',for:'Dumbbells at home',blurb:'Everything done with dumbbells, a bench and a pull-up bar.',c1:'#16804a',c2:'#0f6b9b'},
];
function progState(){ const pr=(S.profile||{}).program; if(!pr) return null; const P=PROGRAMS.find(x=>x.id===pr.id); if(!P) return null;
  const wk=Math.min(P.weeks, Math.floor((Date.now()-pr.start)/(7*864e5))+1); const done=S.history.filter(h=>h.date>=pr.start&&!h.quick).length; return {P,wk,done,total:P.weeks*P.days}; }

/* ---------- recipes and advice (original) ---------- */
const RECIPES = [
 {id:'r1',veg:true,name:'Greek Yogurt Power Bowl',meal:'breakfast',kcal:420,p:38,c:45,f:9,mins:5,ing:['250 g plain Greek yogurt (0-2%)','1 banana, sliced','30 g oats','1 tsp honey','Cinnamon'],steps:['Spoon yogurt into a bowl.','Top with banana, oats, honey and cinnamon.']},
 {id:'r2',name:'Egg & Spinach Wrap',meal:'breakfast',kcal:390,p:27,c:30,f:17,mins:10,ing:['2 eggs + 2 egg whites','Handful of spinach','1 whole-wheat tortilla','30 g feta'],steps:['Scramble eggs and whites with spinach.','Fill the tortilla, add feta, roll and toast 1 min per side.']},
 {id:'r3',veg:true,name:'Overnight Protein Oats',meal:'breakfast',kcal:450,p:35,c:55,f:10,mins:5,ing:['50 g oats','1 scoop whey','200 ml milk','1 tbsp chia seeds','Berries'],steps:['Mix everything except berries in a jar.','Fridge overnight; add berries in the morning.']},
 {id:'r4',name:'Chicken Rice Bowl',meal:'lunch',kcal:560,p:48,c:60,f:12,mins:20,ing:['150 g chicken breast','1 cup cooked rice','1 cup mixed vegetables','1 tsp olive oil','Soy sauce, garlic'],steps:['Pan-cook sliced chicken in oil with garlic.','Add vegetables and a splash of soy sauce.','Serve over rice.']},
 {id:'r5',name:'Tuna Bean Salad',meal:'lunch',kcal:430,p:40,c:35,f:13,mins:10,ing:['1 can tuna in water','1/2 can white beans','Cherry tomatoes, cucumber, red onion','1 tbsp olive oil, lemon'],steps:['Drain tuna and beans.','Toss with chopped vegetables, oil and lemon.']},
 {id:'r6',name:'Turkey Chili',meal:'lunch',kcal:480,p:42,c:45,f:13,mins:30,ing:['150 g lean ground turkey','1/2 can kidney beans','1/2 can crushed tomatoes','Onion, pepper, chili powder'],steps:['Brown turkey with onion and pepper.','Add beans, tomatoes and spices; simmer 20 min.']},
 {id:'r7',name:'Salmon, Potatoes & Greens',meal:'dinner',kcal:590,p:40,c:45,f:26,mins:25,ing:['150 g salmon fillet','250 g baby potatoes','Green beans','Lemon, dill'],steps:['Roast halved potatoes at 220°C for 15 min.','Add salmon and beans; roast 10 more min.','Finish with lemon and dill.']},
 {id:'r8',name:'Beef & Broccoli Stir-Fry',meal:'dinner',kcal:540,p:42,c:50,f:18,mins:20,ing:['150 g lean beef strips','2 cups broccoli','1 cup cooked rice','Soy sauce, ginger, garlic'],steps:['Sear beef in a hot pan, set aside.','Stir-fry broccoli with ginger and garlic.','Return beef, add soy sauce, serve over rice.']},
 {id:'r9',veg:true,name:'Lentil & Veggie Curry',meal:'dinner',kcal:470,p:24,c:68,f:11,mins:30,ing:['1 cup dry red lentils','1 can light coconut milk (half)','Spinach, onion','Curry paste'],steps:['Soften onion with curry paste.','Add lentils, coconut milk and 2 cups water; simmer 20 min.','Stir in spinach.']},
 {id:'r10',veg:true,name:'Cottage Cheese & Fruit',meal:'snack',kcal:210,p:24,c:20,f:3,mins:2,ing:['200 g low-fat cottage cheese','1 cup pineapple or berries'],steps:['Top cottage cheese with fruit.']},
 {id:'r11',name:'Chocolate Protein Shake',meal:'snack',kcal:300,p:32,c:30,f:6,mins:2,ing:['1 scoop chocolate whey','1 banana','250 ml milk','Ice'],steps:['Blend until smooth.']},
 {id:'r12',veg:true,name:'Rice Cakes, PB & Apple',meal:'snack',kcal:260,p:8,c:32,f:11,mins:3,ing:['2 rice cakes','1 tbsp peanut butter','1/2 apple, sliced'],steps:['Spread peanut butter, top with apple.']},
 {id:'r13',name:'Turkey & Egg Muffins',meal:'breakfast',kcal:320,p:30,c:8,f:18,mins:25,ing:['6 eggs','150 g lean ground turkey, cooked','1 bell pepper, diced','Handful of spinach','Salt, pepper, paprika'],steps:['Heat the oven to 190°C and grease a 6-cup muffin tin.','Whisk the eggs with salt, pepper and paprika.','Divide turkey, pepper and spinach between the cups, pour the eggs over.','Bake 18 to 20 minutes until set. Two muffins is one serving; keeps 4 days in the fridge.']},
 {id:'r14',name:'Peanut Butter Banana Smoothie',meal:'breakfast',kcal:410,p:32,c:45,f:12,mins:3,ing:['1 scoop vanilla whey','1 frozen banana','1 tbsp peanut butter','250 ml milk','Ice'],steps:['Add everything to a blender.','Blend 30 seconds until smooth. Add water if it is too thick.']},
 {id:'r15',name:'Cottage Cheese Pancakes',meal:'breakfast',kcal:380,p:32,c:38,f:10,mins:15,ing:['150 g cottage cheese','2 eggs','40 g oats','1/2 tsp baking powder','Berries to serve'],steps:['Blend cottage cheese, eggs, oats and baking powder.','Cook small pancakes in a non-stick pan, 2 minutes per side on medium heat.','Serve with berries.']},
 {id:'r16',name:'Light Chicken Caesar Wrap',meal:'lunch',kcal:470,p:42,c:38,f:15,mins:10,ing:['120 g cooked chicken breast','Romaine lettuce','2 tbsp light Caesar dressing','15 g parmesan','1 large whole-wheat tortilla'],steps:['Slice the chicken and chop the lettuce.','Toss with dressing and parmesan.','Fill the tortilla, fold the sides in and roll tight. Cut in half.']},
 {id:'r17',name:'Garlic Shrimp Quinoa Bowl',meal:'lunch',kcal:510,p:38,c:55,f:14,mins:20,ing:['150 g shrimp','1 cup cooked quinoa','Cherry tomatoes, cucumber, avocado (1/4)','1 tsp olive oil, garlic, lemon'],steps:['Cook the quinoa (or use leftover).','Sear the shrimp in oil with garlic, 2 minutes per side.','Build the bowl: quinoa, vegetables, avocado, shrimp. Squeeze lemon over.']},
 {id:'r18',name:'Lean Beef Tacos',meal:'dinner',kcal:560,p:40,c:48,f:20,mins:20,ing:['150 g lean ground beef','3 small corn tortillas','Salsa, shredded lettuce, onion','2 tbsp light sour cream','Taco spices'],steps:['Brown the beef, drain any fat, add spices and a splash of water.','Warm the tortillas in a dry pan.','Fill with beef, lettuce, onion, salsa and sour cream.']},
 {id:'r19',name:'Sheet-Pan Chicken Fajitas',meal:'dinner',kcal:520,p:45,c:45,f:16,mins:30,ing:['150 g chicken breast, sliced','2 bell peppers, 1 onion, sliced','1 tbsp olive oil, fajita spices','2 small tortillas','Lime'],steps:['Heat the oven to 220°C.','Toss chicken and vegetables with oil and spices on a tray.','Roast 20 minutes, turning once.','Serve in warm tortillas with a squeeze of lime.']},
 {id:'r20',name:'Baked Cod, Rice & Peas',meal:'dinner',kcal:480,p:40,c:58,f:8,mins:20,ing:['170 g cod fillet','3/4 cup cooked rice','1 cup peas','Lemon, parsley, 1 tsp butter'],steps:['Bake the cod at 200°C for 12 to 15 minutes with lemon slices on top.','Warm the peas with butter.','Serve with rice and chopped parsley.']},
 {id:'r21',name:'Tofu Veggie Stir-Fry',meal:'dinner',veg:true,kcal:450,p:26,c:48,f:16,mins:20,ing:['200 g firm tofu, cubed','2 cups mixed stir-fry vegetables','3/4 cup cooked rice','Soy sauce, ginger, garlic, 1 tsp sesame oil'],steps:['Pat the tofu dry and pan-fry until golden on all sides.','Add the vegetables, ginger and garlic; stir-fry 4 minutes.','Add soy sauce and sesame oil, serve over rice.']},
 {id:'r22',name:'Edamame & Hummus Snack Box',meal:'snack',veg:true,kcal:280,p:16,c:22,f:14,mins:5,ing:['1 cup shelled edamame','3 tbsp hummus','Carrot and cucumber sticks'],steps:['Microwave the edamame 2 minutes and salt lightly.','Pack with hummus and vegetable sticks.']},
 {id:'r23',name:'Chocolate Protein Mug Cake',meal:'snack',kcal:250,p:26,c:22,f:6,mins:3,ing:['1 scoop chocolate whey','1 egg','2 tbsp oat flour','1/2 tsp baking powder','3 tbsp milk'],steps:['Mix everything in a large mug until smooth.','Microwave 60 to 75 seconds until just set.','Let it cool for a minute.']},
 {id:'r24',name:'Mediterranean Chickpea Salad',meal:'lunch',veg:true,kcal:440,p:18,c:52,f:17,mins:10,ing:['1 can chickpeas, rinsed','Cucumber, cherry tomatoes, red onion','40 g feta','1 tbsp olive oil, lemon, oregano'],steps:['Chop the vegetables.','Toss with chickpeas, olive oil, lemon and oregano.','Top with crumbled feta.']},
];
const ADVICE = [
 {id:'a1',tag:'Training',title:'Why your weights go up a little every week',body:['Muscles adapt to what you ask of them. If the work never gets harder, your body has no reason to change.','MyAIFit adds weight when you hit the top of your rep range on every set, and holds or lowers it when you miss. Small jumps (2 to 2.5 kg) add up: 20 weeks of them is a big change.','Your job: log honestly. A rep only counts if the form was clean.']},
 {id:'a2',tag:'Nutrition',title:'How much protein you actually need',body:['For people who lift, about 1.6 to 2.2 g of protein per kg of body weight a day covers muscle repair. More than that mostly becomes energy.','Spread it over 3 to 5 meals of 25 to 40 g. A scoop of whey, a palm of meat or fish, or a cup of Greek yogurt each gets you most of the way.','Eating in a deficit? Stay at the top of that range. It is what protects your muscle while the fat comes off.']},
 {id:'a3',tag:'Recovery',title:'Sleep is a training tool',body:['Most muscle repair happens while you sleep. Under 6 hours a night slows strength gains and makes you hungrier the next day.','Aim for 7 to 9 hours. Same bedtime most nights, a dark cool room, and screens away 30 minutes before bed help more than any supplement.']},
 {id:'a4',tag:'Fat loss',title:'Losing fat without losing muscle',body:['Keep lifting heavy. The weight on the bar is the signal that tells your body to keep its muscle.','Eat about 15 to 20% below your maintenance calories (the Meals tab sets this for you) and keep protein high.','Expect 0.5 to 1% of body weight a week. Faster usually means muscle is going too.']},
 {id:'a5',tag:'Training',title:'A 5-minute warm-up that works',body:['Two minutes of easy movement (jacks, bike, brisk walk) to raise your temperature.','Then a few mobility moves for the joints you are about to use, like hip openers before squats.','Finally the warm-up sets the app gives you: light, then medium, then your working weight.']},
 {id:'a6',tag:'Mindset',title:'Consistency beats the perfect plan',body:['The best program is the one you still follow in three months. Missing a day is normal; missing two weeks is the real risk.','Short on time? Do a 15-minute quick session instead of skipping. It keeps the habit alive and still counts.']},
];

/* ---------- images and content ---------- */
const IMG = (o,prefix)=> o&&o.img ? ESC(o.img) : `../img/${prefix}-${o.id}.webp`;
const vis = a=>a.filter(x=>!x.hidden);
H.data = {RECIPES, PROGRAMS, ADVICE, CATS};
H.applyContent = function(rows){
  const L={recipe:RECIPES,program:PROGRAMS,article:ADVICE};
  for(const r of rows||[]){ const d=r.data||{};
    if(r.kind==='exercise'){ let e=EXBY[r.id];
      if(!e && d.name){ e={id:r.id,name:d.name,pattern:d.pattern||'core',muscles:d.muscles&&d.muscles.length?d.muscles:['core'],secondary:[],needs:d.needs&&d.needs.length?d.needs:['bodyweight'],load:d.load||'bodyweight',level:+d.level||1,compound:!!d.compound,start:[0,0,0],cue:d.cue||'',custom:true}; EX.push(e); EXBY[e.id]=e; }
      if(!e) continue; for(const k of ['name','cue','img']) if(d[k]) e[k]=d[k]; e.hidden=!!r.hidden;
      if(r.hidden){ const i=EX.indexOf(e); if(i>=0) EX.splice(i,1); } continue; }
    const arr=L[r.kind]; if(!arr) continue; let o=arr.find(x=>x.id===r.id);
    if(!o){ if(!d.name&&!d.title) continue; o={id:r.id,custom:true}; arr.push(o); }
    Object.assign(o,d); o.hidden=!!r.hidden;
    if(r.kind==='program'){ o.focus=o.focus||[]; o.weeks=+o.weeks||4; o.days=+o.days||3; o.goal=o.goal||'general'; o.split=o.split||'full'; }
    if(r.kind==='recipe'){ o.ing=o.ing||[]; o.steps=o.steps||[]; for(const k of ['kcal','p','c','f','mins']) o[k]=+o[k]||0; }
    if(r.kind==='article'){ o.body=o.body||[]; o.tag=o.tag||'Advice'; }
  }
};
H.exImg = e=> e&&e.img ? ESC(e.img) : `../img/ex-${e.id}.webp`;

/* ---------- shared bits ---------- */
function icon(path,size=28){ return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`; }
const IC={heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z',search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3',bell:'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',back:'M15 18l-6-6 6-6',flame:'M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4 3 7 7 7z',target:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',fork:'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 1-3 4-3 8h3',share:'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',plus:'M12 5v14M5 12h14',dots:'M5 12h.01M12 12h.01M19 12h.01',clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',chev:'M9 18l6-6-6-6',down:'M6 9l6 6 6-6',x:'M18 6L6 18M6 6l12 12',scale:'M4 7h16l-2 13H6zM9 7a3 3 0 0 1 6 0',tape:'M3 12a9 5 0 1 0 18 0 9 5 0 1 0-18 0M12 12h9v5',bolt:'M13 2L4 14h7l-1 8 9-12h-7z'};
const dots = n=>`<span class="x-dots" aria-label="Intensity ${n} of 3">${[1,2,3].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</span>`;
function sec(title,act,v){ return `<div class="x-sec"><h2>${ESC(title)}</h2>${act?`<button class="x-see" data-act="${act}" ${v?`data-v="${v}"`:''}>See all</button>`:''}</div>`; }
function weekDots(){ const now=new Date(); const mon=new Date(now); mon.setHours(0,0,0,0); mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
  return ['M','T','W','T','F','S','S'].map((l,i)=>{ const a=+mon+i*864e5, b=a+864e5; const did=S.history.some(h=>h.date>=a&&h.date<b); const today=Date.now()>=a&&Date.now()<b;
    return `<div class="hb-dot ${did?'on':''} ${today?'today':''}"><span>${l}</span><i>${did?'✓':''}</i></div>`; }).join(''); }
function streakDays(){ let c=0; for(let k=0;k<365;k++){ const a=new Date(); a.setHours(0,0,0,0); const s=+a-k*864e5; if(S.history.some(h=>h.date>=s&&h.date<s+864e5)) c++; else if(k>0) break; } return c; }
const QUICK=[['core',10,'abs',1],['hiit',20,'full',3],['mobility',10,'full',1],['upper',30,'full',2],['lower',20,'full',2],['cardio',20,'full',2],['nokit',20,'full',2]];
const INT_N={low:1,med:2,high:3};
const isFav=k=>((S.profile||{}).favs||[]).includes(k);
const heart=k=>k?`<span class="fo-heart ${isFav(k)?'on':''}" data-act="hbFav" data-v="${k}" role="button" aria-label="${isFav(k)?'Remove from saved':'Save'}">${icon(IC.heart,18)}</span>`:'';
const heartBtn='';
/* white card: photo on top, title and meta below (the "trending" card) */
function wcard(img,title,meta,attrs,cls='',key=''){ return `<button class="fo-w ${cls}" ${attrs}><span class="fo-wimg" style="background-image:url('${img}')">${heart(key)}</span><span class="fo-wt">${ESC(title)}</span>${meta?`<span class="fo-wm">${meta}</span>`:''}</button>`; }
/* square photo card with the title printed on it (program covers) */
function cover(img,title,attrs,cls=''){ return `<button class="fo-cov ${cls}" ${attrs} style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.62)),url('${img}')"><b>${ESC(title)}</b></button>`; }
/* photo tile with a label at the bottom-left (category grid) */
function tile(img,label,attrs){ return `<button class="fo-tile" ${attrs} style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.55)),url('${img}')"><b>${ESC(label)}</b></button>`; }
/* grey tile: label top-left, cut-out photo on the right (target area, equipment) */
function grey(label,img,attrs,extra=''){ return `<button class="fo-grey" ${attrs}><b>${ESC(label)}</b>${img?`<span class="fo-gimg" style="background-image:url('${img}')"></span>`:''}${extra}</button>`; }
function ring(m){ const p=Math.min(1,m/45); return `<svg class="fo-ring" width="34" height="34" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="14" fill="none" stroke="#e4e4e8" stroke-width="4.5"/><circle cx="18" cy="18" r="14" fill="none" stroke="url(#foG)" stroke-width="4.5" stroke-dasharray="${(88*p).toFixed(0)} 88" transform="rotate(-90 18 18)" stroke-linecap="round"/></svg>`; }
const GRAD_DEFS=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="foG" x1="0" x2="1"><stop offset="0" stop-color="#ff3d2e"/><stop offset="1" stop-color="#ff9a3d"/></linearGradient></defs></svg>`;
const progMeta=P=>`${P.weeks} weeks | ${P.weeks*P.days} workouts`;
const recipeMeta=x=>`${x.kcal} cal · ${x.p} g protein`;
const recipeCard=x=>wcard(IMG(x,'rc'),x.name,recipeMeta(x),`data-act="hbRecipe" data-v="${x.id}"`,'food','rc:'+x.id);
const sessMeta=(t,n)=>`${t} min <span class="fo-bar">|</span> Intensity ${dots(n)}`;
function pickProgram(goal,equip){ const id= equip==='home'||equip==='body' ? 'homefit' : ({lean:'leanphase',muscle:'buildblock',strength:'strongbase'})[goal]||'foundation'; return PROGRAMS.find(p=>p.id===id&&!p.hidden)||vis(PROGRAMS)[0]; }
H.pickProgram=pickProgram;
H.usda = async function(){ const q=(UI.foodQ||'').trim(); if(!q) return; UI.usda={busy:true}; UI.fpick=null; render();
  try{ const key=(window.SETWISE_CONFIG||{}).usdaKey||'DEMO_KEY';
    const r=await fetch('https://api.nal.usda.gov/fdc/v1/foods/search?api_key='+encodeURIComponent(key)+'&query='+encodeURIComponent(q)+'&pageSize=25&dataType=Foundation,SR%20Legacy,Survey%20(FNDDS)');
    if(r.status===429) throw new Error('The food database is busy right now. Try again in a few minutes, or use Quick add.');
    if(!r.ok) throw new Error('Search failed. Try again.');
    const j=await r.json(); const g=(f,n)=>{ const x=(f.foodNutrients||[]).find(z=>z.nutrientNumber===n); return x?Math.round(x.value):0; };
    const seen=new Set();
    UI.usda={items:(j.foods||[]).map(f=>{ const d=String(f.description||''); return {name:(d.charAt(0)+d.slice(1).toLowerCase()).slice(0,70),kcal:g(f,'208'),p:g(f,'203'),c:g(f,'205'),f:g(f,'204')}; }).filter(f=>(f.kcal>0||f.p>0)&&!seen.has(f.name)&&seen.add(f.name)).slice(0,15)};
  }catch(e){ UI.usda={err:e.message||'Search failed. Check your connection.'}; }
  render(); };

/* ---------- top bar (shared by the main tabs) ---------- */
H.topBar = function(){
  const p=S.profile||{}; const t=S.tab; const name=(window.CLOUD&&CLOUD.userName&&CLOUD.userName())||p.name||'';
  const title={home:'For you',workouts:'Workout',library:'Exercises',advice:'Advice',meals:'Meals',body:(UI.trkTop||'today')==='today'?'Today':'Progress',progress:'History',profile:'Settings',myplan:'My plan',aiq:'AI plan',cardio:'Cardio',timer:'Timer',today:S.active?'Workout':'Today'}[t]||'';
  const left = t==='cardio' ? `<button class="fo-circ" data-act="tab" data-v="workouts" aria-label="Back">${icon(IC.back,20)}</button>` : t==='aiq' ? `<button class="fo-circ" data-act="aiqBack" aria-label="Back">${icon(IC.back,20)}</button>` : t==='timer' ? `<button class="fo-circ" data-act="tab" data-v="${S.active?'today':'workouts'}" aria-label="Back">${icon(IC.back,20)}</button>` : t==='myplan' ? `<button class="fo-circ" data-act="hbMpBack" aria-label="Back">${icon(IC.back,20)}</button>` : ['profile','library','progress'].includes(t)||(t==='workouts'&&UI.cat)||(t==='today'&&!S.active) ? `<button class="fo-circ" data-act="${t==='workouts'?'hbCat':'tab'}" data-v="${t==='library'||t==='workouts'?'workouts':t==='progress'?'body':'home'}" aria-label="Back">${icon(IC.back,20)}</button>`
    : ['home','advice'].includes(t) ? `<button class="fo-circ fo-av" data-act="tab" data-v="profile" aria-label="Settings">${ESC((name||'Me').trim()[0]||'M').toUpperCase()}</button>`
    : `<button class="fo-circ" data-act="hbFavs" aria-label="Saved">${icon(IC.heart,19)}</button>`;
  const pro = window.CLOUD&&!CLOUD.isPro()&&['home','advice'].includes(t) ? `<button class="fo-pro" data-act="hbUpsell">✨ AI PRO</button>` : '';
  const right = t==='body' ? `<button class="fo-circ" data-act="pdf" aria-label="Share report">${icon(IC.share,19)}</button>`
    : ['workouts','meals','library'].includes(t) ? `<button class="fo-circ" data-act="${t==='meals'?'hbFoodOpen':'tab'}" data-v="${t==='meals'?'snack':'library'}" aria-label="Search">${icon(IC.search,19)}</button>`
    : t==='timer' ? `<span></span>`
    : S.active ? (()=>{const all=S.active.exercises.flatMap(e=>e.sets); return `<button class="pill acc" style="white-space:nowrap" data-act="tab" data-v="${S.tab==='today'?'timer':'today'}" aria-label="${S.tab==='today'?'Open timer':'Back to workout'}"><span id="woT">${fmtT((Date.now()-S.active.started)/1000)}</span> · ${all.filter(s=>s.done).length}/${all.length}</button>`;})() : `<button class="fo-circ" data-act="hbReminder" aria-label="Reminders">${icon(IC.bell,19)}</button>`;
  return `<header class="fo-top">${left}<div class="fo-title">${ESC(title)}${pro}</div>${right}</header>`;
};
H.nav = function(){
  const items=[['home','For You','M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.5 18.5c1.2-2.4 3.2-3.5 5.5-3.5s4.3 1.1 5.5 3.5'],['workouts','Workouts','M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11'],['advice','Advice','M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4'],['meals','Meals','M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 1-3 4-3 8h3'],['body','Progress','M4 19V5M4 19h16M8 15l4-4 3 3 5-6']];
  const map={timer:'workouts',myplan:'workouts',aiq:'workouts',cardio:'workouts',today:'workouts',library:'workouts',progress:'body',profile:'home'};
  return `${GRAD_DEFS}${H.timerPill()}<nav class="fo-nav" aria-label="Main">${items.map(([k,l,ic])=>{const on=S.tab===k||map[S.tab]===k; return `<button data-act="tab" data-v="${k}" ${on?'aria-current="page"':''}>${icon(ic,22)}<span>${l}</span></button>`;}).join('')}</nav>`;
};

/* ---------- For You ---------- */
H.viewHome = function(){
  const p=S.profile; const w=S.plan; const ps=(p.myPlan&&p.myPlan.on)?null:progState(); const r=analyzeBody(p.body||{},p); const eaten=foodTotals(((p.body||{}).food||{})[dayKey(Date.now())]).kcal;
  const thisWeek=S.history.filter(h=>Date.now()-h.date<7*864e5).length; const ann=window.CLOUD&&CLOUD.announcement&&CLOUD.announcement(); const st=streakDays();
  const P = ps?ps.P:pickProgram(p.goal,p.equip);
  const R=vis(RECIPES), A=vis(ADVICE);
  const short=[['Programs','hbPrograms','',IC.target],['Classes','tab','workouts','M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11'],['Meal tracker','hbTrkTop','today',IC.fork],['Body tracker','hbTrkTop','progress',IC.tape],['Advice','tab','advice','M6 3h9l4 4v14H6zM9 10h7M9 14h7'],['Timer','tab','timer',IC.clock],['Invite friends','hbInvite','','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6']];
  return `<div class="fo-page">
    ${window.CLOUD&&CLOUD.pkOffer&&CLOUD.pkOffer()?`<div class="fo-card x-pk"><div><b>Faster sign-in</b><p class="small muted" style="margin:2px 0 0">Use Face ID, your fingerprint or your phone PIN next time instead of a password.</p></div><div class="row" style="gap:8px;flex-wrap:nowrap;margin-top:10px"><button class="fo-cta" style="flex:1;margin:0" data-act="cloudPasskeyAdd">Set up passkey</button><button class="btn ghost" data-act="cloudPasskeyLater">Not now</button></div></div>`:''}
    ${H.planEntry('home')}
    ${ann?`<div class="x-ann"><div><b>${ESC(ann.title||'News')}</b><div class="small">${ESC(ann.text||'')}</div></div>${ann.link?`<a class="btn sm" href="${ESC(ann.link)}" target="_blank" rel="noopener">Open</a>`:''}<button class="x-x" data-act="hbAnnClose" data-v="${ESC(ann.id||'')}" aria-label="Dismiss">✕</button></div>`:''}
    <div class="fo-strip">
      <div><span class="fo-sic hot">${icon(IC.flame,20)}</span><span><b>${st?st+' day'+(st>1?'s':''):'Start today!'}</b><small>Streak</small></span></div>
      <div><span class="fo-sic">${icon('M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11',20)}</span><span><b>${thisWeek}/${p.days}</b><small>Workout goal</small></span></div>
      <div><span class="fo-sic">${icon(IC.fork,20)}</span><span><b>${r?Math.max(0,r.kcal-eaten).toLocaleString():'–'}</b><small>Cal left</small></span></div>
    </div>
    ${S.active?`<button class="fo-resume" data-act="tab" data-v="today"><span>Workout in progress</span><b>${ESC(S.active.name)}</b><em>Resume</em></button>`:''}
    <section class="fo-card fo-ex">
      <div class="x-sec" style="margin:0"><div><h2>${ps?'Your program':'Programs for you'}</h2><div class="fo-sub">${ps?`Week ${ps.wk} of ${ps.P.weeks} · ${ps.done} of ${ps.total} workouts done`:'Start your personalized program today!'}</div></div><button class="x-see" data-act="hbPrograms">See all</button></div>
      <button class="fo-excov" data-act="hbProgram" data-v="${P.id}" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(0,0,0,.55)),url('${IMG(P,'pg')}')"><b>${ESC(P.name)}</b><span class="fo-joined">${ESC(P.for||'')}</span></button>
      <div class="fo-exrow"><div><b>${ESC(P.name)}</b><small>${progMeta(P)}</small></div>${ps&&w?`<button class="fo-go" data-act="start">Start</button>`:`<button class="fo-go" data-act="hbProgram" data-v="${P.id}">Start</button>`}</div>
    </section>
    <div class="x-row fo-thumbs">${vis(PROGRAMS).map(x=>`<button class="fo-th ${x.id===P.id?'on':''}" data-act="hbProgram" data-v="${x.id}" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.6)),url('${IMG(x,'pg')}')"><b>${ESC(x.name)}</b></button>`).join('')}</div>
    ${sec('Trending','tab','workouts')}<div class="x-row">${QUICK.map(([c,t,a,n])=>{const C=CATS.find(x=>x.id===c); return wcard(`../img/cat-${c}.webp`,(a!=='full'?AREAS[a][0]+' ':'')+C.name,sessMeta(t,n),`data-act="hbQuick" data-cat="${c}" data-time="${t}" data-area="${a}"`);}).join('')}</div>
    <div class="fo-short">${short.map(([l,a,v,ic])=>`<button data-act="${a}" ${v?`data-v="${v}"`:''}><span>${icon(ic,22)}</span><b>${l}</b></button>`).join('')}</div>
    ${window.CLOUD&&CLOUD.coachOn&&CLOUD.coachOn()?(CLOUD.isPro()?`<button class="fo-promo" data-act="coachOpen"><span class="fo-ai">AI</span><span><b>Ask your AI coach</b><small>Swaps, soreness, meals. It knows your plan.</small></span>${icon(IC.chev,20)}</button>`
      :`<button class="fo-promo" data-act="hbUpsell" data-v="coach"><span class="fo-ai">AI</span><span><b>Unlock your AI coach</b><small>Part of ${ESC(CLOUD.tierName('pro'))}. Start it any time.</small></span>${icon(IC.chev,20)}</button>`):''}
    ${sec('Stretch & recover','tab','workouts')}<div class="x-row">${[['mobility',10,'full',1,'Morning mobility'],['mobility',20,'full',1,'Full-body stretch'],['core',10,'abs',1,'Easy core'],['mobility',10,'legs',1,'Hips & hamstrings']].map(([c,t,a,n,l])=>wcard(`../img/${c==='mobility'&&a!=='full'?'ar-'+a:'cat-'+c}.webp`,l,sessMeta(t,n),`data-act="hbQuick" data-cat="${c}" data-time="${t}" data-area="${a}"`)).join('')}</div>
    ${sec('Recipes for you','tab','meals')}<div class="x-row">${R.filter(x=>x.p>=25).slice(0,10).map(recipeCard).join('')}</div>
    ${sec('Advice','tab','advice')}<div class="x-row">${A.map(a=>wcard(IMG(a,'ad'),a.title,`<span class="fo-tag">${ESC(a.tag)}</span>`,`data-act="hbArticle" data-v="${a.id}"`,'wide','ad:'+a.id)).join('')}</div>
  </div>`;
};

/* ---------- Workouts ---------- */
const EQ_TILES=[['mine','My equipment','dumbbells'],['none','No equipment','none'],['band','Band','band'],['kettlebell','Kettlebell','kettlebell'],['bench','Bench','bench'],['mat','Mat','mat']];
H.viewWorkouts = function(){
  if(UI.cat) return viewCat(UI.cat);
  const p=S.profile; const w=S.plan; const n=EX.length;
  const hero = S.active ? `<button class="fo-big" data-act="tab" data-v="today"><span class="fo-bigimg" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 50%,rgba(0,0,0,.45)),url('../img/ex-${S.active.exercises[0].exId}.webp')"><b>${ESC(S.active.name)}</b></span><span class="fo-bigline"></span><span class="fo-bigrow"><small>In progress</small><em class="fo-go">Resume</em></span></button>`
    : w ? `<div class="fo-big"><button class="fo-bigimg" data-act="tab" data-v="today" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 50%,rgba(0,0,0,.45)),url('../img/ex-${w.exercises[0].exId}.webp')"><b>${ESC(w.name)}</b></button><span class="fo-bigline"></span><span class="fo-bigrow"><small>${w.exercises.length} exercises · ${p.minutes} min <span class="fo-bar">|</span> Intensity ${dots(2)}</small><button class="fo-go" data-act="start">Start</button></span></div>` : '';
  return `<div class="fo-page">
    ${hero?`<div class="fo-up"><h2>Up next</h2></div>${hero}`:''}
    ${H.planEntry('workouts')}
    <div class="x-tools">${[[p.myPlan?'hbFollow':'hbMyPlan','',p.myPlan?'My plan':'Build your own','M4 6h16M4 12h10M4 18h7M17 15l2 2 4-4'],['tab','timer','Timer',IC.clock],['tab','library','Exercises','M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11'],['hbCardio','','Cardio',CARDIO[0][4]]].map(([a,v,l,ic])=>`<button data-act="${a}" ${v?`data-v="${v}"`:''}><span>${icon(ic,22)}</span>${l}</button>`).join('')}</div>
    ${sec('Programs','hbPrograms')}<div class="x-row">${vis(PROGRAMS).map(P=>cover(IMG(P,'pg'),P.name,`data-act="hbProgram" data-v="${P.id}"`)).join('')}</div>
    ${sec('Quick sessions')}<div class="x-row">${[['strength',30,'full'],['hiit',20,'full'],['core',15,'abs'],['cardio',25,'full'],['upper',30,'arms'],['lower',30,'legs'],['mobility',15,'full'],['nokit',20,'full']].map(([c,t,ar])=>{ const C=CATS.find(x=>x.id===c); return wcard(`../img/cat-${c}.webp`,C.name,`<span class="fo-tag">${t} min</span>`,`data-act="hbQuick" data-cat="${c}" data-time="${t}" data-area="${['mobility','cardio','hiit'].includes(c)?'full':ar}"`,'wide'); }).join('')}</div>
    ${sec('Classes')}<div class="x-row fo-circles">${CATS.map(C=>`<button data-act="hbCat" data-v="${C.id}"><span style="background-image:url('../img/cat-${C.id}.webp')"></span>${ESC(C.name)}</button>`).join('')}</div>
    ${sec('By muscle')}<div class="x-row">${Object.entries(AREAS).map(([k,[l]])=>cover(`../img/ar-${k}.webp`,l,`data-act="hbPick" data-k="area" data-v="${k}"`)).join('')}</div>
    ${sec('Time')}<div class="x-grid2">${TIMES.map(([v,l])=>grey(l.replace(' min','m').replace('–','-'),'',`data-act="hbPick" data-k="time" data-v="${v}"`,ring(v))).join('')}</div>
    ${sec('Intensity')}<div class="x-grid3">${INTENS.map(([v,l],i)=>grey(l,'',`data-act="hbPick" data-k="int" data-v="${v}"`,`<span class="fo-dotsb">${dots(i+1)}</span>`)).join('')}</div>
    ${sec('Equipment')}<div class="x-grid2">${EQ_TILES.slice(0,2).map(([v,l,img])=>grey(l,`../img/eq-${img}.webp`,`data-act="hbPick" data-k="equip" data-v="${v}"`)).join('')}</div>
    ${sec('All classes')}<div class="x-grid2">${CATS.map(C=>tile(`../img/cat-${C.id}.webp`,C.name,`data-act="hbCat" data-v="${C.id}"`)).join('')}<button class="fo-tile fo-browse" data-act="tab" data-v="library">${icon(IC.chev,18)}<span>Browse all (${n})</span></button></div>
  </div>`;
};
function viewCat(id){
  const C=CATS.find(c=>c.id===id)||CATS[0]; const f=UI.catF||{time:20,area:'full'};
  const variants=[[10,1],[20,2],[30,2],[20,3],[45,2],[30,3]];
  const areas=['mobility','cardio','hiit'].includes(C.id)?[]:Object.entries(AREAS);
  return `<div class="fo-page">
    <div class="fo-big"><button class="fo-bigimg tall" data-act="hbQuick" data-cat="${C.id}" data-time="${f.time}" data-area="${f.area}" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(0,0,0,.5)),url('../img/cat-${C.id}.webp')"><b>${ESC(C.name)}</b></button>
      <span class="fo-bigrow"><small>${f.time} min <span class="fo-bar">|</span> Intensity ${dots(2)}</small><button class="fo-go" data-act="hbQuick" data-cat="${C.id}" data-time="${f.time}" data-area="${f.area}">Start</button></span></div>
    <div class="chips fo-chips">${TIMES.map(([v,l])=>`<button class="chip" data-act="hbCatF" data-k="time" data-v="${v}" aria-pressed="${f.time==v}">${l}</button>`).join('')}${areas.map(([k,[l]])=>`<button class="chip" data-act="hbCatF" data-k="area" data-v="${k}" aria-pressed="${f.area===k}">${l}</button>`).join('')}</div>
    ${sec('Sessions')}<div class="x-grid2">${variants.map(([t,n],i)=>`<button class="fo-tile" data-act="hbQuickI" data-cat="${C.id}" data-time="${t}" data-area="${f.area}" data-int="${['','low','med','high'][n]}" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.6)),url('../img/${i%2&&areas.length?'ar-'+(f.area==='full'?'full':f.area):'cat-'+C.id}.webp')"><b>${t} min · ${['','Easy','Steady','Hard'][n]}</b></button>`).join('')}</div>
    ${sec('More classes')}<div class="x-row fo-circles">${CATS.filter(c=>c.id!==C.id).map(c=>`<button data-act="hbCat" data-v="${c.id}"><span style="background-image:url('../img/cat-${c.id}.webp')"></span>${ESC(c.name)}</button>`).join('')}</div>
  </div>`;
}

/* ---------- Advice ---------- */
H.viewAdvice = function(){
  const tags=['All',...new Set(vis(ADVICE).map(a=>a.tag))]; const tf=UI.advT||'All';
  const A=vis(ADVICE).filter(a=>tf==='All'||a.tag===tf); const top=A[0];
  return `<div class="fo-page">
    ${H.planEntry('advice')}
    ${window.CLOUD&&CLOUD.coachOn&&CLOUD.coachOn()?`<button class="x-chatcta" data-act="${CLOUD.isPro()?'coachOpen':'hbUpsell'}" ${CLOUD.isPro()?'':'data-v="coach"'}><span class="fo-ai">AI</span><span style="flex:1;text-align:left"><b>Chat with your AI coach</b><small>${CLOUD.isPro()?'Ask about training, food, recovery or your plan':'Part of AI Pro'}</small></span><span class="x-chatfake">Ask…</span></button>`:''}
    <div class="chips fo-chips">${tags.map(t=>`<button class="chip" data-act="hbAdvT" data-v="${ESC(t)}" aria-pressed="${tf===t}">${ESC(t)}</button>`).join('')}</div>
    ${top?`<button class="fo-card fo-feat" data-act="hbArticle" data-v="${top.id}"><span class="fo-tag">${ESC(top.tag)}</span><b>${ESC(top.title)}</b><span class="fo-featimg" style="background-image:url('${IMG(top,'ad')}')"></span>${heart('ad:'+top.id)}</button>`:''}
    <div class="x-grid2">${A.slice(1).map(a=>`<button class="fo-card fo-art" data-act="hbArticle" data-v="${a.id}"><span class="fo-artimg" style="background-image:url('${IMG(a,'ad')}')">${heart('ad:'+a.id)}</span><span class="fo-tag">${ESC(a.tag)}</span><b>${ESC(a.title)}</b></button>`).join('')}</div>
    ${sec('Recipes')}<div class="x-row">${vis(RECIPES).slice(0,8).map(recipeCard).join('')}</div>
  </div>`;
};

/* ---------- Meals ---------- */
const MEAL_IC={breakfast:'M4 10h16v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM8 4c0 2 2 2 2 4M14 4c0 2 2 2 2 4',lunch:'M3 12h18M5 12a7 7 0 0 1 14 0M4 16h16l-2 4H6z',dinner:'M5 3v8M3 3v5a2 2 0 0 0 4 0V3M5 11v10M15 3c3 0 5 4 5 8h-5zM15 11v10',snack:'M12 7c-3-4-9-1-7 5 1 4 4 8 7 6 3 2 6-2 7-6 2-6-4-9-7-5zM12 7c0-2 1-4 3-4'};
const MEAL_FILTERS=[['protein','High protein','M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11',x=>x.p>=30],['breakfast','Breakfast',MEAL_IC.breakfast,x=>x.meal==='breakfast'],['lunch','Lunch',MEAL_IC.lunch,x=>x.meal==='lunch'],['dinner','Dinner',MEAL_IC.dinner,x=>x.meal==='dinner'],['snack','Snacks',MEAL_IC.snack,x=>x.meal==='snack'],['quick','10 minutes',IC.clock,x=>x.mins<=10],['veg','Vegetarian','M12 22c-4-3-8-7-8-12a8 8 0 0 1 16 0c0 5-4 9-8 12zM12 22V10',x=>!!x.veg],['light','Under 400 cal',IC.bolt,x=>x.kcal<400]];
function todayFood(){ const p=S.profile; const b=p.body=p.body||{log:[],food:{},activity:'light'}; const list=(b.food||{})[dayKey(Date.now())]||[]; return {b,list,tot:foodTotals(list),r:analyzeBody(b,p)}; }
H.viewMeals = function(){
  const R=vis(RECIPES); const {tot,r}=todayFood(); const day=Math.floor(Date.now()/864e5); const rod=R[day%R.length];
  const mf=UI.mealF; if(mf){ const F=MEAL_FILTERS.find(x=>x[0]===mf); const L=R.filter(F[3]);
    return `<div class="fo-page"><div class="x-sec" style="margin-top:0"><h2>${F[1]}</h2><button class="x-see" data-act="hbMealF" data-v="">All recipes</button></div><div class="fo-rgrid">${L.map(recipeCard).join('')||'<p class="muted">No recipes yet.</p>'}</div></div>`; }
  return `<div class="fo-page fo-meals">
    <button class="fo-card fo-mini" data-act="hbTrkTop" data-v="today"><span><small>Today</small><b>${tot.kcal.toLocaleString()} cal${r?` <i>/ ${r.kcal.toLocaleString()}</i>`:''}</b></span><span class="fo-minibar"><i style="width:${r?Math.min(100,100*tot.kcal/r.kcal):0}%"></i></span><em>Track</em></button>
    <button class="fo-rod" data-act="hbRecipe" data-v="${rod.id}" style="background-image:url('${IMG(rod,'rc')}')"><span><small>Recipe of the day</small><b>${ESC(rod.name)}</b><i>${rod.kcal} cal · ${rod.p} g protein · ${rod.mins} min</i></span></button>
    <div class="x-row fo-icons">${MEAL_FILTERS.map(([k,l,ic])=>`<button data-act="hbMealF" data-v="${k}"><span>${icon(ic,24)}</span>${l}</button>`).join('')}</div>
    <div class="fo-eyebrow">Reach your goals faster</div><h2 style="margin:-6px 0 0">Meal plans</h2>
    <div class="x-grid3 fo-plans">${[['protein','High Protein','r4'],['light','Lean & Light','r5'],['quick','Quick Fix','r14'],['veg','Plant Power','r24'],['breakfast','Better Breakfast','r3'],['snack','Smart Snacks','r22']].map(([k,l,img])=>{const x=RECIPES.find(q=>q.id===img)||rod; return `<button data-act="hbMealF" data-v="${k}" style="background-image:linear-gradient(180deg,rgba(255,255,255,.92) 0,rgba(255,255,255,.75) 38%,rgba(255,255,255,0) 60%),url('${IMG(x,'rc')}')"><b>${l}</b></button>`;}).join('')}</div>
    ${[['High protein',R.filter(x=>x.p>=30)],['Ready in 10 minutes',R.filter(x=>x.mins<=10)],['Breakfast',R.filter(x=>x.meal==='breakfast')],['Lunch',R.filter(x=>x.meal==='lunch')],['Dinner',R.filter(x=>x.meal==='dinner')],['Snacks',R.filter(x=>x.meal==='snack')]].filter(([,a])=>a.length).map(([t,a])=>`${sec(t)}<div class="x-row">${a.map(recipeCard).join('')}</div>`).join('')}
    <p class="small muted" style="text-align:center">Nutrition values are estimates.</p>
  </div>`;
};

/* ---------- Progress (dark tracker): Today diary + Progress charts ---------- */
const MEAS=[['neck','Neck'],['shoulders','Shoulders'],['chest','Chest'],['waist','Waist'],['hip','Hips'],['arm_l','Left arm'],['arm_r','Right arm'],['forearm_l','Left forearm'],['forearm_r','Right forearm'],['thigh_l','Left thigh'],['thigh_r','Right thigh'],['calf_l','Left calf'],['calf_r','Right calf']];
H.fmtT=(...a)=>fmtT(...a); H.MEAS=MEAS; H.scv=(...a)=>scv(...a); H.series=(...a)=>series(...a);
function measLog(b){ return (b.meas||[]).slice().sort((x,y)=>x.d-y.d); }
function series(b,k){ if(k==='w') return (b.log||[]).map(l=>({d:l.d,v:l.w})); return measLog(b).filter(m=>+m[k]>0).map(m=>({d:m.d,v:+m[k]})); }
function lineChart(pts,unit,h=150){
  if(pts.length<2) return `<p class="small muted" style="margin:0">Log this on two different days to see your trend.</p>`;
  const W=340,H=h,pl=36,pr=12,pt=12,pb=22; const vs=pts.map(p=>p.v); let lo=Math.min(...vs), hi=Math.max(...vs); const pad=Math.max(.5,(hi-lo)*.15); lo-=pad; hi+=pad;
  const t0=pts[0].d, t1=pts[pts.length-1].d||t0+1; const x=d=>pl+(W-pl-pr)*((d-t0)/Math.max(1,t1-t0)), y=v=>pt+(H-pt-pb)*(1-(v-lo)/(hi-lo));
  const line=pts.map((p,i)=>`${i?'L':'M'}${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const area=line+`L${x(t1).toFixed(1)},${H-pb}L${x(t0).toFixed(1)},${H-pb}Z`;
  const dl=d=>new Date(d).toLocaleDateString('en-CA',{month:'short',day:'numeric'});
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Trend from ${vs[0]} to ${vs[vs.length-1]} ${unit}">
    <defs><linearGradient id="xg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".3"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    ${[hi-pad,(hi+lo)/2,lo+pad].map(v=>`<line x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="0" y="${y(v)+4}" font-size="10" fill="var(--muted)">${v.toFixed(1)}</text>`).join('')}
    <path d="${area}" fill="url(#xg)"/><path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(p=>`<circle cx="${x(p.d).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>`).join('')}
    <text x="${pl}" y="${H-4}" font-size="10" fill="var(--muted)">${dl(t0)}</text><text x="${W-pr}" y="${H-4}" font-size="10" fill="var(--muted)" text-anchor="end">${dl(t1)}</text></svg>`;
}
function spark(pts){ if(pts.length<2) return ''; const W=70,H=24; const vs=pts.map(p=>p.v); const lo=Math.min(...vs), hi=Math.max(...vs)||1, r=hi-lo||1;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${pts.map((p,i)=>`${i?'L':'M'}${(W*i/(pts.length-1)).toFixed(1)},${(H-2-(H-4)*(p.v-lo)/r).toFixed(1)}`).join('')}" fill="none" stroke="var(--accent)" stroke-width="2"/></svg>`; }
function scv(pts){ if(!pts.length) return null; return {start:pts[0].v,cur:pts[pts.length-1].v,ch:pts[pts.length-1].v-pts[0].v,when:pts[pts.length-1].d}; }
const chg=(c,unit,goodDown)=>{ if(Math.abs(c)<0.05) return `<span class="muted">no change</span>`; const down=c<0; const good=goodDown==null?null:(down===goodDown); return `<span style="color:${good==null?'var(--fg)':good?'var(--good)':'var(--warn)'}">${down?'↘':'↗'} ${Math.abs(c).toFixed(1)} ${unit}</span>`; };
function miniChart(pts){ pts=pts.slice(-12); if(pts.length<2) return ''; const W=150,H=84; const vs=pts.map(p=>p.v); let lo=Math.min(...vs), hi=Math.max(...vs); const pd=Math.max(.3,(hi-lo)*.2); lo-=pd; hi+=pd;
  const x=i=>4+(W-8)*i/(pts.length-1), y=v=>6+(H-14)*(1-(v-lo)/(hi-lo)); const ln=pts.map((p,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" aria-hidden="true"><path d="${ln}L${x(pts.length-1)},${H}L4,${H}Z" fill="url(#xg)"/><path d="${ln}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(pts.length-1)}" cy="${y(pts[pts.length-1].v)}" r="4" fill="#fff" stroke="var(--accent)" stroke-width="2.5"/></svg>`; }
const XG='<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="xg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff4b1f" stop-opacity=".28"/><stop offset="1" stop-color="#ff4b1f" stop-opacity="0"/></linearGradient></defs></svg>';
function goodDown(k,goal){ if(k==='w') return goal==='lean'?true:goal==='muscle'?false:null; if(k==='waist'||k==='hip') return true; if(k==='neck') return null; return goal==='lean'?null:false; }
const mdy=d=>new Date(d).toLocaleDateString('en-CA',{month:'numeric',day:'numeric'});
function mcard(k,label,unit,pts,o={}){ if(unit==='kg'){ pts=pts.map(x=>({...x,v:wTo(x.v)})); unit=uW(); } else if(unit==='cm'){ pts=pts.map(x=>({...x,v:lTo(x.v)})); unit=uL(); } const s=scv(pts); const goal=(S.profile||{}).goal; const stale=s&&Date.now()-s.when>14*864e5;
  return `<div class="card x-tc x-mc"><div class="spread"><h2>${label}</h2><button class="x-see" data-act="${o.open||'hbTrkM'}" data-v="${o.openV||k}" aria-label="Open ${label}">${icon(IC.chev,20)}</button></div>
    ${s?`<div class="x-mcb"><div class="x-mcs"><div><small>Start</small><b>${s.start} ${unit}</b></div><div><small>Current (${mdy(s.when)})</small><b>${s.cur} ${unit}</b></div><div><small>Change</small><b>${chg(s.ch,unit,goodDown(k,goal))}</b></div></div>
      <div class="x-mcc">${pts.length>1?miniChart(pts):`<span class="x-mci">${icon(o.ic||IC.tape,34)}</span>`}${stale?`<small>You haven't logged this in a while</small>`:pts.length<2?'<small>Log again to see your trend</small>':''}</div></div>`
    :`<div class="fo-empty">${icon(o.ic||IC.tape,36)}<span>No ${label.toLowerCase()} logged yet.</span></div>`}
    <button class="x-band" data-act="${o.log||'hbLogM'}" data-v="${k}">Log ${o.logl||label.toLowerCase()} <span>${icon(IC.chev,18)}</span></button></div>`; }
function weekBars(vals,target,labels){ const mx=Math.max(target||0,...vals,1);
  return `<div class="x-bars">${vals.map((v,i)=>`<div><span style="height:${Math.round(100*v/mx)}%" class="${target&&v>target*1.05?'over':''}"></span><small>${labels[i]}</small></div>`).join('')}${target?`<i style="bottom:${Math.round(100*target/mx)}%"></i>`:''}</div>`; }
function last7(){ const out=[]; for(let k=6;k>=0;k--){ const d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-k); out.push(d); } return out; }

function viewDiary(){
  const {list,tot,r}=todayFood(); const target=r?r.kcal:null;
  const mon=new Date(); mon.setHours(0,0,0,0); mon.setDate(mon.getDate()-((mon.getDay()+6)%7)); const days=[0,1,2,3,4,5,6].map(i=>new Date(+mon+i*864e5)); const now=dayKey(Date.now()); const b=S.profile.body||{};
  const ring7=days.map(d=>{ const k=dayKey(+d); const kc=foodTotals((b.food||{})[k]||[]).kcal; const pct=target?Math.min(1,kc/target):0; const on=k===now;
    return `<div class="fo-dd ${on?'on':''}"><small>${'SMTWTFS'[d.getDay()]}</small><svg width="30" height="30" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="none" stroke="var(--line)" stroke-width="3.5" ${on&&!kc?'stroke-dasharray="3 3"':''}/>${pct?`<circle cx="18" cy="18" r="15" fill="none" stroke="var(--accent)" stroke-width="3.5" stroke-dasharray="${(94*pct).toFixed(0)} 94" transform="rotate(-90 18 18)" stroke-linecap="round"/>`:''}</svg></div>`; }).join('');
  const mac=(n,v,m)=>`<div><small>${n}</small><b>${Math.round(v)} g <i>/ ${m||'–'}</i></b><span class="fo-pbar"><i style="width:${m?Math.min(100,100*v/m):0}%"></i></span></div>`;
  return `<div class="fo-week">${ring7}<div class="fo-flame">${icon(IC.flame,26)}<b>${streakDays()}</b></div></div>
    <div class="fo-card fo-dc"><small>Calories</small><div class="spread"><b class="fo-big1">${tot.kcal.toLocaleString()} cal ${target?`<i>/ ${target.toLocaleString()}</i>`:''}</b>${target?`<span><b>${Math.max(0,target-tot.kcal).toLocaleString()}</b> <i>${tot.kcal>target?'over':'left'}</i></span>`:''}</div><span class="fo-pbar big"><i style="width:${target?Math.min(100,100*tot.kcal/target):0}%"></i></span>
      ${target?'':'<button class="fo-link" data-act="hbTrk" data-v="analysis">Add your height, age and weight to get your target ›</button>'}</div>
    <div class="fo-card fo-dc fo-mac">${mac('Carbs',tot.c,r&&r.carbs)}${mac('Fat',tot.f,r&&r.fat)}${mac('Protein',tot.p,r&&r.protein)}</div>
    <div class="x-sec"><h2>Meals</h2><button class="x-see" data-act="hbFoodOpen" data-v="snack">Add food</button></div>
    ${MEALS.map(([k,l])=>{const items=list.filter(f=>f.meal===k); const kc=foodTotals(items).kcal; return `<div class="fo-card fo-mrow"><span class="fo-mic">${icon(MEAL_IC[k]||MEAL_IC.snack,20)}</span><div style="flex:1;min-width:0"><b>${l}</b><small>${items.length?`${kc} cal · ${items.length} item${items.length>1?'s':''}`:'Nothing logged'}</small></div><button class="fo-log" data-act="hbFoodOpen" data-v="${k}">Log</button>
      ${items.length?`<div class="fo-items">${items.map(f=>`<div><span>${ESC(f.name)}${f.amt?` <i>${ESC(f.amt)}</i>`:''}</span><span>${f.kcal} cal <button class="x-x" data-act="foodDel" data-v="${f.id}" aria-label="Remove ${ESC(f.name)}">✕</button></span></div>`).join('')}</div>`:''}</div>`;}).join('')}
    <p class="small muted" style="text-align:center;margin:4px 0 0">Calorie and macro numbers are estimates, not medical advice.</p>`;
}

/* ---------- my own plan (manual builder; AI / rule-based fill) ---------- */
const DOW=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
function mpBlank(){ return {on:true,name:'My plan',src:'manual',days:[{name:'Day 1',dow:null,ex:[]}],next:0}; }
function mpLastKg(id){ for(let i=S.history.length-1;i>=0;i--){ const e=S.history[i].exercises.find(x=>x.exId===id); if(e){ const w=e.sets.filter(t=>t.done&&!t.warm).map(t=>t.weight); if(w.length) return Math.max(...w); } } return 0; }
H.mpSet=function(el){ const mp=UI.mp; if(!mp) return; const [d,i,f]=el.dataset.mp.split(','); const day=mp.days[+d]; if(!day) return;
  if(f==='dname') day.name=el.value.slice(0,40); else if(f==='pname') mp.name=el.value.slice(0,40);
  else { const x=day.ex[+i]; if(!x) return; const v=parseFloat(el.value); if(f==='sets') x.sets=Math.max(1,Math.min(10,Math.round(v)||3)); if(f==='reps') x.reps=Math.max(1,Math.min(100,Math.round(v)||10)); if(f==='kg') x.kg=Math.max(0,Math.min(500,Math.round(wFrom(v||0)*100)/100)); if(f==='rest') x.rest=Math.max(15,Math.min(600,Math.round(v)||90)); }
  if(S.profile.mpDraft!==mp){ S.profile.mpDraft=mp; render(); } save(); window.CLOUD?.afterAction?.('hbMpM'); };
H.viewMyPlan=function(){ const P=S.profile; const mp=UI.mp||(UI.mp=JSON.parse(JSON.stringify(P.mpDraft||P.myPlan||mpBlank()))); const di=Math.min(UI.mpD||0,mp.days.length-1); const day=mp.days[di];
  const pro=window.CLOUD&&CLOUD.isPro()&&CLOUD.coachOn();
  { const base=JSON.stringify(P.myPlan||mpBlank()); const cur=JSON.stringify({...mp,savedAt:undefined}); if(cur!==base&&mp.days.some(d=>d.ex.length)){ if(P.mpDraft!==mp){ P.mpDraft=mp; save(); } } else if(P.mpDraft){ delete P.mpDraft; save(); } }
  const draftNote=P.mpDraft?`<div class="x-draft"><span>✓ Saved as a draft on this account${P.myPlan?'. Your current plan keeps running until you tap Start.':'. Tap Start this plan when it looks right.'}</span><button class="btn sm ghost" data-act="hbMpDiscard">Discard</button></div>`:'';
  return `<div class="fo-page"><div class="x-mp">${draftNote}
    <div class="card x-tc"><label class="x-lab">Plan name<input data-mp="${di},0,pname" onchange="HUB.mpSet(this)" value="${ESC(mp.name||'')}" maxlength="40"></label>
      <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn ${pro?'primary':'ghost'}" style="flex:1" data-act="hbPlanGen" ${UI.genBusy?'disabled':''}>${UI.genBusy?'Building your plan…':pro?'✨ Build it with AI':'Build it for me'}</button></div>
      <small class="muted">${pro?'The AI uses your answers, height, weight, measurements, food and workout history. You can change anything after.':'Fills the plan from your goal, level, days and equipment. You can change anything after.'}</small>
      ${UI.genErr?`<p class="small" style="color:var(--bad);margin:0">${ESC(UI.genErr)}</p>`:''}</div>
    ${mp.note?`<div class="card x-tc"><h2>Why this plan</h2><div class="x-aitxt">${ESC(mp.note)}</div>${mp.food?`<div class="x-3col"><div><small>Calories</small><b>${mp.food.kcal}</b></div><div><small>Protein</small><b>${mp.food.p} g</b></div><div><small>Carbs / fat</small><b>${mp.food.c} / ${mp.food.f} g</b></div></div>${(mp.food.meals||[]).length?`<div class="small">${mp.food.meals.map(m=>`<div style="padding:4px 0;border-bottom:1px solid var(--line)">${ESC(m)}</div>`).join('')}</div>`:''}`:''}</div>`:''}
    <div class="x-dtabs">${mp.days.map((d,i)=>`<button data-act="hbMpDay" data-v="${i}" aria-pressed="${i===di}">${ESC(d.name||'Day '+(i+1))}</button>`).join('')}${mp.days.length<7?'<button data-act="hbMpAddDay" aria-label="Add a day">+ Day</button>':''}</div>
    <div class="card x-tc">
      <div class="spread" style="gap:8px"><input class="x-dname" data-mp="${di},0,dname" onchange="HUB.mpSet(this)" value="${ESC(day.name||'')}" maxlength="40" aria-label="Day name">${mp.days.length>1?`<button class="btn sm ghost" data-act="hbMpDelDay" data-v="${di}">Remove day</button>`:''}</div>
      <div class="chips" style="flex-wrap:wrap">${DOW.map((l,i)=>`<button class="chip" data-act="hbMpDow" data-v="${i}" aria-pressed="${day.dow===i}">${l}</button>`).join('')}</div>
      ${day.ex.length?day.ex.map((x,i)=>{ const e=EXBY[x.id]; if(!e) return ''; return `<div class="x-mpx"><span class="x-mpimg" style="background-image:url('../img/ex-${x.id}.webp')"></span><div style="flex:1;min-width:0"><b>${ESC(e.name)}</b><small>${e.muscles.map(cap).join(', ')}</small>
          <div class="x-mpin"><label>Sets<input type="number" inputmode="numeric" data-mp="${di},${i},sets" onchange="HUB.mpSet(this)" value="${x.sets}"></label><label>${e.load==='time'?'Secs':'Reps'}<input type="number" inputmode="numeric" data-mp="${di},${i},reps" onchange="HUB.mpSet(this)" value="${x.reps}"></label><label>${uW()}<input type="number" inputmode="decimal" step="0.5" data-mp="${di},${i},kg" onchange="HUB.mpSet(this)" value="${wTo(x.kg||0)}"></label><label>Rest s<input type="number" inputmode="numeric" step="15" data-mp="${di},${i},rest" onchange="HUB.mpSet(this)" value="${x.rest||90}"></label></div></div>
          <div class="x-mpbtn"><button data-act="hbMpMove" data-v="${i}" data-d="-1" aria-label="Move up" ${i?'':'disabled'}>↑</button><button data-act="hbMpMove" data-v="${i}" data-d="1" aria-label="Move down" ${i<day.ex.length-1?'':'disabled'}>↓</button><button data-act="hbMpDel" data-v="${i}" aria-label="Remove">✕</button></div></div>`; }).join('')
        :'<p class="small muted" style="margin:0">No exercises yet. Add some below, or tap "Build it" above.</p>'}
      <button class="btn ghost block" data-act="hbMpPick">+ Add exercise</button></div>
    <div class="card x-tc"><h2>How long?</h2><div class="chips" style="flex-wrap:wrap">${[[1,'1 week'],[4,'4 weeks'],[8,'8 weeks'],[0,'Ongoing']].map(([v,l])=>`<button class="chip" data-act="hbMpWeeks" data-v="${v}" aria-pressed="${(mp.weeks??4)===v}">${l}</button>`).join('')}</div><small class="muted">You'll follow it day by day under My plan, with a check-in at the end of each week.</small></div>
    <button class="fo-cta" data-act="hbSavePlan">${S.profile.myPlan?'Save changes':'Start this plan'}</button>
    <div class="row" style="gap:8px;flex-wrap:nowrap;margin-top:8px">${S.profile.myPlan?`<button class="btn ghost" style="flex:1" data-act="hbPlanUse" data-v="${S.profile.myPlan.on?'ai':'mine'}">${S.profile.myPlan.on?'Use the automatic plan instead':'Switch back to my plan'}</button><button class="btn ghost" style="flex:1;color:var(--bad)" data-act="hbPlanDel">Delete my plan</button>`:''}</div>
    <p class="small muted" style="margin:8px 0 0">Days run in order: after you finish one, the next one is up. Weekdays are just a guide.</p>
  </div></div>`; };
function ruleFill(){ const p=S.profile; const split=SPLITS[splitFor(p.days,p.split)]; const real=S.history.filter(h=>!h.quick); const L=split.days.length; const days=[];
  for(let i=0;i<Math.min(L,7);i++){ const pad=((i-real.length)%L+L)%L; const st={profile:p,history:[...S.history,...Array.from({length:pad},()=>({quick:false,date:0,exercises:[]}))]};
    const w=generateWorkout(st,Date.now()); days.push({name:w.name,dow:null,ex:w.exercises.map(e=>{const ws=e.sets.filter(t=>!t.warm); return {id:e.exId,sets:ws.length,reps:ws[0]?ws[0].reps:10,kg:ws[0]?ws[0].weight:0,rest:e.rest||90};})}); }
  return {on:true,src:'auto',name:'My plan',days,next:0}; }
function mpPickSheet(s){ const q=(UI.mpq||'').toLowerCase(); const m=UI.mpm||''; const kit=EQUIP_SETS[S.profile.equip]||null; const day=UI.mp.days[Math.min(UI.mpD||0,UI.mp.days.length-1)];
  const L=EX.filter(e=>(!q||e.name.toLowerCase().includes(q))&&(!m||e.muscles.includes(m))).slice(0,60);
  return `<div class="spread"><h2 class="fo-h2">Add exercise</h2><button class="fo-circ" data-act="hbMpPickDone" aria-label="Done">${icon(IC.x,18)}</button></div>
    <input type="search" id="mpq" placeholder="Search ${EX.length} exercises" value="${ESC(UI.mpq||'')}" autocomplete="off" oninput="UI.mpq=this.value;const s=this.selectionStart;render();const i=document.getElementById('mpq');if(i){i.focus();i.setSelectionRange(s,s)}" style="width:100%;margin:6px 0">
    <div class="chips" style="margin-bottom:8px">${['',...MUSCLES].map(x=>`<button class="chip" data-act="hbMpM" data-v="${x}" aria-pressed="${m===x}">${x?cap(x):'All'}</button>`).join('')}</div>
    <div class="fo-list">${L.map(e=>{ const n=day.ex.filter(x=>x.id===e.id).length; return `<button class="fo-li" data-act="hbMpAdd" data-v="${e.id}"><span class="fo-lith" style="background-image:url('../img/ex-${e.id}.webp')"></span><span class="fo-lit"><b>${ESC(e.name)}</b><small>${e.muscles.map(cap).join(', ')}${kit&&!hasEquip(e,kit)?' · needs other equipment':''}</small></span><span class="fo-add">${n?'✓':icon(IC.plus,18)}</span></button>`; }).join('')||'<p class="small muted">Nothing matches.</p>'}</div>
    <button class="fo-cta" data-act="hbMpPickDone" style="margin-top:10px">Done (${day.ex.length} in ${ESC(day.name)})</button>`; }

/* ---------- sound + timers ---------- */
const SND={ctx:null, on(){ return !S.profile||S.profile.sound!==false; },
  unlock(){ try{ if(!this.ctx) this.ctx=new (window.AudioContext||window.webkitAudioContext)(); if(this.ctx.state==='suspended') this.ctx.resume(); }catch(e){} },
  beep(f=880,d=.12,v=.3){ if(!this.on()) return; try{ this.unlock(); const c=this.ctx, o=c.createOscillator(), g=c.createGain(); o.type='sine'; o.frequency.value=f; g.gain.setValueAtTime(v,c.currentTime); g.gain.exponentialRampToValueAtTime(.001,c.currentTime+d); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime+d+.03); }catch(e){} },
  tick(){ this.beep(880,.12); this.vib(40); }, go(){ this.beep(1320,.45); this.vib([120,60,120]); }, rest(){ this.beep(660,.45); this.vib(200); },
  done(){ this.beep(1320,.2); setTimeout(()=>this.beep(1320,.2),260); setTimeout(()=>this.beep(1760,.6),520); this.vib([200,100,200,100,400]); },
  vib(p){ try{ navigator.vibrate&&navigator.vibrate(p); }catch(e){} } };
window.SND=SND; document.addEventListener('pointerdown',()=>SND.unlock(),{passive:true});
let wakeL=null; async function wake(on){ try{ if(on&&!wakeL&&navigator.wakeLock) wakeL=await navigator.wakeLock.request('screen'); if(!on&&wakeL){ wakeL.release(); wakeL=null; } }catch(e){} }
const TPRE=[{id:'tabata',name:'Tabata',sub:'8 rounds · 20s work / 10s rest',work:20,rest:10,rounds:8},{id:'h3030',name:'HIIT 30/30',sub:'10 rounds · 30s / 30s',work:30,rest:30,rounds:10},{id:'h4020',name:'HIIT 40/20',sub:'8 rounds · 40s / 20s',work:40,rest:20,rounds:8},
  {id:'emom10',name:'EMOM 10',sub:'A new set every minute, 10 minutes',work:60,rest:0,rounds:10},{id:'emom20',name:'EMOM 20',sub:'A new set every minute, 20 minutes',work:60,rest:0,rounds:20},{id:'circ',name:'Circuit 45/15',sub:'12 rounds · 45s / 15s',work:45,rest:15,rounds:12}];
const PREP=5;
function tmNew(mode){ return {mode, run:false, t0:0, acc:0, secs:90, work:20, rest:10, rounds:8, name:'Custom', key:'', laps:[]}; }
function tmEl(T){ return (T.acc+(T.run?Date.now()-T.t0:0))/1000; }
function tmState(T){ const e=tmEl(T);
  if(T.mode==='stop') return {phase:'',big:e,label:'Stopwatch',pct:(e%60)/60,done:false};
  if(T.mode==='down'){ const left=T.secs-e; return {phase:left>0?'':'Done',big:Math.max(0,left),label:'Countdown',pct:Math.max(0,left)/T.secs,done:left<=0,sec:Math.ceil(left)}; }
  const x=e-PREP; if(x<0) return {phase:'Get ready',big:-x,label:T.name,pct:-x/PREP,round:0,done:false,sec:Math.ceil(-x),ph:'prep'};
  const cyc=T.work+T.rest; const r=Math.floor(x/cyc), w=x-r*cyc;
  if(r>=T.rounds||(r===T.rounds-1&&w>=T.work)) return {phase:'Done',big:0,label:T.name,pct:0,round:T.rounds,done:true,ph:'done'};
  if(w<T.work) return {phase:'Work',big:T.work-w,label:T.name,pct:(T.work-w)/T.work,round:r+1,done:false,sec:Math.ceil(T.work-w),ph:'w'+r};
  return {phase:'Rest',big:cyc-w,label:T.name,pct:(cyc-w)/T.rest,round:r+1,done:false,sec:Math.ceil(cyc-w),ph:'r'+r}; }
const fmtT=(s,tenths)=>{ s=Math.max(0,s); const m=Math.floor(s/60), r=s-m*60; return tenths? `${m}:${String(Math.floor(r)).padStart(2,'0')}.${Math.floor((r%1)*10)}` : `${m}:${String(Math.ceil(r-1e-9)>=60?59:Math.ceil(r-1e-9)).padStart(2,'0')}`; };
function tmRing(pct,col){ const R=118, C=2*Math.PI*R; return `<svg viewBox="0 0 260 260" class="tm-ring" aria-hidden="true"><circle cx="130" cy="130" r="${R}" fill="none" stroke="var(--tile)" stroke-width="14"/><circle id="tmArc" cx="130" cy="130" r="${R}" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-pct)}" transform="rotate(-90 130 130)"/></svg>`; }
const PH_COL={Work:'#ff4b1f',Rest:'#2f9e6b','Get ready':'#f0a020',Done:'#2f9e6b'};
H.viewTimer=function(){ const T=UI.tm||(UI.tm=tmNew('down')); const st=tmState(T); const col=PH_COL[st.phase]||'#ff4b1f';
  const seg=`<div class="fo-seg light" style="grid-template-columns:repeat(3,1fr)">${[['stop','Stopwatch'],['down','Countdown'],['int','Intervals']].map(([k,l])=>`<button data-act="tmMode" data-v="${k}" aria-pressed="${T.mode===k}">${l}</button>`).join('')}</div>`;
  const dial=`<div class="tm-dial">${tmRing(T.mode==='stop'?st.pct:st.pct,col)}<div class="tm-mid"><small id="tmP" style="color:${col}">${st.phase||(T.mode==='stop'?'Stopwatch':T.mode==='down'?'Countdown':T.name)}</small><b id="tmT">${fmtT(st.big,T.mode==='stop')}</b><small id="tmR">${T.mode==='int'?(st.round?`Round ${st.round} of ${T.rounds}`:`${T.rounds} rounds`):''}</small></div></div>`;
  const ctr=`<div class="tm-ctl"><button class="btn ghost" data-act="tmReset">Reset</button><button class="tm-go ${T.run?'on':''}" data-act="tmGo" aria-label="${T.run?'Pause':'Start'}">${T.run?'<svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>':'<svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>'}</button>${T.mode==='stop'?`<button class="btn ghost" data-act="tmLap" ${T.run?'':'disabled'}>Lap</button>`:T.mode==='down'?`<button class="btn ghost" data-act="tmAdd">+15s</button>`:`<button class="btn ghost" data-act="tmSkip" ${T.run?'':'disabled'}>Skip</button>`}</div>`;
  let opts='';
  if(T.mode==='down') opts=`<div class="card x-tc"><h2>Set the time</h2><div class="tm-set"><button data-act="tmAdj" data-v="-15" aria-label="15 seconds less">−</button><b>${fmtT(T.secs)}</b><button data-act="tmAdj" data-v="15" aria-label="15 seconds more">+</button></div>
      <div class="tm-man"><label>Min<input type="number" inputmode="numeric" min="0" max="99" value="${Math.floor(T.secs/60)}" onchange="HUB.tmSetMS(this.value,null)"></label><label>Sec<input type="number" inputmode="numeric" min="0" max="59" value="${T.secs%60}" onchange="HUB.tmSetMS(null,this.value)"></label></div>
      <small class="muted">Rest presets</small><div class="chips" style="flex-wrap:wrap">${[30,45,60,90,120,180,300].map(v=>`<button class="chip" data-act="tmSecs" data-v="${v}" aria-pressed="${T.secs===v}">${v<60?v+'s':(v%60?fmtT(v):v/60+' min')}</button>`).join('')}</div></div>`;
  if(T.mode==='int') opts=`<div class="card x-tc"><h2>Presets</h2><div class="tm-pre">${TPRE.map(p=>`<button data-act="tmPre" data-v="${p.id}" aria-pressed="${T.key===p.id}"><b>${p.name}</b><small>${p.sub}</small></button>`).join('')}</div></div>
      <div class="card x-tc"><h2>Custom</h2><div class="tm-man three"><label>Work s<input type="number" inputmode="numeric" min="5" max="600" value="${T.work}" onchange="HUB.tmSetI('work',this.value)"></label><label>Rest s<input type="number" inputmode="numeric" min="0" max="600" value="${T.rest}" onchange="HUB.tmSetI('rest',this.value)"></label><label>Rounds<input type="number" inputmode="numeric" min="1" max="50" value="${T.rounds}" onchange="HUB.tmSetI('rounds',this.value)"></label></div><small class="muted">Total ${fmtT(PREP+T.rounds*(T.work+T.rest)-T.rest)} including a 5-second get-ready.</small></div>`;
  if(T.mode==='stop'&&T.laps.length) opts=`<div class="card" style="padding:4px 16px">${T.laps.map((l,i)=>`<div class="spread small" style="padding:9px 0;border-bottom:1px solid var(--line)"><span>Lap ${T.laps.length-i}</span><b>${fmtT(l,true)}</b></div>`).join('')}</div>`;
  if(T.cardio) opts=`<div class="card x-tc"><div class="fo-eyebrow" style="color:var(--accent)">Guided ${ESC(CBY[T.cardio.act][1].toLowerCase())}</div><h2>${ESC(T.cardio.name)}</h2><p class="small" style="margin:4px 0 10px">${ESC(T.cardio.cue)}</p>${T.cardio.logged?'<p class="small" style="color:var(--good);margin:0">✓ Logged</p>':`<button class="fo-cta" style="margin:0" data-act="hbCardioLog" data-v="${T.cardio.act}" data-min="${Math.round(tmEl(T)/60)||T.cardio.mins}" data-name="${ESC(T.cardio.name)}">Log this session</button>`}</div>`;
  return `<div class="fo-page tm">${seg}${dial}${ctr}${opts}
    <button class="btn ghost block" data-act="tmSound">${S.profile.sound===false?'🔇 Sound off: tap to turn on':'🔊 Sound and vibration on'}</button>
    <p class="small muted" style="text-align:center;margin:0">Beeps at 3-2-1 and at each change. Keep this page open, phones pause sound when the screen locks.</p></div>`; };
H.tmSetMS=(m,s)=>{ const T=UI.tm; const mm=m!=null?Math.max(0,Math.min(99,+m||0)):Math.floor(T.secs/60), ss=s!=null?Math.max(0,Math.min(59,+s||0)):T.secs%60; T.secs=Math.max(5,mm*60+ss); T.acc=0; T.run=false; render(); };
H.tmSetI=(k,v)=>{ const T=UI.tm; const n=Math.round(+v||0); T[k]=k==='rounds'?Math.max(1,Math.min(50,n)):k==='rest'?Math.max(0,Math.min(600,n)):Math.max(5,Math.min(600,n)); T.key=''; T.name='Custom'; T.acc=0; T.run=false; render(); };
H.timerPill=function(){ const T=UI.tm; if(!T||!T.run||S.tab==='timer') return ''; const st=tmState(T); return `<button class="tm-pill" data-act="tab" data-v="timer"><span id="tmPillT">${fmtT(st.big,T.mode==='stop')}</span> ${ESC(st.phase||'')}</button>`; };
let tmLast='';
setInterval(()=>{ const T=UI.tm; if(!T||!T.run) return; const st=tmState(T);
  const t=document.getElementById('tmT'); if(t){ t.textContent=fmtT(st.big,T.mode==='stop'); const pe=document.getElementById('tmP'); const col=PH_COL[st.phase]||'#ff4b1f'; if(pe){ pe.textContent=st.phase||(T.mode==='stop'?'Stopwatch':T.mode==='down'?'Countdown':T.name); pe.style.color=col; }
    const rr=document.getElementById('tmR'); if(rr&&T.mode==='int') rr.textContent=st.round?`Round ${st.round} of ${T.rounds}`:`${T.rounds} rounds`;
    const a=document.getElementById('tmArc'); if(a){ const C=2*Math.PI*118; a.setAttribute('stroke-dashoffset',C*(1-st.pct)); a.setAttribute('stroke',col); } }
  const pl=document.getElementById('tmPillT'); if(pl) pl.textContent=fmtT(st.big,T.mode==='stop');
  if(T.mode==='stop') return;
  const key=(st.ph||'')+':'+st.sec;
  if(key!==tmLast){ const prevPh=tmLast.split(':')[0]; tmLast=key;
    if(st.done){ T.acc=tmEl(T); T.run=false; wake(false); SND.done(); render(); return; }
    if(T.mode==='int'&&prevPh&&prevPh!==st.ph){ if(st.phase==='Work') SND.go(); else if(st.phase==='Rest') SND.rest(); }
    else if(st.sec<=3&&st.sec>=1) SND.tick(); }
},200);

/* ---------- follow my plan ---------- */
function mpProg(mp){ const L=mp.days.length||1; const done=(mp.done||[]).length; const weeks=mp.weeks||0; const total=weeks?weeks*L:0;
  const week=Math.floor(done/L)+1; const inWeek=done%L; const finished=total&&done>=total;
  const pending=done>0&&inWeek===0&&(mp.checked||0)<Math.floor(done/L)&&!finished;
  const thisWeek=(mp.done||[]).slice(done-inWeek); const streak=streakDays();
  return {L,done,weeks,total,week:finished?weeks:week,inWeek,finished,pending,thisWeek,pct:total?Math.round(100*done/total):Math.round(100*inWeek/L),streak}; }
H.mpProg=mpProg;
/* ---------- Cardio ---------- */
const CARDIO=[['run','Running',9.8,1,'M13 4a2 2 0 1 0 0-.01M7 21l3-6 3 2v5M10 15l1-5 4 2 3-1M8 9l3-1'],['walk','Walking',3.8,1,'M12 4a2 2 0 1 0 0-.01M10 21l2-7 2 2v5M12 14l-1-5-3 3M11 9l4 2'],['cycle','Cycling',7.5,1,'M5.5 17.5a3.5 3.5 0 1 0 0-.01M18.5 17.5a3.5 3.5 0 1 0 0-.01M5.5 17.5L9 10h6l3.5 7.5M12 17.5L9 10M14 6h2'],
  ['row','Rowing',7,1,'M3 17h18M6 17l5-7 4 3M15 13l4-6'],['rope','Jump rope',11,0,'M8 4v6M16 4v6M8 10c0 8 8 8 8 0'],['hiit','HIIT',8,0,'M13 2L4 14h7l-1 8 9-12h-7z'],['ellip','Elliptical',5,0,'M12 3v18M6 8l6-5 6 5M6 16l6 5 6-5'],['stairs','Stair climber',9,0,'M4 20h4v-4h4v-4h4V8h4'],['swim','Swimming',7,1,'M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M8 13l4-6 4 3']];
const CBY=Object.fromEntries(CARDIO.map(c=>[c[0],c]));
const CGUIDE=[
  {id:'rw',act:'run',name:'Run/walk starter',sub:'8 × 1 min run, 90 s walk · 20 min',work:60,rest:90,rounds:8,cue:'Work: run at an easy pace. Rest: walk and get your breath back.'},
  {id:'sr',act:'run',name:'Steady run',sub:'25 min at a pace you can talk',secs:1500,cue:'Easy enough to speak in full sentences. Slow down if you can’t.'},
  {id:'hs',act:'run',name:'Hill sprints',sub:'8 × 30 s hard, 90 s easy',work:30,rest:90,rounds:8,cue:'Work: sprint uphill, about 8 out of 10 effort. Rest: walk back down.'},
  {id:'bw',act:'walk',name:'Brisk walk',sub:'30 min, a bit out of breath',secs:1800,cue:'Walk fast enough that talking takes a little effort.'},
  {id:'bi',act:'cycle',name:'Bike intervals',sub:'6 × 2 min hard, 2 min easy',work:120,rest:120,rounds:6,cue:'Work: push hard, high resistance. Rest: easy spin.'},
  {id:'es',act:'cycle',name:'Easy spin',sub:'30 min recovery ride',secs:1800,cue:'Light resistance, steady legs. This is recovery.'},
  {id:'rp',act:'row',name:'Row 3-1',sub:'5 × 3 min strong, 1 min easy',work:180,rest:60,rounds:5,cue:'Work: legs, then back, then arms. Strong and smooth. Rest: light paddle.'},
  {id:'jr',act:'rope',name:'Jump rope 10',sub:'10 × 45 s on, 30 s off',work:45,rest:30,rounds:10,cue:'Work: small, quick jumps on the balls of your feet. Rest: shake out.'},
  {id:'ct',act:'hiit',name:'Cardio Tabata',sub:'16 × 20 s all-out, 10 s rest',work:20,rest:10,rounds:16,cue:'Work: burpees, high knees or mountain climbers, flat out. Rest: breathe.'},
  {id:'st',act:'stairs',name:'Stair climb',sub:'20 min steady',secs:1200,cue:'Steady pace, stand tall, light hands on the rails.'}];
const cKg=()=>{ const b=S.profile.body||{}; return (typeof latestWeight==='function'&&latestWeight(b))||75; };
const cKcal=(act,min,eff)=>Math.round((CBY[act]||CARDIO[0])[2]*({easy:.8,mod:1,hard:1.2}[eff||'mod'])*cKg()*min/60);
const wkStart=t=>{ const d=new Date(t); d.setHours(0,0,0,0); d.setDate(d.getDate()-((d.getDay()+6)%7)); return +d; };
function cStats(){ const L=S.profile.cardio||[]; const ws=wkStart(Date.now()); const wk=L.filter(c=>c.at>=ws);
  const sum=a=>({min:a.reduce((n,c)=>n+(+c.min||0),0),km:Math.round(a.reduce((n,c)=>n+(+c.km||0),0)*10)/10,kcal:a.reduce((n,c)=>n+(+c.kcal||0),0),n:a.length});
  const weeks=[...Array(7)].map((_,i)=>{ const s=ws-(6-i)*7*864e5; return {s,min:sum(L.filter(c=>c.at>=s&&c.at<s+7*864e5)).min}; });
  return {L,wk:sum(wk),weeks,all:sum(L)}; }
H.cardioCard=function(){ const st=cStats(); const goal=150; const pct=Math.min(100,Math.round(st.wk.min/goal*100));
  return `<div class="card x-tc"><div class="spread"><h2>Cardio</h2><button class="x-see" data-act="hbTrk" data-v="cardio">${icon(IC.chev,20)}</button></div>
    <div class="x-3col"><div><small>This week</small><b>${st.wk.min} min</b></div><div><small>Distance</small><b>${st.wk.km} km</b></div><div><small>Burned</small><b>${st.wk.kcal} cal</b></div></div>
    <div class="x-cbar"><i style="width:${pct}%"></i></div><small class="muted">${st.wk.min>=goal?'Weekly goal of 150 min reached 🎉':`${goal-st.wk.min} min to the 150 min weekly goal health guidelines suggest`}</small>
    <button class="x-band" data-act="hbCardioLog">Log cardio <span>${icon(IC.chev,18)}</span></button></div>`; };
H.cardioHist=function(){ const st=cStats(); const mx=Math.max(30,...st.weeks.map(w=>w.min));
  return `${H.cardioCard()}<div class="card x-tc"><h2>Minutes per week</h2>${weekBars(st.weeks.map(w=>w.min),150,st.weeks.map(w=>new Date(w.s).toLocaleDateString('en-CA',{month:'numeric',day:'numeric'})))}<small class="muted">Dashed line: 150 min a week</small></div>
    <div class="card x-tc"><div class="spread"><h2>All sessions</h2><small class="muted">${st.all.n} · ${st.all.min} min · ${st.all.km} km</small></div>${st.L.length?st.L.slice().sort((a,b)=>b.at-a.at).slice(0,40).map(c=>cRow(c,true)).join(''):'<p class="muted small">No cardio yet. Log a run, ride or walk and it shows here.</p>'}</div>`; };
function cRow(c,del){ const A=CBY[c.act]||CARDIO[0]; return `<div class="x-crow"><span class="x-cic">${icon(A[4],20)}</span><div><b>${ESC(c.name||A[1])}</b><small>${new Date(c.at).toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric'})} · ${c.min} min${c.km?` · ${c.km} km`:''}${c.km&&c.min&&A[3]?` · ${fmtPace(c.min/c.km)}/km`:''} · ${c.kcal} cal</small></div>${del?`<button class="x-cdel" data-act="hbCardioDel" data-v="${c.id}" aria-label="Delete">${icon(IC.x,16)}</button>`:''}</div>`; }
function fmtPace(m){ if(!isFinite(m)||m<=0) return ''; const s=Math.round(m*60); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); }
H.viewCardio=function(){ const st=cStats();
  return `<div class="fo-page">
    ${H.cardioCard()}
    <div class="x-sec"><h2>Log a session</h2></div><div class="x-cacts">${CARDIO.map(([k,l,,,ic])=>`<button data-act="hbCardioLog" data-v="${k}"><span>${icon(ic,24)}</span>${l}</button>`).join('')}</div>
    ${sec('Guided sessions')}<div class="x-grid2 x-cg">${CGUIDE.map(g=>`<button class="x-cgc" data-act="hbCardioGo" data-v="${g.id}" style="background-image:linear-gradient(180deg,rgba(0,0,0,.05) 20%,rgba(0,0,0,.72)),url('../img/cat-${g.act==='hiit'||g.act==='rope'?'hiit':'cardio'}.webp')"><small>${ESC(CBY[g.act][1])}</small><b>${ESC(g.name)}</b><span>${ESC(g.sub)}</span></button>`).join('')}</div>
    ${st.L.length?`${sec('Recent','hbTrkCardio')}<div class="card" style="padding:4px 14px">${st.L.slice().sort((a,b)=>b.at-a.at).slice(0,5).map(c=>cRow(c,false)).join('')}</div>`:''}
  </div>`; };
H.cardioSheet=function(s){ const act=s.act||'run'; const A=CBY[act]; const eff=s.eff||'mod';
  return `<div class="spread"><h2 class="fo-h2">Log cardio</h2><button class="fo-circ" data-act="closeSheet" aria-label="Close">${icon(IC.x,18)}</button></div>
    <div class="chips" style="flex-wrap:wrap;margin:8px 0">${CARDIO.map(([k,l])=>`<button class="chip" data-act="hbCardioAct" data-v="${k}" aria-pressed="${act===k}">${l}</button>`).join('')}</div>
    <div class="x-3col"><label class="x-ql">Minutes<input type="number" inputmode="numeric" id="cMin" min="1" max="600" value="${s.min||''}" placeholder="30"></label>
      ${A[3]?`<label class="x-ql">Distance km<input type="number" inputmode="decimal" id="cKm" min="0" step="0.1" value="${s.km||''}" placeholder="optional"></label>`:'<span></span>'}
      <label class="x-ql">Calories<input type="number" inputmode="numeric" id="cKc" min="0" placeholder="auto"></label></div>
    <div class="fo-eyebrow" style="margin-top:12px">How hard was it?</div><div class="x-q x-q3">${[['easy','Easy'],['mod','Moderate'],['hard','Hard']].map(([k,l])=>`<button class="x-qo" data-act="hbCardioEff" data-v="${k}" aria-pressed="${eff===k}">${l}</button>`).join('')}</div>
    <label class="x-ql">When<input type="date" id="cDay" value="${new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10)}" max="${new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10)}"></label>
    <p class="small muted" style="margin:8px 0">Leave calories empty and we estimate them from the activity, time, effort and your weight (${fmtW(cKg())}).</p>
    <button class="fo-cta" data-act="hbCardioSave">Save</button>`; };
const CARDIO_ACTS={
  hbCardio:()=>{ S.tab='cardio'; UI.sheet=null; window.scrollTo(0,0); },
  hbTrkCardio:()=>{ S.tab='body'; UI.trkTop='progress'; UI.trk='cardio'; window.scrollTo(0,0); },
  hbCardioLog:(d)=>{ UI.sheet={type:'cardio',act:d.v||(UI.tm&&UI.tm.cardio&&UI.tm.cardio.act)||'run',min:d.min?+d.min:'',name:d.name||''}; },
  hbCardioAct:(d)=>{ UI.sheet.act=d.v; const m=$('#cMin'); if(m) UI.sheet.min=m.value; const k=$('#cKm'); if(k) UI.sheet.km=k.value; },
  hbCardioEff:(d)=>{ UI.sheet.eff=d.v; const m=$('#cMin'); if(m) UI.sheet.min=m.value; const k=$('#cKm'); if(k) UI.sheet.km=k.value; },
  hbCardioSave:()=>{ const s=UI.sheet; const min=Math.round(+($('#cMin')||{}).value||0); if(!(min>0)) return toast('Enter the minutes');
    const km=Math.max(0,Math.round((+($('#cKm')||{}).value||0)*100)/100); const kc=Math.round(+($('#cKc')||{}).value||0); const dv=($('#cDay')||{}).value;
    let at=Date.now(); if(dv&&dv!==new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10)){ const d=new Date(dv+'T12:00:00'); if(!isNaN(d)) at=+d; }
    const p=S.profile; p.cardio=p.cardio||[]; p.cardio.push({id:'c'+Date.now(),at,act:s.act||'run',name:s.name||'',min,km:km||0,kcal:kc||cKcal(s.act||'run',min,s.eff),eff:s.eff||'mod'});
    if(UI.tm&&UI.tm.cardio) UI.tm.cardio.logged=true; UI.sheet=null; save(); toast('Cardio saved'); },
  hbCardioDel:(d)=>{ const p=S.profile; p.cardio=(p.cardio||[]).filter(c=>c.id!==d.v); toast('Deleted'); },
  hbCardioGo:(d)=>{ const g=CGUIDE.find(x=>x.id===d.v); if(!g) return; const T=tmNew(g.secs?'down':'int'); if(g.secs) T.secs=g.secs; else Object.assign(T,{work:g.work,rest:g.rest,rounds:g.rounds,key:'c'+g.id}); T.name=g.name; T.cardio={act:g.act,cue:g.cue,id:g.id,name:g.name,mins:Math.round((g.secs||(g.work+g.rest)*g.rounds)/60)};
    if(UI.tm) UI.tm.run=false; UI.tm=T; S.tab='timer'; window.scrollTo(0,0); },
};

/* ---------- AI plan questionnaire ---------- */
const AIQ_GOALS=[['lean','Lose fat'],['muscle','Build muscle'],['strength','Get stronger'],['general','Get fitter and healthier']];
const AIQ_KIT=[['barbell','Barbell and rack'],['dumbbell','Dumbbells'],['machine','Machines and cables'],['bench','Bench'],['kettlebell','Kettlebell'],['band','Bands'],['pullupbar','Pull-up bar'],['none','No equipment']];
const AIQ_INJ=[['none','None'],['knees','Knees'],['lowback','Lower back'],['shoulders','Shoulders'],['wrists','Wrists or elbows'],['neck','Neck'],['hips','Hips'],['ankles','Ankles']];
const AIQ_TYPES=[['strength','Strength'],['hiit','HIIT'],['cardio','Cardio'],['core','Core'],['mobility','Stretch and mobility'],['upper','Upper body'],['lower','Lower body']];
const AIQ_DIET=[['any','No preference'],['veg','Vegetarian'],['vegan','Vegan'],['pesc','Pescatarian'],['halal','Halal'],['lowcarb','Low carb'],['keto','Keto']];
const AIQ_ALG=[['none','None'],['nuts','Nuts'],['dairy','Dairy'],['gluten','Gluten'],['eggs','Eggs'],['shellfish','Shellfish'],['soy','Soy'],['fish','Fish']];
const AIQ_SLEEP=[['5','Under 6 h'],['6','6 to 7 h'],['7','7 to 8 h'],['8','8 h or more']];
const AIQ_PLACE=[['gym','Gym'],['home','Home'],['outdoor','Outdoors'],['mix','A mix']];
const AIQ_EXP=[['beginner','Beginner','Under 1 year'],['intermediate','Intermediate','1 to 3 years'],['advanced','Advanced','3+ years']];
const aiqLbl=(L,v)=>((L.find(x=>x[0]===v)||[])[1]||'');
const aiqList=(L,arr,txt)=>{ const a=(arr||[]).filter(x=>x!=='none').map(v=>aiqLbl(L,v)); if(txt) a.push(txt); return a.length?a.join(', '):'None'; };
function aiqPrefill(){ const p=S.profile; const b=p.body||{}; const o=p.aiq||{}; const lw=(typeof latestWeight==='function'?latestWeight(b):null);
  const kitFrom={gym:['barbell','dumbbell','machine','bench','kettlebell','pullupbar'],small:['dumbbell','machine','bench','kettlebell','pullupbar'],garage:['barbell','dumbbell','bench','pullupbar'],home:['dumbbell','bench','band','pullupbar'],body:['none']}[p.equip]||[];
  return Object.assign({goal:GOALS[p.goal]?p.goal:'',tw:'',age:b.age||'',sex:b.sex||'',height:b.height||'',weight:lw||'',exp:p.exp||'',days:p.days||'',minutes:p.minutes||'',
    place:p.equip==='home'||p.equip==='body'?'home':p.equip?'gym':'',kit:kitFrom,inj:[],injTxt:'',types:(p.classes||[]).filter(c=>AIQ_TYPES.some(t=>t[0]===c)),diet:'',alg:[],algTxt:'',act:b.activity||'',sleep:''},o,{at:undefined}); }
const AIQ_STEPS=[
  {t:'What is your main goal?',ok:a=>a.goal,f:a=>`<div class="x-q">${AIQ_GOALS.map(([v,l])=>`<button class="x-qo" data-act="aiqPick" data-f="goal" data-v="${v}" aria-pressed="${a.goal===v}">${l}</button>`).join('')}</div>
    <label class="x-ql">Target weight <span class="muted">(${uW()}, optional)</span><input type="number" inputmode="decimal" data-aiq="tw" data-u="w" value="${a.tw?wTo(+a.tw):''}" placeholder="e.g. 72" onchange="HUB.aiqSet(this)"></label>`},
  {t:'About you',s:'So the plan and calories fit your body.',ok:a=>+a.age>12&&+a.height>100&&+a.weight>30&&a.sex,f:a=>`<div class="x-q x-q2">${[['m','Male'],['f','Female']].map(([v,l])=>`<button class="x-qo" data-act="aiqPick" data-f="sex" data-v="${v}" aria-pressed="${a.sex===v}">${l}</button>`).join('')}</div>
    <div class="x-3col"><label class="x-ql">Age<input type="number" inputmode="numeric" data-aiq="age" value="${ESC(a.age)}" onchange="HUB.aiqSet(this)"></label><label class="x-ql">Height ${uL()}<input type="number" inputmode="decimal" data-aiq="height" data-u="l" value="${a.height?lTo(+a.height):''}" onchange="HUB.aiqSet(this)"></label><label class="x-ql">Weight ${uW()}<input type="number" inputmode="decimal" data-aiq="weight" data-u="w" value="${a.weight?wTo(+a.weight):''}" onchange="HUB.aiqSet(this)"></label></div>`},
  {t:'How much training experience do you have?',ok:a=>a.exp,f:a=>`<div class="x-q">${AIQ_EXP.map(([v,l,s])=>`<button class="x-qo" data-act="aiqPick" data-f="exp" data-v="${v}" aria-pressed="${a.exp===v}">${l}<small>${s}</small></button>`).join('')}</div>`},
  {t:'How often can you train?',ok:a=>a.days&&a.minutes,f:a=>`<div class="fo-eyebrow">Days per week</div><div class="x-q x-q5">${[2,3,4,5,6].map(v=>`<button class="x-qo" data-act="aiqPick" data-f="days" data-v="${v}" aria-pressed="${+a.days===v}">${v}</button>`).join('')}</div>
    <div class="fo-eyebrow" style="margin-top:14px">Minutes per session</div><div class="x-q x-q5">${[20,30,45,60,75].map(v=>`<button class="x-qo" data-act="aiqPick" data-f="minutes" data-v="${v}" aria-pressed="${+a.minutes===v}">${v}</button>`).join('')}</div>`},
  {t:'Where do you train, and with what?',ok:a=>a.place&&(a.kit||[]).length,f:a=>`<div class="x-q x-q2">${AIQ_PLACE.map(([v,l])=>`<button class="x-qo" data-act="aiqPick" data-f="place" data-v="${v}" aria-pressed="${a.place===v}">${l}</button>`).join('')}</div>
    <div class="fo-eyebrow" style="margin-top:14px">Equipment you can use <span class="muted">(pick all)</span></div><div class="chips">${AIQ_KIT.map(([v,l])=>`<button class="chip" data-act="aiqTog" data-f="kit" data-v="${v}" aria-pressed="${(a.kit||[]).includes(v)}">${l}</button>`).join('')}</div>`},
  {t:'Any injuries or limitations?',s:'The AI will avoid or swap exercises that load these areas.',ok:a=>(a.inj||[]).length||a.injTxt,f:a=>`<div class="chips">${AIQ_INJ.map(([v,l])=>`<button class="chip" data-act="aiqTog" data-f="inj" data-v="${v}" aria-pressed="${(a.inj||[]).includes(v)}">${l}</button>`).join('')}</div>
    <label class="x-ql">Anything else? <span class="muted">(optional)</span><input data-aiq="injTxt" maxlength="160" value="${ESC(a.injTxt)}" placeholder="e.g. old ACL repair on the left knee" onchange="HUB.aiqSet(this)"></label>`},
  {t:'What kind of workouts do you enjoy?',s:'Pick all that apply.',ok:a=>(a.types||[]).length,f:a=>`<div class="chips">${AIQ_TYPES.map(([v,l])=>`<button class="chip" data-act="aiqTog" data-f="types" data-v="${v}" aria-pressed="${(a.types||[]).includes(v)}">${l}</button>`).join('')}</div>`},
  {t:'How do you eat?',s:'For your calories and meal ideas.',ok:a=>a.diet&&((a.alg||[]).length||a.algTxt),f:a=>`<div class="chips">${AIQ_DIET.map(([v,l])=>`<button class="chip" data-act="aiqPick" data-f="diet" data-v="${v}" aria-pressed="${a.diet===v}">${l}</button>`).join('')}</div>
    <div class="fo-eyebrow" style="margin-top:14px">Allergies or foods you avoid</div><div class="chips">${AIQ_ALG.map(([v,l])=>`<button class="chip" data-act="aiqTog" data-f="alg" data-v="${v}" aria-pressed="${(a.alg||[]).includes(v)}">${l}</button>`).join('')}</div>
    <label class="x-ql">Other <span class="muted">(optional)</span><input data-aiq="algTxt" maxlength="120" value="${ESC(a.algTxt)}" placeholder="e.g. no pork, lactose intolerant" onchange="HUB.aiqSet(this)"></label>`},
  {t:'Your day outside training',ok:a=>a.act&&a.sleep,f:a=>`<div class="fo-eyebrow">Daily activity</div><div class="x-q">${Object.entries(ACT).map(([v,[l]])=>`<button class="x-qo" data-act="aiqPick" data-f="act" data-v="${v}" aria-pressed="${a.act===v}">${l}</button>`).join('')}</div>
    <div class="fo-eyebrow" style="margin-top:14px">Sleep on a normal night</div><div class="x-q x-q2">${AIQ_SLEEP.map(([v,l])=>`<button class="x-qo" data-act="aiqPick" data-f="sleep" data-v="${v}" aria-pressed="${a.sleep===v}">${l}</button>`).join('')}</div>`},
];
function aiqRows(a){ return [
  [0,'Goal',aiqLbl(AIQ_GOALS,a.goal)+(+a.tw?` · target ${a.tw} kg`:'')],
  [1,'About you',`${a.sex==='f'?'Female':'Male'}, ${a.age} y, ${a.height} cm, ${a.weight} kg`],
  [2,'Experience',aiqLbl(AIQ_EXP,a.exp)],
  [3,'Schedule',`${a.days} days a week, ${a.minutes} min`],
  [4,'Where and equipment',`${aiqLbl(AIQ_PLACE,a.place)}: ${aiqList(AIQ_KIT,a.kit)}`],
  [5,'Injuries',aiqList(AIQ_INJ,a.inj,a.injTxt)],
  [6,'Workout types',aiqList(AIQ_TYPES,a.types)],
  [7,'Food',`${aiqLbl(AIQ_DIET,a.diet)} · avoid: ${aiqList(AIQ_ALG,a.alg,a.algTxt)}`],
  [8,'Daily life',`${(ACT[a.act]||[''])[0]} · sleep ${aiqLbl(AIQ_SLEEP,a.sleep)}`]]; }
H.aiqText=function(a){ a=a||S.profile.aiq; if(!a) return ''; return 'Member questionnaire (answered just now, trust this first):\n'+aiqRows(a).map(r=>`${r[1]}: ${r[2]}`).join('\n'); };
H.aiqKit=function(a){ a=a||S.profile.aiq; if(!a||!(a.kit||[]).length) return null; const k=['bodyweight']; for(const v of a.kit){ if(v==='machine') k.push('machine','cable'); else if(v==='barbell') k.push('barbell','rack'); else if(v!=='none') k.push(v); } return k; };
H.aiqSet=function(el){ if(!UI.aiq) return; let v=el.value.trim(); if(el.dataset.u&&v!==''){ v=String(Math.round((el.dataset.u==='w'?wFrom(+v):lFrom(+v))*10)/10); } UI.aiq.a[el.dataset.aiq]=v; };
H.viewAiq=function(){ const Q=UI.aiq; if(!Q) return H.viewMyPlan(); const a=Q.a; const N=AIQ_STEPS.length;
  if(Q.step>=N){ const miss=AIQ_STEPS.map((s,i)=>s.ok(a)?null:i).filter(i=>i!=null);
    return `<div class="fo-page x-aiq"><div class="x-aiqbar"><i style="width:100%"></i></div><h1 class="x-aiqh">Check your answers</h1><p class="muted" style="margin:0">The AI builds your plan from these. Tap any row to change it.</p><p class="small muted" style="margin:0">🔒 These answers, your body numbers and recent workouts are sent to OpenAI to build the plan. Never your name or email.</p>
      <div class="card x-aiqsum">${aiqRows(a).map(([i,l,v])=>`<button data-act="aiqEdit" data-v="${i}" class="${miss.includes(i)?'miss':''}"><small>${l}</small><b>${miss.includes(i)?'Needs an answer':ESC(v)}</b>${icon(IC.chev,16)}</button>`).join('')}</div>
      ${UI.genErr?`<p class="small" style="color:var(--bad)">${ESC(UI.genErr)}</p>`:''}
      <button class="fo-cta" data-act="aiqBuild" ${miss.length||UI.genBusy?'disabled':''}>${UI.genBusy?'Building your plan…':'✨ Build my plan'}</button>
      <button class="btn ghost block" data-act="aiqBack">Back</button></div>`; }
  const st=AIQ_STEPS[Q.step];
  return `<div class="fo-page x-aiq"><div class="x-aiqbar"><i style="width:${Math.round(Q.step/N*100)}%"></i></div><div class="fo-eyebrow">Question ${Q.step+1} of ${N}</div>
    <h1 class="x-aiqh">${st.t}</h1>${st.s?`<p class="muted" style="margin:0">${st.s}</p>`:''}<div class="x-aiqf">${st.f(a)}</div>
    <div class="x-aiqnav"><button class="btn ghost" data-act="aiqBack">Back</button><button class="fo-cta" data-act="aiqNext" style="margin:0">${Q.from==='sum'?'Save':'Next'}</button></div></div>`; };
const AIQ_ACTS={
  aiqPick:(d)=>{ const a=UI.aiq.a; a[d.f]=['days','minutes'].includes(d.f)?+d.v:d.v; },
  aiqTog:(d)=>{ const a=UI.aiq.a; let L=a[d.f]=a[d.f]||[]; if(d.v==='none'){ a[d.f]=L.includes('none')?[]:['none']; return; } L=a[d.f]=L.filter(x=>x!=='none'); const i=L.indexOf(d.v); if(i>=0) L.splice(i,1); else L.push(d.v); },
  aiqNext:()=>{ const Q=UI.aiq; document.querySelectorAll('[data-aiq]').forEach(el=>H.aiqSet(el)); if(!AIQ_STEPS[Q.step].ok(Q.a)) return toast(Q.step===1?'Fill in age, height, weight and sex':'Pick an answer to continue'); Q.step= Q.from==='sum'?AIQ_STEPS.length:Q.step+1; Q.from=null; window.scrollTo(0,0); },
  aiqBack:()=>{ const Q=UI.aiq; if(Q.from==='sum'){ Q.step=AIQ_STEPS.length; Q.from=null; return; } if(Q.step===(Q.start||0)){ UI.aiq=null; S.tab=S.profile.myPlan?'myplan':'workouts'; return; } Q.step--; window.scrollTo(0,0); },
  aiqEdit:(d)=>{ UI.aiq.step=+d.v; UI.aiq.from='sum'; window.scrollTo(0,0); },
  aiqBuild:async()=>{ const a=UI.aiq.a; const p=S.profile; const b=p.body=p.body||{log:[],food:{}};
    p.aiq=Object.assign({},a,{at:Date.now()});
    if(GOALS[a.goal]) p.goal=a.goal; p.days=+a.days; p.minutes=+a.minutes; p.exp=a.exp; b.age=+a.age; b.sex=a.sex; b.height=+a.height; if(ACT[a.act]) b.activity=a.act;
    if(+a.weight&&!(b.log||[]).length) b.log=[{d:Date.now(),w:+a.weight}];
    save(); window.CLOUD?.afterAction?.('hbSaveM'); UI.mpEdit=true; UI.mp=null; UI.mpD=0; await A.hbPlanGen(); if(UI.mp&&!UI.genErr){ UI.aiq=null; S.tab='myplan'; window.scrollTo(0,0); render(); } },
};

const aiOn=()=>!!(window.CLOUD&&CLOUD.coachOn&&CLOUD.coachOn());
const aiPro=()=>aiOn()&&CLOUD.isPro();
H.aiOn=aiOn; H.aiPro=aiPro; H.icon=icon;
H.planEntry=function(where){ const p=S.profile; const mp=p.myPlan; const pro=aiOn();
  if(mp&&mp.on){ const g=mpProg(mp); const day=mp.days[(mp.next||0)%mp.days.length];
    return `<button class="x-pe x-pe-photo" data-act="hbFollow" style="background-image:linear-gradient(100deg,rgba(14,14,16,.92) 30%,rgba(14,14,16,.35)),url('../img/cat-${mp.src==='ai'?'hiit':'strength'}.webp')"><span class="x-pe-t"><small>MY PLAN${mp.src==='ai'?' · AI':''}</small><b>${ESC(mp.name||'My plan')}</b><span>${g.finished?'Plan complete 🎉':g.pending?'Week '+(g.week-1)+' done: check in':`Week ${g.week}${g.weeks?' of '+g.weeks:''} · Day ${g.inWeek+1} of ${g.L} · ${ESC(day.name)}`}</span><i class="x-pe-bar"><i style="width:${g.pct}%"></i></i></span><span class="x-pe-go">${g.pending?'Check in':'Continue'}</span></button>`; }
  if(p.mpDraft&&!(mp&&mp.on)) return `<button class="x-pe x-pe-photo" data-act="hbMyPlanEdit" style="background-image:linear-gradient(100deg,rgba(14,14,16,.92) 30%,rgba(14,14,16,.35)),url('../img/cat-strength.webp')"><span class="x-pe-t"><small>DRAFT PLAN · SAVED</small><b>${ESC(p.mpDraft.name||'My plan')}</b><span>${p.mpDraft.days.filter(d=>d.ex.length).length} training days ready. Check it and tap Start.</span></span><span class="x-pe-go">Open</span></button>`;
  return `<button class="x-pe x-pe-photo" data-act="${pro?'hbAiStart':'hbMyPlan'}" style="background-image:linear-gradient(100deg,rgba(14,14,16,.92) 30%,rgba(14,14,16,.35)),url('../img/cat-strength.webp')"><span class="x-pe-t"><small>${pro?'AI PLAN':'YOUR PLAN'}</small><b>${pro?'Build my plan with AI':'Build my weekly plan'}</b><span>${pro?'From your answers, height, weight, measurements and history. Workouts, calories and meals.':'Pick a 1, 4 or 8 week plan and follow it day by day.'}</span></span><span class="x-pe-go">${pro?(aiPro()?'✨ Build':'✨ Try it'):'Start'}</span></button>`; };
H.viewFollow=function(){ const p=S.profile; const mp=p.myPlan; if(!mp) return H.viewMyPlan(); const g=mpProg(mp); const L=g.L; const di=(mp.next||0)%L; const day=mp.days[di]; const r=analyzeBody(p.body||{},p);
  const food=mp.food||(r?{kcal:r.kcal,p:r.protein,c:r.carbs,f:r.fat}:null); const eaten=foodTotals(((p.body||{}).food||{})[dayKey(Date.now())]||[]);
  const doneDays=new Set(g.thisWeek.map(x=>x.day));
  return `<div class="fo-page x-fol">
    <div class="x-folhero"><small>${mp.src==='ai'?'AI PLAN':'MY PLAN'}${g.weeks?` · ${g.weeks} WEEK${g.weeks>1?'S':''}`:' · ONGOING'}</small><h1>${ESC(mp.name||'My plan')}</h1>
      <div class="x-folstats"><div><b>${g.finished?'Done':'Week '+g.week}</b><small>${g.weeks?'of '+g.weeks:'ongoing'}</small></div><div><b>${g.pending?L:g.inWeek}/${L}</b><small>this week</small></div><div><b>${g.pct}%</b><small>${g.total?'complete':'of week'}</small></div><div><b>${g.streak}</b><small>day streak</small></div></div>
      <i class="x-pe-bar light"><i style="width:${g.pct}%"></i></i></div>
    ${g.pending?`<div class="card x-tc x-chk"><h2>Week ${g.week-1} check-in</h2><p class="small muted" style="margin:0">You finished all ${L} workouts. How did this week feel? Next week adapts to your answer.</p>
      <div class="x-chkb">${[['easy','Too easy','More weight and reps'],['right','Just right','Small step up'],['hard','Too hard','Lighter next week']].map(([k,l,s])=>`<button data-act="hbCheckin" data-v="${k}"><b>${l}</b><small>${s}</small></button>`).join('')}</div>
</div>`:''}
    ${g.finished?`<div class="card x-tc"><h2>You finished the plan 🎉</h2><p class="small muted" style="margin:0">${g.done} workouts done. Start another round with heavier weights, or build a new plan.</p><div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn primary" style="flex:1" data-act="hbPlanAgain">Go again, a bit heavier</button><button class="btn ghost" style="flex:1" data-act="hbMyPlanEdit">New plan</button></div></div>`:''}
    <div class="x-sec"><h2>This week</h2></div>
    <div class="x-wk">${mp.days.map((d,i)=>`<div class="${doneDays.has(i)?'ok':i===di&&!g.finished?'now':''}"><span>${doneDays.has(i)?'✓':i+1}</span><b>${ESC(d.name)}</b><small>${d.dow!=null?DOW[d.dow]:d.ex.length+' exercises'}</small></div>`).join('')}</div>
    ${!g.finished?`<div class="x-sec"><h2>${S.active?'In progress':'Today'}</h2></div>
    <div class="card x-tc"><div class="spread"><div><small class="muted">Day ${g.inWeek+1} of ${L}</small><h2>${ESC(day.name)}</h2></div><span class="small muted">${day.ex.length} exercises · ~${Math.max(15,day.ex.reduce((s,x)=>s+x.sets*((x.rest||90)+40),0)/60|0)} min</span></div>
      ${day.ex.map(x=>{const e=EXBY[x.id]; return e?`<div class="x-folx"><span class="x-mpimg" style="background-image:url('../img/ex-${x.id}.webp')"></span><span style="flex:1;min-width:0"><b>${ESC(e.name)}</b><small>${x.sets} × ${x.reps}${e.load==='time'?'s':''}${x.kg?' · '+fmtW(x.kg):''}</small></span></div>`:''}).join('')}
      <button class="fo-cta" data-act="hbFollowStart" style="margin:4px 0 0">${S.active?'Back to my workout':'Start today\'s workout'}</button></div>`:''}
    ${food?`<div class="x-sec"><h2>Today's food</h2><button class="x-see" data-act="hbTrkTop" data-v="today">Log food</button></div>
    <div class="card x-tc"><div class="x-3col"><div><small>Calories</small><b>${eaten.kcal} / ${food.kcal}</b></div><div><small>Protein</small><b>${eaten.p} / ${food.p} g</b></div><div><small>Carbs / fat</small><b>${food.c} / ${food.f} g</b></div></div>
      <span class="fo-pbar"><i style="width:${Math.min(100,100*eaten.kcal/(food.kcal||1))}%"></i></span>
      ${(mp.food&&mp.food.meals||[]).length?`<small class="muted">Meal ideas from your plan</small>${mp.food.meals.map(m=>`<div class="small" style="padding:6px 0;border-bottom:1px solid var(--line)">${ESC(m)}</div>`).join('')}`:`<button class="btn ghost" data-act="tab" data-v="meals">See recipes that fit</button>`}</div>`:''}
    ${mp.note?`<div class="card x-tc"><h2>Why this plan</h2><div class="x-aitxt">${ESC(mp.note)}</div></div>`:''}
    <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn ghost" style="flex:1" data-act="hbMyPlanEdit">Edit plan</button><button class="btn ghost" style="flex:1" data-act="coachOpen">Ask the coach</button></div>
  </div>`; };

H.viewTrack = function(){
  const top=UI.trkTop||'today';
  const seg=`<div class="fo-seg"><button data-act="hbTrkTop" data-v="today" aria-pressed="${top==='today'}">Today</button><button data-act="hbTrkTop" data-v="progress" aria-pressed="${top==='progress'}">Progress</button></div>`;
  const fab=`<button class="fo-fab" data-act="hbPlus" aria-label="Log something">${icon(IC.plus,28)}</button>`;
  if(top==='today') return `<div class="fo-page fo-trk">${seg}${viewDiary()}${fab}</div>`;
  const p=S.profile; const b=p.body=p.body||{log:[],food:{},activity:'light'}; const r=analyzeBody(b,p);
  const t=UI.trk||'overview'; const tabs=[['overview','Overview'],['calories','Calories'],['macros','Macros'],['weight','Weight'],['body','Body'],['analysis','Analysis'],['strength','Strength'],['cardio','Cardio']];
  const days=last7(); const lab=days.map(d=>'SMTWTFS'[d.getDay()]); const food=days.map(d=>foodTotals((b.food||{})[dayKey(+d)]||[]));
  const W=scv(series(b,'w'));
  const weightCard=mcard('w','Weight','kg',series(b,'w'),{open:'hbTrk',openV:'weight',log:'hbLogW',logl:'my weight',ic:IC.scale});
  const measCard=()=>{ const have=MEAS.map(([k,l])=>[k,l,scv(series(b,k))]).filter(x=>x[2]);
    return `<div class="card x-tc"><div class="spread"><h2>Body measurements</h2><button class="x-see" data-act="hbTrk" data-v="body">${icon(IC.chev,20)}</button></div>
      ${have.length?have.slice(0,5).map(([k,l,s])=>`<div class="spread small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${l}</span><span><b>${s.cur} cm</b> · ${chg(s.ch,'cm',null)}</span></div>`).join(''):`<div class="fo-empty">${icon(IC.tape,36)}<span>Track neck, shoulders, chest, waist, hips, arms, forearms, thighs and calves.</span></div>`}
      <button class="x-band" data-act="hbLogM">Log measurements <span>${icon(IC.chev,18)}</span></button></div>`; };
  let body='';
  if(t==='overview'){
    body=`<div class="card x-tc"><div class="spread"><h2>Calories</h2><button class="x-see" data-act="hbTrk" data-v="calories">${icon(IC.chev,20)}</button></div><div class="row" style="flex-wrap:nowrap;gap:16px;align-items:flex-end"><div style="flex:none"><small class="muted">7-day avg</small><div class="num" style="font-size:22px">${Math.round(food.reduce((s,f)=>s+f.kcal,0)/7).toLocaleString()} cal</div></div><div style="flex:1">${weekBars(food.map(f=>f.kcal),r&&r.kcal,lab)}</div></div></div>
      ${weightCard}
      <div class="card x-tc"><div class="spread"><h2>Macros</h2><button class="x-see" data-act="hbTrk" data-v="macros">${icon(IC.chev,20)}</button></div><div class="x-3col">${[['Protein','p',r&&r.protein],['Carbs','c',r&&r.carbs],['Fat','f',r&&r.fat]].map(([n,k,m])=>`<div><small>${n} avg</small><b>${Math.round(food.reduce((s,f)=>s+f[k],0)/7)} g</b>${m?`<small>of ${m} g</small>`:''}</div>`).join('')}</div></div>
      ${H.cardioCard()}
      ${measCard()}
      ${r?`<div class="card x-tc"><div class="spread"><h2>Body analysis</h2><button class="x-see" data-act="hbTrk" data-v="analysis">${icon(IC.chev,20)}</button></div><div class="x-3col"><div><small>BMI</small><b>${r.bmi.toFixed(1)}</b></div><div><small>Body fat</small><b>${r.bf!=null?r.bf.toFixed(1)+'%':'–'}</b>${r.bf==null?'<small>add neck + waist</small>':''}</div><div><small>Lean mass</small><b>${r.lean!=null?wTo(r.lean)+' '+uW():'–'}</b></div></div></div>`:`<button class="card x-tc" data-act="hbTrk" data-v="analysis" style="text-align:left"><h2>Body analysis</h2><span class="small muted">Add your height, age and weight to get BMI, body fat and your calorie target.</span></button>`}
      <div class="card x-tc"><div class="spread"><h2>Workouts</h2><button class="x-see" data-act="hbTrk" data-v="strength">${icon(IC.chev,20)}</button></div><div class="x-3col"><div><small>This week</small><b>${S.history.filter(h=>Date.now()-h.date<7*864e5).length} / ${p.days}</b></div><div><small>Total</small><b>${S.history.length}</b></div><div><small>Streak</small><b>${streakDays()} days</b></div></div></div>`;
  } else if(t==='cardio'){ body=H.cardioHist();
  } else if(t==='weight'){
    const pts=series(b,'w'); const rg=UI.trkR??90; const shown=rg?pts.filter(x=>Date.now()-x.d<rg*864e5):pts;
    body=`${weightCard}<div class="card stack"><div class="seg">${[[30,'1M'],[90,'3M'],[365,'1Y'],[0,'All']].map(([v,l])=>`<button data-act="hbTrkR" data-v="${v}" aria-pressed="${rg===v}">${l}</button>`).join('')}</div>${lineChart(shown.map(x=>({...x,v:wTo(x.v)})),uW(),170)}</div>
      <div class="card" style="padding:4px 16px">${pts.slice().reverse().slice(0,30).map((x,i,a)=>`<div class="spread small" style="padding:10px 0;border-bottom:1px solid var(--line)"><span>${new Date(x.d).toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric'})}</span><span><b>${wTo(x.v)} ${uW()}</b>${a[i+1]?' · '+chg(x.v-a[i+1].v,'kg',null):''} <button class="x-x" data-act="hbDelW" data-v="${x.d}" aria-label="Delete">✕</button></span></div>`).join('')||'<p class="small muted">No entries yet.</p>'}</div>`;
  } else if(t==='body'){
    const sel=UI.trkM; const r2=r;
    body=`${sel?`<div class="card stack" id="mSel"><div class="spread"><h2>${MEAS.find(m=>m[0]===sel)[1]}</h2><button class="btn sm ghost" data-act="hbTrkM" data-v="">Close</button></div>${lineChart(series(b,sel),'cm',170)}
        <div class="small" style="padding:4px 0 0">${series(b,sel).slice().reverse().slice(0,8).map(x=>`<div class="spread" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${new Date(x.d).toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric'})}</span><b>${x.v} cm</b></div>`).join('')}</div></div>`:''}
      ${r2&&r2.bf!=null?`<div class="card x-tc"><div class="spread"><h2>Body fat (estimate)</h2></div><div class="x-3col"><div><small>Body fat</small><b>${r2.bf.toFixed(1)}%</b></div><div><small>Lean mass</small><b>${wTo(r2.lean)} ${uW()}</b></div><div><small>BMI</small><b>${r2.bmi.toFixed(1)}</b></div></div><small class="muted">US Navy method from your neck, waist${b.sex==='f'?' and hips':''}. Not a medical measurement.</small></div>`:''}
      <button class="fo-cta" data-act="hbLogM" style="margin:0 0 14px">Log all measurements</button>
      ${MEAS.map(([k,l])=>mcard(k,l,'cm',series(b,k))).join('')}
      <p class="small muted" style="margin:0">Measure first thing in the morning, tape snug but not tight, same spot each time. Neck and waist (plus hips for women) give your body fat estimate.</p>`;
  } else if(t==='calories'){
    body=`<div class="card stack"><h2>Last 7 days</h2>${weekBars(food.map(f=>f.kcal),r&&r.kcal,lab)}${r?`<p class="small muted" style="margin:0">Dashed line = your target of ${r.kcal.toLocaleString()} cal.</p>`:''}</div>
      <div class="card" style="padding:4px 16px">${days.map((d,i)=>`<div class="spread small" style="padding:10px 0;border-bottom:1px solid var(--line)"><span>${d.toLocaleDateString('en-CA',{weekday:'long'})}</span><b>${food[i].kcal.toLocaleString()} cal</b></div>`).reverse().join('')}</div>`;
  } else if(t==='macros'){
    const avg=k=>Math.round(food.reduce((s,f)=>s+f[k],0)/7);
    body=`<div class="card stack"><h2>7-day average</h2>${[['Protein','p',r&&r.protein],['Carbs','c',r&&r.carbs],['Fat','f',r&&r.fat]].map(([n,k,m])=>`<div><div class="spread small"><b>${n}</b><span>${avg(k)} g${m?' / '+m+' g':''}</span></div><span class="fo-pbar"><i style="width:${m?Math.min(100,100*avg(k)/m):0}%"></i></span></div>`).join('')}</div>
      <div class="card stack"><h2>Protein by day</h2>${weekBars(food.map(f=>f.p),r&&r.protein,lab)}</div>`;
  } else if(t==='analysis'){ const ai=b.ai; const pro=window.CLOUD&&CLOUD.isPro()&&CLOUD.coachOn(); const sug=r&&r.suggest;
    body=`<div class="card x-tc x-ai"><div class="spread"><h2>AI body analysis</h2><span class="x-pill">AI</span></div>
      ${ai&&ai.t?`<div class="x-aitxt">${ESC(ai.t)}</div><small class="muted">Written ${new Date(ai.at).toLocaleDateString('en-CA',{month:'short',day:'numeric'})} from your weight, measurements, food and workouts. General guidance, not medical advice.</small>`:`<p class="small muted" style="margin:0">A plain-English read of your weight and every measurement: what changed, what it means for your goal, and what to focus on for the next 4 weeks.</p>`}
      ${UI.aiErr?`<p class="small" style="color:var(--bad);margin:0">${ESC(UI.aiErr)}</p>`:''}
      ${pro?`<button class="fo-cta" data-act="hbBodyAI" ${UI.aiBusy?'disabled':''} style="margin:0">${UI.aiBusy?'Analysing your data…':ai&&ai.t?'Update my analysis':'Analyse my progress'}</button>`:(H.aiOn()?`<button class="fo-cta" data-act="hbUpsell" data-v="body" style="margin:0">✨ Analyse my progress with AI Pro</button><p class="small muted" style="margin:6px 0 0;text-align:center">Your numbers and charts below stay free.</p>`:`<p class="small" style="margin:0">Your numbers below are free.</p>`)}
      <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn ghost" style="flex:1" data-act="pdf">${icon(IC.share,16)} Export PDF</button><button class="btn ghost" style="flex:1" data-act="hbPlanFromBody">Build plan from my data</button></div></div>
      ${viewBody()}`; }
  else if(t==='strength'){ body=viewProgress(); }
  return `<div class="fo-page fo-trk">${XG}${seg}
    <div class="x-tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${t===k}" data-act="hbTrk" data-v="${k}">${l}</button>`).join('')}</div>${body}${fab}</div>`;
};

/* ---------- sheets ---------- */
H.sheet = function(s){
  if(s.type==='cardio') return H.cardioSheet(s);
  if(s.type==='upsell'){ const tr=window.CLOUD&&CLOUD.trialAvail&&CLOUD.trialAvail(); const head={plan:'Let AI build your plan',body:'Let AI read your progress',coach:'Chat with your AI coach'}[s.what]||'Unlock the AI in MyAIFit';
    return `<div class="x-up"><button class="fo-circ x-upx" data-act="closeSheet" aria-label="Close">${icon(IC.x,18)}</button><span class="fo-ai x-upai">AI</span><h2 class="fo-h2" style="text-align:center">${head}</h2>
      <p class="muted" style="text-align:center;margin:4px 0 14px">Everything else in the app is free. AI Pro adds:</p>
      <ul class="x-upl">${[['Coach chat','Ask anything about training, food or soreness. It knows your plan.'],['AI plan builder','Answers a few questions, then builds workouts, calories and meals for you.'],['AI body analysis','Reads your weight and measurements and tells you what is working.'],['Weekly plans that adapt','Your check-ins change next week’s weights and reps.']].map(([b,t])=>`<li><span>✓</span><div><b>${b}</b><small>${t}</small></div></li>`).join('')}</ul>
      ${tr?`<button class="fo-cta" data-act="cloudTrialPro">Try AI Pro free for 10 days</button><p class="small muted" style="text-align:center;margin:6px 0 0">No card needed. You go back to free after, unless you choose to pay.</p>`:`<button class="fo-cta" data-act="cloudView" data-v="plans">Get AI Pro</button><p class="small muted" style="text-align:center;margin:6px 0 0">Paid monthly or yearly. Cancel any time.</p>`}
      <button class="btn ghost block" data-act="closeSheet" style="margin-top:8px">Not now</button>${window.CLOUD?'<button class="pl-end" data-act="cloudView" data-v="plans">Have a coupon code?</button>':''}</div>`; }
  if(s.type==='recipe'){ const x=RECIPES.find(r=>r.id===s.id); const sv=s.sv||1; const meal=s.meal||x.meal; const k=n=>Math.round(n*sv);
    return `<div class="fo-rhero" style="background-image:url('${IMG(x,'rc')}')"><button class="fo-circ" data-act="closeSheet" aria-label="Close">${icon(IC.x,18)}</button></div>
      <div class="fo-eyebrow">${ESC((MEALS.find(m=>m[0]===x.meal)||[])[1]||'')} · ${x.mins} min${x.veg?' · Vegetarian':''}</div><h2 class="fo-h2">${ESC(x.name)}</h2>
      <div class="fo-macros4"><div><b>${k(x.kcal)}</b><small>cal</small></div><div><b>${k(x.p)} g</b><small>protein</small></div><div><b>${k(x.c)} g</b><small>carbs</small></div><div><b>${k(x.f)} g</b><small>fat</small></div></div>
      <div class="spread" style="margin:12px 0"><b>Servings</b><div class="fo-step"><button data-act="hbSv" data-v="-0.5" aria-label="Less">−</button><b>${sv}</b><button data-act="hbSv" data-v="0.5" aria-label="More">+</button></div></div>
      <h3 class="fo-h3">Ingredients</h3><ul class="fo-ing">${x.ing.map(i=>`<li>${ESC(i)}${sv!==1?` <i>× ${sv}</i>`:''}</li>`).join('')}</ul>
      <h3 class="fo-h3">How to make it</h3><ol class="fo-steps">${x.steps.map((i,n)=>`<li><span>${n+1}</span><p>${ESC(i)}</p></li>`).join('')}</ol>
      <div class="fo-eyebrow" style="margin-top:14px">Log it to</div><div class="chips">${MEALS.map(([m,l])=>`<button class="chip" data-act="hbRMeal" data-v="${m}" aria-pressed="${meal===m}">${l}</button>`).join('')}</div>
      <button class="fo-cta" data-act="hbLogRecipe" data-v="${x.id}" style="margin-top:12px">Log ${sv} serving${sv===1?'':'s'} · ${k(x.kcal)} cal</button>`; }
  if(s.type==='food'){ const mode=s.mode||'recipes'; const ml=((MEALS.find(m=>m[0]===s.meal)||[])[1]||'food');
    const tabs=`<div class="fo-seg light">${[['recipes','Recipes'],['search','Search food'],['quick','Quick add']].map(([k,l])=>`<button data-act="hbFoodMode" data-v="${k}" aria-pressed="${mode===k}">${l}</button>`).join('')}</div>`;
    const head=`<div class="spread"><h2 class="fo-h2">Log ${ESC(ml.toLowerCase())}</h2><button class="fo-circ" data-act="closeSheet" aria-label="Close">${icon(IC.x,18)}</button></div><div class="chips" style="margin:6px 0 10px">${MEALS.map(([m,l])=>`<button class="chip" data-act="hbFoodMeal" data-v="${m}" aria-pressed="${s.meal===m}">${l}</button>`).join('')}</div>${tabs}`;
    if(mode==='recipes'){ const R=vis(RECIPES).slice().sort((a,b)=>(b.meal===s.meal)-(a.meal===s.meal));
      return head+`<div class="fo-list">${R.map(x=>`<button class="fo-li" data-act="hbRecipe" data-v="${x.id}" data-meal="${s.meal}"><span class="fo-lith" style="background-image:url('${IMG(x,'rc')}')"></span><span class="fo-lit"><b>${ESC(x.name)}</b><small>${x.kcal} cal · P ${x.p} · C ${x.c} · F ${x.f}</small></span><span class="fo-add" data-act="hbLogRecipeQ" data-v="${x.id}" aria-label="Log ${ESC(x.name)}">${icon(IC.plus,18)}</span></button>`).join('')}</div>`; }
    if(mode==='search'){ const q=(UI.foodQ||'').trim(); const ql=q.toLowerCase(); const loc=q?FOODS.filter(f=>f[0].toLowerCase().includes(ql)).slice(0,6):FOODS.slice(0,8); const U=UI.usda||{}; const pick=UI.fpick;
      const row=(key,name,sub,per)=>`<div class="fo-li ${pick===key?'open':''}"><button class="fo-lit" data-act="hbFPick" data-v="${ESC(key)}"><b>${ESC(name)}</b><small>${sub}</small></button>${pick===key?`<div class="fo-amt"><label>${per?'Grams':'Servings'}<input type="number" inputmode="decimal" id="fAmt" value="${per?100:1}" step="${per?5:0.5}" min="0"></label><button class="fo-go" data-act="hbFAdd" data-v="${ESC(key)}">Add</button></div>`:`<span class="fo-add" data-act="hbFPick" data-v="${ESC(key)}">${icon(IC.plus,18)}</span>`}</div>`;
      return head+`<form class="fo-search" data-act="noop" onsubmit="event.preventDefault();HUB.usda()"><input type="search" id="foodQ" placeholder="Search any food, e.g. chicken thigh" value="${ESC(q)}" enterkeyhint="search" autocomplete="off"><button type="submit" class="fo-go">Search</button></form>
        <div class="fo-eyebrow">${q?'Common foods':'Common foods'}</div><div class="fo-list">${loc.map(f=>row('L'+FOODS.indexOf(f),f[0],`${f[1]} cal · P ${f[2]} · C ${f[3]} · F ${f[4]}`,false)).join('')||'<p class="small muted">No common food matches. Press Search for the full database.</p>'}</div>
        ${U.busy?'<p class="small muted">Searching the USDA food database…</p>':U.err?`<p class="small" style="color:var(--bad)">${ESC(U.err)}</p>`:U.items?`<div class="fo-eyebrow">USDA FoodData Central · per 100 g</div><div class="fo-list">${U.items.map((f,i)=>row('U'+i,f.name,`${f.kcal} cal · P ${f.p} · C ${f.c} · F ${f.f}`,true)).join('')||'<p class="small muted">Nothing found. Try a simpler word.</p>'}</div>`:'<p class="small muted">Press Search to look through 300,000+ foods from the USDA database (free, public domain).</p>'}`; }
    return head+`<div class="fo-quick"><label>What did you eat? <span class="muted">(optional)</span><input id="fName" placeholder="e.g. Restaurant burrito"></label>
      <label>Calories<input type="number" inputmode="numeric" id="fK" placeholder="0" class="fo-bignum"></label>
      <div class="x-3col"><label>Protein g<input type="number" inputmode="decimal" id="fP" placeholder="0"></label><label>Carbs g<input type="number" inputmode="decimal" id="fC" placeholder="0"></label><label>Fat g<input type="number" inputmode="decimal" id="fF" placeholder="0"></label></div>
      <button class="fo-cta" data-act="hbQuickAdd">Add to ${ESC(ml.toLowerCase())}</button></div>`; }
  if(s.type==='plus'){ return `<h2 class="fo-h2">Log</h2><div class="fo-plus">${[['hbFoodOpen','breakfast','Food or recipe',IC.fork],['hbQuickCal','','Quick calories',IC.bolt],['hbLogW','','Weight',IC.scale],['hbLogM','','Measurements',IC.tape],['hbCardioLog','','Cardio',CARDIO[0][4]],['tab','workouts','Workout','M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11']].map(([a,v,l,ic])=>`<button data-act="${a}" ${v?`data-v="${v}"`:''}><span>${icon(ic,24)}</span>${l}</button>`).join('')}</div><button class="btn ghost block" data-act="closeSheet" style="margin-top:10px">Cancel</button>`; }
  if(s.type==='favs'){ const F=(S.profile.favs||[]); const R=F.filter(k=>k.startsWith('rc:')).map(k=>RECIPES.find(x=>x.id===k.slice(3))).filter(Boolean), A=F.filter(k=>k.startsWith('ad:')).map(k=>ADVICE.find(x=>x.id===k.slice(3))).filter(Boolean);
    return `<div class="spread"><h2 class="fo-h2">Saved</h2><button class="fo-circ" data-act="closeSheet" aria-label="Close">${icon(IC.x,18)}</button></div>${!R.length&&!A.length?'<p class="muted">Tap the heart on any recipe or article to save it here.</p>':''}
      ${R.length?`<div class="fo-eyebrow">Recipes</div><div class="fo-list">${R.map(x=>`<button class="fo-li" data-act="hbRecipe" data-v="${x.id}"><span class="fo-lith" style="background-image:url('${IMG(x,'rc')}')"></span><span class="fo-lit"><b>${ESC(x.name)}</b><small>${recipeMeta(x)}</small></span></button>`).join('')}</div>`:''}
      ${A.length?`<div class="fo-eyebrow">Advice</div><div class="fo-list">${A.map(a=>`<button class="fo-li" data-act="hbArticle" data-v="${a.id}"><span class="fo-lith" style="background-image:url('${IMG(a,'ad')}')"></span><span class="fo-lit"><b>${ESC(a.title)}</b><small>${ESC(a.tag)}</small></span></button>`).join('')}</div>`:''}`; }
  if(s.type==='article'){ const a=ADVICE.find(r=>r.id===s.id);
    return `<div class="x-shero" style="background-image:url('${IMG(a,'ad')}')"></div><div class="eyebrow">${ESC(a.tag)}</div><h2>${ESC(a.title)}</h2>${a.body.map(t=>`<p>${ESC(t)}</p>`).join('')}<button class="btn primary block" data-act="closeSheet">Got it</button>`; }
  if(s.type==='advice'){ const A=vis(ADVICE); return `<h2>Advice</h2>${A[0]?`<button class="x-card wide big" data-act="hbArticle" data-v="${A[0].id}" style="width:100%;margin:8px 0 12px"><span class="x-ph" style="background-image:url('${IMG(A[0],'ad')}')"></span><span class="x-ov"><small>${ESC(A[0].tag)}</small><b>${ESC(A[0].title)}</b></span></button>`:''}
      <div class="x-grid2">${A.slice(1).map(a=>photoCard(IMG(a,'ad'),a.title,ESC(a.tag),`data-act="hbArticle" data-v="${a.id}"`,'tile')).join('')}</div><button class="btn ghost block" data-act="closeSheet" style="margin-top:12px">Close</button>`; }
  if(s.type==='programs'){ return `<h2>Programs</h2><div class="x-grid2">${vis(PROGRAMS).map(P=>photoCard(IMG(P,'pg'),P.name,`${P.weeks} weeks · ${P.days} days/wk`,`data-act="hbProgram" data-v="${P.id}"`,'tall full')).join('')}</div><button class="btn ghost block" data-act="closeSheet" style="margin-top:12px">Close</button>`; }
  if(s.type==='program'){ const P=PROGRAMS.find(x=>x.id===s.id); const cur=progState();
    return `<div class="x-shero tall" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.7)),url('${IMG(P,'pg')}')"><div><small>${P.weeks} weeks · ${P.days} days a week</small><h2>${ESC(P.name)}</h2><small>${ESC(P.for||'')}</small></div></div>
      <p>${ESC(P.blurb||'')}</p>
      <ul class="small" style="padding-left:18px"><li>Goal: ${ESC((GOALS[P.goal]||GOALS.general).label)}</li><li>Split: ${ESC((SPLITS[P.split]||SPLITS.full).name)}</li>${(P.focus||[]).length?`<li>Extra work: ${P.focus.join(', ')}</li>`:''}${P.equip?'<li>Equipment: dumbbells, bench, pull-up bar</li>':'<li>Uses the equipment you chose</li>'}<li>Weights and reps adapt to every session you log</li></ul>
      ${Array.isArray(P.plan)&&P.plan.length?`<div class="card" style="background:var(--tile);box-shadow:none;padding:10px 14px"><div class="fo-eyebrow">Set by your coach</div>${P.plan.map(x=>`<div class="small" style="padding:4px 0"><b>${ESC(x.name)}</b>: ${(x.ex||[]).filter(e=>EXBY[e.id]).map(e=>ESC(EXBY[e.id].name)).join(', ')}</div>`).join('')}</div>`:''}
      ${cur&&cur.P.id===P.id?`<p class="small muted">You're in week ${cur.wk}. ${cur.done} of ${cur.total} workouts done.</p><button class="btn ghost block" data-act="hbProgEnd">Leave this program</button>`
        :`<button class="btn primary block" data-act="hbProgStart" data-v="${P.id}">Start ${ESC(P.name)}</button><p class="small muted">${cur?`This replaces ${ESC(cur.P.name)}. Your history stays.`:'Replaces your current plan settings. Your history stays.'}</p>`}
      <button class="btn ghost block" data-act="closeSheet">Close</button>`; }
  if(s.type==='session'){ const f=UI.hb; const q=quickSession({...f, equip:f.equip==='none'?'none':'mine'}); const C=CATS.find(c=>c.id===f.cat)||CATS[0];
    if(!q) return `<h2>No match</h2><p class="muted">Nothing matches those choices with your equipment. Try another area or "No equipment".</p><button class="btn ghost block" data-act="closeSheet">Close</button>`;
    return `<div class="x-shero" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.7)),url('../img/cat-${C.id}.webp')"><div><small>${q.minutes} min · ${q.inten==='high'?'High':q.inten==='low'?'Low':'Medium'} intensity</small><h2>${ESC(q.name)}</h2></div></div>
      <div class="chips" style="margin-bottom:8px">${CATS.map(c=>`<button class="chip" data-act="hbF" data-k="cat" data-v="${c.id}" aria-pressed="${f.cat===c.id}">${c.name}</button>`).join('')}</div>
      <div class="chips" style="margin-bottom:8px">${Object.entries(AREAS).map(([k,[l]])=>`<button class="chip" data-act="hbF" data-k="area" data-v="${k}" aria-pressed="${f.area===k}">${l}</button>`).join('')}</div>
      <div class="chips" style="margin-bottom:8px">${TIMES.map(([v,l])=>`<button class="chip" data-act="hbF" data-k="time" data-v="${v}" aria-pressed="${f.time==v}">${l}</button>`).join('')}${INTENS.map(([v,l])=>`<button class="chip" data-act="hbF" data-k="int" data-v="${v}" aria-pressed="${f.int===v}">${l}</button>`).join('')}</div>
      <div class="stack" style="gap:8px;margin:8px 0">${q.exercises.map((e,i)=>{const ex=EXBY[e.exId]; const wk=e.sets.filter(s=>!s.warm); return `<div class="x-ex"><span class="x-eimg" style="background-image:url('${H.exImg(ex)}')"></span><div style="flex:1;min-width:0"><b>${ESC(ex.name)}</b><div class="small muted">${wk.length} × ${wk[0].reps}${e.target.unit==='sec'?' s':''}${wk[0].weight?' · '+fmtW(wk[0].weight):''}</div></div></div>`}).join('')}</div>
      <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn ghost" data-act="hbShuffle">Shuffle</button><button class="btn primary" style="flex:1" data-act="hbStartQuick">Start</button></div>
      <button class="btn ghost block" data-act="closeSheet">Close</button>`; }
  if(s.type==='logw'){ const b=S.profile.body||{}; const lw=latestWeight(b);
    return `<h2>Log my weight</h2><p class="small muted">Weigh yourself in the morning, after the bathroom, before eating.</p>
      <label class="stack" style="gap:6px"><span class="eyebrow">Weight (${uW()})</span><input type="number" inputmode="decimal" id="wIn" step="0.1" value="${lw!=null?wTo(lw):''}" style="font-size:28px;min-height:64px;text-align:center"></label>
      <label class="stack" style="gap:6px;margin-top:10px"><span class="eyebrow">Date</span><input type="date" id="wDate" value="${new Date().toISOString().slice(0,10)}" style="min-height:46px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);padding:0 12px"></label>
      <button class="btn primary block" data-act="hbSaveW" style="margin-top:12px">Save</button><button class="btn ghost block" data-act="closeSheet">Cancel</button>`; }
  if(s.type==='logm'&&s.only){ const b=S.profile.body||{}; const k=s.only; const l=(MEAS.find(m=>m[0]===k)||[k,k])[1]; const last=series(b,k).slice(-1)[0];
    return `<h2>Log ${ESC(l.toLowerCase())}</h2><p class="small muted">${uL()==='in'?'Inches':'Centimetres'}. ${last?`Last time: ${lTo(last.v)} ${uL()}.`:'Same spot every time.'}</p>
      <input type="number" inputmode="decimal" step="0.1" data-m="${k}" value="" placeholder="${last?lTo(last.v):''}" style="font-size:28px;min-height:64px;text-align:center;width:100%" autofocus>
      <label class="stack" style="gap:6px;margin-top:10px"><span class="eyebrow">Date</span><input type="date" id="mDate" value="${new Date().toISOString().slice(0,10)}" style="min-height:46px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);padding:0 12px"></label>
      <button class="btn primary block" data-act="hbSaveM" style="margin-top:12px">Save</button><button class="btn ghost block" data-act="hbLogM" data-v="">Log everything at once</button>`; }
  if(s.type==='mppick') return mpPickSheet(s);
  if(s.type==='bodyplan'){ const p=S.profile; const r=analyzeBody(p.body||{},p); const g=s.goal; const f=s.focus||[];
    return `<h2>A plan from your body data</h2><p class="small muted">Based on ${r?`BMI ${r.bmi.toFixed(1)}${r.bf!=null?', body fat about '+r.bf.toFixed(0)+'%':''}`:'your profile'} and how your measurements changed.</p>
      <div class="card" style="background:var(--tile);box-shadow:none"><div class="spread small" style="padding:4px 0"><span>Goal</span><b>${ESC(GOALS[g].label)}</b></div><div class="spread small" style="padding:4px 0"><span>Days</span><b>${p.days} a week, ${p.minutes} min</b></div><div class="spread small" style="padding:4px 0"><span>Extra focus</span><b>${f.length?ESC(f.join(', ')):'Balanced'}</b></div></div>
      <p class="small" style="margin:10px 0">${ESC(s.why||'')}</p>
      ${p.myPlan&&p.myPlan.on?'<p class="small" style="margin:0 0 10px;color:var(--warn)">This switches you from your own plan back to the AI plan. Your own plan is kept, so you can switch back.</p>':''}
      <button class="fo-cta" data-act="hbPlanApply">Replace my plan</button><button class="btn ghost block" data-act="closeSheet" style="margin-top:8px">Cancel</button>`; }
  if(s.type==='logm'){ const b=S.profile.body||{}; const last=measLog(b).slice(-1)[0]||{};
    return `<h2>Log measurements</h2><p class="small muted">${uL()==='in'?'Inches':'Centimetres'}. Leave blank anything you didn't measure.</p>
      <div class="x-mgrid">${MEAS.map(([k,l])=>`<label><span>${l}</span><input type="number" inputmode="decimal" step="0.1" data-m="${k}" placeholder="${(v=>v===''?'':lTo(+v))(last[k]??(b[k]??''))}"></label>`).join('')}</div>
      <label class="stack" style="gap:6px;margin-top:10px"><span class="eyebrow">Date</span><input type="date" id="mDate" value="${new Date().toISOString().slice(0,10)}" style="min-height:46px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);padding:0 12px"></label>
      <button class="btn primary block" data-act="hbSaveM" style="margin-top:12px">Save measurements</button><button class="btn ghost block" data-act="closeSheet">Cancel</button>`; }
  if(s.type==='invite'){ const R=UI.refInfo; const link=R&&R.code?`https://myaifit.ca/app/?ref=${R.code}#signup`:'';
    return `<div class="x-shero" style="background-image:url('../img/hero.webp')"></div><h2>Invite friends</h2>
      <p class="muted">Train together. When a friend joins with your link and we confirm it, you get ${R?R.reward_days:7} free days.</p>
      ${!window.CLOUD?'<p class="small muted">Sign in to get your invite link.</p>':!R?'<p class="muted">Loading your link…</p>':`
      <div class="card" style="background:var(--surface-2);overflow-wrap:anywhere;font-weight:600">${ESC(link)}</div>
      <div class="row" style="gap:8px;flex-wrap:nowrap;margin-top:10px"><button class="btn primary" style="flex:1" data-act="hbShare">Share link</button><button class="btn ghost" data-act="hbCopy">Copy</button></div>
      <div class="x-3" style="margin-top:14px"><div><small>Friends joined</small><b>${R.count}</b></div><div><small>Rewards earned</small><b>${R.rewarded||0}</b></div><div><small>Per friend</small><b>${R.reward_days} days</b></div></div>`}
      <button class="btn ghost block" data-act="closeSheet" style="margin-top:10px">Close</button>`; }
  if(s.type==='reminder'){ return `<h2>Workout reminder</h2><p class="small muted">Adds a repeating event to your phone's calendar, so you get a nudge even when the app is closed.</p>
      <div class="eyebrow">Days</div><div class="chips" style="flex-wrap:wrap">${['MO','TU','WE','TH','FR','SA','SU'].map((d,i)=>`<button class="chip" data-act="hbRemDay" data-v="${d}" aria-pressed="${(UI.rem.days).includes(d)}">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</button>`).join('')}</div>
      <div class="eyebrow" style="margin-top:10px">Time</div><input type="time" id="remT" value="${UI.rem.time}" style="width:100%;min-height:46px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);padding:0 12px">
      <button class="btn primary block" data-act="hbRemSave" style="margin-top:12px">Add to my calendar</button><button class="btn ghost block" data-act="closeSheet">Cancel</button>`; }
  return null;
};

/* ---------- actions ---------- */
const ACTS = {
  hbPick:(d)=>{ UI.hb=UI.hb||{cat:'strength',area:'full',time:20,int:'med',equip:'mine'}; UI.hb[d.k]= d.k==='time'? +d.v : d.v; if(d.k==='cat'&&['mobility','cardio','hiit'].includes(d.v)) UI.hb.area='full'; UI.hb.seed=0; UI.sheet={type:'session'}; },
  hbTrk:(d)=>{ UI.trk=d.v; UI.trkM=null; window.scrollTo(0,0); },
  hbTrkR:(d)=>{ UI.trkR=+d.v; },
  hbTrkM:(d)=>{ if(d.v) UI.trk='body'; UI.trkM=d.v||null; window.scrollTo(0,0); },
  tmMode:(d)=>{ const o=UI.tm; UI.tm=tmNew(d.v); if(o&&d.v==='int'&&o.mode==='int') UI.tm=o; if(o&&o.mode==='down'&&d.v==='down') UI.tm=o; if(o) o.run=false; wake(false); tmLast=''; if(d.v==='int'&&!UI.tm.key) Object.assign(UI.tm,{key:'tabata',name:'Tabata',work:20,rest:10,rounds:8}); },
  tmGo:()=>{ const T=UI.tm; SND.unlock(); if(T.run){ T.acc=tmEl(T); T.run=false; wake(false); return; } if(tmState(T).done) T.acc=0; T.t0=Date.now(); T.run=true; tmLast=''; wake(true); },
  tmReset:()=>{ const T=UI.tm; T.run=false; T.acc=0; T.laps=[]; tmLast=''; wake(false); },
  tmLap:()=>{ const T=UI.tm; if(T.run) T.laps.unshift(tmEl(T)-(T.laps.length?T.laps.reduce((a,b)=>a+b,0):0)); },
  tmAdd:()=>{ const T=UI.tm; T.secs+=15; },
  tmSkip:()=>{ const T=UI.tm; const st=tmState(T); if(!st.done) T.acc+=st.big*1000+30; },
  tmAdj:(d)=>{ const T=UI.tm; T.secs=Math.max(5,Math.min(5940,T.secs+(+d.v))); if(!T.run) T.acc=0; },
  tmSecs:(d)=>{ const T=UI.tm; T.secs=+d.v; T.acc=0; T.run=false; wake(false); },
  tmPre:(d)=>{ const P=TPRE.find(x=>x.id===d.v); if(!P) return; Object.assign(UI.tm,{key:P.id,name:P.name,work:P.work,rest:P.rest,rounds:P.rounds,acc:0,run:false}); tmLast=''; },
  tmSound:()=>{ S.profile.sound=S.profile.sound===false?true:false; if(S.profile.sound!==false) SND.beep(880,.15); },
  holdStart:(d)=>{ const e=S.active.exercises[+d.i]; const s=e.sets[+d.j]; SND.unlock(); UI.hold={i:+d.i,j:+d.j,t0:Date.now()+3000,secs:s.reps,last:''}; S.rest=null; },
  holdStop:()=>{ UI.hold=null; },
  hbMyPlan:()=>{ UI.mp=null; UI.mpD=0; UI.mpEdit=!S.profile.myPlan; S.tab='myplan'; window.scrollTo(0,0); },
  hbFollow:()=>{ UI.mpEdit=false; UI.mp=null; S.tab='myplan'; window.scrollTo(0,0); },
  hbMyPlanEdit:()=>{ UI.mpEdit=true; UI.mp=null; UI.mpD=0; S.tab='myplan'; window.scrollTo(0,0); },
  hbAiStart:()=>{ if(!aiPro()){ UI.sheet={type:'upsell',what:'plan'}; return; } const done=S.profile.aiq&&S.profile.aiq.at; UI.genErr=''; UI.aiq={a:aiqPrefill(),step:done?AIQ_STEPS.length:0,start:done?AIQ_STEPS.length:0}; S.tab='aiq'; UI.sheet=null; window.scrollTo(0,0); },
  hbUpsell:(d)=>{ UI.sheet={type:'upsell',what:d.v||''}; },
  hbMpWeeks:(d)=>{ UI.mp.weeks=+d.v; },
  hbFollowStart:()=>{ if(S.active){ S.tab='today'; return; } const mp=S.profile.myPlan; if(mp){ mp.on=true; } S.plan=null; newPlan(); A.start(); },
  hbCheckin:(d)=>{ const mp=S.profile.myPlan; const L=mp.days.length; const r2=x=>Math.round(x*2)/2;
    mp.days.forEach(day=>day.ex.forEach(x=>{ const e=EXBY[x.id]; if(!e) return; const last=mpLastKg(x.id); if(last>x.kg) x.kg=last;
      if(d.v==='easy'){ if(x.kg) x.kg=r2(Math.max(x.kg+1,x.kg*1.05)); if(!x.kg||e.load==='time') x.reps=Math.min(e.load==='time'?120:20,x.reps+(e.load==='time'?5:1)); }
      else if(d.v==='right'){ if(x.kg) x.kg=r2(x.kg+(e.compound&&x.kg>=40?2.5:1)); else x.reps=Math.min(e.load==='time'?120:20,x.reps+(e.load==='time'?5:1)); }
      else { if(x.kg) x.kg=r2(x.kg*0.9); else x.reps=Math.max(3,x.reps-(e.load==='time'?5:1)); } }));
    mp.checked=Math.floor((mp.done||[]).length/L); (mp.checkins=mp.checkins||[]).push({wk:mp.checked,v:d.v,at:Date.now()}); S.plan=null; newPlan();
    toast(d.v==='easy'?'Next week is heavier':d.v==='hard'?'Next week is lighter':'Small step up for next week'); },
  hbPlanAgain:()=>{ const mp=S.profile.myPlan; mp.done=[]; mp.checked=0; mp.startAt=Date.now(); A.hbCheckin({v:'right'}); mp.checked=0; },
  hbMpBack:()=>{ UI.mp=null; if(UI.mpEdit&&S.profile.myPlan){ UI.mpEdit=false; } else S.tab='workouts'; window.scrollTo(0,0); },
  hbMpDay:(d)=>{ UI.mpD=+d.v; },
  hbMpAddDay:()=>{ const mp=UI.mp; if(mp.days.length>=7) return; mp.days.push({name:'Day '+(mp.days.length+1),dow:null,ex:[]}); UI.mpD=mp.days.length-1; },
  hbMpDelDay:(d)=>{ const mp=UI.mp; if(mp.days.length<2) return; mp.days.splice(+d.v,1); UI.mpD=0; },
  hbMpDow:(d)=>{ const day=UI.mp.days[UI.mpD||0]; day.dow= day.dow===+d.v?null:+d.v; },
  hbMpPick:()=>{ UI.mpq=''; UI.mpm=''; UI.sheet={type:'mppick'}; },
  hbMpPickDone:()=>{ UI.sheet=null; },
  hbMpM:(d)=>{ UI.mpm=d.v; },
  hbMpAdd:(d)=>{ const day=UI.mp.days[UI.mpD||0]; const e=EXBY[d.v]; if(!e) return; if(day.ex.length>=15) return toast('15 exercises is the most for one day'); day.ex.push({id:e.id,sets:3,reps:e.load==='time'?30:(e.compound?8:12),kg:mpLastKg(e.id),rest:e.compound?120:75}); toast(e.name+' added'); },
  hbMpMove:(d)=>{ const ex=UI.mp.days[UI.mpD||0].ex; const i=+d.v, j=i+(+d.d); if(j<0||j>=ex.length) return; [ex[i],ex[j]]=[ex[j],ex[i]]; },
  hbMpDel:(d)=>{ UI.mp.days[UI.mpD||0].ex.splice(+d.v,1); },
  hbMpDiscard:()=>{ delete S.profile.mpDraft; UI.mp=null; toast('Draft discarded'); },
  hbSavePlan:()=>{ if(S.active) return toast('Finish or discard your current workout first'); const mp=UI.mp; const days=mp.days.filter(d=>d.ex.length); if(!days.length) return toast('Add at least one exercise');
    const old=S.profile.myPlan; const fresh=!old||old.id!==mp.id; S.profile.myPlan={...mp,days,on:true,id:mp.id||('p'+Date.now()),weeks:mp.weeks??4,startAt:fresh?Date.now():(old.startAt||Date.now()),done:fresh?[]:(old.done||[]),checked:fresh?0:(old.checked||0),next:fresh?0:Math.min(mp.next||0,days.length-1)};
    delete S.profile.mpDraft; UI.mp=null; UI.mpEdit=false; S.plan=null; newPlan(); S.tab='myplan'; window.scrollTo(0,0); toast(fresh?'✓ Plan saved and started. Here is day 1.':'✓ Plan saved'); },
  hbPlanUse:(d)=>{ const mp=S.profile.myPlan; if(!mp||S.active) return; mp.on=d.v==='mine'; S.plan=null; newPlan(); UI.mp=null; toast(mp.on?'Using your own plan':'Using the automatic plan'); },
  hbPlanDel:()=>{ if(S.active) return toast('Finish or discard your current workout first'); delete S.profile.myPlan; UI.mp=null; S.plan=null; newPlan(); S.tab='workouts'; toast('Your plan was deleted'); },
  hbPlanGen:async()=>{ if(UI.genBusy) return; const p=S.profile; const pro=window.CLOUD&&CLOUD.isPro()&&CLOUD.coachOn();
    if(pro&&!p.aiq&&!UI.aiq) return A.hbAiStart();
    if(!pro){ UI.mp=Object.assign(ruleFill(),{name:UI.mp&&UI.mp.name||'My plan'}); UI.mpD=0; S.profile.mpDraft=UI.mp; save(); window.CLOUD?.afterAction?.('hbSavePlan'); toast('✓ Plan filled in and saved as a draft. Change anything, then tap Start.'); return; }
    const kit=H.aiqKit()||EQUIP_SETS[p.equip]; const ok=EX.filter(e=>hasEquip(e,kit)&&!(p.exclude||[]).includes(e.id));
    UI.genBusy=true; UI.genErr=''; render();
    try{ const tok=await CLOUD.token(); if(!tok) throw new Error('Please sign in again.');
      const r=await fetch('../api/plan.php',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tok},body:JSON.stringify({context:(p.aiq?H.aiqText()+'\n':'')+coachContext()+(p.health&&p.health.flag?'\nHealth check: answered YES to a screening question, keep it gentle.':''),days:p.days,minutes:p.minutes,exercises:ok.map(e=>`${e.id} | ${e.name} | ${e.muscles.join(',')}${e.load==='time'?' | timed':''}`).join('\n')})});
      const j=await r.json().catch(()=>({})); if(!r.ok||!j.plan) throw new Error(j.error||'The AI could not build a plan right now.');
      const P=j.plan; const n=v=>Number.isFinite(+v)?+v:0;
      const days=(P.days||[]).slice(0,7).map((d,i)=>({name:String(d.name||'Day '+(i+1)).slice(0,40),dow:null,ex:(d.ex||[]).filter(x=>EXBY[x.id]).slice(0,12).map(x=>({id:x.id,sets:Math.max(1,Math.min(8,Math.round(n(x.sets))||3)),reps:Math.max(1,Math.min(120,Math.round(n(x.reps))||10)),kg:Math.max(0,Math.min(400,Math.round(n(x.kg)*2)/2)),rest:Math.max(30,Math.min(300,Math.round(n(x.rest))||90))}))})).filter(d=>d.ex.length);
      if(!days.length) throw new Error('The AI plan came back empty. Try again.');
      const F=P.food||{}; UI.mp={id:'p'+Date.now(),weeks:(UI.mp&&UI.mp.weeks)??4,on:true,src:'ai',name:String(P.name||'My AI plan').slice(0,40),note:String(P.note||'').slice(0,700),food:F.kcal?{kcal:Math.round(n(F.kcal)),p:Math.round(n(F.p)),c:Math.round(n(F.c)),f:Math.round(n(F.f)),meals:(F.meals||[]).slice(0,6).map(m=>String(m).slice(0,160))}:null,days,next:0,at:Date.now()}; UI.mpD=0;
      if(!S.profile.myPlan&&!S.active){ A.hbSavePlan(); toast('✓ Your AI plan is saved and started. Change anything with Edit.'); }
      else { S.profile.mpDraft=UI.mp; toast('✓ Your AI plan is saved as a draft. Tap Start this plan to switch to it.'); }
      save(); window.CLOUD?.afterAction?.('hbSavePlan'); }
    catch(e){ UI.genErr=e.message; }
    UI.genBusy=false; render(); },
  hbBodyAI:async()=>{ if(UI.aiBusy) return; const b=S.profile.body=S.profile.body||{};
    const lines=[['w','Weight','kg'],...MEAS.map(([k,l])=>[k,l,'cm'])].map(([k,l,u])=>{const x=scv(series(b,k)); return x?`${l}: ${x.start}→${x.cur} ${u} (${x.ch>=0?'+':''}${x.ch.toFixed(1)}) since ${new Date(series(b,k)[0].d).toISOString().slice(0,10)}`:null}).filter(Boolean);
    if(!lines.length){ UI.aiErr='Log your weight or a measurement first.'; return; }
    UI.aiBusy=true; UI.aiErr=''; render();
    try{ const j=await askCoach('Analyse my body progress. 1) What changed in my weight and measurements and what it likely means (fat vs muscle). 2) Is it on track for my goal? 3) The 3 most useful things to focus on in training and food for the next 4 weeks. Short headings, plain words, under 150 words.\nMy measurements:\n'+lines.join('\n'));
      b.ai={t:j.answer,at:Date.now()}; save(); window.CLOUD?.afterAction?.('hbSaveM'); }
    catch(e){ UI.aiErr=e.message; }
    UI.aiBusy=false; render(); },
  hbPlanFromBody:()=>{ const p=S.profile; const b=p.body||{}; const r=analyzeBody(b,p); const goal=r?r.suggest:p.goal;
    const site={arm_l:'biceps',arm_r:'biceps',chest:'chest',shoulders:'shoulders',thigh_l:'quads',thigh_r:'quads',calf_l:'calves',calf_r:'calves'}; const gain={};
    Object.entries(site).forEach(([k,m])=>{ const x=series(b,k); if(x.length>1){ const pc=(x[x.length-1].v-x[0].v)/x[0].v; gain[m]=Math.min(gain[m]??9,pc); } });
    const focus= goal==='lean'?[]:Object.entries(gain).sort((a,c)=>a[1]-c[1]).slice(0,2).map(e=>e[0]);
    const why=(r&&r.why)||(goal==='lean'?'A lean phase: small calorie deficit with heavy lifting so you keep your muscle.':'Keep building: progressive overload on the main lifts with enough food and protein.');
    UI.sheet={type:'bodyplan',goal,focus,why:why+(focus.length?` Your ${focus.join(' and ')} measurements have grown the least, so they get extra sets.`:'')}; },
  hbPlanApply:()=>{ if(S.active) return toast('Finish or discard your current workout first'); const s=UI.sheet; const p=S.profile; p.goal=s.goal; if(s.focus.length) p.focus=s.focus; if(p.myPlan) p.myPlan.on=false; S.plan=null; newPlan(); UI.sheet=null; S.tab='workouts'; window.scrollTo(0,0); toast('New plan ready: '+GOALS[s.goal].label.toLowerCase()); },
  hbLogW:()=>{ UI.sheet={type:'logw'}; },
  hbLogM:(d)=>{ UI.sheet={type:'logm',only:(d&&d.v&&MEAS.some(m=>m[0]===d.v))?d.v:null}; },
  hbSaveW:()=>{ const v=wFrom(parseFloat(($('#wIn')||{}).value)); if(!(v>25&&v<350)) return toast('Enter your weight in '+uW()); const ds=($('#wDate')||{}).value; const when=ds?new Date(ds+'T08:00').getTime():Date.now();
    const b=S.profile.body=S.profile.body||{log:[],food:{}}; b.log=(b.log||[]).filter(l=>dayKey(l.d)!==dayKey(when)); b.log.push({d:when,w:Math.round(v*10)/10}); b.log.sort((x,y)=>x.d-y.d); UI.sheet=null; toast('Weight saved'); },
  hbDelW:(d)=>{ const b=S.profile.body; b.log=(b.log||[]).filter(l=>String(l.d)!==String(d.v)); toast('Entry removed'); },
  hbSaveM:()=>{ const e={}; document.querySelectorAll('[data-m]').forEach(i=>{ const v=lFrom(parseFloat(i.value)); if(v>5&&v<300) e[i.dataset.m]=Math.round(v*10)/10; });
    if(!Object.keys(e).length) return toast('Enter at least one measurement'); const ds=($('#mDate')||{}).value; const when=ds?new Date(ds+'T08:00').getTime():Date.now();
    const b=S.profile.body=S.profile.body||{log:[],food:{}}; b.meas=(b.meas||[]).filter(m=>dayKey(m.d)!==dayKey(when)); b.meas.push({d:when,...e}); b.meas.sort((x,y)=>x.d-y.d);
    const last=b.meas[b.meas.length-1]; for(const k of ['neck','waist','hip']) if(last[k]) b[k]=last[k]; UI.sheet=null; toast('Measurements saved'); },
  hbInvite:()=>{ UI.sheet={type:'invite'}; if(window.CLOUD&&CLOUD.referrals) CLOUD.referrals().then(r=>{ UI.refInfo=r; render(); }); },
  hbShare:()=>{ const R=UI.refInfo; if(!R) return; const url=`https://myaifit.ca/app/?ref=${R.code}#signup`; const txt='Train with me on MyAIFit: a plan with the weight and reps for every set.';
    if(navigator.share) navigator.share({title:'MyAIFit',text:txt,url}).catch(()=>{}); else navigator.clipboard?.writeText(txt+' '+url).then(()=>toast('Link copied')); },
  hbCopy:()=>{ const R=UI.refInfo; if(!R) return; navigator.clipboard?.writeText(`https://myaifit.ca/app/?ref=${R.code}#signup`).then(()=>toast('Link copied')).catch(()=>toast('Copy failed')); },
  hbAnnClose:(d)=>{ try{ localStorage.setItem('myaifit.ann', d.v||'x'); }catch(e){} },
  hbQuick:(d)=>{ UI.hb={cat:d.cat,area:d.area||'full',time:+d.time,int:'med',equip:'mine'}; UI.sheet={type:'session'}; },
  hbF:(d)=>{ UI.hb=UI.hb||{}; UI.hb[d.k]= d.k==='time'? +d.v : d.v; if(d.k==='cat'&&(d.v==='mobility'||d.v==='cardio'||d.v==='hiit')) UI.hb.area='full'; UI.hb.seed=0; },
  hbShuffle:()=>{ UI.hb.seed=(UI.hb.seed||0)+1; },
  hbStartQuick:()=>{ if(S.active) return toast('Finish or discard your current workout first'); const q=quickSession({...UI.hb}); if(!q) return; S.active=q; S.active.started=Date.now(); UI.open=null; UI.sheet=null; S.tab='today'; window.scrollTo(0,0); },
  hbPrograms:()=>{ UI.sheet={type:'programs'}; },
  hbProgram:(d)=>{ UI.sheet={type:'program',id:d.v}; },
  hbProgStart:(d)=>{ if(S.active) return toast('Finish or discard your current workout first'); const P=PROGRAMS.find(x=>x.id===d.v); const p=S.profile;
    if(Array.isArray(P.plan)&&P.plan.some(x=>(x.ex||[]).some(e=>EXBY[e.id]))){ const days=P.plan.map(x=>({name:x.name,dow:null,ex:(x.ex||[]).filter(e=>EXBY[e.id]).map(e=>({...e}))})).filter(x=>x.ex.length);
      p.myPlan={id:'pg-'+P.id+'-'+Date.now(),on:true,src:'coach',name:P.name,weeks:P.weeks||4,startAt:Date.now(),days,next:0,done:[],checked:0,note:P.blurb||''}; delete p.mpDraft; p.goal=P.goal||p.goal;
      S.plan=null; newPlan(); UI.sheet=null; UI.mp=null; UI.mpEdit=false; S.tab='myplan'; window.scrollTo(0,0); toast('✓ '+P.name+' saved and started'); return; }
    Object.assign(p,{goal:P.goal,days:P.days,split:P.split,focus:[...P.focus],program:{id:P.id,start:Date.now()}}); if(P.equip) p.equip=P.equip;
    if(S.profile.myPlan) S.profile.myPlan.on=false; S.plan=null; newPlan(); UI.sheet=null; S.tab='home'; window.scrollTo(0,0); toast(P.name+' started'); },

  hbProgEnd:()=>{ S.profile.program=null; UI.sheet=null; toast('Program ended. Your plan stays as it is.'); },
  hbArticle:(d)=>{ UI.sheet={type:'article',id:d.v}; },
  hbAdvice:()=>{ UI.sheet={type:'advice'}; },
  hbMealF:(d)=>{ UI.mealF=d.v; },
  hbRecipe:(d)=>{ UI.sheet={type:'recipe',id:d.v,sv:1,meal:d.meal||undefined}; },
  hbLogRecipe:(d)=>{ const x=RECIPES.find(r=>r.id===d.v); const s=UI.sheet||{}; const sv=s.sv||1; const meal=s.meal||x.meal; UI.sheet={type:'food',meal}; addFood({name:x.name,kcal:Math.round(x.kcal*sv),p:Math.round(x.p*sv),c:Math.round(x.c*sv),f:Math.round(x.f*sv),amt:sv===1?'':sv+' servings',rid:x.id}); UI.sheet=null; toast(x.name+' logged to '+((MEALS.find(m=>m[0]===meal)||[])[1]||'today').toLowerCase()); },
  hbCat:(d)=>{ UI.cat=d.v&&d.v!=='workouts'?d.v:null; UI.catF={time:20,area:'full'}; S.tab='workouts'; UI.sheet=null; window.scrollTo(0,0); },
  hbCatF:(d)=>{ UI.catF=UI.catF||{time:20,area:'full'}; UI.catF[d.k]= d.k==='time'? +d.v : d.v; },
  hbQuickI:(d)=>{ UI.hb={cat:d.cat,area:d.area||'full',time:+d.time,int:d.int||'med',equip:'mine'}; UI.sheet={type:'session'}; },
  hbAdvT:(d)=>{ UI.advT=d.v; },
  hbTrkTop:(d)=>{ S.tab='body'; UI.trkTop=d.v; UI.sheet=null; window.scrollTo(0,0); },
  hbPlus:()=>{ UI.sheet={type:'plus'}; },
  hbFoodOpen:(d)=>{ const h=new Date().getHours(); const meal=MEALS.some(m=>m[0]===d.v)?d.v:(h<11?'breakfast':h<15?'lunch':h<21?'dinner':'snack'); UI.fpick=null; UI.sheet={type:'food',meal,mode:'recipes'}; },
  hbQuickCal:()=>{ const h=new Date().getHours(); UI.sheet={type:'food',meal:h<11?'breakfast':h<15?'lunch':h<21?'dinner':'snack',mode:'quick'}; },
  hbFoodMode:(d)=>{ UI.sheet.mode=d.v; UI.fpick=null; },
  hbFoodMeal:(d)=>{ UI.sheet.meal=d.v; },
  hbSv:(d)=>{ const s=UI.sheet; s.sv=Math.max(0.5,Math.min(8,(s.sv||1)+(+d.v))); },
  hbRMeal:(d)=>{ UI.sheet.meal=d.v; },
  hbFav:(d)=>{ const p=S.profile; p.favs=p.favs||[]; const i=p.favs.indexOf(d.v); if(i>=0) p.favs.splice(i,1); else p.favs.push(d.v); toast(i>=0?'Removed from saved':'Saved. Find it under the heart at the top.'); },
  hbFavs:()=>{ UI.sheet={type:'favs'}; },
  hbFPick:(d)=>{ UI.fpick= UI.fpick===d.v?null:d.v; setTimeout(()=>{ const i=$('#fAmt'); if(i){ i.focus(); i.select(); } },30); },
  hbFAdd:(d)=>{ const amt=parseFloat(($('#fAmt')||{}).value); if(!(amt>0)) return toast('Enter an amount');
    let it; if(d.v[0]==='L'){ const f=FOODS[+d.v.slice(1)]; it={name:f[0],kcal:Math.round(f[1]*amt),p:Math.round(f[2]*amt),c:Math.round(f[3]*amt),f:Math.round(f[4]*amt),amt:amt===1?'':'× '+amt}; }
    else { const f=(UI.usda.items||[])[+d.v.slice(1)]; if(!f) return; const k=amt/100; it={name:f.name,kcal:Math.round(f.kcal*k),p:Math.round(f.p*k),c:Math.round(f.c*k),f:Math.round(f.f*k),amt:amt+' g',src:'usda'}; }
    addFood(it); UI.fpick=null; toast(it.name+' added'); },
  hbQuickAdd:()=>{ const n=x=>Math.max(0,Math.round(parseFloat(($(x)||{}).value)||0)); const kcal=n('#fK'); if(!kcal) return toast('Enter the calories');
    addFood({name:(($('#fName')||{}).value||'').trim().slice(0,60)||'Quick add',kcal,p:n('#fP'),c:n('#fC'),f:n('#fF')}); UI.sheet=null; toast('Added'); },
  hbLogRecipeQ:(d)=>{ const x=RECIPES.find(r=>r.id===d.v); addFood({name:x.name,kcal:x.kcal,p:x.p,c:x.c,f:x.f,rid:x.id}); toast(x.name+' logged'); },

  hbReminder:()=>{ UI.rem=UI.rem||{days:['MO','WE','FR'],time:'07:00'}; UI.sheet={type:'reminder'}; },
  hbRemDay:(d)=>{ const a=UI.rem.days; const i=a.indexOf(d.v); if(i>=0) a.splice(i,1); else a.push(d.v); UI.rem.time=($('#remT')||{}).value||UI.rem.time; },
  hbRemSave:()=>{ const t=(($('#remT')||{}).value||UI.rem.time).replace(':',''); if(!UI.rem.days.length) return toast('Pick at least one day');
    const d=new Date(); const ds=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
    const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MyAIFit//EN','BEGIN:VEVENT','UID:aifit-'+Date.now()+'@myaifit','DTSTAMP:'+ds+'T000000Z','DTSTART:'+ds+'T'+t+'00','DURATION:PT'+((S.profile||S.draft||{}).minutes||45)+'M',
      'RRULE:FREQ=WEEKLY;BYDAY='+UI.rem.days.join(','),'SUMMARY:MyAIFit workout','DESCRIPTION:Open MyAIFit and start today\'s workout.','BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:Workout in 10 minutes','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'})); a.download='ai-fitness-reminder.ics'; document.body.appendChild(a); a.click(); a.remove();
    UI.sheet=null; toast('Open the downloaded file to add it to your calendar'); },
};

const CSS = `
/* ===== MyAIFit "studio" skin: white app, grey tiles, floating nav, gradient pills ===== */
:root{--grad:linear-gradient(90deg,#ff3d2e,#ff9a3d);--tile:#f3f3f5;--shadow:0 6px 22px -8px rgba(20,20,40,.18);--font:'Poppins',system-ui,-apple-system,'Segoe UI',sans-serif}
:root:not([data-theme="dark"]){--bg:#ffffff;--surface:#ffffff;--surface-2:#f3f3f5;--line:#ececf0;--fg:#1c1c1e;--muted:#8a8a92;--accent:#ff4b1f;--accent-soft:#ffe8df}
body{font-family:var(--font);background:var(--bg)}
h1,h2,h3{font-family:var(--font);font-style:normal;text-transform:none;letter-spacing:-.01em}
h1{font-size:28px;font-weight:700} h2{font-size:21px;font-weight:700;letter-spacing:-.01em}
.num{font-family:var(--font);font-weight:600}
.btn{border-radius:999px;font-weight:600}
.btn.primary{background:var(--grad);color:#fff}
.chip{border-radius:999px;padding:8px 14px;font-weight:600;border:1px solid var(--line);background:#fff;color:var(--fg)}
.chip[aria-pressed="true"]{background:var(--fg);color:#fff;border-color:var(--fg)}
.card{border-radius:16px;border:0;box-shadow:var(--shadow)}
.wrap{max-width:560px}
header.top{display:none}
/* top bar */
.fo-top{position:sticky;top:0;z-index:12;display:grid;grid-template-columns:44px 1fr 44px;align-items:center;gap:8px;padding:10px 0 10px;margin:0 -16px 6px;padding-left:16px;padding-right:16px;background:rgba(255,255,255,.88);-webkit-backdrop-filter:saturate(1.6) blur(14px);backdrop-filter:saturate(1.6) blur(14px)}
.fo-top.dark{background:rgba(17,17,19,.88);color:#fff}
.fo-title{display:flex;align-items:center;justify-content:center;gap:8px;font:700 15px var(--font);text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}
.fo-pro{font:700 10px var(--font);letter-spacing:.06em;color:#fff;background:var(--grad);padding:4px 8px;border-radius:6px}
.fo-circ{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#fff;border:1px solid var(--line);color:var(--fg);box-shadow:0 2px 8px -4px rgba(0,0,0,.15)}
.fo-top.dark .fo-circ{background:#232326;border-color:#2f2f33;color:#fff}
.fo-av{background:#ececf0;font:700 15px var(--font);color:#55555c;border:0}
.fo-top>:last-child{justify-self:end}
/* floating nav */
nav.tabs{display:none}
.fo-nav{position:fixed;z-index:20;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom,0px));width:min(528px,calc(100% - 24px));height:66px;border-radius:33px;background:rgba(255,255,255,.96);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 10px 30px -8px rgba(20,20,40,.28),0 0 0 1px rgba(0,0,0,.04);display:grid;grid-template-columns:repeat(5,1fr);padding:6px}
.fo-nav button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-radius:27px;color:#3a3a40;font:500 11px var(--font)}
.fo-nav button svg{width:22px;height:22px}
.fo-nav button[aria-current="page"]{background:#f0f0f3;color:var(--accent);font-weight:600}
.fo-nav.dark{background:rgba(32,32,35,.96);box-shadow:0 10px 30px -8px rgba(0,0,0,.6)}
.fo-nav.dark button{color:#c9c9ce}.fo-nav.dark button[aria-current="page"]{background:#2f2f33;color:#ff7a4d}
.wrap{padding-bottom:calc(110px + env(safe-area-inset-bottom,0px))!important}
/* page + sections */
.fo-page{display:flex;flex-direction:column;gap:14px}
.x-sec{display:flex;justify-content:space-between;align-items:baseline;margin-top:14px;gap:10px}
.x-sec h2{font-size:21px;font-weight:700}
.x-see{font:500 12px var(--font);color:var(--muted);text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}
.fo-sub{font-size:12px;color:var(--muted);margin-top:2px}
.fo-eyebrow{font:600 12px var(--font);color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.fo-tag{font:600 10px var(--font);color:var(--accent);text-transform:uppercase;letter-spacing:.06em}
.fo-bar{color:#c8c8cc;margin:0 4px}
.x-row{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;margin:-6px -16px 0;padding:6px 16px 14px;scrollbar-width:none}
.x-row::-webkit-scrollbar{display:none}
.x-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.x-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.x-dots{display:inline-flex;gap:3px;vertical-align:middle}.x-dots i{width:6px;height:6px;border-radius:50%;background:#d6d6db}.x-dots i.on{background:var(--accent)}
/* stat strip */
.fo-strip{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:2px}
.fo-strip>div{display:flex;align-items:center;gap:6px;min-width:0}
.fo-strip b{display:block;font:600 13px var(--font);line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fo-strip small{display:block;font-size:11px;color:var(--muted)}
.fo-sic{flex:none;color:#55555c}.fo-sic.hot{color:var(--accent)}
.fo-resume{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:14px 16px;border-radius:16px;background:var(--fg);color:#fff;text-align:left;position:relative}
.fo-resume span{font-size:12px;opacity:.75}.fo-resume b{font-size:17px}.fo-resume em{position:absolute;right:14px;top:50%;transform:translateY(-50%);font-style:normal;font-weight:700;background:var(--grad);padding:8px 16px;border-radius:999px}
/* program feature card */
.fo-card{background:#fff;border-radius:16px;box-shadow:var(--shadow);text-align:left}
.fo-ex{padding:14px;display:flex;flex-direction:column;gap:12px}
.fo-ex h2{font-size:18px}
.fo-excov{position:relative;height:200px;border-radius:12px;background:#2b2b2b center/cover;display:flex;align-items:flex-end;justify-content:center;padding:14px;color:#fff}
.fo-excov b{position:absolute;left:16px;top:16px;right:16px;font:800 30px/1 var(--font);text-transform:uppercase;letter-spacing:-.01em;text-shadow:0 2px 14px rgba(0,0,0,.35);text-align:left}
.fo-joined{background:#fff;color:var(--fg);font:600 12px var(--font);padding:5px 12px;border-radius:999px;box-shadow:0 4px 12px -4px rgba(0,0,0,.3)}
.fo-exrow{display:flex;align-items:center;justify-content:space-between;gap:10px}
.fo-exrow b{display:block;font-size:15px}.fo-exrow small{font-size:12px;color:var(--muted)}
.fo-go{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 20px;border-radius:999px;background:var(--grad);color:#fff;font:700 13px var(--font);text-transform:uppercase;letter-spacing:.04em;font-style:normal;white-space:nowrap;border:0}
.fo-thumbs{margin-top:-4px}
.fo-th{flex:none;width:100px;height:84px;border-radius:10px;background:#333 center/cover;display:flex;align-items:flex-end;padding:7px;color:#fff;text-align:left;border:3px solid transparent;scroll-snap-align:start}
.fo-th.on{border-color:#fff;box-shadow:0 0 0 2px var(--fg)}
.fo-th b{font:600 10px/1.15 var(--font)}
/* white photo cards */
.fo-w{flex:none;width:150px;display:flex;flex-direction:column;gap:4px;text-align:left;background:#fff;border-radius:12px;box-shadow:var(--shadow);padding:0 0 12px;overflow:hidden;scroll-snap-align:start}
.fo-w.wide{width:220px}.fo-w.food{width:150px;box-shadow:none;background:none;padding:0}
.fo-wimg{position:relative;display:block;height:150px;background:#ececf0 center/cover}
.fo-w.wide .fo-wimg{height:140px}.fo-w.food .fo-wimg{height:150px;border-radius:12px}
.fo-wt{font:600 14px/1.25 var(--font);padding:6px 12px 0;color:var(--fg);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.fo-wm{font-size:11.5px;color:var(--muted);padding:0 12px;white-space:nowrap}
.fo-w.food .fo-wt,.fo-w.food .fo-wm{padding-left:2px;padding-right:2px}
.fo-heart{position:absolute;top:8px;right:8px;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.92);color:#1c1c1e;cursor:pointer}
.fo-heart.on{color:#fff;background:var(--accent)}.fo-heart.on svg{fill:currentColor}
/* shortcut grid */
.fo-short{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:6px}
.fo-short button{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:16px;min-height:96px;padding:12px;border-radius:12px;background:#fff;box-shadow:var(--shadow);text-align:left}
.fo-short span{color:#8a8a92}.fo-short b{font:500 13px var(--font)}
.fo-promo{display:flex;align-items:center;gap:12px;padding:16px;border-radius:16px;background:#1c1c1e;color:#fff;text-align:left}
.fo-promo span:nth-child(2){flex:1}.fo-promo b{display:block}.fo-promo small{font-size:12px;opacity:.75}
.fo-ai{width:44px;height:44px;border-radius:12px;background:var(--grad);display:grid;place-items:center;font:800 16px var(--font);flex:none}
.x-ann{display:flex;gap:10px;align-items:center;background:var(--fg);color:#fff;border-radius:16px;padding:14px}.x-ann>div{flex:1}.x-ann .btn{background:var(--accent);color:#fff;min-height:34px}
.x-x{background:none;border:0;color:inherit;opacity:.6;font-size:14px;padding:4px}
/* workouts */
.fo-up h2{font-size:24px}
.fo-big{display:flex;flex-direction:column;background:#fff;border-radius:16px;box-shadow:var(--shadow);overflow:hidden;text-align:left;width:100%}
.fo-bigimg{display:flex;align-items:flex-end;height:210px;padding:16px;background:#333 center/cover;color:#fff;text-align:left;width:100%}
.fo-bigimg.tall{height:300px}
.fo-bigimg b{font:700 22px/1.1 var(--font);text-shadow:0 2px 12px rgba(0,0,0,.3)}
.fo-bigline{height:3px;background:var(--grad)}
.fo-bigrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px}
.fo-bigrow small{font-size:12px;color:var(--muted)}
.fo-cov{flex:none;width:140px;height:140px;border-radius:12px;background:#333 center/cover;display:flex;align-items:flex-end;padding:10px;color:#fff;text-align:left;scroll-snap-align:start}
.fo-cov b{font:800 17px/1 var(--font);text-transform:uppercase;letter-spacing:-.01em;text-shadow:0 2px 10px rgba(0,0,0,.35)}
.fo-circles button{flex:none;display:flex;flex-direction:column;align-items:center;gap:8px;width:84px;font:500 12px var(--font);text-align:center;scroll-snap-align:start}
.fo-circles span{width:76px;height:76px;border-radius:50%;background:#ececf0 center/cover;box-shadow:0 4px 12px -6px rgba(0,0,0,.35)}
.fo-grey{position:relative;display:flex;align-items:flex-start;justify-content:space-between;min-height:62px;border-radius:12px;background:var(--tile);padding:10px 12px;overflow:hidden;text-align:left;color:var(--fg)}
.fo-grey b{font:600 13px var(--font);position:relative;z-index:1}
.fo-gimg{position:absolute;right:0;top:0;bottom:0;width:52%;background:center/cover no-repeat;-webkit-mask-image:linear-gradient(90deg,transparent,#000 35%);mask-image:linear-gradient(90deg,transparent,#000 35%)}
.fo-ring{position:absolute;right:10px;bottom:8px}
.fo-dotsb{position:absolute;left:0;right:0;bottom:10px;text-align:center}
.x-grid3 .fo-grey{min-height:68px}
.fo-tile{position:relative;display:flex;align-items:flex-end;min-height:72px;border-radius:10px;background:#333 center/cover;padding:8px 10px;color:#fff;text-align:left}
.fo-tile b{font:600 13px var(--font);text-shadow:0 1px 8px rgba(0,0,0,.4)}
.fo-browse{background:#fff;color:var(--muted);border:1px solid var(--line);flex-direction:column;align-items:center;justify-content:center;gap:4px;font:500 11px var(--font);text-transform:uppercase;letter-spacing:.04em}
.fo-browse svg{background:#f0f0f3;border-radius:50%;padding:3px;width:24px;height:24px}
.fo-chips{margin:0 -16px;padding:0 16px}
/* advice */
.fo-feat{display:flex;flex-direction:column;gap:6px;padding:16px 16px 0;overflow:hidden;position:relative}
.fo-feat b{font:700 22px/1.2 var(--font);padding-right:36px}
.fo-featimg{height:200px;margin:8px -16px 0;background:#ddd center/cover}
.fo-feat .fo-heart{top:12px;right:12px;background:#f0f0f3}
.fo-art{display:flex;flex-direction:column;gap:4px;overflow:hidden;padding-bottom:12px}
.fo-artimg{position:relative;height:120px;background:#ddd center/cover;margin-bottom:6px}
.fo-art .fo-tag,.fo-art b{padding:0 10px}.fo-art b{font:600 13px/1.3 var(--font)}
/* meals */
.fo-mini{display:flex;align-items:center;gap:12px;padding:12px 14px}
.fo-mini small{display:block;font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;font-weight:600}
.fo-mini b{font:700 16px var(--font);white-space:nowrap}.fo-mini b i{font-style:normal;color:var(--muted);font-weight:500;font-size:13px}
.fo-minibar{flex:1;height:6px;border-radius:3px;background:#ececf0;overflow:hidden}.fo-minibar i{display:block;height:100%;background:var(--grad)}
.fo-mini em{font-style:normal;font:700 12px var(--font);color:var(--accent);text-transform:uppercase}
.fo-rod{position:relative;height:330px;margin:0 -16px;background:#ddd center/cover;display:flex;align-items:flex-end;text-align:left}
.fo-rod>span{display:flex;flex-direction:column;gap:2px;width:100%;padding:60px 16px 16px;background:linear-gradient(180deg,rgba(255,255,255,0),rgba(255,255,255,.92) 45%,#fff)}
.fo-rod small{align-self:flex-start;font:600 11px var(--font);color:#fff;background:rgba(0,0,0,.35);padding:3px 8px;border-radius:5px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px}
.fo-rod b{font:700 26px/1.15 var(--font);color:var(--fg)}.fo-rod i{font-style:normal;font-size:12px;color:var(--muted)}
.fo-icons{gap:6px}
.fo-icons button{flex:none;display:flex;flex-direction:column;align-items:center;gap:6px;width:74px;font:500 11.5px var(--font);text-align:center;scroll-snap-align:start}
.fo-icons span{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent)}
.fo-plans button{height:112px;border-radius:10px;background:#f5efe8 center/cover;display:flex;align-items:flex-start;justify-content:center;padding:10px 6px;text-align:center}
.fo-plans b{font:700 13px/1.15 var(--font);text-transform:uppercase;letter-spacing:.02em}
.fo-rgrid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.fo-rgrid .fo-w{width:auto}
/* recipe sheet */
.fo-rhero{height:240px;margin:-18px -16px 14px;background:#ddd center/cover;border-radius:20px 20px 0 0;display:flex;justify-content:flex-end;padding:12px}
.fo-h2{font:700 22px/1.2 var(--font);margin:2px 0 6px}.fo-h3{font:700 16px var(--font);margin:16px 0 6px}
.fo-macros4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}
.x-pk{padding:16px;margin:0 0 14px;border-radius:20px;background:#fff;box-shadow:0 6px 24px rgba(0,0,0,.07)}
.x-3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.x-3>div{background:var(--tile);border-radius:12px;padding:10px;display:flex;flex-direction:column-reverse;gap:2px;text-align:center}.x-3 b{font:700 18px var(--font)}.x-3 small{font-size:11px;color:var(--muted)}
.fo-macros4>div{background:var(--tile);border-radius:12px;padding:10px;text-align:center}.fo-macros4 b{display:block;font:700 16px var(--font)}.fo-macros4 small{font-size:11px;color:var(--muted)}
.fo-step{display:flex;align-items:center;gap:12px;background:var(--tile);border-radius:999px;padding:4px}
.fo-step button{width:34px;height:34px;border-radius:50%;background:#fff;font-size:18px;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,.1)}.fo-step b{min-width:28px;text-align:center}
.fo-ing{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:14px}.fo-ing i{color:var(--muted);font-style:normal}
.fo-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.fo-steps li{display:flex;gap:12px;align-items:flex-start}.fo-steps span{flex:none;width:28px;height:28px;border-radius:50%;background:var(--grad);color:#fff;display:grid;place-items:center;font:700 13px var(--font)}.fo-steps p{margin:3px 0 0;font-size:14px}
.fo-cta{display:flex;align-items:center;justify-content:center;width:100%;min-height:54px;border-radius:999px;background:var(--grad);color:#fff;font:700 15px var(--font);text-transform:uppercase;letter-spacing:.04em;box-shadow:0 10px 24px -10px rgba(255,75,31,.7);border:0}
/* food logger */
.fo-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:var(--tile);border-radius:999px;padding:4px}
.fo-seg.light{grid-template-columns:repeat(3,1fr);background:var(--tile);margin-bottom:10px}
.fo-seg button{min-height:38px;border-radius:999px;font:600 13px var(--font);color:#6b6b72}
.fo-seg.light button{color:#55555c}
.fo-seg button[aria-pressed="true"]{background:#fff;color:#1c1c1e;box-shadow:0 2px 8px -3px rgba(0,0,0,.25)}
.fo-list{display:flex;flex-direction:column}
.fo-li{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line);text-align:left;width:100%;flex-wrap:wrap}
.fo-lith{width:52px;height:52px;border-radius:10px;background:#ececf0 center/cover;flex:none}
.fo-lit{flex:1;min-width:0;text-align:left}.fo-lit b{display:block;font:600 14px/1.25 var(--font)}.fo-lit small{font-size:12px;color:var(--muted)}
.fo-add{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent);flex:none;cursor:pointer}
.fo-amt{display:flex;align-items:flex-end;gap:10px;width:100%;padding:4px 0 2px}.fo-amt label{flex:1;font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:4px}
.fo-search{display:flex;gap:8px;margin-bottom:10px}.fo-search input{flex:1}
.fo-quick{display:flex;flex-direction:column;gap:12px}.fo-quick label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:var(--muted)}
.fo-bignum{font-size:30px!important;min-height:64px!important;text-align:center;font-weight:700}
.x-3col{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.fo-plus{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
.fo-plus button{display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 6px;border-radius:14px;background:var(--tile);font:600 12px var(--font)}
.fo-plus span{width:48px;height:48px;border-radius:50%;background:#fff;display:grid;place-items:center;color:var(--accent)}
.sheet{border-radius:22px 22px 0 0;max-height:90vh}
/* ===== dark tracker (Progress tab) ===== */
html:has(.fo-dark),body:has(.fo-dark){background:#111113}
.fo-dark{--surface:#1e1e21;--surface-2:#29292d;--line:#323237;--fg:#f4f4f5;--muted:#9c9ca3;--accent:#ff6a3d;--accent-soft:#3a1d12;--good:#4fd08a;--warn:#f0b04a;color:var(--fg)}
.fo-dark .card,.fo-dark .fo-card{background:var(--surface);box-shadow:none;border:0;color:var(--fg)}
.fo-dark h1,.fo-dark h2{color:var(--fg)}
.fo-dark .btn.ghost{border-color:var(--line);color:var(--fg)}
.fo-dark .seg button{color:var(--muted)}.fo-dark .seg button[aria-pressed="true"]{background:#fff;color:#111}
.fo-dark .chip{background:var(--surface);color:var(--fg);border-color:var(--line)}
.fo-week{display:grid;grid-template-columns:repeat(7,1fr) 44px;gap:2px;align-items:center}
.fo-dd{display:flex;flex-direction:column;align-items:center;gap:4px}.fo-dd small{font-size:11px;color:var(--muted);font-weight:600}.fo-dd.on small{color:var(--fg)}
.fo-flame{display:flex;flex-direction:column;align-items:center;color:var(--accent);font-size:11px}
.fo-dc{padding:16px;display:flex;flex-direction:column;gap:10px}.fo-dc small{font-size:13px;color:var(--muted)}
.fo-big1{font:700 22px var(--font)}.fo-big1 i,.fo-dc span i{font-style:normal;font-weight:500;font-size:14px;color:var(--muted)}
.fo-dc .spread>span b{font:700 18px var(--font)}
.fo-pbar{display:block;height:6px;border-radius:3px;background:var(--surface-2);overflow:hidden;margin-top:6px}.fo-pbar.big{height:8px}.fo-pbar i{display:block;height:100%;background:var(--grad);border-radius:3px}
.fo-mac{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.fo-mac b{display:block;font:700 16px var(--font)}.fo-mac b i{font-style:normal;font-weight:500;font-size:12px;color:var(--muted)}
.fo-mrow{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:14px}
.fo-mrow b{display:block;font:600 15px var(--font)}.fo-mrow small{font-size:12px;color:var(--muted)}
.fo-mic{width:40px;height:40px;border-radius:12px;background:var(--surface-2);display:grid;place-items:center;color:var(--accent);flex:none}
.fo-log{min-height:34px;padding:0 18px;border-radius:999px;background:var(--surface-2);color:var(--accent);font:700 13px var(--font)}
.fo-items{width:100%;display:flex;flex-direction:column;gap:6px;padding-top:6px;border-top:1px solid var(--line)}
.fo-items>div{display:flex;justify-content:space-between;gap:8px;font-size:13px}.fo-items i{color:var(--muted);font-style:normal}
.fo-link{color:var(--accent);font:600 13px var(--font);text-align:left}
.fo-fab{position:fixed;z-index:21;right:max(18px,calc(50% - 262px));bottom:calc(92px + env(safe-area-inset-bottom,0px));width:58px;height:58px;border-radius:50%;background:var(--grad);color:#fff;display:grid;place-items:center;box-shadow:0 10px 24px -6px rgba(255,75,31,.6)}
.fo-trk .x-tabs{display:flex;gap:18px;overflow-x:auto;border-bottom:1px solid var(--line);scrollbar-width:none;margin:0 -16px;padding:0 16px}
.x-tabs button{flex:none;padding:10px 0;font:600 14px var(--font);color:var(--muted);border-bottom:2px solid transparent}
.x-tabs button[aria-selected=true]{color:var(--fg);border-bottom-color:var(--fg)}
.fo-trk .card,.fo-trk .fo-card{background:#fff;border:0;box-shadow:0 4px 18px -6px rgba(20,20,30,.12)}
.fo-trk .fo-log{background:#fff1ec}
.sheet:has(.chat){height:min(92vh,820px);display:flex;flex-direction:column;padding-bottom:max(12px,env(safe-area-inset-bottom))}
.chat{display:flex;flex-direction:column;flex:1;min-height:0;gap:8px}.chat-hd{display:flex;align-items:center;gap:10px;padding-bottom:8px;border-bottom:1px solid var(--line)}.chat-hd b{display:block;font:700 16px var(--font)}.chat-hd small{font-size:12px;color:var(--muted)}
.chat-log{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:6px 2px}
.bub{max-width:84%;padding:10px 14px;border-radius:20px;font-size:14.5px;line-height:1.45;overflow-wrap:anywhere}.bub.me{align-self:flex-end;background:var(--grad);color:#fff;border-bottom-right-radius:6px}.bub.ai{align-self:flex-start;background:var(--tile);color:var(--fg);border-bottom-left-radius:6px}
.bub.typing{display:flex;gap:4px;padding:14px}.bub.typing i{width:7px;height:7px;border-radius:50%;background:#9a9aa2;animation:tdot 1s infinite}.bub.typing i:nth-child(2){animation-delay:.15s}.bub.typing i:nth-child(3){animation-delay:.3s}@keyframes tdot{0%,60%,100%{opacity:.3;transform:none}30%{opacity:1;transform:translateY(-3px)}}
.chat-hi{background:var(--tile);border-radius:18px;padding:14px}.chat-err{align-self:center;color:var(--bad);font-size:13px;text-align:center}
.chat-sug{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px 0}.chat-sug .chip{flex:none;font-size:13px}
.chat-in{display:flex;gap:8px;align-items:flex-end;background:var(--tile);border-radius:24px;padding:6px 6px 6px 14px}.chat-in textarea{flex:1;border:0;background:transparent;resize:none;font:15px var(--font);color:var(--fg);padding:8px 0;max-height:120px;outline:none}
.chat-send{width:40px;height:40px;border-radius:50%;background:var(--grad);color:#fff;display:grid;place-items:center;flex:none}.chat-send:disabled{opacity:.5}
.tm{display:flex;flex-direction:column;gap:14px}.tm-dial{position:relative;width:min(300px,78vw);margin:4px auto 0}.tm-ring{width:100%;height:auto;display:block}.tm-mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}.tm-mid b{font:800 60px var(--font);letter-spacing:-.02em;font-variant-numeric:tabular-nums}.tm-mid small{font:700 14px var(--font);color:var(--muted);text-transform:uppercase;letter-spacing:.08em}
.tm-ctl{display:flex;justify-content:center;align-items:center;gap:22px}.tm-ctl .btn{min-width:84px}.tm-go{width:84px;height:84px;border-radius:50%;background:var(--grad);color:#fff;display:grid;place-items:center;box-shadow:0 12px 26px -8px rgba(255,75,31,.6)}.tm-go.on{background:#1c1c1e;box-shadow:none}
.tm-set{display:flex;align-items:center;justify-content:center;gap:18px}.tm-set b{font:800 34px var(--font);min-width:110px;text-align:center}.tm-set button{width:48px;height:48px;border-radius:50%;background:var(--tile);font:700 24px var(--font)}
.tm-man{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tm-man.three{grid-template-columns:repeat(3,1fr)}.tm-man label{display:flex;flex-direction:column;gap:4px;font:600 12px var(--font);color:var(--muted)}.tm-man input{border:1px solid var(--line);border-radius:12px;padding:10px;text-align:center;font:700 18px var(--font);background:#fff;color:var(--fg);width:100%;min-width:0}
.tm-pre{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tm-pre button{background:var(--tile);border-radius:14px;padding:12px;text-align:left;display:flex;flex-direction:column;gap:2px;border:2px solid transparent}.tm-pre button[aria-pressed=true]{border-color:var(--accent);background:#fff1ec}.tm-pre b{font:700 15px var(--font)}.tm-pre small{font-size:12px;color:var(--muted)}
.tm-pill{position:fixed;z-index:22;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom,0px));background:#1c1c1e;color:#fff;border-radius:999px;padding:9px 16px;font:700 14px var(--font);box-shadow:0 8px 20px -6px rgba(0,0,0,.4);font-variant-numeric:tabular-nums}
.hold{position:fixed;inset:0;z-index:60;background:rgba(17,17,19,.94);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}.hold b{font:800 96px var(--font);font-variant-numeric:tabular-nums}.hold small{font:700 16px var(--font);letter-spacing:.1em;text-transform:uppercase;opacity:.8}
.x-pe{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border-radius:22px;padding:18px;margin:0 0 14px;color:#fff;background:linear-gradient(135deg,#1c1c1e 0%,#2a2a2e 55%,#3a2018 100%);box-shadow:0 12px 28px -12px rgba(0,0,0,.45)}
.x-pe-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}.x-pe-t small{font:700 11px var(--font);letter-spacing:.12em;color:#ff9a6d}.x-pe-t b{font:800 20px var(--font);line-height:1.2}.x-pe-t>span{font-size:13px;opacity:.8;line-height:1.4}
.x-pe-go{flex:none;background:var(--grad);border-radius:999px;padding:10px 16px;font:700 14px var(--font)}.x-pe-bar{display:block;height:6px;border-radius:9px;background:rgba(255,255,255,.18);margin-top:6px;overflow:hidden}.x-pe-bar>i{display:block;height:100%;background:var(--grad);border-radius:9px}.x-pe-bar.light{background:rgba(255,255,255,.2)}
.x-chatcta{display:flex;align-items:center;gap:12px;width:100%;background:#fff;border-radius:20px;padding:14px 16px;margin:0 0 14px;box-shadow:var(--shadow)}.x-chatcta b{display:block;font:700 16px var(--font)}.x-chatcta small{font-size:12.5px;color:var(--muted)}.x-chatfake{background:var(--tile);border-radius:999px;padding:8px 14px;font-size:13px;color:var(--muted)}
.x-fol{display:flex;flex-direction:column;gap:12px}.x-folhero{border-radius:24px;padding:20px;color:#fff;background:linear-gradient(135deg,#ff3d2e,#ff7a3d 60%,#ff9a3d)}.x-folhero small{font:700 11px var(--font);letter-spacing:.12em;opacity:.85}.x-folhero h1{color:#fff;font:800 26px var(--font);margin:4px 0 12px}
.x-folstats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.x-folstats b{display:block;font:800 18px var(--font)}.x-folstats small{font:600 11px var(--font);letter-spacing:0;opacity:.85}
.x-wk{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none}.x-wk>div{flex:none;width:112px;background:#fff;border-radius:16px;padding:12px;box-shadow:var(--shadow);display:flex;flex-direction:column;gap:4px}.x-wk span{width:28px;height:28px;border-radius:50%;background:var(--tile);display:grid;place-items:center;font:700 13px var(--font)}.x-wk b{font:700 13px var(--font)}.x-wk small{font-size:11.5px;color:var(--muted)}
.x-wk .ok span{background:#2f9e6b;color:#fff}.x-wk .now{outline:2px solid var(--accent)}.x-wk .now span{background:var(--grad);color:#fff}
.x-folx{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}.x-folx b{display:block;font:600 14px var(--font)}.x-folx small{font-size:12px;color:var(--muted)}.x-folx .x-mpimg{width:44px;height:44px}
.x-chkb{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.x-chkb button{background:var(--tile);border-radius:14px;padding:12px 8px;display:flex;flex-direction:column;gap:2px;text-align:center}.x-chkb b{font:700 14px var(--font)}.x-chkb small{font-size:11px;color:var(--muted)}.x-chk{border:2px solid var(--accent)}
.x-tc.x-mpcard{flex-direction:row;align-items:center;gap:12px;width:100%;margin:0 0 6px}.x-mpcard b{display:block;font:700 16px var(--font)}.x-mpcard small{font-size:12.5px;color:var(--muted)}.x-mpic{width:46px;height:46px;border-radius:14px;background:#fff1ec;color:var(--accent);display:grid;place-items:center;flex:none}
.x-mp{display:flex;flex-direction:column;gap:12px}.x-lab{display:flex;flex-direction:column;gap:6px;font:600 12px var(--font);color:var(--muted)}.x-lab input,.x-dname{font:700 17px var(--font);color:var(--fg);border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:#fff;width:100%;min-width:0}
.x-dtabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.x-dtabs button{flex:none;padding:9px 16px;border-radius:999px;background:var(--tile);font:600 13px var(--font);color:#55555c}.x-dtabs button[aria-pressed=true]{background:#1c1c1e;color:#fff}
.x-mpx{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line)}.x-mpx b{display:block;font:600 14.5px var(--font)}.x-mpx small{font-size:12px;color:var(--muted)}.x-mpimg{width:52px;height:52px;border-radius:12px;background:var(--tile) center/cover;flex:none}
.x-mpin{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:6px}.x-mpin label{display:flex;flex-direction:column;font:600 10.5px var(--font);color:var(--muted);gap:2px}.x-mpin input{width:100%;min-width:0;border:1px solid var(--line);border-radius:10px;padding:7px 4px;text-align:center;font:600 14px var(--font);background:#fff;color:var(--fg)}
.x-mpbtn{display:flex;flex-direction:column;gap:4px}.x-mpbtn button{width:30px;height:28px;border-radius:8px;background:var(--tile);font-size:13px;color:#55555c}.x-mpbtn button:disabled{opacity:.35}
.x-mcb{display:flex;gap:12px;align-items:stretch}.x-mcs{display:flex;flex-direction:column;gap:10px;min-width:118px}.x-mcs small{display:block;font-size:12px;color:var(--muted)}.x-mcs b{font:700 17px var(--font)}
.x-mcc{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:6px;min-width:0}.x-mcc small{font-size:12px;color:var(--muted);text-align:center}.x-mci{color:var(--accent);opacity:.8}
.x-pill{font:700 11px var(--font);color:#fff;background:var(--grad);border-radius:999px;padding:3px 9px}.x-aitxt{white-space:pre-wrap;font-size:14px;line-height:1.55}
.x-tc{display:flex;flex-direction:column;gap:12px;padding:18px;overflow:hidden}
.x-tc h2{font-size:18px}
.x-3col small{display:block;font-size:12px;color:var(--muted)}.x-3col b{font:700 17px var(--font)}
.fo-wgt{display:flex;flex-direction:column;gap:8px}.fo-wsp svg{width:100%;height:36px}
.fo-empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;color:var(--muted);font-size:13px;padding:6px 0}
.x-band{display:flex;justify-content:space-between;align-items:center;margin:4px -18px -18px;padding:16px 18px;background:linear-gradient(90deg,#ff3d2e,#ff7a3d);color:#fff;font:600 14px var(--font);text-align:left}
.x-bars{position:relative;display:grid;grid-template-columns:repeat(7,1fr);gap:8px;height:120px;align-items:end}
.x-bars>div{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px}
.x-bars>div span{width:100%;max-width:14px;border-radius:7px;background:var(--accent);min-height:4px}.x-bars>div span.over{background:var(--warn)}
.x-bars small{font-size:11px;color:var(--muted)}
.x-bars i{position:absolute;left:0;right:0;border-top:2px dashed var(--muted);opacity:.5}
.x-mrow{display:flex;align-items:center;gap:10px;width:100%;padding:12px 0;border-bottom:1px solid var(--line);color:var(--fg)}
.x-mgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.x-mgrid label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--muted)}
.x-shero{height:220px;border-radius:16px;background:#222 center/cover;margin:-4px 0 14px;display:flex;align-items:flex-end;padding:16px;color:#fff}
.x-shero.tall{height:300px}.x-shero h2{color:#fff;font:800 28px/1.05 var(--font);text-transform:uppercase;margin:2px 0}
.x-ex{display:flex;align-items:center;gap:12px;padding:6px;border-radius:14px;background:var(--surface-2)}
.x-eimg{width:58px;height:58px;border-radius:12px;background:#ddd center/cover;flex:none}
.x-card{position:relative;flex:none;width:auto;height:118px;border-radius:12px;overflow:hidden;padding:0;text-align:left;color:#fff;background:#1b1b1b}
.x-ph{position:absolute;inset:0;background:#2a2a2a center/cover no-repeat}
.x-ov{position:absolute;inset:auto 0 0 0;padding:10px;display:flex;flex-direction:column;gap:2px;background:linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.75))}
.x-ov b{font:700 14px/1.15 var(--font)}.x-ov small{font-size:11px;opacity:.9}
.x-card.full{width:auto;height:180px}.x-card.big{height:220px}.x-card.tall{height:200px}
.hb-dot{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;color:var(--muted);font-weight:600}
.hb-dot i{width:30px;height:30px;border-radius:50%;border:2px solid var(--line);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:14px;color:#fff}
.hb-dot.on i{background:var(--good);border-color:var(--good)}.hb-dot.today i{border-style:dashed;border-color:var(--accent)}
@media (min-width:900px){.x-row,.fo-chips{margin:0;padding-left:0;padding-right:0}.fo-trk .x-tabs{margin:0;padding:0}.fo-rod{margin:0;border-radius:16px;overflow:hidden}}
/* ===== onboarding ===== */
.ob{min-height:100vh;min-height:100dvh;background:#141416;display:flex;flex-direction:column}
.ob-top{display:grid;grid-template-columns:44px 1fr 64px;align-items:center;padding:calc(12px + env(safe-area-inset-top,0px)) 16px 22px;color:#fff;max-width:560px;width:100%;margin:0 auto}
.ob-top .t{text-align:center;font:600 15px var(--font)}
.ob-back{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.14);display:grid;place-items:center;color:#fff}
.ob-skip{justify-self:end;background:rgba(255,255,255,.14);color:#fff;border-radius:999px;padding:8px 14px;font:600 13px var(--font)}
.ob-prog{height:3px;background:rgba(255,255,255,.12);margin:0 16px 0;border-radius:2px;max-width:528px;width:calc(100% - 32px);align-self:center;overflow:hidden}.ob-prog i{display:block;height:100%;background:var(--grad)}
.ob-sheet{flex:1;background:#fff;border-radius:22px 22px 0 0;margin-top:14px;padding:28px 20px calc(120px + env(safe-area-inset-bottom,0px));width:100%;max-width:560px;align-self:center;position:relative}
.ob-h{font:700 24px/1.25 var(--font);text-align:center;margin:0 0 8px;color:var(--fg)}
.ob-p{text-align:center;color:var(--muted);font-size:14px;margin:0 auto 22px;max-width:380px}
.ob-opts{display:flex;flex-direction:column;gap:12px}
.ob-opt{min-height:54px;border-radius:999px;border:1.5px solid #e2e2e6;background:#fff;font:500 16px var(--font);color:var(--fg);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px 18px;text-align:center;box-shadow:0 2px 8px -6px rgba(0,0,0,.2)}
.ob-opt small{font-size:12px;color:var(--muted);font-weight:400}
.ob-opt[aria-checked="true"],.ob-opt[aria-pressed="true"]{border-color:var(--accent);color:var(--accent);background:#fff8f5}
.ob-opt.tall{border-radius:28px;min-height:72px}
.ob-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ob-grid .ob-opt{min-height:46px;font-size:15px}
.ob-cta{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom,0px));width:min(520px,calc(100% - 40px));z-index:5}
.ob-seg{display:grid;grid-template-columns:repeat(2,1fr);gap:4px;background:var(--tile);border-radius:999px;padding:4px;margin-bottom:18px}
.ob-seg button{min-height:40px;border-radius:999px;font:600 14px var(--font);color:#55555c}.ob-seg button[aria-pressed="true"]{background:var(--grad);color:#fff}
.ob-field{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-bottom:1px solid var(--line);font:500 16px var(--font)}
.ob-field input{width:120px;text-align:right;border:0;background:var(--tile);border-radius:10px;min-height:44px;font:600 18px var(--font)}
.ob-field span{color:var(--muted);font-size:14px}
.ob-chart{width:100%;height:auto;margin:10px 0 18px}
.ob-check{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:14px;box-shadow:var(--shadow);margin-bottom:12px;font-size:14px;background:#fff}
.ob-check i{flex:none;width:22px;height:22px;border-radius:50%;border:2.5px solid #eee;border-top-color:var(--accent);animation:obspin .8s linear infinite}
.ob-check.done i{animation:none;border:0;background:var(--grad);position:relative}.ob-check.done i::after{content:"";position:absolute;left:7px;top:4px;width:5px;height:10px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}
@keyframes obspin{to{transform:rotate(360deg)}}
.ob-covs{display:flex;gap:10px;overflow:hidden;margin:26px -20px 0;padding:0 20px}
.ob-covs .fo-cov{width:130px;height:130px;animation:obslide 9s linear infinite alternate}
@keyframes obslide{to{transform:translateX(-260px)}}
.ob-prog-card{width:220px;height:220px;margin:0 auto 18px;border-radius:16px;background:#333 center/cover;display:flex;align-items:flex-end;padding:16px;color:#fff;box-shadow:0 20px 40px -18px rgba(0,0,0,.5)}
.ob-prog-card b{font:800 26px/1 var(--font);text-transform:uppercase;text-shadow:0 2px 14px rgba(0,0,0,.4)}
.ob-time{display:flex;justify-content:center;align-items:center;gap:8px;margin:28px 0}
.ob-time input{font:700 40px var(--font);border:0;background:var(--tile);border-radius:16px;padding:10px 18px;text-align:center;color:var(--fg)}
.ob-hl{color:var(--accent);text-decoration:underline;text-decoration-style:dotted}
.ob-welcome{position:relative;min-height:100vh;min-height:100dvh;background:#111 center/cover;color:#fff;display:flex;flex-direction:column;justify-content:flex-end;padding:24px 20px calc(28px + env(safe-area-inset-bottom,0px))}
.ob-welcome::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.15) 0,rgba(0,0,0,0) 30%,rgba(0,0,0,.85) 75%)}
.ob-welcome>*{position:relative;max-width:520px;width:100%;margin-left:auto;margin-right:auto}
.ob-welcome h1{font:800 44px/1 var(--font);text-transform:uppercase;letter-spacing:-.02em;color:#fff;margin:12px 0}
.ob-welcome .brand{position:absolute;top:calc(18px + env(safe-area-inset-top,0px));left:20px;right:20px;color:#fff}
.ob-ghost{display:block;width:100%;min-height:50px;margin-top:10px;border-radius:999px;border:1.5px solid rgba(255,255,255,.5);color:#fff;font:600 15px var(--font)}
.ob-consent{display:flex;gap:12px;align-items:flex-start;padding:14px;border-radius:14px;background:var(--tile);font-size:14px;line-height:1.4;margin-bottom:10px;text-align:left}
.ob-consent input{width:22px;height:22px;flex:none;margin-top:1px;accent-color:var(--accent)}
.ob-warn{padding:12px 14px;border-radius:12px;background:#fff4e5;color:#7a4b00;font-size:13px;margin:6px 0 10px}
.x-pe-photo{background-size:cover;background-position:center right;min-height:150px}
.x-tools{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:-4px 0 0}
.x-tools button{display:flex;flex-direction:column;align-items:center;gap:7px;padding:12px 4px 10px;border-radius:16px;background:var(--tile);font:600 12.5px var(--font);color:var(--fg);text-align:center}
.x-tools span{width:44px;height:44px;border-radius:50%;background:#fff;color:var(--accent);display:grid;place-items:center;box-shadow:0 4px 12px -6px rgba(0,0,0,.25)}
.x-up{position:relative;display:flex;flex-direction:column}.x-upx{position:absolute;right:0;top:0}
.x-upai{align-self:center;width:54px;height:54px;font-size:18px;margin:6px 0 10px}
.x-upl{list-style:none;padding:0;margin:0 0 16px;display:flex;flex-direction:column;gap:12px}.x-upl li{display:flex;gap:12px;align-items:flex-start}.x-upl li>span{flex:none;width:26px;height:26px;border-radius:50%;background:var(--grad);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px}.x-upl b{display:block;font-size:15px}.x-upl small{color:var(--muted);font-size:13px}
.x-aiq{gap:12px}.x-aiqbar{height:6px;border-radius:3px;background:var(--tile);overflow:hidden}.x-aiqbar i{display:block;height:100%;background:var(--grad);border-radius:3px;transition:width .3s}
.x-aiqh{font:700 25px/1.2 var(--font);margin:0}.x-aiqf{display:flex;flex-direction:column;gap:10px;margin-top:6px}
.x-q{display:flex;flex-direction:column;gap:8px}.x-q2{display:grid;grid-template-columns:1fr 1fr}.x-q5{display:grid;grid-template-columns:repeat(5,1fr)}
.x-qo{padding:15px 16px;border-radius:14px;background:var(--tile);font:600 15.5px var(--font);color:var(--fg);text-align:left;border:2px solid transparent}.x-q5 .x-qo,.x-q2 .x-qo{text-align:center;padding:14px 6px}
.x-qo small{display:block;font-weight:400;font-size:12.5px;color:var(--muted);margin-top:2px}.x-qo[aria-pressed="true"]{border-color:var(--accent);background:#fff1ec}
.x-ql{display:flex;flex-direction:column;gap:6px;font-size:13.5px;font-weight:600;margin-top:6px}.x-ql input{padding:13px 14px;border-radius:12px;border:1.5px solid #e4e4ea;font-size:16px;background:#fff}
.x-aiqf .chips{flex-wrap:wrap;overflow:visible;margin:0;padding:0}
.x-aiqnav{display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:10px}
.x-aiqsum{padding:4px 0;display:flex;flex-direction:column}.x-aiqsum button{display:grid;grid-template-columns:1fr auto;align-items:center;text-align:left;padding:12px 16px;border-top:1px solid #f0f0f3;gap:2px 10px}.x-aiqsum button:first-child{border-top:0}.x-aiqsum small{grid-column:1;font-size:12px;color:var(--muted)}.x-aiqsum b{grid-column:1;font-size:14.5px;font-weight:600}.x-aiqsum svg{grid-column:2;grid-row:1/3;color:var(--muted)}.x-aiqsum .miss b{color:var(--accent)}
@media (min-width:900px){.wrap{max-width:1040px!important}.x-grid2{grid-template-columns:repeat(4,1fr)}.fo-bigimg{height:280px}.x-pe-photo{min-height:190px;padding:28px}.x-tools{gap:14px}.x-tools button{flex-direction:row;justify-content:center;padding:14px;font-size:14px}.fo-w.wide{width:230px}.fo-w.wide .fo-wimg{height:170px}.fo-cov{width:180px;height:180px}.x-aiq{max-width:620px;margin:0 auto;width:100%}}
.pl{gap:14px}.pl-top{display:flex;align-items:center;gap:12px}.pl-top>div{flex:1;min-width:0}.pl-prog{height:6px;border-radius:3px;background:var(--tile);overflow:hidden;margin-top:6px}.pl-prog i{display:block;height:100%;background:var(--grad);transition:width .4s}
.pl-ex{display:flex;gap:12px;align-items:center}.pl-ex h2{font:700 21px/1.2 var(--font);margin:2px 0}.pl-ex>div{flex:1;min-width:0}.pl-img{flex:none;width:72px;height:72px;border-radius:16px;background:#ececf0 center/cover}
.pl-ring{position:relative;width:min(68vw,270px);aspect-ratio:1;margin:4px auto}.pl-ring svg{width:100%;height:100%;transform:rotate(-90deg)}.pl-bg{fill:none;stroke:var(--tile);stroke-width:14}.pl-fg{fill:none;stroke:url(#plGrad);stroke:var(--accent);stroke-width:14;stroke-linecap:round;transition:stroke-dashoffset .25s linear}
.pl-ring.pl-ph-rest .pl-fg{stroke:#2f9e6a}.pl-ring.pl-ph-ready .pl-fg{stroke:#f2a93b}
.pl-in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}.pl-in small{font:700 13px var(--font);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}.pl-in b{font:800 clamp(52px,16vw,76px)/1 var(--font);font-variant-numeric:tabular-nums;margin:4px 0}.pl-in span{font-size:13px;color:var(--muted);max-width:70%}
.pl-log{display:flex;gap:10px;justify-content:center}.pl-step{flex:1;max-width:220px;display:flex;align-items:center;justify-content:space-between;background:var(--tile);border-radius:16px;padding:6px}.pl-step button{width:44px;height:44px;border-radius:12px;background:#fff;font-size:22px;font-weight:600}.pl-step>div{text-align:center}.pl-step b{display:block;font:700 20px var(--font)}.pl-step small{font-size:11.5px;color:var(--muted)}
.pl-ctl{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}.pl-ctl button{display:flex;align-items:center;justify-content:center;gap:6px;min-height:50px;border-radius:14px;border:2px solid #e1e1e8;background:#fff;font:700 14px var(--font);color:var(--fg)}.pl-ctl button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.pl-ok{margin:0;min-height:62px;font-size:16px}.pl-end{display:block;margin:6px auto 0;font-size:13px;color:var(--muted);text-decoration:underline;padding:8px}
.pl-next{display:flex;gap:12px;align-items:center;background:var(--tile);border-radius:16px;padding:10px}.pl-next>span{flex:none;width:52px;height:52px;border-radius:12px;background:#ddd center/cover}.pl-next small{font-size:11.5px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;font-weight:700}.pl-next b{display:block;font-size:15px}
.pl-done{text-align:center;padding:30px 0 10px}.pl-tro{font-size:64px}
@media (min-width:900px){.pl{max-width:620px;margin:0 auto;width:100%}}
.x-cbar{height:10px;border-radius:5px;background:var(--tile);overflow:hidden;margin:10px 0 6px}.x-cbar i{display:block;height:100%;background:linear-gradient(90deg,#2f9e6b,#7bd389);border-radius:5px}
.x-cacts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.x-cacts button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 4px;border-radius:16px;background:var(--tile);font:600 13px var(--font);color:var(--fg)}.x-cacts span{width:44px;height:44px;border-radius:50%;background:#fff;color:var(--accent);display:grid;place-items:center}
.x-cgc{display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;text-align:left;min-height:150px;border-radius:16px;padding:12px;color:#fff;background:#333 center/cover}.x-cgc small{font:700 10.5px var(--font);letter-spacing:.1em;text-transform:uppercase;opacity:.85}.x-cgc b{font:700 16px/1.2 var(--font)}.x-cgc span{font-size:12px;opacity:.9}
.x-crow{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}.x-crow:last-child{border-bottom:0}.x-crow>div{flex:1;min-width:0}.x-crow b{display:block;font-size:14.5px}.x-crow small{color:var(--muted);font-size:12.5px}.x-cic{flex:none;width:38px;height:38px;border-radius:12px;background:#fff1ec;color:var(--accent);display:grid;place-items:center}.x-cdel{color:var(--muted);padding:6px}
.x-q3{display:grid;grid-template-columns:repeat(3,1fr)}.x-q3 .x-qo{text-align:center;padding:12px 4px}
@media (min-width:900px){.x-cacts{grid-template-columns:repeat(9,1fr)}.x-cg{grid-template-columns:repeat(5,1fr)}}
.x-draft{display:flex;align-items:center;gap:10px;background:#eaf7ef;color:#1d6b45;border-radius:14px;padding:10px 12px;font-size:13px;font-weight:600}.x-draft span{flex:1}
`;

H.init = function(){
  for(const e of EXTRA) if(!EXBY[e.id]){ EX.push(e); EXBY[e.id]=e; }
  Object.assign(A, ACTS, AIQ_ACTS, CARDIO_ACTS);
  const st=document.createElement('style'); st.textContent=CSS; document.head.appendChild(st);
  if(S.tab==='today' && !S.active) S.tab='home';
};
})();
