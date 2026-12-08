import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Atom, BookOpen, Brain, Calculator, CheckCircle2, Clock, Cloud, CloudOff, Grid3X3, Lightbulb, Pencil, Puzzle, RefreshCw, Search, ShieldCheck, Sparkles, TrendingUp, Trophy, Zap } from "lucide-react";
import { getPlannerDatabaseForUser, type CachedGameChallenge } from "../data/db";
import { getGameQueueSummary, queueGameResult, retryFailedGameResults, syncPendingGameResults, type GameQueueSummary } from "../lib/gameResultQueue";
import { getLocalPracticeRound } from "../data/localGamePractice";
import { supabase } from "../lib/supabase";
import "./StudentGamesPage.css";

type Game = { game_key: string; title: string; description: string; game_mode: "scored" | "local_only"; content_language: string; has_approved_content?: boolean };
type Challenge = { answer_type: string; instruction?: string; prompt?: string; hint?: string; word?: string; options?: string[]; sequence?: Array<number|null>; sentence?: string; clues?: string[]; items?: string[]; categories?: string[]; left?: string[]; right?: string[]; pairs?: Array<{label:string;value:string}>; cards?: string[]; numbers?: number[]; target?: number; hour_hand?: number; minute_hand?: number; word_length?: number; answer_key?: unknown; explanation?: string };
type Session = { session_id: string; game_key: string; challenge: Challenge; expires_at: string; localOnly?: boolean };
type Result = { score: number; max_score: number; xp_awarded: number; total_xp?: number; level?: number; new_badges?: string[] };
const localPrompts = {
  digital_charades: ["Brushing your teeth","A football goalkeeper","Planting a seed","A person riding a bicycle","A scientist doing an experiment","A teacher writing on a board","A bird building a nest","Someone making breakfast","A person swimming","A driver at a roundabout"],
  taboo_trivia: [
    {word:"OCEAN",taboo:["water","sea","waves"],hint:"A huge body of salt water"},
    {word:"LIBRARY",taboo:["books","read","borrow"],hint:"A quiet place for research"},
    {word:"THERMOMETER",taboo:["temperature","fever","degrees"],hint:"An instrument used in measurement"},
    {word:"PHOTOSYNTHESIS",taboo:["plants","sunlight","glucose"],hint:"A process in plant biology"},
    {word:"FRACTION",taboo:["numerator","denominator","divide"],hint:"A way to represent part of a whole"},
    {word:"GRAVITY",taboo:["fall","Earth","force"],hint:"A force that attracts objects"}
  ],
  the_rescue: [
    {word:"PLANET",hint:"A large object that orbits a star"},
    {word:"VOLCANO",hint:"A mountain that can release lava"},
    {word:"RAINBOW",hint:"A colourful arc seen after rain"},
    {word:"PYRAMID",hint:"A structure with a polygon base and triangular sides"},
    {word:"COMPASS",hint:"A tool that helps you find direction"},
    {word:"HABITAT",hint:"The natural home of a plant or animal"},
    {word:"EQUATOR",hint:"An imaginary line around the middle of Earth"},
    {word:"CIRCUIT",hint:"A complete path through which electricity can flow"},
    {word:"MAMMAL",hint:"An animal whose young are fed with milk"},
    {word:"TRIANGLE",hint:"A polygon with three sides"}
  ]
};
function firstRow<T>(value:T[]|T|null):T|null{return Array.isArray(value)?value[0]??null:value;}
function gameTone(game:Game):string {
  const tones:Record<string,string>={target_24:"amber",mental_math_sprint:"coral",number_sequence_runner:"cyan",grid_match:"violet",the_rescue:"emerald",word_snap:"blue",context_clues:"indigo",spelling_bee:"rose",time_anchor:"gold",who_am_i:"teal",memory_match:"purple",science_sorter:"lime",digital_charades:"pink",taboo_trivia:"orange"};
  return tones[game.game_key]??(game.game_mode==="scored"?"blue":"violet");
}
function gameIcon(game:Game) {
  switch(game.game_key) {
    case "target_24": return <Calculator size={20}/>;
    case "mental_math_sprint": return <Zap size={20}/>;
    case "number_sequence_runner": return <TrendingUp size={20}/>;
    case "grid_match": return <Grid3X3 size={20}/>;
    case "the_rescue": return <Search size={20}/>;
    case "word_snap": return <BookOpen size={20}/>;
    case "context_clues": return <Lightbulb size={20}/>;
    case "spelling_bee": return <Pencil size={20}/>;
    case "time_anchor": return <Clock size={20}/>;
    case "who_am_i": return <Brain size={20}/>;
    case "memory_match": return <Puzzle size={20}/>;
    case "science_sorter": return <Atom size={20}/>;
    default: return game.game_mode==="scored"?<Brain size={20}/>:<Sparkles size={20}/>;
  }
}
const gameLearningInfo: Record<string,{subject:string;skill:string}> = {
  target_24:{subject:"Mathematics",skill:"Number operations"},
  mental_math_sprint:{subject:"Mathematics",skill:"Mental arithmetic"},
  number_sequence_runner:{subject:"Mathematics",skill:"Patterns and sequences"},
  grid_match:{subject:"Mathematics",skill:"Multiplication and matching"},
  the_rescue:{subject:"English",skill:"Vocabulary and word knowledge"},
  word_snap:{subject:"English",skill:"Vocabulary"},
  context_clues:{subject:"English",skill:"Reading comprehension"},
  spelling_bee:{subject:"English",skill:"Spelling"},
  time_anchor:{subject:"Mathematics",skill:"Time and measurement"},
  who_am_i:{subject:"Science",skill:"Scientific concepts"},
  memory_match:{subject:"Cross-curricular",skill:"Memory and recall"},
  science_sorter:{subject:"Science",skill:"Classification"}
};
function normaliseAnswer(value:string,type:string):unknown {
  if(type==="number") return Number(value);
  if(type==="time") return value;
  if(type==="mapping") { try{return JSON.parse(value);}catch{return {};}}
  if(type==="accepted_expression") return value.replace(/\s+/g,"").replace(/×/g,"*").replace(/÷/g,"/").replace(/[−–]/g,"-");
  return value.trim();
}
function localAnswerMatches(actual:unknown,expected:unknown,type:string):boolean {
  if(type==="mapping"){
    if(!actual||!expected||typeof actual!=="object"||typeof expected!=="object")return false;
    const a=actual as Record<string,unknown>,e=expected as Record<string,unknown>;
    return Object.keys(a).length===Object.keys(e).length&&Object.entries(e).every(([key,value])=>a[key]===value);
  }
  if(type==="text")return String(actual).trim().toLocaleLowerCase()===String(expected).trim().toLocaleLowerCase();
  return Object.is(actual,expected);
}
async function verifyLearnerOwner(ownerId:string):Promise<void>{
  if(!supabase)throw new Error("Study Space cloud services are not available.");
  const {data,error}=await supabase.auth.getUser();
  if(error||data.user?.id!==ownerId)throw new Error("Your signed-in learner account changed. Reload Study Space before continuing.");
}
export default function StudentGamesPage({ownerId}:{ownerId:string|null}) {
  const [games,setGames]=useState<Game[]>([]);
  const [session,setSession]=useState<Session|null>(null);
  const [answer,setAnswer]=useState("");
  const [localGame,setLocalGame]=useState<Game|null>(null);
  const [localPrompt,setLocalPrompt]=useState("");
  const [localRescueGuesses,setLocalRescueGuesses]=useState<string[]>([]);
  const [localRescueWrong,setLocalRescueWrong]=useState(0);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [result,setResult]=useState<Result|null>(null);
  const [queue,setQueue]=useState<GameQueueSummary>({pending:0,syncing:0,synced:0,failed:0});
  const [startedAt,setStartedAt]=useState(0);
  const [revealed,setRevealed]=useState(false);
  const [rescuePattern,setRescuePattern]=useState("");
  const [rescueGuesses,setRescueGuesses]=useState<string[]>([]);
  const [rescueWrong,setRescueWrong]=useState(0);
  const [rescueFailed,setRescueFailed]=useState(false);
  const [online,setOnline]=useState(()=>typeof navigator==="undefined"||navigator.onLine);

  const refreshQueue=useCallback(async()=>{
    if(!ownerId)return;
    try{setQueue(await getGameQueueSummary(ownerId));}catch(e){setError(e instanceof Error?e.message:"Could not read saved game results.");}
  },[ownerId]);

  const loadGames=useCallback(async()=>{
    setLoading(true);setError("");
    if(ownerId){
      try{
        const db=getPlannerDatabaseForUser(ownerId);
        const cached=await db.gameCatalog.toArray();
        if(cached.length)setGames(cached.map(({cachedAt,...game})=>({...game,has_approved_content:game.game_mode==="local_only"||game.has_approved_content===true})));
        if(!supabase || !online){
          if(!cached.length)setError("Connect once to prepare the Study Space game catalogue for offline play.");
          setLoading(false);return;
        }
        const {data,error:rpcError}=await supabase.rpc("get_studyspace_game_catalog_with_availability");
        if(rpcError){
          if(!cached.length)setError(rpcError.message);
        }else{
          const rows=((data??[]) as Game[]).map(game=>({...game,has_approved_content:game.game_mode==="local_only"||game.has_approved_content===true}));
          await db.gameCatalog.bulkPut(rows.map(game=>({...game,cachedAt:new Date().toISOString()})));
          setGames(rows);
        }
      }catch(e){setError(e instanceof Error?e.message:"The game catalogue could not be loaded.");}
    }else if(!supabase){setError("Sign in to load the Study Space game catalogue.");}
    setLoading(false);
  },[ownerId,online]);

  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine);
    window.addEventListener("online",update);
    window.addEventListener("offline",update);
    return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);};
  },[]);
  useEffect(()=>{
    void loadGames();
    void refreshQueue();
    if(ownerId&&online){
      void syncPendingGameResults(ownerId).then(()=>refreshQueue()).catch(e=>setError(e instanceof Error?e.message:"Saved game results are waiting to sync."));
    }
  },[loadGames,refreshQueue,ownerId,online]);
  useEffect(()=>{
    if(!ownerId||!session||session.localOnly)return;
    void getPlannerDatabaseForUser(ownerId).gameResults.get(session.session_id).then(saved=>{
      if(saved?.status==="synced")setResult({score:saved.score??0,max_score:100,xp_awarded:saved.xpAwarded??0,total_xp:saved.totalXp,level:saved.level,new_badges:saved.newBadges??[]});
    }).catch(()=>{});
  },[ownerId,session?.session_id,queue.synced]);
  useEffect(()=>{
    if(session?.game_key!=="memory_match")return;
    setRevealed(true);
    const hide=window.setTimeout(()=>setRevealed(false),5000);
    return()=>window.clearTimeout(hide);
  },[session?.session_id]);
  const startLocalPractice=(game:Game)=>{
    const challenge=getLocalPracticeRound(game.game_key);
    if(!challenge){setError("A local practice round is not available for this game yet.");return;}
    setError("");setResult(null);setAnswer("");setRevealed(false);setLocalGame(null);
    setSession({session_id:"local-"+game.game_key+"-"+Date.now(),game_key:game.game_key,challenge,expires_at:new Date(Date.now()+60*60*1000).toISOString(),localOnly:true});
    setStartedAt(Date.now());
    setNotice("Practice mode only. This round is checked on this device and does not award official XP or send your answer to Study Space.");
  };

  const startGame=async(game:Game)=>{
    setError("");setNotice("");setResult(null);setAnswer("");setRevealed(false);
    if(game.game_mode==="local_only"){setLocalGame(game);setSession(null);setLocalRescueGuesses([]);setLocalRescueWrong(0);const prompts=game.game_key==="digital_charades"?localPrompts.digital_charades:localPrompts.taboo_trivia;setLocalPrompt(prompts[Math.floor(Math.random()*prompts.length)] as string);return;}
    if(game.game_key==="the_rescue"&&!online){const prompts=localPrompts.the_rescue;const prompt=prompts[Math.floor(Math.random()*prompts.length)];setLocalGame(game);setSession(null);setLocalPrompt(prompt.word);setLocalRescueGuesses([]);setLocalRescueWrong(0);setNotice("Offline practice only. This local round does not award XP; reconnect for a server-scored Rescue round.");return;}
    if(game.game_mode==="scored"&&game.has_approved_content!==true){
      if(game.game_key==="the_rescue"){const prompt=localPrompts.the_rescue[Math.floor(Math.random()*localPrompts.the_rescue.length)];setLocalGame(game);setSession(null);setLocalPrompt(prompt.word);setLocalRescueGuesses([]);setLocalRescueWrong(0);setNotice("Practice mode only. This local word round does not award official XP.");return;}
      startLocalPractice(game);return;
    }
    if(!ownerId){setError("Sign in to save your game progress.");return;}
    setBusy(true);
    try{
      const db=getPlannerDatabaseForUser(ownerId);
      if(supabase && online){
        await verifyLearnerOwner(ownerId);
        const requestId=crypto.randomUUID();
        const {data,error:rpcError}=await supabase.rpc("start_studyspace_game",{p_game_key:game.game_key,p_client_request_id:requestId});
        if(rpcError)throw rpcError;
        const row=firstRow(data as Session[]|Session|null);
        if(!row)throw new Error("The game server did not return a challenge.");
        const cached:CachedGameChallenge={id:row.session_id,sessionId:row.session_id,gameKey:row.game_key,challenge:row.challenge as unknown as Record<string,unknown>,expiresAt:row.expires_at,createdAt:new Date().toISOString()};
        await db.gameChallenges.put(cached);
        setSession(row);setStartedAt(Date.now());setLocalGame(null);setRescuePattern("_ ".repeat(row.challenge.word_length??0).trim());setRescueGuesses([]);setRescueWrong(0);setRescueFailed(false);
      }else{
        const cached=await db.gameChallenges.where("gameKey").equals(game.game_key).toArray();
        const queuedIds=new Set((await db.gameResults.toArray()).map(item=>item.sessionId));
        const valid=cached.filter(item=>new Date(item.expiresAt).getTime()>Date.now()&&!queuedIds.has(item.sessionId)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];
        if(!valid)throw new Error("No unused saved challenge is available offline. Connect briefly to prepare a round, then you can play it offline.");
        const cachedChallenge=valid.challenge as Challenge;
        setSession({session_id:valid.sessionId,game_key:valid.gameKey,challenge:cachedChallenge,expires_at:valid.expiresAt});
        setStartedAt(Date.now());setLocalGame(null);setRescuePattern("_ ".repeat(cachedChallenge.word_length??0).trim());setRescueGuesses([]);setRescueWrong(0);setRescueFailed(false);
        setNotice("Offline practice: this saved round can be submitted when your connection returns. XP is confirmed by the server.");
      }
    }catch(e){const message=e instanceof Error?e.message:"Could not start this game.";if(message.includes("No approved question is available for this game yet")){if(game.game_key==="the_rescue"){const prompt=localPrompts.the_rescue[Math.floor(Math.random()*localPrompts.the_rescue.length)];setLocalGame(game);setSession(null);setLocalPrompt(prompt.word);setLocalRescueGuesses([]);setLocalRescueWrong(0);setNotice("Practice mode only. This local word round does not award official XP.");}else startLocalPractice(game);}else setError(message);}
    finally{setBusy(false);}
  };

  const guessLetter=async(letter:string)=>{
    if(!ownerId||!session||!supabase||!online||rescueGuesses.includes(letter))return;
    setBusy(true);setError("");
    try{
      await verifyLearnerOwner(ownerId);
      const {data,error:rpcError}=await supabase.rpc("guess_studyspace_game_letter",{p_session_id:session.session_id,p_letter:letter});
      if(rpcError)throw rpcError;
      const row=firstRow(data as Array<{masked_word:string;incorrect_guesses:number;remaining_attempts:number;is_solved:boolean;is_failed:boolean}>|null);
      if(!row)throw new Error("The game server did not return the letter result.");
      setRescueGuesses(items=>[...items,letter]);
      setRescuePattern(row.masked_word);
      setRescueWrong(row.incorrect_guesses);
      if(row.is_solved)setAnswer(row.masked_word.replace(/\s/g,""));
      if(row.is_failed)setRescueFailed(true);
    }catch(e){setError(e instanceof Error?e.message:"The letter could not be checked.");}
    finally{setBusy(false);}
  };

  const submit=async()=>{
    if(!ownerId||!session)return;
    if(session.localOnly){
      setBusy(true);setError("");setNotice("");
      try{
        const value=normaliseAnswer(answer,session.challenge.answer_type);
        const correct=localAnswerMatches(value,session.challenge.answer_key,session.challenge.answer_type);
        setResult({score:correct?100:0,max_score:100,xp_awarded:0});
        setNotice(correct?"Correct. "+(session.challenge.explanation??"Well done."):"Not quite. "+(session.challenge.explanation??"Review the prompt and try another round."));
      }catch(e){setError(e instanceof Error?e.message:"Your practice answer could not be checked.");}
      finally{setBusy(false);}
      return;
    }
    setBusy(true);setError("");setNotice("");
    try{
      const duration=Math.max(1,Math.min(3600,Math.round((Date.now()-startedAt)/1000)));
      const value=normaliseAnswer(answer,session.challenge.answer_type);
      await queueGameResult(ownerId,{sessionId:session.session_id,gameKey:session.game_key,answer:value,durationSeconds:duration});
      if(online&&supabase){
        const synced=await syncPendingGameResults(ownerId,5);
        const db=getPlannerDatabaseForUser(ownerId);
        const saved=await db.gameResults.get(session.session_id);
        if(saved?.status==="synced"){
          setResult({score:saved.score??0,max_score:100,xp_awarded:saved.xpAwarded??0});
          setNotice("Your result has been verified and saved.");
        }else if(synced.failed){
          setNotice("Your answer is safely saved on this device. It will be retried when you reconnect.");
        }
      }else{
        setNotice("Answer saved on this device. Reconnect before this challenge expires to verify your score and XP.");
      }
      await refreshQueue();
    }catch(e){setError(e instanceof Error?e.message:"Your answer could not be saved.");}
    finally{setBusy(false);}
  };

  const prepareOfflineRounds=async()=>{
    if(!ownerId||!supabase||!online)return;
    setBusy(true);setError("");setNotice("");
    try{
      await verifyLearnerOwner(ownerId);
      const db=getPlannerDatabaseForUser(ownerId);
      const scored=games.filter(game=>game.game_mode==="scored"&&game.game_key!=="the_rescue"&&game.has_approved_content===true);
      let prepared=0;
      for(const game of scored){
        const requestId=crypto.randomUUID();
        const {data,error:rpcError}=await supabase.rpc("start_studyspace_game",{p_game_key:game.game_key,p_client_request_id:requestId});
        if(rpcError)throw rpcError;
        const row=firstRow(data as Session[]|Session|null);
        if(!row)throw new Error("The server did not return an offline challenge for "+game.title+".");
        await db.gameChallenges.put({id:row.session_id,sessionId:row.session_id,gameKey:row.game_key,challenge:row.challenge as unknown as Record<string,unknown>,expiresAt:row.expires_at,createdAt:new Date().toISOString()});
        prepared++;
      }
      setNotice(prepared+" scored games are prepared for offline play for the next seven days. The Rescue also has offline local practice; connect for its server-scored round.");
    }catch(e){setError(e instanceof Error?e.message:"Offline rounds could not be prepared.");}
    finally{setBusy(false);}
  };

  const retry=async()=>{
    if(!ownerId)return;setBusy(true);setError("");
    try{const retried=await retryFailedGameResults(ownerId);await syncPendingGameResults(ownerId,20);await refreshQueue();setNotice(retried>0?"Saved game results have been checked for synchronisation.":"No failed results could be retried. Expired challenges remain saved locally but cannot be scored; start a new round.");}
    catch(e){setError(e instanceof Error?e.message:"Could not retry saved results.");}
    finally{setBusy(false);}
  };

  const mappingItems=useMemo(()=>session?.challenge.items??session?.challenge.left??session?.challenge.cards??[],[session]);
  const mappingCategories=useMemo(()=>session?.challenge.categories??session?.challenge.right??session?.challenge.pairs?.map(pair=>pair.value)??[],[session]);
  const mappingValue=()=>{try{return JSON.parse(answer||"{}") as Record<string,string>;}catch{return {}; }};
  const setMapping=(key:string,value:string)=>setAnswer(JSON.stringify({...mappingValue(),[key]:value}));
  const renderChallenge=()=>{
    if(!session)return null;
    const c=session.challenge;
    return <div className="ss-game-question">
      {c.prompt&&<h3>{c.prompt}</h3>}
      {session.game_key==="time_anchor"&&typeof c.hour_hand==="number"&&typeof c.minute_hand==="number"&&<div className="ss-clock-wrap" aria-label="Analogue clock challenge"><svg viewBox="0 0 120 120" role="img" aria-label="Clock showing a time to read"><circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="3" opacity=".65"/>{Array.from({length:12},(_,i)=><line key={i} x1="60" y1="12" x2="60" y2="18" stroke="currentColor" strokeWidth="2" transform={`rotate(${i*30} 60 60)`}/>)}<line x1="60" y1="60" x2="60" y2="34" stroke="currentColor" strokeWidth="5" strokeLinecap="round" transform={`rotate(${c.hour_hand*30+c.minute_hand*0.5} 60 60)`}/><line x1="60" y1="60" x2="60" y2="18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" transform={`rotate(${c.minute_hand*30} 60 60)`}/><circle cx="60" cy="60" r="4" fill="currentColor"/></svg></div>}
      {c.sentence&&<p className="ss-game-sentence">{c.sentence}</p>}
      {c.word&&<p className="ss-game-word">{c.word}</p>}
      {c.hint&&<p className="ss-game-hint">Hint: {c.hint}</p>}
      {c.sequence&&<div className="ss-game-sequence">{c.sequence.map((n,i)=><span key={i}>{n??"?"}</span>)}</div>}
      {c.clues&&<ul>{c.clues.map((clue,i)=><li key={i}>{clue}</li>)}</ul>}
      {c.numbers&&<div className="ss-game-sequence">{c.numbers.map((n,i)=><span key={i}>{n}</span>)}<span>{c.target??24}</span></div>}
      {c.answer_type==="choice"&&<div className="ss-game-options">{(c.options??[]).map(option=><button type="button" className={answer===option?"selected":""} key={option} onClick={()=>setAnswer(option)}>{option}</button>)}</div>}
      {c.answer_type==="mapping"&&<div className="ss-game-mapping">{mappingItems.map(item=><label key={item}>{item}<select value={mappingValue()[item]??""} onChange={e=>setMapping(item,e.target.value)}><option value="">Choose match</option>{mappingCategories.map(category=><option key={category} value={category}>{category}</option>)}</select></label>)}</div>}
      {c.answer_type==="accepted_expression"&&<label className="ss-game-field">Your expression<input value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Use each number once with +, −, × or ÷"/></label>}
      {c.answer_type==="letter_guess"&&<div className="ss-hangman">
        <p className="ss-game-word" aria-live="polite">{rescuePattern}</p>
        {online&&supabase?<><p className="ss-game-muted">Incorrect guesses: {rescueWrong} / 6</p><div className="ss-hangman-letters">{"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(letter=><button type="button" key={letter} disabled={busy||rescueGuesses.includes(letter.toLowerCase())||rescueFailed||Boolean(answer)} onClick={()=>void guessLetter(letter.toLowerCase())}>{letter}</button>)}</div></>:<label className="ss-game-field">Your word (offline practice)<input value={answer} onChange={e=>setAnswer(e.target.value)} autoComplete="off"/></label>}
        {rescueFailed&&<p className="ss-game-error">No attempts remain. Start a new round to try another word.</p>}
      </div>}
      {["number","text","time"].includes(c.answer_type)&&<label className="ss-game-field">{c.answer_type==="number"?"Your answer":c.answer_type==="time"?"Time (HH:MM)":"Your word"}<input type={c.answer_type==="number"?"number":c.answer_type==="time"?"time":"text"} value={answer} onChange={e=>setAnswer(e.target.value)} autoComplete="off"/></label>}
      {c.answer_type==="mapping"&&c.cards&&<p className="ss-game-muted">{revealed?"Memorise the number sequence. It will hide shortly.":"The sequence is hidden. Use your memory to complete the matches."}</p>}
      {c.answer_type==="mapping"&&c.cards&&revealed&&<div className="ss-memory-pairs">{(c.categories??[]).map((value,i)=><span key={i}>{value}</span>)}</div>}
      <p className="ss-game-instruction">{c.instruction}</p>
      <button className="ss-game-primary" type="button" onClick={()=>void submit()} disabled={busy||!answer.trim()||rescueFailed}>{busy?"Saving…":"Submit answer"}</button>
    </div>;
  };

  if(localGame){
    const taboo=localGame.game_key==="taboo_trivia";
    const rescue=localGame.game_key==="the_rescue";
    const card=taboo?localPrompts.taboo_trivia.find(item=>item.word===localPrompt):null;
    const rescueCard=rescue?localPrompts.the_rescue.find(item=>item.word===localPrompt):null;
    const rescueSolved=rescue&&localPrompt.split("").every(letter=>localRescueGuesses.includes(letter));
    const rescueFailed=rescue&&localRescueWrong>=6;
    return <section className="ss-games-shell"><button className="ss-game-back" onClick={()=>{setLocalGame(null);setNotice("");}}><ArrowLeft size={16}/>All games</button><div className="ss-game-play"><span className="ss-game-eyebrow">{rescue?"OFFLINE PRACTICE · LOCAL ONLY":"PASS AND PLAY · LOCAL ONLY"}</span><h2>{localGame.title}</h2>{rescue?<><p className="ss-game-hint">Hint: {rescueCard?.hint}</p><div className="ss-local-rescue-word" aria-label="Hidden word">{localPrompt.split("").map((letter,index)=><span key={index}>{localRescueGuesses.includes(letter)||rescueFailed?letter:"_"}</span>)}</div><p>Incorrect guesses: {localRescueWrong} / 6</p><div className="ss-local-rescue-letters">{ "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(letter=><button type="button" key={letter} className={localRescueGuesses.includes(letter)?"selected":""} disabled={busy||localRescueGuesses.includes(letter)||Boolean(rescueSolved)||Boolean(rescueFailed)} onClick={()=>{if(!localRescueGuesses.includes(letter)){setLocalRescueGuesses(items=>[...items,letter]);if(!localPrompt.includes(letter))setLocalRescueWrong(value=>value+1);}}}>{letter}</button>)}</div>{rescueSolved&&<p role="status" className="ss-game-notice">Rescued! You found the word.</p>}{rescueFailed&&<p role="status" className="ss-game-notice">Round complete. The word was {localPrompt}.</p>}<button className="ss-game-primary" onClick={()=>{const next=localPrompts.the_rescue[Math.floor(Math.random()*localPrompts.the_rescue.length)];setLocalPrompt(next.word);setLocalRescueGuesses([]);setLocalRescueWrong(0);}}>New word</button></>:taboo?<><h3 className="ss-local-word">{localPrompt}</h3><p>Do not say: {(card?.taboo??[]).join(" · ")}</p><p>{card?.hint}</p></>:<><p>Act this out without speaking. Let the group guess.</p><h3 className="ss-local-word">{localPrompt}</h3></>}{!rescue&&<button className="ss-game-primary" onClick={()=>{const list=taboo?localPrompts.taboo_trivia:localPrompts.digital_charades;const next=list[Math.floor(Math.random()*list.length)];setLocalPrompt(taboo?(next as typeof localPrompts.taboo_trivia[number]).word:next as string);}}>Next prompt</button>}<p className="ss-game-muted">This activity stays on this device and does not award XP or send data to Study Space.</p></div></section>;
  }

  if(session){
    return <section className="ss-games-shell">
      <button className="ss-game-back" onClick={()=>setSession(null)}><ArrowLeft size={16}/>All games</button>
      <div className="ss-game-play"><span className="ss-game-eyebrow">STUDY SPACE GAMES · {online?"CONNECTED":"OFFLINE PRACTICE"}</span><h2>{games.find(g=>g.game_key===session.game_key)?.title??"Game"}</h2>
      {result?<div className="ss-game-result"><Trophy size={36}/><h3>{result.score} / {result.max_score}</h3>{session.localOnly?<p>Practice mode · No official XP awarded</p>:<><p>XP awarded: {result.xp_awarded}</p>{typeof result.total_xp==="number"&&<p>Total XP: {result.total_xp} · Level {result.level??1}</p>}{(result.new_badges??[]).length>0&&<p>New badge{result.new_badges!.length===1?"":"s"}: {result.new_badges!.join(", ")}</p>}</>}<button className="ss-game-primary" onClick={()=>{setSession(null);setResult(null);setNotice("");}}>Play another round</button></div>:renderChallenge()}
      {notice&&<p className="ss-game-notice" role="status">{notice}</p>}
      {error&&<p className="ss-game-error" role="alert">{error}</p>}
      </div>
    </section>;
  }

  return <section className="ss-games-shell">
    <div className="ss-game-sync"><span>{online?<Cloud size={16}/>:<CloudOff size={16}/>} {online?"Connected":"Offline"}</span><span><CheckCircle2 size={15}/> {queue.synced} synced</span><span>{queue.pending+queue.syncing} waiting</span>{queue.failed>0&&<button onClick={()=>void retry()} disabled={busy}><RefreshCw size={14}/> Retry {queue.failed}</button>}{online&&supabase&&<button onClick={()=>void prepareOfflineRounds()} disabled={busy||loading||!games.some(game=>game.game_mode==="scored"&&game.game_key!=="the_rescue"&&game.has_approved_content===true)}><Cloud size={14}/> Prepare offline rounds</button>}</div>
    {!online&&<p className="ss-game-notice">Offline mode: play prepared verified challenges or local practice rounds. Local practice does not award official XP; verified results sync when you reconnect.</p>}
    {games.some(game=>game.game_mode==="scored"&&game.has_approved_content!==true)&&<p className="ss-game-notice">Verified rounds are temporarily unavailable for some games. Local practice activities remain available where offered.</p>}
    {loading?<p role="status">Loading games…</p>:<div className="ss-games-grid">{games.map(game=><article className={`ss-game-card ss-game-card-${game.game_key}`} key={game.game_key}><div className={`ss-game-card-icon ss-game-art ss-game-tone-${gameTone(game)}`} aria-hidden="true">{gameIcon(game)}</div><span className="ss-game-eyebrow">{game.game_key==="the_rescue"&&!online?"LOCAL PRACTICE":game.game_mode==="scored"&&game.has_approved_content!==true?"PRACTICE MODE":game.game_mode==="scored"?"SCORED CHALLENGE":"PASS AND PLAY"}</span><div className="ss-game-meta"><span>{gameLearningInfo[game.game_key]?.subject??"General learning"}</span><span>{gameLearningInfo[game.game_key]?.skill??"Group activity"}</span><span>{game.game_mode==="scored"?"Difficulty varies by round":"Local activity"}</span></div><h3>{game.title}</h3><p>{game.description}</p><button className="ss-game-primary" onClick={()=>void startGame(game)} disabled={busy}>{busy?"Preparing…":game.game_key==="the_rescue"&&!online?"Play offline practice":game.game_mode==="scored"&&game.has_approved_content!==true?"Play practice":game.game_mode==="scored"?"Play game":"Start local game"}</button></article>)}</div>}
    {error&&<p className="ss-game-error" role="alert">{error}</p>}
    {notice&&<p className="ss-game-notice" role="status">{notice}</p>}
    <p className="ss-game-muted"><ShieldCheck size={15}/> Local practice rounds are starter exercises, not syllabus-specific exam questions. Practice rounds award no official XP; verified scores and XP are checked by Study Space. Offline results remain on this device until they can be submitted.</p>
  </section>;
}
