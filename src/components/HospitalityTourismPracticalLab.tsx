import { useEffect, useMemo, useState } from "react";
import type { LabActivityAttemptRecord } from "../data/db";
import { listPendingLabActivityAttempts, saveLabActivityAttempt, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabPracticeRecord, type LabPracticeSyncRecord } from "../lib/labActivitySync";
import "./HospitalityTourismPracticalLab.css";

type Tab = "menu" | "rooms" | "guest" | "tourism";
function newId() { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "hospitality-" + Date.now() + "-" + Math.random().toString(36).slice(2); }
function toSyncRecord(row: LabActivityAttemptRecord): LabPracticeSyncRecord {
  const answer = row.answer && typeof row.answer === "object" ? row.answer as Record<string, unknown> : {};
  return { id: row.id, studentId: row.studentId, activityId: row.activityId, subjectName: "Hospitality & Tourism", topic: String(answer.topic ?? "Hospitality practical"), materialSnapshot: { kind: "hospitality-tourism-practical", formative: true }, responses: { answer: row.answer }, correct: null, hintsUsed: row.hintsUsed, assessmentType: "personal_practice", status: row.status, createdAt: row.createdAt };
}
const scenarios = [
  { id: "late-arrival", title: "A guest arrives late", prompt: "A guest arrives after the expected check-in time. The room is ready, but the guest is frustrated by a travel delay.", best: "Acknowledge the inconvenience, confirm the reservation discreetly, explain the next steps and offer appropriate assistance.", principle: "Empathy, privacy, confirmation and clear communication." },
  { id: "dietary", title: "A dietary requirement", prompt: "A guest asks whether a dish contains an ingredient they must avoid. You are not certain of the recipe.", best: "Do not guess. Check the approved ingredient and allergen information with the kitchen and communicate the verified answer.", principle: "Never speculate about allergens; escalate and verify." },
  { id: "complaint", title: "A service complaint", prompt: "A guest says their meal is not what they ordered.", best: "Listen without interruption, apologise for the service issue, verify the order and coordinate a prompt correction.", principle: "Listen, verify, resolve and follow up." },
];
export default function HospitalityTourismPracticalLab({ studentId }: { studentId: string }) {
  const [tab,setTab]=useState<Tab>("menu");
  const [items,setItems]=useState([{name:"Main course",price:85,cost:32},{name:"Side dish",price:25,cost:9},{name:"Beverage",price:20,cost:6}]);
  const [covers,setCovers]=useState(40);
  const [rooms,setRooms]=useState(30);
  const [occupied,setOccupied]=useState(22);
  const [rate,setRate]=useState(850);
  const [nights,setNights]=useState(2);
  const [selectedScenario,setSelectedScenario]=useState(scenarios[0].id);
  const [response,setResponse]=useState("");
  const [arrival,setArrival]=useState("15:00");
  const [departure,setDeparture]=useState("10:00");
  const [guests,setGuests]=useState(2);
  const [saving,setSaving]=useState(false);
  const [feedback,setFeedback]=useState("");
  const [syncMessage,setSyncMessage]=useState("Your practical work is saved privately on this device and can sync when online.");
  const [tourismType,setTourismType]=useState("cultural");
  const [touristCount,setTouristCount]=useState(24);
  const [guideCapacity,setGuideCapacity]=useState(8);

  const menuTotals=useMemo(()=>({revenue:items.reduce((s,x)=>s+x.price,0),cost:items.reduce((s,x)=>s+x.cost,0)}),[items]);
  const foodCostPercent=menuTotals.revenue ? menuTotals.cost/menuTotals.revenue*100 : 0;
  const occupancy=rooms ? occupied/rooms*100 : 0;
  const roomRevenue=occupied*rate*nights;
  const roomNights=rooms*nights;
  const scenario=scenarios.find(x=>x.id===selectedScenario) ?? scenarios[0];
  const tourGroups=Math.ceil(touristCount/Math.max(1,guideCapacity));

  useEffect(()=>{
    let active=true;
    const syncPending=async()=>{
      if(!navigator.onLine)return;
      try{
        const pending=await listPendingLabActivityAttempts(studentId);
        for(const row of pending.filter(x=>x.activityId.startsWith("hospitality-tourism-"))){
          if(!active)return;
          await setLabActivityAttemptSyncStatus(studentId,row.id,"syncing",row.answer);
          const ok=await syncLabPracticeRecord(toSyncRecord(row));
          if(active)await setLabActivityAttemptSyncStatus(studentId,row.id,ok?"synced":"error",row.answer);
        }
        if(active)setSyncMessage("Pending Hospitality & Tourism attempts have been checked for synchronisation.");
      }catch{if(active)setSyncMessage("Your work remains saved locally. Cloud sync will retry when available.");}
    };
    void syncPending();window.addEventListener("online",syncPending);
    return()=>{active=false;window.removeEventListener("online",syncPending);};
  },[studentId]);

  const save=async(activity:string,topic:string,answer:Record<string,unknown>)=>{
    setSaving(true);setFeedback("");
    const createdAt=new Date().toISOString();
    const row:LabActivityAttemptRecord={id:newId(),activityId:"hospitality-tourism-"+activity,studentId,answer:{topic,...answer},correct:null,hintsUsed:0,createdAt,status:"submitted",syncStatus:"local",assessmentType:"personal_practice"};
    try{
      await saveLabActivityAttempt(row);
      if(navigator.onLine){
        await setLabActivityAttemptSyncStatus(studentId,row.id,"syncing",row.answer);
        const ok=await syncLabPracticeRecord(toSyncRecord(row));
        await setLabActivityAttemptSyncStatus(studentId,row.id,ok?"synced":"error",row.answer);
        setSyncMessage(ok?"Saved on this device and synchronised.":"Saved locally; cloud sync will retry.");
      }else setSyncMessage("Saved offline. It will sync when your connection returns.");
      setFeedback("Saved to your private Lab history. This is formative practice, not an official assessment.");
    }catch{setFeedback("Could not save this attempt. Please try again.");}
    finally{setSaving(false);}
  };
  const updateItem=(index:number,key:"price"|"cost",value:number)=>setItems(current=>current.map((item,i)=>i===index?{...item,[key]:Math.max(0,Math.min(100000,value))}:item));

  return <section className="ht-practical" aria-labelledby="ht-title">
    <header className="ht-header"><span className="ht-eyebrow">SERVICE &amp; TOURISM WORKSHOP</span><h2 id="ht-title">Hospitality &amp; Tourism Practical Studio</h2><p>Practise operational calculations, guest communication and responsible visitor planning through guided scenarios. This is a learning simulator, not a live hotel, restaurant or booking system.</p><small role="status">{syncMessage}</small></header>
    <nav className="ht-tabs" aria-label="Hospitality practical areas">
      {([{id:"menu",label:"Menu costing"},{id:"rooms",label:"Room operations"},{id:"guest",label:"Guest service"},{id:"tourism",label:"Tourism planning"}] as const).map(x=><button type="button" key={x.id} className={tab===x.id?"active":""} onClick={()=>setTab(x.id)}>{x.label}</button>)}
    </nav>
    {tab==="menu"&&<div className="ht-grid"><article className="ht-panel"><span className="ht-step">01 · FOOD &amp; BEVERAGE</span><h3>Menu cost and selling price</h3><p>Enter illustrative ingredient costs and selling prices. Compare the food-cost percentage for the sample menu.</p>
      <div className="ht-menu-table"><div className="ht-menu-row ht-menu-head"><span>Menu item</span><span>Selling price (E)</span><span>Cost (E)</span></div>{items.map((item,i)=><div className="ht-menu-row" key={item.name}><strong>{item.name}</strong><input aria-label={item.name+" selling price"} type="number" min="0" value={item.price} onChange={e=>updateItem(i,"price",Number(e.target.value))}/><input aria-label={item.name+" cost"} type="number" min="0" value={item.cost} onChange={e=>updateItem(i,"cost",Number(e.target.value))}/></div>)}</div>
      <div className="ht-result-grid"><div className="ht-result"><span>Total selling price</span><strong>E{menuTotals.revenue.toFixed(2)}</strong></div><div className="ht-result"><span>Total direct cost</span><strong>E{menuTotals.cost.toFixed(2)}</strong></div><div className="ht-result"><span>Food-cost percentage</span><strong>{foodCostPercent.toFixed(1)}%</strong></div><div className="ht-result"><span>Gross contribution</span><strong>E{(menuTotals.revenue-menuTotals.cost).toFixed(2)}</strong></div></div>
      <label>Expected covers<input type="number" min="1" max="500" value={covers} onChange={e=>setCovers(Math.max(1,Math.min(500,Number(e.target.value)||1)))}/></label><p className="ht-note">Food-cost percentage = direct food cost ÷ selling price × 100. This simplified example excludes labour, overheads, tax, waste and service charges.</p>
      <button type="button" disabled={saving} onClick={()=>void save("menu-costing","Menu costing",{items,covers,...menuTotals,foodCostPercent,contribution:menuTotals.revenue-menuTotals.cost})}>Save menu-costing exercise</button>
    </article><aside className="ht-panel ht-side"><h3>Cost-control checklist</h3><ul><li>Use standard recipes and portion sizes.</li><li>Record current supplier prices.</li><li>Account for edible yield and preparation waste.</li><li>Review selling price against the full operating cost.</li><li>Check food safety and allergen procedures separately.</li></ul></aside></div>}
    {tab==="rooms"&&<div className="ht-grid"><article className="ht-panel"><span className="ht-step">02 · FRONT OFFICE</span><h3>Room occupancy and revenue</h3><p>Adjust the sample property's available rooms, occupied rooms, nightly rate and stay length.</p>
      <div className="ht-fields"><label>Available rooms<input type="number" min="1" max="500" value={rooms} onChange={e=>{const n=Math.max(1,Math.min(500,Number(e.target.value)||1));setRooms(n);setOccupied(v=>Math.min(v,n));}}/></label><label>Occupied rooms<input type="number" min="0" max={rooms} value={occupied} onChange={e=>setOccupied(Math.max(0,Math.min(rooms,Number(e.target.value)||0)))}/></label><label>Average room rate (E)<input type="number" min="0" value={rate} onChange={e=>setRate(Math.max(0,Number(e.target.value)||0))}/></label><label>Number of nights<input type="number" min="1" max="30" value={nights} onChange={e=>setNights(Math.max(1,Math.min(30,Number(e.target.value)||1)))}/></label></div>
      <div className="ht-meter"><div style={{width:occupancy+"%"}}/></div><div className="ht-result-grid"><div className="ht-result"><span>Occupancy rate</span><strong>{occupancy.toFixed(1)}%</strong></div><div className="ht-result"><span>Room revenue</span><strong>E{roomRevenue.toLocaleString("en-SZ",{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></div><div className="ht-result"><span>Available room nights</span><strong>{roomNights}</strong></div><div className="ht-result"><span>RevPAR (sample)</span><strong>E{(rooms?roomRevenue/roomNights:0).toFixed(2)}</strong></div></div>
      <p className="ht-note">This example assumes the occupied-room count remains constant over the selected nights. Real occupancy and RevPAR reporting use actual room-night and revenue records.</p><button type="button" disabled={saving} onClick={()=>void save("room-operations","Room occupancy and revenue",{rooms,occupied,rate,nights,occupancy,roomRevenue,roomNights,revpar:roomRevenue/roomNights})}>Save room-operations exercise</button>
    </article><aside className="ht-panel ht-side"><h3>Reservation workflow</h3><ol><li>Receive the booking enquiry.</li><li>Check availability and room type.</li><li>Confirm guest details securely.</li><li>Communicate rates, terms and arrival details.</li><li>Update the reservation record and prepare for arrival.</li><li>Protect guest information throughout the process.</li></ol><p className="ht-note">No actual reservations are created or changed here.</p></aside></div>}
    {tab==="guest"&&<div className="ht-grid"><article className="ht-panel"><span className="ht-step">03 · GUEST RELATIONS</span><h3>Service recovery role-play</h3><label>Choose a scenario<select value={selectedScenario} onChange={e=>{setSelectedScenario(e.target.value);setResponse("");}}>{scenarios.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label><div className="ht-scenario"><strong>{scenario.title}</strong><p>{scenario.prompt}</p></div><label>Your proposed response<textarea rows={5} value={response} onChange={e=>setResponse(e.target.value)} placeholder="Write how you would respond professionally and what action you would take."/></label><details className="ht-guidance"><summary>Reveal service principles</summary><p>{scenario.principle}</p><p><strong>Example approach:</strong> {scenario.best}</p></details><button type="button" disabled={saving||!response.trim()} onClick={()=>void save("guest-service","Guest service role-play",{scenarioId:scenario.id,scenario:scenario.prompt,response})}>Save role-play response</button></article><aside className="ht-panel ht-side"><h3>Professional service standards</h3><ul><li>Use respectful, clear language.</li><li>Listen and confirm the guest's concern.</li><li>Protect confidentiality and personal data.</li><li>Never promise an outcome beyond your authority.</li><li>Escalate safety, health and allergen concerns.</li></ul></aside></div>}
    {tab==="tourism"&&<div className="ht-grid"><article className="ht-panel"><span className="ht-step">04 · VISITOR MANAGEMENT</span><h3>Responsible tour-group planning</h3><label>Experience type<select value={tourismType} onChange={e=>setTourismType(e.target.value)}><option value="cultural">Cultural heritage visit</option><option value="nature">Nature-based visit</option><option value="urban">Urban heritage walk</option><option value="adventure">Adventure activity</option></select></label><div className="ht-fields"><label>Visitors<input type="number" min="1" max="500" value={touristCount} onChange={e=>setTouristCount(Math.max(1,Math.min(500,Number(e.target.value)||1)))}/></label><label>Visitors per guide (planning assumption)<input type="number" min="1" max="30" value={guideCapacity} onChange={e=>setGuideCapacity(Math.max(1,Math.min(30,Number(e.target.value)||1)))}/></label></div><div className="ht-result-grid"><div className="ht-result"><span>Guide groups required</span><strong>{tourGroups}</strong></div><div className="ht-result"><span>Experience</span><strong>{tourismType==="nature"?"Nature":tourismType==="cultural"?"Cultural":tourismType==="urban"?"Urban heritage":"Adventure"}</strong></div></div><p className="ht-note">Group size is a planning assumption, not a legal or site-specific limit. Confirm local permissions, accessibility, conservation rules, operator standards and emergency arrangements before a real visit.</p><button type="button" disabled={saving} onClick={()=>void save("tourism-planning","Responsible tourism group planning",{tourismType,touristCount,guideCapacity,tourGroups})}>Save tourism-planning exercise</button></article><aside className="ht-panel ht-side"><h3>Responsible tourism checklist</h3><ul><li>Respect local communities, culture and consent.</li><li>Follow site rules and conservation guidance.</li><li>Plan accessibility, transport and safe group movement.</li><li>Provide accurate information; do not invent heritage facts.</li><li>Prepare emergency contacts and contingency plans.</li></ul></aside></div>}
    {feedback&&<p className="ht-feedback" role="status">{feedback}</p>}
    <p className="ht-disclaimer">All datasets and scenarios are illustrative learning examples. Attempts are private formative practice, not official marks. This workspace does not process payments, store real guest bookings or replace food-safety training, property procedures or qualified supervision.</p>
  </section>;
}
