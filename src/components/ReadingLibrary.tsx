import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BookOpen, Bookmark, CheckCircle2, ChevronLeft, ChevronRight, Search, Type } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './ReadingLibrary.css'

type Chapter = { id: string; book_id: string; chapter_number: number; title: string; body: string; word_count: number }
type Book = {
  id: string; slug: string; title: string; author: string; language: string; genre: string
  education_level: string; reading_length: 'short'|'medium'|'long'; synopsis: string
  learning_outcomes: string[]; estimated_read_minutes: number; studyspace_book_chapters: Chapter[]
}
type Progress = { last_chapter: number; bookmark_chapter: number | null; completed_chapters: number[] }
type Cached = { id: string; books: Book[]; saved_at: string }
const CACHE_DB = 'studyspace-reading-cache-v1'
const openCache = () => new Promise<IDBDatabase>((resolve,reject) => {
  const request = indexedDB.open(CACHE_DB, 1)
  request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('books')) request.result.createObjectStore('books',{keyPath:'id'}) }
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
async function readCache(owner: string): Promise<Cached|null> {
  const db = await openCache()
  return new Promise((resolve,reject) => {
    const request = db.transaction('books','readonly').objectStore('books').get(owner)
    request.onsuccess = () => resolve((request.result as Cached) || null)
    request.onerror = () => reject(request.error)
  })
}
async function writeCache(value: Cached) {
  const db = await openCache()
  return new Promise<void>((resolve,reject) => {
    const tx = db.transaction('books','readwrite')
    tx.objectStore('books').put(value)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
const progressKey = (owner:string) => 'studyspace:reading-progress:' + owner
const emptyProgress = (): Progress => ({last_chapter:1,bookmark_chapter:null,completed_chapters:[]})
const safeProgress = (value:unknown):Progress => {
  const item = value && typeof value === 'object' ? value as Partial<Progress> : {}
  return {
    last_chapter: Math.max(1, Number(item.last_chapter)||1),
    bookmark_chapter: item.bookmark_chapter ? Math.max(1,Number(item.bookmark_chapter)) : null,
    completed_chapters: Array.isArray(item.completed_chapters) ? [...new Set(item.completed_chapters.map(Number).filter(n=>Number.isInteger(n)&&n>0))] : [],
  }
}

export default function ReadingLibrary() {
  const [owner,setOwner] = useState('')
  const [books,setBooks] = useState<Book[]>([])
  const [active,setActive] = useState<Book|null>(null)
  const [chapterNumber,setChapterNumber] = useState(1)
  const [progress,setProgress] = useState<Progress>(emptyProgress)
  const [search,setSearch] = useState('')
  const [genre,setGenre] = useState('All')
  const [language,setLanguage] = useState('All')
  const [fontScale,setFontScale] = useState(1)
  const [loading,setLoading] = useState(true)
  const [offline,setOffline] = useState(!navigator.onLine)
  const [notice,setNotice] = useState('')

  const genres = useMemo(()=>['All',...Array.from(new Set(books.map(book=>book.genre))).sort()],[books])
  const visibleBooks = useMemo(()=>books.filter(book=>
    (genre==='All'||book.genre===genre) &&
    (language==='All'||book.language===language) &&
    [book.title,book.author,book.genre,book.synopsis].join(' ').toLowerCase().includes(search.toLowerCase())
  ),[books,genre,language,search])
  const chapters = active?.studyspace_book_chapters || []
  const currentChapter = chapters.find(chapter=>chapter.chapter_number===chapterNumber) || chapters[0] || null

  const load = useCallback(async () => {
    if (!supabase) { setNotice('The reading library is not connected yet.'); setLoading(false); return }
    setLoading(true)
    const {data:sessionData} = await supabase.auth.getSession()
    const userId = sessionData.session?.user.id || ''
    if (!userId) { setNotice('Sign in to open your reading library.'); setLoading(false); return }
    setOwner(userId)
    const {data,error} = await supabase.from('studyspace_books')
      .select('id,slug,title,author,language,genre,education_level,reading_length,synopsis,learning_outcomes,estimated_read_minutes,studyspace_book_chapters(id,book_id,chapter_number,title,body,word_count)')
      .eq('status','published').order('title')
    let nextBooks: Book[] = []
    if (!error && data) {
      nextBooks = (data as unknown as Book[]).map(book=>({...book,studyspace_book_chapters:[...(book.studyspace_book_chapters||[])].sort((a,b)=>a.chapter_number-b.chapter_number)}))
      try { await writeCache({id:userId,books:nextBooks,saved_at:new Date().toISOString()}) } catch { /* Cloud access remains available if local storage is full. */ }
      setOffline(false)
      setNotice('')
    } else {
      const cached = await readCache(userId).catch(()=>null)
      nextBooks = cached?.books || []
      setOffline(true)
      setNotice(nextBooks.length ? 'Offline reading mode · showing the last library synced on this device.' : 'The library could not be reached and no offline books are saved yet.')
    }
    setBooks(nextBooks)
    if (active) {
      const updated = nextBooks.find(book=>book.id===active.id)
      setActive(updated || null)
    }
    const local = (()=>{try{return safeProgress(JSON.parse(localStorage.getItem(progressKey(userId))||'null'))}catch{return emptyProgress()}})()
    setProgress(local)
    if (!error && !navigator.onLine) setOffline(true)
    setLoading(false)
  },[active])

  useEffect(()=>{ void load() },[])
  useEffect(()=>{
    const onOnline=()=>{setOffline(false);void load()}
    const onOffline=()=>setOffline(true)
    window.addEventListener('online',onOnline);window.addEventListener('offline',onOffline)
    return()=>{window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline)}
  },[load])

  useEffect(()=>{
    if(!owner||!supabase||offline)return
    let cancelled=false
    void supabase.from('studyspace_book_progress').select('last_chapter,bookmark_chapter,completed_chapters').eq('learner_id',owner)
      .then(({data,error})=>{if(!cancelled&&!error&&data?.length){const next=safeProgress(data[0]);setProgress(next);try{localStorage.setItem(progressKey(owner),JSON.stringify(next))}catch{}}})
    return()=>{cancelled=true}
  },[owner,offline])

  async function saveProgress(next:Progress, bookId=active?.id) {
    setProgress(next)
    if(owner){try{localStorage.setItem(progressKey(owner),JSON.stringify(next))}catch{}}
    if(!owner||!bookId||!supabase||!navigator.onLine){setNotice('Progress saved on this device and will sync when you reconnect.');return}
    const {error}=await supabase.from('studyspace_book_progress').upsert({
      learner_id:owner,book_id:bookId,last_chapter:next.last_chapter,
      bookmark_chapter:next.bookmark_chapter,completed_chapters:next.completed_chapters,updated_at:new Date().toISOString()
    },{onConflict:'learner_id,book_id'})
    setNotice(error?'Progress is saved on this device and will sync later.':'Reading progress synced.')
  }

  function openBook(book:Book) {
    setActive(book)
    setChapterNumber(progress.bookmark_chapter || progress.last_chapter || 1)
    setNotice('')
  }
  function chooseChapter(number:number) {
    const safe=Math.max(1,Math.min(chapters.length,number))
    setChapterNumber(safe)
    void saveProgress({...progress,last_chapter:safe})
  }
  function toggleComplete() {
    if(!currentChapter)return
    const done=new Set(progress.completed_chapters)
    if(done.has(currentChapter.chapter_number))done.delete(currentChapter.chapter_number)
    else done.add(currentChapter.chapter_number)
    void saveProgress({...progress,completed_chapters:[...done],last_chapter:currentChapter.chapter_number})
  }
  function toggleBookmark() {
    if(!currentChapter)return
    void saveProgress({...progress,bookmark_chapter:progress.bookmark_chapter===currentChapter.chapter_number?null:currentChapter.chapter_number,last_chapter:currentChapter.chapter_number})
  }

  if(active) return <section className="reading-library">
    <header className="reading-topbar"><button type="button" className="reading-back" onClick={()=>setActive(null)}><ArrowLeft size={17}/> Library</button><div><span>{active.language} · {active.genre}</span><strong>{active.title}</strong></div><div className="reading-type-controls"><button type="button" aria-label="Decrease text size" onClick={()=>setFontScale(v=>Math.max(.85,v-.1))}>A−</button><Type size={16}/><button type="button" aria-label="Increase text size" onClick={()=>setFontScale(v=>Math.min(1.4,v+.1))}>A+</button></div></header>
    <div className="reading-book-layout"><aside className="reading-chapter-list"><div className="reading-book-cover"><BookOpen size={26}/><strong>{active.title}</strong><span>{active.author}</span></div><p>CONTENTS</p>{chapters.map(chapter=><button type="button" key={chapter.id} className={chapter.chapter_number===currentChapter?.chapter_number?'selected':''} onClick={()=>chooseChapter(chapter.chapter_number)}><span>{String(chapter.chapter_number).padStart(2,'0')}</span>{chapter.title}{progress.completed_chapters.includes(chapter.chapter_number)&&<CheckCircle2 size={14}/>}</button>)}</aside>
      <article className="reading-page"><div className="reading-chapter-kicker">CHAPTER {currentChapter?.chapter_number||1} OF {chapters.length}</div><h1>{currentChapter?.title||'No chapter available'}</h1><div className="reading-prose" style={{fontSize:(1.05*fontScale)+'rem'}}>{(currentChapter?.body||'This book has no published chapters yet.').split(/\n{2,}/).map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div><div className="reading-actions"><button type="button" className="reading-secondary" onClick={toggleBookmark}><Bookmark size={15}/>{progress.bookmark_chapter===currentChapter?.chapter_number?'Remove bookmark':'Bookmark chapter'}</button><button type="button" className="reading-secondary" onClick={toggleComplete}><CheckCircle2 size={15}/>{progress.completed_chapters.includes(currentChapter?.chapter_number||-1)?'Mark as unread':'Mark chapter complete'}</button></div><div className="reading-pager"><button type="button" disabled={chapterNumber<=1} onClick={()=>chooseChapter(chapterNumber-1)}><ChevronLeft size={16}/> Previous</button><span>{progress.completed_chapters.length} chapter(s) completed</span><button type="button" disabled={chapterNumber>=chapters.length} onClick={()=>chooseChapter(chapterNumber+1)}>Next <ChevronRight size={16}/></button></div></article>
    </div>{notice&&<p className="reading-notice" role="status">{notice}</p>}
  </section>

  return <section className="reading-library">
    <div className="reading-library-heading"><div><span>STUDY SPACE · READING ROOM</span><h1>Stories that stay with you.</h1><p>Explore original stories, novels and learning adventures selected for your education level.</p></div><BookOpen size={28}/></div>
    <div className="reading-library-controls"><label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search titles, authors and topics"/></label><select value={genre} onChange={e=>setGenre(e.target.value)} aria-label="Filter by genre">{genres.map(value=><option key={value}>{value}</option>)}</select><select value={language} onChange={e=>setLanguage(e.target.value)} aria-label="Filter by language"><option>All</option><option>English</option><option>siSwati</option></select></div>
    {offline&&<div className="reading-offline">Offline library · cached manuscripts remain available on this device.</div>}
    {notice&&<p className="reading-notice" role="status">{notice}</p>}
    {loading?<div className="reading-empty">Opening your reading room…</div>:visibleBooks.length?<div className="reading-book-grid">{visibleBooks.map(book=><button type="button" className="reading-book-card" key={book.id} onClick={()=>openBook(book)}><span className="reading-book-tag">{book.language} · {book.reading_length}</span><strong>{book.title}</strong><span className="reading-book-author">by {book.author}</span><p>{book.synopsis||'An original Study Space story.'}</p><footer><span>{book.genre}</span><span>{book.studyspace_book_chapters.length} chapters</span></footer></button>)}</div>:<div className="reading-empty"><BookOpen size={26}/><strong>No published books yet</strong><span>New stories will appear here after the Study Space editorial team reviews and publishes them.</span></div>}
  </section>
}
