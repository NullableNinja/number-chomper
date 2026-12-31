import {ROWS,COLS,SIZE,MODES,DIFFICULTIES,newGame,advance,movePlayer,chomp,collides,enemyTick,enemyInterval,loseLife,serialise,deserialise} from './engine.mjs';
const $=id=>document.getElementById(id), el={board:$('board'),tiles:$('tiles'),actors:$('actors'),fx:$('fx'),lives:$('lives'),score:$('score'),level:$('level'),remaining:$('remaining'),streak:$('streak'),challenge:$('challengeText'),arcade:$('arcadeLabel'),status:$('status'),chomp:$('chomp'),chompValue:$('chompValue'),pause:$('pause'),best:$('best'),overlay:$('overlay'),dialog:$('dialogContent')};
const KEY='folded-figures-v1-run', PREF='folded-figures-v1-prefs', BEST='folded-figures-v1-best';
const get=(key,fallback)=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}};
const set=(key,value)=>{try{localStorage.setItem(key,String(value))}catch{}};
const safePrefs=()=>{try{let p=JSON.parse(get(PREF,'{}'));return {mode:MODES[p.mode]?p.mode:'mixed',difficulty:DIFFICULTIES[p.difficulty]?p.difficulty:'normal',sound:p.sound!==false,vibrate:p.vibrate===true}}catch{return {mode:'mixed',difficulty:'normal',sound:true,vibrate:false}}};
let prefs=safePrefs(), best=Math.max(0,Number(get(BEST,'0'))||0), saved=deserialise(get(KEY,'null')), s=saved||newGame(prefs.mode,prefs.difficulty), paused=true, enemyTimer=0, graceUntil=0, feedbackTimer=0, artReady=false, audioCtx=null,lastAction=0;
let tiles=[],actorRefs=new Map(),pointer=null;
const imagePreload=new Image();imagePreload.onload=()=>{artReady=true;for(const a of document.querySelectorAll('.sprite'))a.dataset.art='true'};imagePreload.src='./figures.png';
for(let i=0;i<SIZE;i++){let tile=document.createElement('div');tile.className='tile';tile.setAttribute('role','presentation');tile.dataset.index=i;let n=document.createElement('span');n.className='num';tile.appendChild(n);el.tiles.appendChild(tile);tiles.push(tile)}
function makeActor(key,kind){
  const node=document.getElementById('actor-template').content.firstElementChild.cloneNode(true);
  node.classList.add(kind==='player'?'player':'enemy',kind);
  const sprite=node.firstElementChild;sprite.dataset.art=String(artReady);
  el.actors.append(node);actorRefs.set(key,node);return node
}
function placeActor(node,pos,dir){node.style.transform='translate('+(pos%COLS*100)+'%,'+(Math.floor(pos/COLS)*100)+'%)';node.firstElementChild.style.setProperty('--dir',dir)}
function render(){
  const enemyAt=new Set(s.enemies.map(e=>e.pos));
  for(let i=0;i<SIZE;i++){
    const tile=tiles[i], value=s.cells[i],player=s.player===i,enemy=enemyAt.has(i);
    tile.firstChild.textContent=value??'';tile.classList.toggle('empty',value===null);tile.classList.toggle('selected',player);tile.classList.toggle('enemy',enemy);tile.classList.toggle('occupied',player||enemy);
  }
  const player=actorRefs.get('player')||makeActor('player','player');placeActor(player,s.player,s.facing);player.classList.toggle('invincible',performance.now()<graceUntil&&!paused);
  const active=new Set(['player']);
  for(const enemy of s.enemies){const id='e'+enemy.id;active.add(id);const node=actorRefs.get(id)||makeActor(id,enemy.kind);placeActor(node,enemy.pos,enemy.dir)}
  for(const [key,node] of actorRefs){if(!active.has(key)){node.remove();actorRefs.delete(key)}}
  el.lives.replaceChildren(...Array.from({length:3},(_,i)=>{let h=document.createElement('span');h.className='heart'+(i>=s.lives?' lost':'');h.textContent='♥';h.setAttribute('aria-hidden','true');return h}));el.lives.setAttribute('aria-label',s.lives+' lives remaining');
  el.level.textContent=s.level;el.score.textContent=s.score.toLocaleString();el.challenge.textContent=s.drill.label;el.remaining.textContent=s.remaining+' left';el.streak.textContent=s.streak>1?'×'+s.streak+' streak':'';el.arcade.textContent=DIFFICULTIES[s.difficulty].label.toUpperCase();
  const v=s.cells[s.player];el.chompValue.textContent=v===null?'Move to a number':'Eat '+v;el.chomp.setAttribute('aria-label',v===null?'Chomp: no number here':'Chomp '+v);
  best=Math.max(best,s.score);el.best.textContent=best.toLocaleString();set(BEST,best);
  el.board.setAttribute('aria-label',s.drill.label+'. '+s.remaining+' targets left. Current square '+(v===null?'empty':v)+'. Swipe to move, tap current tile to chomp.');
}
function save(){set(KEY,serialise(s));set(PREF,JSON.stringify(prefs))}
function feedback(text,tone='',ms=1800){clearTimeout(feedbackTimer);el.status.textContent=text;el.status.className='status'+(tone?' '+tone:'');if(ms>0)feedbackTimer=setTimeout(()=>{el.status.textContent=s.phase==='play'?(performance.now()<graceUntil&&s.difficulty!=='chill'?'Get moving — paper pests incoming!':'Find every matching number. Avoid the pests.'):'';el.status.className='status'},ms)}
function sound(kind){if(!prefs.sound)return;try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});const notes={move:[170],chomp:[420,570],bad:[170,90],clear:[440,660,880],hit:[130,95]}[kind]||[250];let t=audioCtx.currentTime;notes.forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=kind==='bad'||kind==='hit'?'triangle':'sine';o.frequency.setValueAtTime(f,t+i*.07);o.frequency.exponentialRampToValueAtTime(f*.82,t+i*.07+.05);g.gain.setValueAtTime(.0001,t+i*.07);g.gain.exponentialRampToValueAtTime(kind==='move'?.025:.08,t+i*.07+.006);g.gain.exponentialRampToValueAtTime(.0001,t+i*.07+.105);o.connect(g);g.connect(audioCtx.destination);o.start(t+i*.07);o.stop(t+i*.07+.12)})}catch{}}
function vibrate(ms){if(prefs.vibrate&&navigator.vibrate)navigator.vibrate(ms)}
function popup(pos,text,bad=false){const p=document.createElement('div');p.className='popup'+(bad?' bad':'');p.textContent=text;p.style.left=((pos%COLS+.5)*20)+'%';p.style.top=((Math.floor(pos/COLS)+.25)/ROWS*100)+'%';el.fx.append(p);setTimeout(()=>p.remove(),900)}
function burst(pos,count=9){
  const colors=['#ffda6b','#fceec7','#f06d83','#49a6d6','#5ab498'];for(let i=0;i<count;i++){const p=document.createElement('div');p.className='confetti';p.style.left=((pos%COLS+.5)*20)+'%';p.style.top=((Math.floor(pos/COLS)+.5)/ROWS*100)+'%';p.style.background=colors[i%colors.length];let a=i/count*Math.PI*2,r=20+Math.random()*48;p.style.setProperty('--dx',Math.cos(a)*r+'px');p.style.setProperty('--dy',Math.sin(a)*r+'px');p.style.setProperty('--rot',Math.random()*540-270+'deg');el.fx.append(p);setTimeout(()=>p.remove(),1000)}
}
function anim(node,klass,ms=320){if(!node)return;node.classList.remove(klass);void node.offsetWidth;node.classList.add(klass);setTimeout(()=>node.classList.remove(klass),ms)}
function stopTimer(){clearTimeout(enemyTimer);enemyTimer=0}
function startTimer(){stopTimer();if(paused||s.phase!=='play'||s.difficulty==='chill')return;let wait=Math.max(enemyInterval(s),graceUntil-performance.now());enemyTimer=setTimeout(()=>{if(paused||s.phase!=='play')return;const hit=enemyTick(s);if(hit&&performance.now()>=graceUntil){hitEnemy()}else{render();save();startTimer()}},wait)}
function hitEnemy(){const old=s.player;loseLife(s,'enemy');graceUntil=performance.now()+2500;popup(old,'−1 LIFE',true);feedback('Paper pest! Outmaneuver the stapler.','warning',2500);sound('hit');vibrate([40,35,40]);anim(actorRefs.get('player'),'hit');render();save();if(s.phase==='over')showGameOver();else startTimer()}
function canAct(){return !paused&&s.phase==='play'&&performance.now()-lastAction>65}
function move(dx,dy){if(!canAct())return;lastAction=performance.now();const moved=movePlayer(s,dx,dy);if(moved){sound('move');if(collides(s)&&performance.now()>=graceUntil){hitEnemy();return}render();save()}else render()}
function eat(){if(!canAct())return;lastAction=performance.now();const pos=s.player,result=chomp(s);anim(actorRefs.get('player'),'chomp',250);
  if(result.type==='empty'){feedback('Nothing to chomp here. Swipe to another tile.','',1800);return}
  if(result.type==='wrong'){sound('bad');vibrate([50,40,50]);popup(pos,'−1 LIFE',true);anim(tiles[pos],'bad',400);feedback(result.hint,'warning',4000);render();save();if(s.phase==='over')showGameOver();return}
  if(result.type==='correct'){sound('chomp');vibrate(15);burst(pos);popup(pos,'+'+result.points);anim(tiles[pos],'crunch',350);feedback(s.streak>0&&s.streak%5===0?'Streak bonus! '+s.streak+' correct in a row.':'Chomp! '+result.value+' was correct.','good',1400);render();save();if(result.cleared){stopTimer();sound('clear');setTimeout(()=>showClear(),450)}}
}
function showDialog(html){paused=true;stopTimer();el.dialog.innerHTML=html;el.overlay.classList.add('open');el.overlay.setAttribute('aria-hidden','false');el.pause.disabled=true;el.chomp.disabled=true;const first=el.dialog.querySelector('button,select');if(first)first.focus({preventScroll:true})}
function closeDialog(){el.overlay.classList.remove('open');el.overlay.setAttribute('aria-hidden','true');el.pause.disabled=false;el.chomp.disabled=false;paused=false;graceUntil=performance.now()+2500;render();startTimer();save()}
function optionList(map,chosen){return Object.entries(map).map(([id,name])=>'<option value="'+id+'" '+(id===chosen?'selected':'')+'>'+(typeof name==='string'?name:name.label)+'</option>').join('')}
function controlsOptions(){
  return '<div class="options"><label for="course">Math drill</label><select id="course">'+optionList(MODES,prefs.mode)+'</select><label for="difficulty">Difficulty</label><select id="difficulty">'+optionList(DIFFICULTIES,prefs.difficulty)+'</select></div><div class="settings-line"><label for="sound">Sound effects</label><input id="sound" type="checkbox" '+(prefs.sound?'checked':'')+'></div><div class="settings-line"><label for="vibrate">Haptic feedback</label><input id="vibrate" type="checkbox" '+(prefs.vibrate?'checked':'')+'></div>'
}
function readOptions(){let course=$('course'),difficulty=$('difficulty');if(course)prefs.mode=course.value;if(difficulty)prefs.difficulty=difficulty.value;let sound=$('sound'),v=$('vibrate');if(sound)prefs.sound=sound.checked;if(v)prefs.vibrate=v.checked;set(PREF,JSON.stringify(prefs))}
function startNew(){readOptions();s=newGame(prefs.mode,prefs.difficulty);graceUntil=0;for(const node of actorRefs.values())node.remove();actorRefs.clear();render();closeDialog();feedback(s.difficulty==='chill'?'Practice mode: take your time!':'Ready? Get chomping!','good',2000);sound('chomp')}
function bind(id,fn){const node=$(id);if(node)node.addEventListener('click',fn)}
function showHome(continueRun){
  showDialog('<div class="hero player"><div class="sprite" data-art="'+artReady+'"><div class="css-art"></div></div></div><h1 id="dialogTitle">Folded Figures</h1><p>Chomp the right numbers. Dodge the roaming paper pests. Clear the board!</p>'+controlsOptions()+'<div class="dialog-buttons">'+(continueRun?'<button class="primary" id="continue">Resume stage '+s.level+'</button><button class="secondary" id="start">New game</button>':'<button class="primary" id="start">PLAY!</button>')+'</div><p class="tiny">Swipe on the grid to move. Tap the Chomp button to eat. Keyboard: arrows or WASD, Space to chomp.</p>');
  bind('start',startNew);bind('continue',()=>{readOptions();closeDialog();feedback('Welcome back!','good',1500);if(s.phase==='clear')showClear()})
}
function showPause(){
  if(paused||s.phase!=='play')return;save();showDialog('<h2 id="dialogTitle">Paused</h2><p class="mode-pill">'+s.drill.label+' · Stage '+s.level+'</p><div class="stat-row"><div><span>SCORE</span><strong>'+s.score.toLocaleString()+'</strong></div><div><span>LEFT</span><strong>'+s.remaining+'</strong></div></div><div class="settings-line"><label for="sound">Sound effects</label><input id="sound" type="checkbox" '+(prefs.sound?'checked':'')+'></div><div class="settings-line"><label for="vibrate">Haptic feedback</label><input id="vibrate" type="checkbox" '+(prefs.vibrate?'checked':'')+'></div><div class="dialog-buttons"><button id="resume" class="primary">RESUME</button><button id="newmenu" class="secondary">New game / drills</button></div><p class="tiny">Progress is saved on this device.</p>');bind('resume',()=>{readOptions();closeDialog()});bind('newmenu',()=>{readOptions();showHome(true)})
}
function showClear(){
  if(s.phase!=='clear')return;save();showDialog('<h2 id="dialogTitle">Stage cleared!</h2><p>Every matching number has been chomped. Nicely done.</p><div class="stat-row"><div><span>STAGE</span><strong>'+s.level+'</strong></div><div><span>CLEAR BONUS</span><strong>+'+(500+s.level*50)+'</strong></div></div><p>Score: <b>'+s.score.toLocaleString()+'</b>'+(s.cleared%3===0?' · Restored life on next stage (up to 3).':'')+'</p><div class="dialog-buttons"><button id="next" class="primary">NEXT STAGE</button></div>');bind('next',()=>{advance(s);for(const node of actorRefs.values())node.remove();actorRefs.clear();closeDialog();feedback('New drill! '+s.drill.label,'good',2200)})
}
function showGameOver(){save();showDialog('<h2 id="dialogTitle">That’s a wrap!</h2><p>The paper pests won this round.</p><div class="stat-row"><div><span>SCORE</span><strong>'+s.score.toLocaleString()+'</strong></div><div><span>STAGE</span><strong>'+s.level+'</strong></div><div><span>CORRECT</span><strong>'+s.totalCorrect+'</strong></div></div><p>Best score: <b>'+best.toLocaleString()+'</b></p><div class="dialog-buttons"><button id="retry" class="primary">PLAY AGAIN</button><button id="menu" class="secondary">Choose a drill</button></div>');bind('retry',()=>{prefs.mode=s.mode;prefs.difficulty=s.difficulty;startNew()});bind('menu',()=>showHome(false))}
el.board.addEventListener('pointerdown',e=>{if(paused||s.phase!=='play'||e.button>0)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};el.board.setPointerCapture?.(e.pointerId);e.preventDefault()});
el.board.addEventListener('pointerup',e=>{if(!pointer||pointer.id!==e.pointerId)return;let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=null;let threshold=Math.max(18,el.board.clientWidth/COLS*.25);if(Math.max(Math.abs(dx),Math.abs(dy))>=threshold){if(Math.abs(dx)>Math.abs(dy))move(Math.sign(dx),0);else move(0,Math.sign(dy));return}
  const rect=el.board.getBoundingClientRect();const x=Math.max(0,Math.min(COLS-1,Math.floor((e.clientX-rect.left)/rect.width*COLS))),y=Math.max(0,Math.min(ROWS-1,Math.floor((e.clientY-rect.top)/rect.height*ROWS))),pos=y*COLS+x;
  if(pos===s.player)eat();else{let a=x-s.player%COLS,b=y-Math.floor(s.player/COLS);if(Math.abs(a)+Math.abs(b)===1)move(a,b);else if(Math.abs(a)>=Math.abs(b))move(Math.sign(a),0);else move(0,Math.sign(b))}
});
el.board.addEventListener('pointercancel',()=>pointer=null);
el.chomp.addEventListener('click',eat);el.pause.addEventListener('click',showPause);
document.addEventListener('keydown',e=>{if(paused){if(e.key==='Escape'&&$('resume'))$('resume').click();return}const k=e.key.toLowerCase();const directions={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1]};if(directions[k]){e.preventDefault();move(...directions[k])}else if(k===' '||k==='enter'){e.preventDefault();eat()}else if(k==='escape'||k==='p'){e.preventDefault();showPause()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&s.phase==='play')showPause()});window.addEventListener('pagehide',save);
setInterval(()=>{const a=actorRefs.get('player');if(a&&performance.now()>=graceUntil)a.classList.remove('invincible')},250);
render();if(saved?.phase==='clear')showClear();else showHome(!!saved&&saved.phase==='play');
