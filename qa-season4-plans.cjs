'use strict';
// How each Season 4 room is cleared, step by step. qa-season4-record.cjs turns a plan into recorded inputs.
// f/w(x, floor) walk Jay/Jac to a tile column and floor row; gem(hero, x, y), burn(x, y), and the numbered calls
// (light, douse, melt, grow, wilt, fill, boil, gate, shut, push) name a piece by its order in the level's `ents`.
module.exports = [
  /* 1 Thorn and Leaf */
  ({ f, w, burn, grow }) =>{ burn(10,18);f(12.6,19);w(8.5,19);grow(0);f(29.5,19);
 f(14.8,16);f(19,13);f(23,10);w(15.5,16);w(19,13);w(29.4,10);grow(1);
 f(26,7);f(20.5,4);burn(13,3);w(26,7);w(20.5,4);f(6.5,14);w(2,14);
 f(12.5,19);f(14.8,16);f(19,13);f(23,10);f(26,7);f(20.5,4);w(12.5,19);w(14.8,16);w(19,13);w(23,10);w(26,7);w(20.5,4);f(5,4);w(9,4);},
  /* 2 Keep the Flame */
  ({ f, w, gate, shut, light, douse, gem }) =>{gem('fire',8,12);gem('fire',10,18);f(13,19);w(12.8,19);light(0);gate(0);f(17.2,19);w(16.4,19);
 gem('water',22,18);w(25,19);f(24.8,19);douse(1);shut(1);w(28,19);f(29,19);
 w(30,19);w(29.5,16);w(27.8,13);w(25,10);gem('water',22,6);f(30,16);f(27.8,13);f(25,10);gem('fire',18,6);f(21,10);
 gem('water',12,9);light(3);gate(2);w(7,10);f(3,10);},
  /* 3 The Long Fuse */
  ({ f, w, burn, grow, wait, gem }) =>{burn(9,14);wait(200);gem('fire',13,17);gem('fire',19,17);f(9.5,17);f(6,14);w(l=>l.thorns[5].state===0);w(15.5,14);gem('water',12,10);w(30,14);
 f(28,14);grow(0);f(26,11);f(29.4,8);f(23,5);f(17,5);w(26,11);w(29,8);w(23,5);w(19.5,5);gem('water',19,2);f(4,5);w(9,5)},
  /* 4 The Sealed Garden */
  ({ f, w, burn, grow, fold, wait, gem }) =>{f(4.6,13);f(5.5,19);f(l=>!l.plants[0].on);f(5,19);fold(0);w(13.5,19);
 f(8.5,18);w(10.4,19);grow(0);burn(10,4);
 w(2,16);w(4.5,13);w(1.6,10);
 gem('fire',13,5);f(l=>l.thornAt.get('16,6').state>0);gem('fire',20,3);wait(100);
 w(18.4,19);grow(1);gem('fire',30,15);f(18.4,19);f(20,16);f(24,13);f(28,10);w(20,16);w(24,13);w(30,10);
},
  /* 5 Heart of the Thornwood */
  ({ f, w, grow, wait, gem, gate, hold }) =>{f(11,18);w(12.4,19);grow(0);f(4.5,14);gate(0);gem('water',13,18);gem('water',24,15);
 w(23,16);w(30,13);w(24.5,10);gem('water',15,6);w(8,10);w(4.3,14);f(2,13);w(3.3,14,{tol:.3});grow(1);f(l=>l.fire.onGround&&l.gems.find(g=>Math.floor(g.x/36)===8&&g.y<360).got&&l.thorns.every(c=>!c.state),0);w(5.5,14);
 f(9.4,10);wait(5);hold({fire:{dir:1}},155);f(24.5,10);
 f(21.5,5);f(24.5,10);f(29,7);w(l=>l.water.x>8.4*36&&l.braziers[0].on&&l.water.onGround,0,{world:1});w(29,19);
},
  /* 6 Meltwater */
  ({ f, w, gem, grow, melt, until, wait }) =>{gem('fire',13,17);f(11.5,16);gem('water',18,17);w(11.5,16);gem('water',8,13);w(5,14);f(2.6,13);grow(0);gem('fire',8,4);melt(0);until(l=>l.basins[0].level===5);wait(60);
 f(5,14);f(15.5,13.74);w(15.5,13.74);gem('water',26,13);gem('fire',29,13);f(25,14);grow(1);gem('water',18,7);gem('fire',21,4);f(27,8);w(30,8);},
  /* 7 The Obsidian Way */
  ({ f, w, gem, grow, melt, wait, light, gate }) =>{gem('water',1,7);w(4,12);f(2,11);grow(0);gem('fire',10,4);melt(0);w(6.5,12);wait(200);gem('water',14,11);w(22,12);
 gem('fire',10,16);gem('fire',17,14);light(0);gem('fire',28,17);f(28,18);gate(0);gem('water',30,14);f(30,17);grow(1);f(26,12);w(23,18)},
  /* 8 The Lock */
  ({ f, w, gem, until, wait, light, douse }) =>{gem('fire',8,17);f(15.5,18.06);douse(0);until(l=>l.basins[0].level===11);wait(40);gem('water',17,17);
 gem('fire',19,12);gem('fire',20,9);light(2);w(24,18);gem('water',24,17);gem('fire',28,17);w(24.5,18);
 light(1);until(l=>l.basins[0].level===0);wait(60);f(15.5,18.06);w(24.5,18);w(l=>l.restingOn(l.water,l.boxes[0]));until(l=>l.basins[0].level===11);wait(40);gem('water',29,6);w(19.4,10);w(15.5,7.74);gem('water',12,7);w(6.8,8);f(4,8);},
  /* 9 The Hourglass */
  ({ f, w, gem, melt, until, wait, douse }) =>{gem('fire',20,4);gem('water',13,3);w(10.5,5);melt(0);w(12.6,10);
 gem('water',4,9);douse(0);f(25.5,6);w(7.5,10);wait(20);until(l=>l.fire.onGround&&l.fire.y>300);gem('fire',24,10);
 w(10.5,10);melt(1);w(12.6,15);gem('water',10,12);douse(1);gem('water',6,14);f(29.5,11);until(l=>l.basins[0].level===0);w(9.5,15);until(l=>l.fire.onGround&&l.fire.y>480);
 gem('fire',30,15);gem('fire',18,14);melt(2);w(12.6,19);gem('water',13,18);f(21.5,16);w(9.5,19);wait(60);gem('fire',24,18);f(29,19);w(3,19);},
  /* 10 Two Crossings */
  ({ f, w, gem, grow, until, wait, light, douse }) =>{gem('fire',12,16);f(2,16);grow(0);gem('fire',4,7);light(1);until(l=>l.basins[0].level===5);wait(40);f(11.5,7.74);gem('fire',13,4);f(15.6,8);light(2);
 douse(0);wait(150);w(12,17);gem('water',10,15);gem('water',13,15);douse(3);until(l=>l.basins[1].level===5);wait(40);
 f(21.5,7.74);gem('fire',24,4);f(29,8);gem('water',22,15);w(29,17);},
  /* 11 Kettle Song */
  ({ f, w, gem, burn, grow, light, until, boil, fill, both }) =>{gem('water',21,16);gem('water',28,17);gem('fire',4,16);gem('fire',29,12);fill(0);w(13,18);boil(0);
 both([12.5,8],[18.6,8]);gem('fire',10,7);burn(7,6);gem('fire',1,7);light(0);grow(0);gem('water',17,2);
 w(28.8,8);
 f(12.9,18);w(15.5,18);w(9,18);fill(0);w(17.5,18);boil(0);until(l=>l.kettles[0].on);both([18.6,8],[18.6,8]);f(26,8);w(29,8);gem('water',15,11)},
  /* 12 Cloud Crossing */
  ({ f, w, gem, burn, douse, boil, fill, both }) =>{gem('fire',3,10);f(1.5,14);fill(0);w(6.5,14);boil(0);both([25.6,14,{limit:9000}],[26.2,14,{limit:9000}]);gem('fire',25,13);fill(1);w(28.4,14);boil(1);both([27.6,5,{limit:9000}],[26.4,5,{limit:9000}]);burn(21,4);gem('fire',18,4);f(18.4,5);w(20,5);douse(0,{world:1});w(12,5);f(l=>l.fire.x<14*36&&!l.braziers[0].on&&l.fire.onGround,0,{world:1});gem('water',9,4);f(3,5);w(7,5);},
  /* 13 Trade Winds */
  ({ f, w, gem, light, douse, gate, shut, grow, boil, fill, both }) =>{light(0);gate(0);grow(0);gate(1);w(26.6,12);
 gem('fire',24,14);gem('fire',1,17);gem('water',7,14);gem('water',30,17);fill(0);w(13,18);boil(0);
 both([l=>l.fire.onGround&&l.gems.find(g=>g.kind==='fire'&&g.y<9*36).got,0,{limit:9000}],[l=>l.water.onGround&&l.gems.find(g=>g.kind==='water'&&g.y<9*36).got,0,{limit:9000}]);both([25.4,7,{limit:9000}],[6.6,7,{limit:9000}]);light(1);gate(3);w(2,7);douse(2);shut(2);f(30,7);},
  /* 14 The Boiler Room */
  ({ f, w, gem, grow, boil, fill, both, hold }) =>{gem('fire',25,15);f(5,16);w(6,19);grow(0);f(2,13);gem('fire',1,10);f(6,10);w(4.6,16);w(2,13);fill(0);gem('water',20,9);fill(1);
 gem('water',30,18);w(17.4,19);boil(0);f(7.4,10);hold({fire:{dir:1}},175);boil(1);gem('fire',29,9);both([l=>l.fire.onGround&&l.fire.y<4*36&&l.fire.x>17*36,0,{limit:9000}],[l=>l.water.onGround&&l.water.y<4*36&&l.water.x<14*36,0,{limit:9000}]);gem('fire',22,3);gem('water',9,3);f(27,4);w(5,4);},
  /* 15 The Great Engine */
  ({ f, w, gem, light, grow, until, boil, fill, wait, both }) =>{gem('fire',4,18);gem('water',27,18);
 f(13.4,19);fill(0);const top=(a,b,y)=>both([a,y,{limit:9000}],[b,y,{limit:9000}]);
 w(18.6,19);boil(0);top(3.6,28.4,13);gem('fire',7,12);light(0);gem('water',26,12);grow(0);until(l=>l.basins[0].depth<1);
 f(13.4,19);fill(0);w(18.6,19);boil(0);top(3.6,28.4,8);gem('fire',10,7);light(1);wait(80);gem('water',20,7);grow(1);
 f(13.4,19);fill(0);w(18.6,19);boil(0);top(3.6,28.4,3);gem('fire',5,2);gem('water',26,2);light(2);f(13,3);w(19,3);},
  /* 16 First Spark */
  ({ f, w, gem, light, grow, gate, push }) =>{gem('fire',3,15);f(17.5,19);gem('water',10,18);w(11,19);gate(0);push('fire',0,11);w(17,19);gate(0);
 f(17,19);gem('fire',30,18);gem('fire',24,15);w(27.5,19);grow(0);w(23.8,16);gem('water',29,12);gem('water',26,9);w(22.6,10);f(23.8,16);f(28.6,13);f(25,10);f(11,10);light(0);gem('fire',1,9);
 gem('water',8,6);w(6,10);f(10,10);},
  /* 17 The Long Chain */
  ({ f, w, gem, light, grow, push, wait }) =>{gem('fire',4,17);f(2,17);gem('water',8,17);grow(0);push('fire',0,6.5);wait(60);gem('fire',9,9);push('fire',1,14.5);wait(60);gem('fire',19,6);f(23.5,13);w(22,18);light(0);gem('water',24,17);gem('water',16,17);gem('water',12,15);gem('fire',30,12);f(29,13);w(30,18)},
  /* 18 The Living Wire */
  ({ f, w, gem, light, until }) =>{gem('fire',29,17);gem('fire',27,14);gem('water',3,17);w(l=>l.restingOn(l.water,l.boxes[0]));f(12.5,18);until(l=>l.coils[0].on);f(16,15);f(19.5,12);until(l=>l.coils[1].on);f(23,9);gem('fire',23,7);f(28,6);until(l=>l.coils[2].on);gem('fire',20,5);f(13.5,6);light(0);gem('water',19,2);f(13,6);w(29,6)},
  /* 19 Iron Cloud */
  ({ f, w, gem, light, grow, push, fill, boil, wait, both }) =>{gem('fire',3,17);f(2,17);w(3.4,18);grow(0);push('fire',0,5.5);gem('fire',13,10);wait(30);
 f(18.8,18);gem('water',29,17);fill(0);w(24.8,18);boil(0);both([l=>l.gems.find(g=>g.x>21*36&&g.x<22*36).got&&l.fire.onGround,0,{limit:9000}],[l=>l.gems.find(g=>g.x>30*36).got&&l.water.onGround,0,{limit:9000}]);
 f(18.8,18);gem('water',23,11);fill(0);w(24.8,18);boil(0);both([11.4,5,{limit:9000}],[7,5,{limit:9000}]);light(0);gem('water',8,4);w(7,5);gem('fire',18,4);f(2,5);w(l=>l.water.x>11*36&&l.braziers[0].on&&l.water.onGround,0,{world:1});w(30,5);},
  /* 20 The Storm Crown */
  ({ f, w, gem, burn, light, grow, until, push, boil, melt, wait, both }) =>{gem('fire',5,17);gem('water',25,17);f(11,18);w(l=>l.kettles[0].full&&l.water.onGround&&!l.timers[0].left,0,{world:1});w(l=>l.water.x>18.4*36&&l.water.x<19*36&&l.water.onGround&&!l.timers[0].left,0,{world:1});boil(0);both([3.4,11,{limit:9000}],[28.4,11,{limit:9000}]);
 light(0);gem('water',27,10);grow(0);gem('fire',7,10);burn(8,10);melt(0);wait(150);f(3.6,11);f(4,18);f(11,18);f(15.5,18.06);w(l=>l.timers[0].left>0&&l.water.onGround);w(l=>l.restingOn(l.water,l.boxes[0])&&Math.abs(l.water.x+13-15.5*36)<8,0);until(l=>l.basins[0].flow===0);wait(30);
 gem('fire',2,5);push('fire',1,13.6);wait(40);gem('fire',20,5);light(1);gem('water',24,3);w(30,6);f(27,6);},
];
