import { useEffect, useMemo, useState } from "react";
import { listPendingLabActivityAttempts, saveLabActivityAttempt, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabPracticeRecord, type LabPracticeSyncRecord } from "../lib/labActivitySync";
import "./GeographyPracticalLab.css";

type Topic = "coordinates" | "scale" | "contours" | "climate" | "population";
const activities: {id:Topic;title:string;objective:string;instructions:string;limitation:string}[] = [
 {id:"coordinates",title:"Coordinates and grid references",objective:"Read latitude and longitude, identify hemispheres and explain why coordinates describe a location.",instructions:"Use the coordinate controls to locate a fictional place. Latitude measures angular distance north or south of the Equator; longitude measures east or west of the Prime Meridian.",limitation:"The example locations are fictional. Grid-reference conventions vary by map series; use the key and grid system printed on the map being studied."},
 {id:"scale",title:"Map scale and distance",objective:"Convert a measured map distance into a ground distance using a representative fraction.",instructions:"A map scale of 1:50,000 means one unit on the map represents 50,000 of the same units on the ground. Convert centimetres to kilometres carefully.",limitation:"This is a straight-line scale calculation. Route distance may be longer and map measurements can be affected by print or screen scaling."},
 {id:"contours",title:"Contour lines and relief",objective:"Interpret contour spacing, calculate relief and distinguish steep from gentle slopes.",instructions:"Contour lines join points of equal elevation. Close spacing indicates a steeper slope; wider spacing indicates a gentler slope.",limitation:"The profile is a simplified teaching model, not a surveyed terrain map. Contour intervals and symbols must be read from the map legend."},
 {id:"climate",title:"Climate graph interpretation",objective:"Compare monthly rainfall and temperature, identify seasonal patterns and support a conclusion with data.",instructions:"Explore a fictional monthly climate dataset. Identify the wettest month, warmest month and broad seasonal pattern.",limitation:"All climate values are synthetic and are not measurements from an Eswatini weather station or a climate normal."},
 {id:"population",title:"Population density and distribution",objective:"Calculate population density and compare the distribution of people across areas.",instructions:"Population density is population divided by land area. A high density does not by itself explain why people live in a place.",limitation:"The areas and figures are invented. Real demographic analysis requires a dated, authoritative census source and clearly defined boundaries."},
];
const rainfall=[22,28,48,66,91,118,132,110,84,62,39,25];
const temperature=[25,25,24,22,19,17,17,19,22,24,25,25];
function clamp(n:number,min:number,max:number){return Math.max(min,Math.min(max,n));}
export default function GeographyPracticalLab({studentId}:{studentId:string}){
 const [topic,setTopic]=useState<Topic>("coordinates");
 const [latitude,setLatitude]=useState(-26.3);
 const [longitude,setLongitude]=useState(31.1);
 const [mapCm,setMapCm]=useState(4.2);
 const [scale,setScale]=useState(50000);
 const [contour,setContour]=useState(20);
 const [low,setLow]=useState(840);
 const [high,setHigh]=useState(1120);
 const [month,setMonth]=useState(1);
 const [population,setPopulation]=useState(48000);
 const [area,setArea]=useState(120);
 const [response,setResponse]=useState("");
 const [saving,setSaving]=useState(false);
 const [status,setStatus]=useState("");
 const active=activities.find(a=>a.id===topic)!;
 const result=useMemo(()=>{
  if(topic==="coordinates")return {label:"Fictional location",value:Math.abs(latitude).toFixed(1)+"° "+(latitude<0?"S":"N")+", "+Math.abs(longitude).toFixed(1)+"° "+(longitude<0?"W":"E"),detail:"Latitude: "+(latitude<0?"Southern":"Northern")+" Hemisphere. Longitude: "+(longitude<0?"Western":"Eastern")+" Hemisphere."};
  if(topic==="scale"){const km=mapCm*scale/100000;return{label:"Ground distance",value:km.toFixed(2)+" km",detail:mapCm+" cm × "+scale.toLocaleString()+" = "+(mapCm*scale).toLocaleString()+" cm on the ground."};}
  if(topic==="contours")return{label:"Relief between selected points",value:(high-low)+" m",detail:"Contour interval: "+contour+" m. The elevation difference is "+(high-low)/contour+" contour intervals."};
  if(topic==="climate")return{label:"Selected month",value:"Month "+month+": "+rainfall[month-1]+" mm rainfall; "+temperature[month-1]+" °C",detail:"Wettest month: "+(rainfall.indexOf(Math.max(...rainfall))+1)+". Warmest month: "+(temperature.indexOf(Math.max(...temperature))+1)+"."};
  return{label:"Population density",value:(population/area).toFixed(1)+" people per km²",detail:population.toLocaleString()+" people ÷ "+area+" km²."};
 },[topic,latitude,longitude,mapCm,scale,contour,low,high,month,population,area]);
 useEffect(()=>{
  const syncPending=async()=>{if(!navigator.onLine)return;try{const pending=await listPendingLabActivityAttempts(studentId);for(const record of pending){if(!record.activityId.startsWith("geography-practical-"))continue;const payload=record.answer as {syncRecord?:LabPracticeSyncRecord};if(!payload.syncRecord)continue;await setLabActivityAttemptSyncStatus(studentId,record.id,"syncing",record.answer);const ok=await syncLabPracticeRecord(payload.syncRecord);await setLabActivityAttemptSyncStatus(studentId,record.id,ok?"synced":"error",record.answer);}}catch{/* Local attempts remain available for retry. */}};
  const onOnline=()=>{void syncPending()};void syncPending();window.addEventListener("online",onOnline);return()=>window.removeEventListener("online",onOnline);
 },[studentId]);
 function values(){return{latitude,longitude,mapDistanceCm:mapCm,representativeFraction:"1:"+scale,contourIntervalM:contour,lowerElevationM:low,upperElevationM:high,month,rainfallMm:rainfall[month-1],temperatureC:temperature[month-1],population,areaKm2:area};}
 async function save(){
  if(!response.trim()){setStatus("Add your interpretation before saving.");return;}
  setSaving(true);setStatus("");const id=crypto.randomUUID();const createdAt=new Date().toISOString();const snapshot=values();
  const syncRecord:LabPracticeSyncRecord={id,studentId,activityId:"geography-practical-"+topic,subjectName:"Geography",topic:active.title,materialSnapshot:{kind:"geography_practical",objective:active.objective,limitation:active.limitation,values:snapshot},responses:{interpretation:response.trim(),calculatedResult:result},correct:null,hintsUsed:0,assessmentType:"personal_practice",status:"submitted",createdAt,submittedAt:createdAt};
  const answer={syncRecord,topic,values:snapshot,interpretation:response.trim(),formativeOnly:true};
  try{await saveLabActivityAttempt({id,activityId:syncRecord.activityId,studentId,answer,correct:null,hintsUsed:0,createdAt,status:"submitted",syncStatus:"local",assessmentType:"personal_practice"});let message="Saved offline to your private Lab history.";if(navigator.onLine){await setLabActivityAttemptSyncStatus(studentId,id,"syncing",answer).catch(()=>undefined);const ok=await syncLabPracticeRecord(syncRecord);await setLabActivityAttemptSyncStatus(studentId,id,ok?"synced":"error",answer).catch(()=>undefined);message=ok?"Saved to your Lab history and synced.":"Saved locally. Cloud sync will retry when online.";}setStatus(message);}catch{setStatus("Could not save this attempt. Please try again.");}finally{setSaving(false);}
 }
 return <section className="geography-practical" aria-labelledby="geography-practical-title">
  <header><span className="geography-practical-eyebrow">GEOGRAPHY · PRACTICAL WORKSPACE</span><h3 id="geography-practical-title">Explore maps, landscapes and spatial data</h3><p>Work through guided map-reading and data interpretation activities. Each activity includes an objective, worked calculation or dataset, and a space to explain your reasoning.</p></header>
  <nav className="geography-practical-tabs" aria-label="Geography practical activities">{activities.map(a=><button key={a.id} type="button" className={topic===a.id?"active":""} aria-pressed={topic===a.id} onClick={()=>{setTopic(a.id);setResponse("");setStatus("");}}>{a.title}</button>)}</nav>
  <article className="geography-practical-card"><h4>{active.title}</h4><p><strong>Objective:</strong> {active.objective}</p><p>{active.instructions}</p>
   {topic==="coordinates"&&<div className="geography-practical-controls"><label>Latitude: {latitude.toFixed(1)}°<input type="range" min="-90" max="90" step=".1" value={latitude} onChange={e=>setLatitude(Number(e.target.value))}/></label><label>Longitude: {longitude.toFixed(1)}°<input type="range" min="-180" max="180" step=".1" value={longitude} onChange={e=>setLongitude(Number(e.target.value))}/></label></div>}
   {topic==="scale"&&<div className="geography-practical-controls"><label>Measured map distance: {mapCm.toFixed(1)} cm<input type="range" min=".5" max="20" step=".1" value={mapCm} onChange={e=>setMapCm(Number(e.target.value))}/></label><label>Representative fraction<select value={scale} onChange={e=>setScale(Number(e.target.value))}><option value="10000">1:10,000</option><option value="25000">1:25,000</option><option value="50000">1:50,000</option><option value="100000">1:100,000</option></select></label></div>}
   {topic==="contours"&&<div className="geography-practical-controls"><label>Contour interval: {contour} m<input type="range" min="5" max="50" step="5" value={contour} onChange={e=>setContour(Number(e.target.value))}/></label><label>Lower point elevation: {low} m<input type="range" min="0" max="1500" step={contour} value={low} onChange={e=>setLow(clamp(Number(e.target.value),0,Math.min(1500,high-contour)))}/></label><label>Higher point elevation: {high} m<input type="range" min={low+contour} max="2000" step={contour} value={high} onChange={e=>setHigh(Math.max(low+contour,Number(e.target.value)))}/></label><div className="geography-practical-profile" aria-label="Illustrative contour profile">{[low,low+contour,low+2*contour,high].map((v,i)=><span key={i} style={{height:Math.max(12,Math.min(100,v/20))+"%"}} title={v+" metres"}/>)}</div></div>}
   {topic==="climate"&&<div className="geography-practical-controls"><label>Month: {month}<input type="range" min="1" max="12" value={month} onChange={e=>setMonth(Number(e.target.value))}/></label><div className="geography-practical-climate" role="img" aria-label="Synthetic monthly rainfall and temperature dataset">{rainfall.map((v,i)=><div key={i} data-active={month===i+1}><span>{i+1}</span><i style={{height:(v/140*100)+"%"}}/><small>{temperature[i]}°</small></div>)}</div></div>}
   {topic==="population"&&<div className="geography-practical-controls"><label>Population: {population.toLocaleString()}<input type="range" min="1000" max="200000" step="1000" value={population} onChange={e=>setPopulation(Number(e.target.value))}/></label><label>Land area: {area} km²<input type="range" min="10" max="500" step="5" value={area} onChange={e=>setArea(Number(e.target.value))}/></label></div>}
   <output className="geography-practical-result"><span>{result.label}</span><strong>{result.value}</strong><small>{result.detail}</small></output>
   <aside className="geography-practical-note">{active.limitation}</aside>
   <label className="geography-practical-response"><span>Your interpretation</span><textarea rows={4} maxLength={2000} value={response} onChange={e=>setResponse(e.target.value)} placeholder="Use evidence from the map or dataset. Explain your method and one limitation."/></label>
   <button type="button" className="geography-practical-save" disabled={saving} onClick={()=>void save()}>{saving?"Saving…":"Save practice attempt"}</button>{status&&<p role="status">{status}</p>}
  </article><p className="geography-practical-footer">Personal formative practice only. These activities do not award official marks. Supplied climate and population data are synthetic and are not represented as official Eswatini datasets or syllabus-mapped examination tasks.</p>
 </section>;
}
