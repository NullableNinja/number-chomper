export const ROWS=6, COLS=5, SIZE=ROWS*COLS, MAX_LIVES=3;
export const MODES={
  mixed:'Mixed drills', multiples:'Multiples', factors:'Factors', primes:'Prime numbers',
  parity:'Even & odd', comparison:'Comparisons', equations:'Equations'
};
export const DIFFICULTIES={
  chill:{label:'Practice',lives:3,enemyMs:Infinity}, normal:{label:'Arcade',lives:3,enemyMs:2100}, hard:{label:'Expert',lives:2,enemyMs:1450}
};
const range=(n)=>Array.from({length:n},(_,i)=>i);
const pick=(a,rng)=>a[Math.floor(rng()*a.length)];
const shuffle=(a,rng)=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const prime=n=>n>=2&&range(Math.floor(Math.sqrt(n))-1).every(i=>n%(i+2)!==0);
const make=(label,test,hint,limit=50)=>({label,test,hint,limit});
export function challenge(level,mode='mixed',rng=Math.random){
  const rotation=['multiples','parity','factors','primes','comparison','equations'];
  let kind=mode==='mixed'?rotation[(level-1)%rotation.length]:mode;
  const tier=mode==='mixed'?Math.floor((level-1)/rotation.length):Math.floor((level-1)/2);
  let mul=pick([2,3,4,5,6,7,8,9].slice(0,Math.min(8,4+tier)),rng);
  if(level===1&&mode==='mixed')mul=5;
  if(kind==='multiples')return {...make('Multiples of '+mul,n=>n%mul===0,'A multiple is divisible by '+mul+' with no remainder.',Math.min(100,Math.max(40,mul*8)+tier*6)),kind,n:mul};
  if(kind==='parity'){const even=level%2===0;return {...make(even?'Even numbers':'Odd numbers',n=>n%2===(even?0:1),even?'Even numbers are divisible by 2.':'Odd numbers leave a remainder of 1 when divided by 2.',Math.min(100,40+tier*8)),kind,even}}
  if(kind==='factors'){const n=pick([12,18,20,24,30,36,42,48,60,72].slice(0,Math.min(10,4+tier)),rng);return {...make('Factors of '+n,v=>n%v===0,'Factors divide '+n+' exactly.',Math.min(100,n+tier*5)),kind,n}}
  if(kind==='primes')return {...make('Prime numbers',prime,'A prime has exactly two positive divisors: 1 and itself.',Math.min(100,35+tier*10)),kind};
  if(kind==='comparison'){const n=pick([15,20,25,30,40,50].slice(0,Math.min(6,3+tier)),rng), greater=level%2===1;return {...make(greater?'Greater than '+n:'Less than '+n,v=>greater?v>n:v<n,greater?'Choose numbers bigger than '+n+'.':'Choose numbers smaller than '+n+'.',Math.min(110,n+25+tier*5)),kind,n,greater}}
  let a=pick([3,4,5,6,7,8,9,10,11,12],rng), b=pick([2,3,4,5,6,7,8,9],rng), multiply=tier>1 && level%2===0, n=multiply?a*b:a+b;
  return {...make('Equals '+(multiply?a+' × '+b:a+' + '+b),v=>v===n,'Calculate the expression, then find its result.',Math.min(120,Math.max(30,n+15))),kind:'equations',a,b,multiply,n};
}
export function restoreChallenge(c){
  const {kind,n,even,greater,a,b,multiply,limit,label,hint}=c;
  const test=kind==='multiples'?v=>v%n===0:kind==='factors'?v=>n%v===0:kind==='parity'?v=>v%2===(even?0:1):kind==='primes'?prime:kind==='comparison'?v=>greater?v>n:v<n:v=>v===n;
  return {...c,limit,label,hint,test}
}
export function makeBoard(c,level,rng=Math.random){
  let good=[],bad=[];for(let i=1;i<=c.limit;i++)(c.test(i)?good:bad).push(i);
  if(!good.length||!bad.length)throw Error('Invalid challenge pools');
  const targetCount=Math.max(8,Math.min(15,10+Math.floor(level/3)));
  const spots=shuffle(range(SIZE).filter(i=>i!==12&&i!==17),rng);
  let cells=Array(SIZE).fill(null);
  for(let i=0;i<spots.length;i++)cells[spots[i]]=pick(i<targetCount?good:bad,rng);
  return cells;
}
export function enemySpawns(level,difficulty){
  if(difficulty==='chill')return [];
  const count=Math.min(4,2+Math.floor((level-1)/4));
  const seeds=[4,25,0,29];
  return range(count).map((i)=>({id:i,kind:i%2===0?'stapler':'crumple',pos:seeds[i],dir:i%2===0?1:-1}));
}
export function createLevel(level,mode,difficulty,rng=Math.random){
  const drill=challenge(level,mode,rng),cells=makeBoard(drill,level,rng);
  return {drill,cells,player:12,enemies:enemySpawns(level,difficulty),facing:1,remaining:cells.filter(n=>n!==null&&drill.test(n)).length};
}
export function newGame(mode='mixed',difficulty='normal',rng=Math.random){
  return {mode,difficulty,level:1,score:0,lives:DIFFICULTIES[difficulty].lives,streak:0,totalCorrect:0,cleared:0,phase:'play',...createLevel(1,mode,difficulty,rng)}
}
export function validMove(pos,dx,dy){const x=pos%COLS+dx,y=Math.floor(pos/COLS)+dy;return x>=0&&x<COLS&&y>=0&&y<ROWS?y*COLS+x:pos}
export function movePlayer(s,dx,dy){if(s.phase!=='play')return false;const p=validMove(s.player,dx,dy);if(dx)s.facing=dx>0?1:-1;if(p===s.player)return false;s.player=p;return true}
export function loseLife(s,reason){s.lives=Math.max(0,s.lives-1);s.streak=0;if(s.lives===0)s.phase='over';else if(reason==='enemy'){s.player=12;s.enemies=enemySpawns(s.level,s.difficulty)}return s.lives}
export function chomp(s){
  if(s.phase!=='play')return {type:'inactive'};
  let value=s.cells[s.player];
  if(value===null)return {type:'empty'};
  if(!s.drill.test(value)){loseLife(s,'wrong');return {type:'wrong',value,hint:s.drill.hint}}
  s.cells[s.player]=null;s.remaining--;s.streak++;s.totalCorrect++;
  let points=100+Math.min(4,s.streak-1)*25; if(s.streak%5===0)points+=150;
  s.score+=points;
  if(s.remaining===0){s.cleared++;s.score+=500+s.level*50;s.phase='clear'}
  return {type:'correct',value,points,cleared:s.phase==='clear'};
}
export function advance(s,rng=Math.random){
  if(s.phase!=='clear')return false;
  if(s.cleared%3===0)s.lives=Math.min(MAX_LIVES,s.lives+1);
  s.level++;Object.assign(s,createLevel(s.level,s.mode,s.difficulty,rng));s.phase='play';return true;
}
export function enemyInterval(s){return Math.max(550,DIFFICULTIES[s.difficulty].enemyMs-90*(s.level-1))}
const dist=(a,b)=>Math.abs(a%COLS-b%COLS)+Math.abs(Math.floor(a/COLS)-Math.floor(b/COLS));
export function enemyTick(s,rng=Math.random){
  if(s.phase!=='play')return false;
  const occupied=new Set(s.enemies.map(e=>e.pos));
  for(const e of s.enemies){
    occupied.delete(e.pos);
    const choices=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({pos:validMove(e.pos,dx,dy),dx,dy})).filter(o=>o.pos!==e.pos&&!occupied.has(o.pos));
    if(choices.length){
      let sorted=choices.sort((a,b)=>dist(a.pos,s.player)-dist(b.pos,s.player));
      let o=e.kind==='stapler'&&rng()<Math.min(.76,.43+s.level*.025)?sorted[0]:pick(choices,rng);
      e.pos=o.pos;if(o.dx)e.dir=o.dx;
    }
    occupied.add(e.pos)
  }
  return s.enemies.some(e=>e.pos===s.player)
}
export function collides(s){return s.enemies.some(e=>e.pos===s.player)}
export function serialise(s){return JSON.stringify(s)}
export function deserialise(raw){
  try{const s=JSON.parse(raw);if(!s||!MODES[s.mode]||!DIFFICULTIES[s.difficulty]||!Array.isArray(s.cells)||s.cells.length!==SIZE||!Number.isInteger(s.player)||s.player<0||s.player>=SIZE||!s.drill||!Array.isArray(s.enemies)||!Number.isFinite(s.score)||!Number.isInteger(s.level))return null;s.drill=restoreChallenge(s.drill);s.remaining=s.cells.filter(v=>v!==null&&s.drill.test(v)).length;return s}catch{return null}
}
