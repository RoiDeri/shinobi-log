import { EP_TITLES_N, EP_TITLES_S } from './episodes.js';

function range(a, b, type) {
  const arr = [];
  for (let i = a; i <= b; i++) arr.push({ id:`naruto-${i}`, num:i, title: EP_TITLES_N[i] || `Episode ${i}`, type });
  return arr;
}
function shipRange(a, b, type) {
  const arr = [];
  for (let i = a; i <= b; i++) arr.push({ id:`shippuden-${i}`, num:i, title: EP_TITLES_S[i] || `Shippuden Episode ${i}`, type });
  return arr;
}

export const ARCS = [
  // ---- NARUTO ORIGINAL ----
  { id:'0', series:'naruto', name:'Land of Waves Arc', badge:'canon',
    eps: range(1,19,'canon') },
  { id:'1', series:'naruto', name:'Chunin Exams Arc', badge:'canon',
    eps: [...range(20,25,'canon'), ...range(26,26,'filler'), ...range(27,67,'canon')] },
  { id:'2', series:'naruto', name:'Konoha Crush Arc', badge:'canon',
    eps: range(68,80,'canon') },
  { id:'3', series:'naruto', name:'Search for Tsunade Arc', badge:'canon',
    eps: [...range(81,96,'canon'), ...range(97,97,'filler'), ...range(98,100,'canon')] },
  { id:'4', series:'naruto', name:'Filler — Land of Tea Arc', badge:'filler',
    eps: range(101,106,'filler') },
  { id:'5', series:'naruto', name:'Sasuke Retrieval Arc', badge:'canon',
    eps: range(107,135,'canon') },
  { id:'6', series:'naruto', name:'Filler — Land of Rice Fields Arc', badge:'mixed',
    eps: [...range(136,140,'filler'), ...range(141,142,'canon')] },
  { id:'7', series:'naruto', name:'Filler — Chunin Exam Retake Arc', badge:'filler',
    eps: range(143,219,'filler') },
  { id:'8', series:'naruto', name:'Epilogue', badge:'canon',
    eps: [{ id:'naruto-220', num:220, title:'The Top-Secret Mission Begins', type:'canon' }] },

  // ---- SHIPPUDEN (in true watch order) ----
  { id:'s1',  series:'shippuden', name:'Kazekage Rescue Arc', badge:'canon', eps: shipRange(1,32,'canon') },
  { id:'s3',  series:'shippuden', name:'Tenchi Bridge Reconnaissance Arc', badge:'canon', eps: shipRange(33,53,'canon') },
  { id:'s2',  series:'shippuden', name:'Twelve Guardian Ninja Arc', badge:'mixed',
    eps: [...shipRange(54,56,'canon'), ...shipRange(57,71,'filler')] },
  { id:'s4',  series:'shippuden', name:'Akatsuki Suppression Arc', badge:'canon', eps: shipRange(72,90,'canon') },
  { id:'s5',  series:'shippuden', name:'Filler — Three-Tails Arc', badge:'filler', eps: shipRange(91,112,'filler') },
  { id:'s6',  series:'shippuden', name:'Itachi Pursuit / Fated Battle Arc', badge:'canon', eps: shipRange(113,143,'canon') },
  { id:'s7',  series:'shippuden', name:'Filler — Six-Tails Unleashed', badge:'filler', eps: shipRange(144,151,'filler') },
  { id:'s8',  series:'shippuden', name:"Pain's Assault Arc", badge:'mixed',
    eps: [...shipRange(152,169,'canon'), ...shipRange(170,171,'filler'), ...shipRange(172,175,'canon')] },
  { id:'s10', series:'shippuden', name:'Filler — Past Arc: The Locus of Konoha', badge:'filler', eps: shipRange(176,196,'filler') },
  { id:'s9',  series:'shippuden', name:'Five Kage Summit Arc', badge:'canon', eps: shipRange(197,222,'canon') },
  { id:'s12', series:'shippuden', name:'Filler — Paradise Life on a Boat', badge:'filler', eps: shipRange(223,242,'filler') },
  { id:'s11', series:'shippuden', name:'Fourth Shinobi World War: Countdown', badge:'canon', eps: shipRange(243,256,'canon') },
  { id:'s13', series:'shippuden', name:'Fourth Shinobi World War: Confrontation', badge:'mixed',
    eps: [...shipRange(257,260,'filler'), ...shipRange(261,270,'canon'), ...shipRange(271,271,'filler'),
          ...shipRange(272,278,'canon'), ...shipRange(279,281,'filler'), ...shipRange(282,283,'canon'),
          ...shipRange(284,289,'filler')] },
  { id:'s14', series:'shippuden', name:'Filler — Power Arc', badge:'filler', eps: shipRange(290,295,'filler') },
  { id:'s15a', series:'shippuden', name:'Fourth Shinobi World War: Attackers from Beyond', badge:'mixed',
    eps: [...shipRange(296,302,'canon'), ...shipRange(303,320,'filler')] },
  { id:'s15b', series:'shippuden', name:'Fourth Shinobi World War: Climax (Part 1)', badge:'mixed',
    eps: [...shipRange(321,346,'canon'), ...shipRange(347,348,'filler')] },
  { id:'s15c', series:'shippuden', name:"Kakashi's Anbu Arc", badge:'filler', eps: shipRange(349,361,'filler') },
  { id:'s15d', series:'shippuden', name:'Fourth Shinobi World War: Climax (Part 2)', badge:'mixed',
    eps: [...shipRange(362,375,'canon'), ...shipRange(376,377,'filler')] },
  { id:'s15e', series:'shippuden', name:"Birth of the Ten-Tails' Jinchūriki (Part 1)", badge:'mixed',
    eps: [...shipRange(378,387,'canon'), ...shipRange(388,390,'filler'), ...shipRange(391,393,'canon')] },
  { id:'s15f', series:'shippuden', name:"Filler — In Naruto's Footsteps", badge:'filler', eps: shipRange(394,413,'filler') },
  { id:'s15g', series:'shippuden', name:"Birth of the Ten-Tails' Jinchūriki (Part 2)", badge:'mixed',
    eps: [...shipRange(414,415,'canon'), ...shipRange(416,417,'filler'), ...shipRange(418,421,'canon'),
          ...shipRange(422,423,'filler'), ...shipRange(424,426,'canon'), ...shipRange(427,431,'filler')] },
  { id:'s16', series:'shippuden', name:'Filler — Jiraiya Shinobi Handbook', badge:'filler', eps: shipRange(432,450,'filler') },
  { id:'s17', series:'shippuden', name:'Kaguya Ōtsutsuki Strikes Arc', badge:'mixed',
    eps: [...shipRange(451,463,'canon'), ...shipRange(464,468,'filler')] },
  { id:'s18', series:'shippuden', name:'Sasuke Shinden / Birth of Naruto', badge:'canon', eps: shipRange(469,479,'canon') },
  { id:'s19', series:'shippuden', name:"Naruto's Wedding Arc", badge:'mixed',
    eps: [...shipRange(480,483,'filler'), ...shipRange(484,500,'canon')] },

  // ---- MOVIES (displayed grouped at the end, as today) ----
  // The Last is the only canon film; the others are filler.
  { id:'m1', series:'movies', name:'Naruto Films (Part I)', badge:'filler', eps: [
    { id:'movie-1', num:'Film 1', title:'Ninja Clash in the Land of Snow (2004)', type:'filler' },
    { id:'movie-2', num:'Film 2', title:'Legend of the Stone of Gelel (2005)', type:'filler' },
    { id:'movie-3', num:'Film 3', title:'Guardians of the Crescent Moon Kingdom (2006)', type:'filler' },
  ]},
  { id:'m2', series:'movies', name:'Naruto Shippuden Films', badge:'filler', eps: [
    { id:'movie-4', num:'Film 4', title:'Shippuden Movie 1 — Shippuden (2007)', type:'filler' },
    { id:'movie-5', num:'Film 5', title:'Shippuden Movie 2 — Bonds (2008)', type:'filler' },
    { id:'movie-6', num:'Film 6', title:'Shippuden Movie 3 — Will of Fire (2009)', type:'filler' },
    { id:'movie-7', num:'Film 7', title:'Shippuden Movie 4 — The Lost Tower (2010)', type:'filler' },
    { id:'movie-8', num:'Film 8', title:'Shippuden Movie 5 — Blood Prison (2011)', type:'filler' },
    { id:'movie-9', num:'Film 9', title:'Shippuden Movie 6 — Road to Ninja (2012)', type:'filler' },
  ]},
  { id:'m3', series:'movies', name:'The Last & Boruto Films', badge:'mixed', eps: [
    { id:'movie-10', num:'Film 10', title:'The Last: Naruto the Movie (2014)', type:'canon' },
    { id:'movie-11', num:'Film 11', title:'Boruto: Naruto the Movie (2015)', type:'filler' },
  ]},
];

export function rangeLabel(arc) {
  if (arc.series === 'movies') return `${arc.eps.length} Films`;
  const first = arc.eps[0].num, last = arc.eps[arc.eps.length - 1].num;
  return first === last ? `Ep ${first}` : `Ep ${first}–${last}`;
}
