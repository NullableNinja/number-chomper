import assert from 'node:assert/strict';
import {ROWS,COLS,SIZE,MODES,DIFFICULTIES,challenge,makeBoard,newGame,chomp,movePlayer,validMove,advance,enemyTick,loseLife,serialise,deserialise,enemyInterval,collides} from '../dist/engine.mjs';
let checks=0;
function check(label,fn){fn();checks++;console.log('PASS',label)}
check('All categories generate valid solvable boards, levels 1–100',()=>{
 for(const mode of Object.keys(MODES))for(let level=1;level<=100;level++)for(let trial=0;trial<4;trial++){
   const c=challenge(level,mode);const board=makeBoard(c,level);
   assert.equal(board.length,SIZE);assert.ok(board.filter(v=>v!==null&&c.test(v)).length>=8);assert.ok(board.some(v=>v!==null&&!c.test(v)));assert.equal(board[12],null)
 }
});
check('Challenge scoring matches basic mathematical definitions',()=>{
 for(let i=1;i<50;i++)for(const mode of Object.keys(MODES)){
  const c=challenge(i,mode);
  for(let n=1;n<=c.limit;n++){
   let actual=c.kind==='multiples'?n%c.n===0:c.kind==='factors'?c.n%n===0:c.kind==='parity'?n%2===Number(!c.even):c.kind==='comparison'?c.greater?n>c.n:n<c.n:c.kind==='equations'?n===c.n:n>1&&!Array.from({length:n-2},(_,i)=>i+2).some(x=>n%x===0);
   assert.equal(c.test(n),actual);
  }
 }
});
check('Grid movement stays inside all four borders',()=>{
 assert.equal(validMove(0,-1,0),0);assert.equal(validMove(0,0,-1),0);assert.equal(validMove(SIZE-1,1,0),SIZE-1);assert.equal(validMove(SIZE-1,0,1),SIZE-1);assert.equal(validMove(12,1,0),13);
 const s=newGame();assert.equal(movePlayer(s,-1,0),true);assert.equal(s.player,11);assert.equal(s.facing,-1);
});
check('Correct chomps score, empty chomps do not, stage clear unlocks next',()=>{
 let s=newGame('mixed','normal');assert.equal(chomp(s).type,'empty');
 let target=s.cells.findIndex(n=>n!==null&&s.drill.test(n));s.player=target;let result=chomp(s);assert.equal(result.type,'correct');assert.equal(s.score,100);assert.equal(s.cells[target],null);assert.equal(chomp(s).type,'empty');
 for(let i=0;i<SIZE;i++){if(s.cells[i]!==null&&s.drill.test(s.cells[i])){s.player=i;assert.equal(chomp(s).type,'correct')}}
 assert.equal(s.remaining,0);assert.equal(s.phase,'clear');assert.ok(s.score>1000);let score=s.score;assert.ok(advance(s));assert.equal(s.level,2);assert.equal(s.score,score);assert.equal(s.phase,'play');assert.ok(s.remaining>0);
});
check('Wrong chomps cost a life, game over stops play',()=>{
 let s=newGame('mixed','hard');assert.equal(s.lives,2);let p=s.cells.findIndex(n=>n!==null&&!s.drill.test(n));s.player=p;assert.equal(chomp(s).type,'wrong');assert.equal(s.lives,1);assert.equal(chomp(s).type,'wrong');assert.equal(s.phase,'over');assert.equal(chomp(s).type,'inactive');assert.equal(movePlayer(s,1,0),false)
});
check('All enemy ticks are in-bounds, unique and collision states are accurate',()=>{
 for(let j=0;j<50;j++){const s=newGame('mixed','hard');for(let i=0;i<100;i++){const old=s.enemies.map(e=>e.pos);let hit=enemyTick(s);assert.equal(hit,collides(s));assert.equal(new Set(s.enemies.map(e=>e.pos)).size,s.enemies.length);s.enemies.forEach((e,k)=>{assert.ok(e.pos>=0&&e.pos<SIZE);assert.ok(Math.abs(e.pos%COLS-old[k]%COLS)+Math.abs(Math.floor(e.pos/COLS)-Math.floor(old[k]/COLS))<=1)})}}
});
check('Practice disables enemies; higher levels speed up enemies; collisions reset spawns',()=>{
 const s=newGame('primes','chill');assert.equal(s.enemies.length,0);assert.equal(enemyInterval(s),Infinity);
 const a=newGame('mixed','normal');let speed=enemyInterval(a);a.level=9;assert.ok(enemyInterval(a)<speed);assert.ok(enemyInterval(a)>=550);loseLife(a,'enemy');assert.equal(a.player,12);assert.equal(a.lives,2);assert.equal(collides(a),false)
});
check('Saved state restores challenge functions and counts',()=>{
 for(const mode of Object.keys(MODES)){const s=newGame(mode,'normal');const clone=deserialise(serialise(s));assert.equal(clone.score,s.score);assert.equal(clone.remaining,s.remaining);assert.equal(clone.drill.label,s.drill.label);for(let i=1;i<100;i++)assert.equal(clone.drill.test(i),s.drill.test(i))}
 assert.equal(deserialise('broken'),null)
});
console.log(checks+' suites passed');
