import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BookOpen, Bookmark, CheckCircle2, ChevronLeft, ChevronRight, Search, Type } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './ReadingLibrary.css'
type GlossaryEntry = { term:string; definition:string; translation?:string; example?:string }
type Question = { id:string; chapter_id:string; question_type:string; prompt:string; options:string[]; language:string; skill:string; difficulty:string; sort_order:number; status:string }
type Chapter = { id:string; book_id:string; chapter_number:number; title:string; body:string; word_count:number; glossary?:GlossaryEntry[]; studyspace_book_chapter_questions?:Question[] }
type Book = { id:string; slug:string; title:string; author:string; language:string; genre:string; education_level:string; reading_length:'short'|'medium'|'long'; synopsis:string; learning_outcomes:string[]; estimated_read_minutes:number; glossary?:GlossaryEntry[]; studyspace_book_chapters:Chapter[] }
type Progress = { last_chapter:number; bookmark_chapter:number|null; completed_chapters:number[]; updated_at:string }
type LocalProgress = Record<string,Progress>
type QuestionFeedback = { is_correct?:boolean; correct_answer?:unknown; explanation?:string; attempt_number?:number; error?:string }
type Cached = { id:string; books:Book[]; saved_at:string }
const CACHE_DB='studyspace-reading-cache-v1'
const openCache=()=>new Promise<IDBDatabase>((resolve,reject)=>{const request=indexedDB.open(CACHE_DB,1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('books'))request.result.createObjectStore('books',{keyPath:'id'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
async function readCache(owner:string):Promise<Cached|null>{const db=await openCache();return new Promise((resolve,reject)=>{const request=db.transaction('books','readonly').objectStore('books').get(owner);request.onsuccess=()=>resolve((request.result as Cached)||null);request.onerror=()=>reject(request.error)})}
async function writeCache(value:Cached){const db=await openCache();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('books','readwrite');tx.objectStore('books').put(value);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}
const progressKey=(owner:string)=>'studyspace:reading-progress:'+owner
const formatAnswer=(value:unknown)=>typeof value==='string'?value:JSON.stringify(value)
const emptyProgress=():Progress=>({last_chapter:1,bookmark_chapter:null,completed_chapters:[],updated_at:'1970-01-01T00:00:00.000Z'})
function readLocalProgress(owner:string):LocalProgress{try{const parsed=JSON.parse(localStorage.getItem(progressKey(owner))||'{}');if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {};return Object.fromEntries(Object.entries(parsed).map(([id,value])=>{const item=value&&typeof value==='object'?value as Partial<Progress>:{};return [id,{last_chapter:Math.max(1,Number(item.last_chapter)||1),bookmark_chapter:item.bookmark_chapter?Math.max(1,Number(item.bookmark_chapter)):null,completed_chapters:Array.isArray(item.completed_chapters)?[...new Set(item.completed_chapters.map(Number).filter(n=>Number.isInteger(n)&&n>0))]:[],updated_at:typeof item.updated_at==='string'?item.updated_at:emptyProgress().updated_at}]}))}catch{return {}}}
export default function ReadingLibrary(){
 const [owner,setOwner]=useState(''),[books,setBooks]=useState<Book[]>([]),[active,setActive]=useState<Book|null>(null),[chapterNumber,setChapterNumber]=useState(1),[progressByBook,setProgressByBook]=useState<LocalProgress>({}),[search,setSearch]=useState(''),[genre,setGenre]=useState('All'),[language,setLanguage]=useState('All'),[fontScale,setFontScale]=useState(1),[loading,setLoading]=useState(true),[offline,setOffline]=useState(typeof navigator!=='undefined'&&!navigator.onLine),[notice,setNotice]=useState(''),[answers,setAnswers]=useState<Record<string,string>>({}),[feedback,setFeedback]=useState<Record<string,QuestionFeedback>>({}),[submitting,setSubmitting]=useState<Record<string,boolean>>({})
 const progress=active?(progressByBook[active.id]||emptyProgress()):emptyProgress()
 const genres=useMemo(()=>['All',...Array.from(new Set(books.map(book=>book.genre))).sort()],[books])
 const visibleBooks=useMemo(()=>books.filter(book=>(genre==='All'||book.genre===genre)&&(language==='All'||book.language===language)&&[book.title,book.author,book.genre,book.synopsis].join(' ').toLowerCase().includes(search.toLowerCase())),[books,genre,language,search])
 const chapters=active?.studyspace_book_chapters||[],currentChapter=chapters.find(chapter=>chapter.chapter_number===chapterNumber)||chapters[0]||null
 const currentQuestions=(currentChapter?.studyspace_book_chapter_questions||[]).filter(question=>question.status==='published').sort((a,b)=>a.sort_order-b.sort_order)
 const currentGlossary=currentChapter?.glossary?.length?currentChapter.glossary:(active?.glossary||[])
 const load=useCallback(async()=>{
  const client=supabase
  if(!client){setNotice('The reading library is not connected yet.');setLoading(false);return}
  setLoading(true)
  const {data:sessionData}=await client.auth.getSession(),userId=sessionData.session?.user.id||''
  if(!userId){setNotice('Sign in to open your reading library.');setLoading(false);return}
  setOwner(userId)
  const local=readLocalProgress(userId)
  const {data,error}=await client.from('studyspace_books').select('id,slug,title,author,language,genre,education_level,reading_length,synopsis,learning_outcomes,estimated_read_minutes,glossary,studyspace_book_chapters(id,book_id,chapter_number,title,body,word_count,glossary,studyspace_book_chapter_questions(id,chapter_id,question_type,prompt,options,language,skill,difficulty,sort_order,status))').eq('status','published').order('title')
  let nextBooks:Book[]=[]
  if(!error&&data){
   nextBooks=(data as unknown as Book[]).map(book=>({...book,studyspace_book_chapters:[...(book.studyspace_book_chapters||[])].sort((a,b)=>a.chapter_number-b.chapter_number)}))
   try{await writeCache({id:userId,books:nextBooks,saved_at:new Date().toISOString()})}catch{}
   const {data:cloudRows}=await client.from('studyspace_book_progress').select('book_id,last_chapter,bookmark_chapter,completed_chapters,updated_at').eq('learner_id',userId)
   const cloud:LocalProgress={}
   for(const row of cloudRows||[])cloud[row.book_id]={last_chapter:Number(row.last_chapter)||1,bookmark_chapter:row.bookmark_chapter,completed_chapters:Array.isArray(row.completed_chapters)?row.completed_chapters:[],updated_at:row.updated_at||emptyProgress().updated_at}
   const merged:LocalProgress={...cloud}
   for(const [bookId,value] of Object.entries(local))if(!cloud[bookId]||Date.parse(value.updated_at)>Date.parse(cloud[bookId].updated_at))merged[bookId]=value
   setProgressByBook(merged);try{localStorage.setItem(progressKey(userId),JSON.stringify(merged))}catch{}
   const pending=Object.entries(merged).filter(([bookId,value])=>!cloud[bookId]||Date.parse(value.updated_at)>Date.parse(cloud[bookId].updated_at))
   if(pending.length&&navigator.onLine)await Promise.all(pending.map(([bookId,value])=>client.from('studyspace_book_progress').upsert({learner_id:userId,book_id:bookId,last_chapter:value.last_chapter,bookmark_chapter:value.bookmark_chapter,completed_chapters:value.completed_chapters,updated_at:value.updated_at},{onConflict:'learner_id,book_id'})))
   setOffline(false);setNotice('')
  }else{
   const cached=await readCache(userId).catch(()=>null);nextBooks=cached?.books||[];setProgressByBook(local);setOffline(true);setNotice(nextBooks.length?'Offline reading mode · showing the last library synced on this device.':'The library could not be reached and no offline books are saved yet.')
  }
  setBooks(nextBooks);setActive(previous=>previous?nextBooks.find(book=>book.id===previous.id)||null:null);setLoading(false)
 },[])
 useEffect(()=>{void load()},[load])
 useEffect(()=>{const onOnline=()=>{setOffline(false);void load()},onOffline=()=>setOffline(true);window.addEventListener('online',onOnline);window.addEventListener('offline',onOffline);return()=>{window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline)}},[load])
 async function saveProgress(next:Progress,bookId=active?.id){
  const client=supabase
  if(!bookId)return
  const stamped={...next,updated_at:new Date().toISOString()}
  setProgressByBook(current=>{const merged={...current,[bookId]:stamped};if(owner){try{localStorage.setItem(progressKey(owner),JSON.stringify(merged))}catch{}}return merged})
  if(!owner||!client||!navigator.onLine){setNotice('Progress saved on this device and will sync when you reconnect.');return}
  const {error}=await client.from('studyspace_book_progress').upsert({learner_id:owner,book_id:bookId,last_chapter:stamped.last_chapter,bookmark_chapter:stamped.bookmark_chapter,completed_chapters:stamped.completed_chapters,updated_at:stamped.updated_at},{onConflict:'learner_id,book_id'})
  setNotice(error?'Progress is saved on this device and will sync later.':'Reading progress synced.')
 }
 function openBook(book:Book){setActive(book);const saved=progressByBook[book.id]||emptyProgress();setChapterNumber(Math.max(1,Math.min(book.studyspace_book_chapters.length||1,saved.bookmark_chapter||saved.last_chapter||1)));setAnswers({});setFeedback({});setSubmitting({});setNotice('')}
 function chooseChapter(number:number){const safe=Math.max(1,Math.min(chapters.length,number));setChapterNumber(safe);void saveProgress({...progress,last_chapter:safe})}
 function toggleComplete(){if(!currentChapter)return;const done=new Set(progress.completed_chapters);if(done.has(currentChapter.chapter_number))done.delete(currentChapter.chapter_number);else done.add(currentChapter.chapter_number);void saveProgress({...progress,completed_chapters:[...done],last_chapter:currentChapter.chapter_number})}
 function toggleBookmark(){if(!currentChapter)return;void saveProgress({...progress,bookmark_chapter:progress.bookmark_chapter===currentChapter.chapter_number?null:currentChapter.chapter_number,last_chapter:currentChapter.chapter_number})}
 async function submitAnswer(question:Question){
  const answer=(answers[question.id]||'').trim()
  if(!answer){setFeedback(current=>({...current,[question.id]:{error:'Choose or enter an answer first.'}}));return}
  if(!supabase||!owner||!navigator.onLine){setNotice('Connect to the internet to submit and mark comprehension answers. Your reading progress remains available offline.');return}
  setSubmitting(current=>({...current,[question.id]:true}))
  try{
   const {data,error}=await supabase.rpc('submit_studyspace_book_answer',{p_question_id:question.id,p_answer:answer})
   if(error)setFeedback(current=>({...current,[question.id]:{error:error.message}}))
   else{
    const row=(Array.isArray(data)?data[0]:data) as {is_correct:boolean;correct_answer:unknown;explanation:string;attempt_number:number}|null
    if(!row)setFeedback(current=>({...current,[question.id]:{error:'The answer could not be marked. Please try again.'}}))
    else setFeedback(current=>({...current,[question.id]:{is_correct:row.is_correct,correct_answer:row.correct_answer,explanation:row.explanation,attempt_number:row.attempt_number}}))
   }
  }catch(submitError){
   setFeedback(current=>({...current,[question.id]:{error:submitError instanceof Error?submitError.message:'The answer could not be submitted.'}}))
  }finally{
   setSubmitting(current=>({...current,[question.id]:false}))
  }
 }
 if(active)return <section className="reading-library"><header className="reading-topbar"><button type="button" className="reading-back" onClick={()=>setActive(null)}><ArrowLeft size={17}/> Library</button><div><span>{active.language} · {active.genre}</span><strong>{active.title}</strong></div><div className="reading-type-controls"><button type="button" aria-label="Decrease text size" onClick={()=>setFontScale(v=>Math.max(.85,v-.1))}>A−</button><Type size={16}/><button type="button" aria-label="Increase text size" onClick={()=>setFontScale(v=>Math.min(1.4,v+.1))}>A+</button></div></header><div className="reading-book-layout"><aside className="reading-chapter-list"><div className="reading-book-cover"><BookOpen size={26}/><strong>{active.title}</strong><span>{active.author}</span></div><p>CONTENTS</p>{chapters.map(chapter=><button type="button" key={chapter.id} className={chapter.chapter_number===currentChapter?.chapter_number?'selected':''} onClick={()=>chooseChapter(chapter.chapter_number)}><span>{String(chapter.chapter_number).padStart(2,'0')}</span>{chapter.title}{progress.completed_chapters.includes(chapter.chapter_number)&&<CheckCircle2 size={14}/>}</button>)}</aside><article className="reading-page"><div className="reading-chapter-kicker">CHAPTER {currentChapter?.chapter_number||1} OF {chapters.length}</div><h1>{currentChapter?.title||'No chapter available'}</h1><div className="reading-prose" style={{fontSize:(1.05*fontScale)+'rem'}}>{(currentChapter?.body||'This book has no published chapters yet.').split(/\n{2,}/).map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div>
 {currentGlossary.length>0&&<section className="reading-glossary"><div className="reading-section-heading"><h2>Vocabulary for revision</h2><span>{active.language==='siSwati'?'siSwati · English':'English · siSwati'}</span></div><div className="reading-glossary-grid">{currentGlossary.map((entry,index)=><article className="reading-glossary-entry" key={entry.term+index}><strong>{entry.term}</strong><p>{entry.definition}</p>{entry.translation&&<small>Translation: {entry.translation}</small>}{entry.example&&<small>Example: {entry.example}</small>}</article>)}</div></section>}
 <section className="reading-comprehension"><div className="reading-section-heading"><div><h2>{active.language==='siSwati'?'siSwati revision':'English comprehension'}</h2><p>Check what you understood from this chapter. Your answers are marked securely.</p></div><span>{currentQuestions.length} questions</span></div>
 {currentQuestions.length?currentQuestions.map((question,index)=>{const selected=answers[question.id]||'';const result=feedback[question.id];const options=Array.isArray(question.options)?question.options.map(String):[];return <article className="reading-question" key={question.id}><div className="reading-question-meta"><span>QUESTION {index+1}</span><span>{question.skill.replace('_',' ')} · {question.difficulty}</span></div><h3>{question.prompt}</h3>
 {question.question_type==='multiple_choice'||question.question_type==='true_false'?<div className="reading-question-options">{options.map((option,optionIndex)=><button type="button" key={optionIndex} className={'reading-question-option'+(selected===option?' selected':'')} aria-pressed={selected===option} onClick={()=>{setAnswers(current=>({...current,[question.id]:option}));setFeedback(current=>({...current,[question.id]:{}}))}}>{option}</button>)}</div>:<input className="reading-answer-input" type="text" value={selected} maxLength={500} onChange={e=>{setAnswers(current=>({...current,[question.id]:e.target.value}));setFeedback(current=>({...current,[question.id]:{}}))}} placeholder={question.question_type==='fill_blank'?'Complete the missing word or phrase':'Write your answer'} />}
 <div className="reading-question-submit"><button type="button" className="reading-submit-answer" onClick={()=>void submitAnswer(question)} disabled={!!submitting[question.id]||!selected.trim()||offline}>{submitting[question.id]?'Checking…':'Check answer'}</button>{offline&&<small>Connect to submit answers</small>}</div>
 {result?.error&&<p className="reading-question-feedback incorrect" role="alert">{result.error}</p>}
 {result?.is_correct!==undefined&&<div className={'reading-question-feedback '+(result.is_correct?'correct':'incorrect')} role="status"><strong>{result.is_correct?'Correct — well done.':'Not quite. Review the explanation.'}</strong><span>Correct answer: {formatAnswer(result.correct_answer)}</span>{result.explanation&&<p>{result.explanation}</p>}<small>Attempt {result.attempt_number}</small></div>}
 </article>}):<p className="reading-empty">Comprehension questions for this chapter will appear here after editorial review.</p>}
 </section><div className="reading-actions"><button type="button" className="reading-secondary" onClick={toggleBookmark}><Bookmark size={15}/>{progress.bookmark_chapter===currentChapter?.chapter_number?'Remove bookmark':'Bookmark chapter'}</button><button type="button" className="reading-secondary" onClick={toggleComplete}><CheckCircle2 size={15}/>{progress.completed_chapters.includes(currentChapter?.chapter_number||-1)?'Mark as unread':'Mark chapter complete'}</button></div><div className="reading-pager"><button type="button" disabled={chapterNumber<=1} onClick={()=>chooseChapter(chapterNumber-1)}><ChevronLeft size={16}/> Previous</button><span>{progress.completed_chapters.length} chapter(s) completed</span><button type="button" disabled={chapterNumber>=chapters.length} onClick={()=>chooseChapter(chapterNumber+1)}>Next <ChevronRight size={16}/></button></div></article></div>{notice&&<p className="reading-notice" role="status">{notice}</p>}</section>
 return <section className="reading-library"><div className="reading-library-heading"><div><span>STUDY SPACE · READING ROOM</span><h1>Stories that stay with you.</h1><p>Explore original stories, novels and learning adventures selected for your education level.</p></div><BookOpen size={28}/></div><div className="reading-library-controls"><label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search titles, authors and topics"/></label><select value={genre} onChange={e=>setGenre(e.target.value)} aria-label="Filter by genre">{genres.map(value=><option key={value}>{value}</option>)}</select><select value={language} onChange={e=>setLanguage(e.target.value)} aria-label="Filter by language"><option>All</option><option>English</option><option>siSwati</option></select></div>{offline&&<div className="reading-offline">Offline library · cached manuscripts remain available on this device.</div>}{notice&&<p className="reading-notice" role="status">{notice}</p>}{loading?<div className="reading-empty">Opening your reading room…</div>:visibleBooks.length?<div className="reading-book-grid">{visibleBooks.map(book=><button type="button" className="reading-book-card" key={book.id} onClick={()=>openBook(book)}><span className="reading-book-tag">{book.language} · {book.reading_length}</span><strong>{book.title}</strong><span className="reading-book-author">by {book.author}</span><p>{book.synopsis||'An original Study Space story.'}</p><footer><span>{book.genre}</span><span>{book.studyspace_book_chapters.length} chapters</span></footer></button>)}</div>:<div className="reading-empty"><BookOpen size={26}/><strong>No published books yet</strong><span>New stories will appear here after the Study Space editorial team reviews and publishes them.</span></div>}</section>
}
