import { Chess } from './chess.min.js';
function mates(fen){const c=new Chess(fen);const o=[];for(const m of c.moves({verbose:true})){c.move(m);if(c.in_checkmate())o.push(m.san);c.undo();}return o;}
const cands = [
  { id:'p-m1-kq-1', topic:'Grundmatt Dame', fen:'7k/5Q2/5K2/8/8/8/8/8 w - - 0 1',
    hint:'Dein König deckt die Fluchtfelder. Die Dame rückt an den gegnerischen König heran.',
    explain:'König+Dame-Matt: Der eigene König deckt g7, die Dame gibt gedeckt Matt. Pflichtwissen fürs Endspiel.' },
  { id:'p-m1-kq-2', topic:'Grundmatt Dame', fen:'5k2/4Q3/5K2/8/8/8/8/8 w - - 0 1',
    hint:'König gegenüber, Dame heran und Matt.',
    explain:'Wieder König+Dame: Der König deckt das Mattfeld, die Dame setzt matt.' },
  { id:'p-m1-kr-2', topic:'Grundmatt Turm', fen:'3k4/8/3K4/8/8/8/8/R7 w - - 0 1',
    hint:'Opposition der Könige, dann Turm auf die Grundreihe.',
    explain:'König+Turm: Dein König in Opposition nimmt dem Gegner die Felder, der Turm gibt Matt.' },
  { id:'p-m1-kr-3', topic:'Grundmatt Turm', fen:'k7/8/1K6/8/8/8/8/7R w - - 0 1',
    hint:'Der König steht am Rand. Dein König deckt a7 und b7.',
    explain:'Der gegnerische König am Rand, dein König deckt die Fluchtfelder, der Turm setzt matt.' },
  { id:'p-m1-knightrook', topic:'Springer-Turm-Matt', fen:'7k/8/5N2/8/8/8/8/6RK w - - 0 1',
    hint:'Der Turm gibt Schach. Der Springer deckt das einzige Fluchtfeld.',
    explain:'Zusammenspiel Springer+Turm: Rg8 gibt Schach, der Springer f6 deckt h7, der König kann nicht fliehen.' },
  { id:'p-m1-br-q', topic:'Grundreihenmatt', fen:'1k6/ppp5/8/8/8/8/8/R6K w - - 0 1',
    hint:'Der Turm auf die eingemauerte Grundreihe, diesmal am Damenflügel.',
    explain:'Dieselbe Idee wie das Grundreihenmatt am Königsflügel: Die eigenen Bauern sperren den König ein, der Turm setzt matt.' },
  { id:'p-m1-br-noc', topic:'Grundreihenmatt', fen:'6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1',
    hint:'Turm auf die Grundreihe.',
    explain:'Grundreihenmatt: Bauern f7/g7/h7 sperren den König, Re8 setzt matt.' },
];
let out=[];
for(const p of cands){const s=mates(p.fen);const ok=s.length===1;console.log(`${ok?'OK ':'XX '} ${p.id.padEnd(16)} [${s.join(', ')}]`);if(ok)out.push({id:p.id,type:'puzzle',topic:p.topic,fen:p.fen,solution:[s[0]],hint:p.hint,explain:p.explain});}
console.log('\nVerifiziert: '+out.length+' von '+cands.length);
console.log(JSON.stringify(out,null,0));
