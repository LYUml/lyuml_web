export type Point=readonly [number,number];
type Facade='West'|'North'|'South'|'East';
type WindowSpec={id:string;path:number;zone:number;face:Facade;x:number;y:number;width:number};
export const windows:WindowSpec[]=[
 {id:'west',path:41,zone:10,face:'West',x:2.75,y:11,width:1.8},
 {id:'east',path:22,zone:5,face:'East',x:15.5,y:11.15,width:1.7},
 {id:'w23',path:23,zone:5,face:'North',x:14.65,y:12,width:1.7},
 {id:'w30',path:30,zone:7,face:'South',x:14.65,y:4.5,width:1.7},
 {id:'w31',path:31,zone:7,face:'East',x:15.5,y:5.35,width:1.7},
 {id:'w32',path:32,zone:8,face:'South',x:9.55,y:4.5,width:8.1},
 {id:'w35',path:35,zone:9,face:'North',x:8.535,y:12,width:1.63},
 {id:'w36',path:36,zone:9,face:'North',x:6.51,y:12,width:1.62},
 {id:'w40',path:40,zone:10,face:'North',x:4.125,y:12,width:2.55}
];
export type Opening=string;
export type Openings=Record<string,boolean>;
export const openingNames:Record<string,string>={doorA:'09–06 door',doorB:'09–04 door'};
for(const w of windows) openingNames[w.id]=`W${w.path} · ${w.face}`;
const centers:Record<number,Point>={10:[4.125,11],9:[7.3,11],6:[11.5,9.6],4:[7.7,8],8:[9.55,5.3],5:[14.55,10.7],7:[14.55,6.5]};
export const links=[
 {a:10,b:9,x:5.5,y:10.995,width:1.61},{a:9,b:6,x:9.55,y:11.4,width:.8,id:'doorA'},
 {a:9,b:4,x:8.15,y:10,width:.8,id:'doorB',horizontal:true},{a:4,b:8,x:7.675,y:6,width:3.35,horizontal:true},
 {a:8,b:6,x:11.425,y:6,width:3.35,horizontal:true},{a:6,b:5,x:13.6,y:10.4,width:.8},{a:6,b:7,x:13.6,y:6.9,width:.8}
];
// Model connectivity with idealized facade pressures under a west wind.
const pressure={West:2,North:1,South:1,East:0};
const outward:Record<Facade,Point>={West:[-.62,0],East:[.62,0],North:[0,.55],South:[0,-.55]};
export const segments:{id:string;points:Point[]}[]=[];
function segment(id:string,points:Point[]){
 segments.push({id,points},{id:id+'-reverse',points:[...points].reverse()});
}
for(const w of windows){
 const [dx,dy]=outward[w.face];
 segment(w.id,[[w.x+dx,w.y+dy],[w.x,w.y],centers[w.zone]]);
}
for(const e of links) segment(e.a+'-'+e.b,[centers[e.a],[e.x,e.y],centers[e.b]]);
export function ventilation(state:Openings){
 const active=new Set<string>(), roles:Record<string,string>={};
 const open=windows.filter(w=>state[w.id]);
 // Search from higher-pressure windows first. Each reachable lower-pressure
 // window receives a single trace, avoiding conflicting arrows on shared edges.
 const assigned=new Set<string>();
 for(const source of [...open].sort((a,b)=>pressure[b.face]-pressure[a.face])){
  if(assigned.has(source.id)) continue;
  const paths=new Map<number,string[]>([[source.zone,[]]]);
  for(const [zone,path] of paths){
   for(const e of links){
    if(e.id&&!state[e.id])continue;
    if(e.a!==zone&&e.b!==zone)continue;
    const next=e.a===zone?e.b:e.a;
    if(paths.has(next))continue;
    paths.set(next,[...path,e.a+'-'+e.b+(e.b===zone?'-reverse':'')]);
   }
  }
  for(const target of open){
   const path=paths.get(target.zone);
   if(!path||assigned.has(target.id)||pressure[target.face]>=pressure[source.face])continue;
   roles[source.id]='Inlet';roles[target.id]='Outlet';
   assigned.add(target.id);active.add(source.id);active.add(target.id+'-reverse');
   path.forEach(edge=>active.add(edge));
  }
 }
 // Additional inlets at the same facade pressure join the nearest active route.
 const flowingZones=new Set<number>();
 for(const e of links){
  const key=e.a+'-'+e.b;
  if(active.has(key)||active.has(key+'-reverse')){flowingZones.add(e.a);flowingZones.add(e.b);}
 }
 for(const w of open)if(roles[w.id])flowingZones.add(w.zone);
 for(const source of open){
  if(roles[source.id])continue;
  const queue=new Map<number,string[]>([[source.zone,[]]]);
  for(const [zone,path] of queue){
   if(flowingZones.has(zone)){
    roles[source.id]='Inlet';active.add(source.id);path.forEach(edge=>active.add(edge));break;
   }
   for(const e of links){
    if((e.id&&!state[e.id])||(e.a!==zone&&e.b!==zone))continue;
    const next=e.a===zone?e.b:e.a;
    if(!queue.has(next))queue.set(next,[...path,e.a+'-'+e.b+(e.b===zone?'-reverse':'')]);
   }
  }
 }
 const list=(role:string)=>windows.filter(w=>roles[w.id]===role).map(w=>'W'+w.path).join(', ');
 const label=active.size?`${list('Inlet')} in → ${list('Outlet')} out`:'No through-route';
 return {active,roles,label};
}
export const openingTour:Openings[]=[
 {west:true,east:true,doorA:true,doorB:true},
 {west:true,east:true,doorA:false,doorB:true},
 {west:true,east:true,w30:true,doorA:false,doorB:true},
 {w40:true,w31:true,doorA:true,doorB:true}
];
