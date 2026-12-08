import { useCallback, useEffect, useState } from 'react'
import { BookOpenCheck, CheckCircle2, CircleHelp, CloudOff, Send } from 'lucide-react'
import { supabase } from '../lib/supabase'

type Question = {
  id: string; question_type: 'multiple_choice' | 'short_answer' | 'true_false' | 'fill_blank' | 'matching'
  prompt: string; options: unknown[]; language: 'English' | 'siSwati'; skill: string
  difficulty: 'easy' | 'medium' | 'hard'; sort_order: number
}
type MatchingOption = { left: string; right_options: string[] }
type MarkResult = { attempt_id: string; is_correct: boolean; correct_answer: unknown; explanation: string; attempt_number: number }
const rowOf = <T,>(value: T | T[] | null | undefined): T | null => Array.isArray(value) ? value[0] ?? null : value ?? null
const formatAnswer = (value: unknown) => typeof value === 'string' ? value : JSON.stringify(value)

export default function ReadingComprehensionQuiz({ chapterId, language }: { chapterId: string; language: 'English' | 'siSwati' }) {
  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [results, setResults] = useState<Record<string, MarkResult>>({})
  const [loading, setLoading] = useState(true)
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' ? false : navigator.onLine)
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!chapterId || !supabase || !navigator.onLine) { setQuestions([]); setLoading(false); return }
    setLoading(true); setError('')
    const { data, error: loadError } = await supabase.from('studyspace_book_chapter_questions')
      .select('id,question_type,prompt,options,language,skill,difficulty,sort_order')
      .eq('chapter_id', chapterId).eq('status', 'published').order('sort_order')
    if (loadError) setError(loadError.message)
    else setQuestions((data || []) as Question[])
    setLoading(false)
  }, [chapterId])

  useEffect(() => {
    setAnswers({}); setResults({}); setNotice('')
    void load()
  }, [load])

  useEffect(() => {
    const onOnline = () => { setOnline(true); void load() }
    const onOffline = () => { setOnline(false); setNotice('Connect to the internet to submit comprehension answers. Your saved chapter remains available offline.') }
    window.addEventListener('online', onOnline); window.addEventListener('offline', onOffline)
    return () => { window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline) }
  }, [load])

  function updateAnswer(questionId: string, value: string) {
    setAnswers(current => ({ ...current, [questionId]: value }))
    setResults(current => { const next = { ...current }; delete next[questionId]; return next })
  }

  function updateMatch(questionId: string, left: string, value: string) {
    let current: Record<string, string> = {}
    try { current = JSON.parse(answers[questionId] || '{}') } catch { current = {} }
    updateAnswer(questionId, JSON.stringify({ ...current, [left]: value }))
  }

  async function submit(question: Question) {
    if (!supabase || !online) { setNotice('Connect to the internet before submitting this answer.'); return }
    const raw = answers[question.id]
    if (!raw?.trim()) { setError('Choose or enter an answer first.'); return }
    let answer: unknown = raw
    if (question.question_type === 'matching') {
      try { answer = JSON.parse(raw) } catch { setError('Complete each matching pair before submitting.'); return }
      const pairs = question.options as MatchingOption[]
      if (!pairs.every(pair => (answer as Record<string, string>)[pair.left])) { setError('Complete every matching pair before submitting.'); return }
    }
    setSubmitting(current => ({ ...current, [question.id]: true })); setError(''); setNotice('')
    const { data, error: submitError } = await supabase.rpc('submit_studyspace_book_answer', { p_question_id: question.id, p_answer: answer })
    const marked = rowOf(data as MarkResult | MarkResult[] | null)
    if (submitError || !marked) setError(submitError?.message || 'Your answer could not be marked. Please try again.')
    else { setResults(current => ({ ...current, [question.id]: marked })); setNotice('Answer checked. Your comprehension practice does not change your XP.') }
    setSubmitting(current => ({ ...current, [question.id]: false }))
  }

  if (!chapterId) return null
  return <section className="reading-comprehension" aria-label="Chapter comprehension and revision">
    <div className="reading-learning-heading"><div><span>READ · THINK · RECALL</span><h2>Check your understanding</h2><p>Use the chapter to answer each question. Feedback explains the reasoning.</p></div><BookOpenCheck size={23}/></div>
    {!online && <div className="reading-comprehension-offline"><CloudOff size={15}/> Comprehension answers require an internet connection.</div>}
    {notice && <p className="reading-comprehension-notice" role="status">{notice}</p>}
    {error && <p className="reading-comprehension-error" role="alert">{error}</p>}
    {loading ? <p className="reading-comprehension-empty">Loading chapter questions…</p>
      : !online && questions.length === 0 ? <p className="reading-comprehension-empty"><CloudOff size={18}/> Connect to the internet to load this chapter’s comprehension questions.</p>
      : questions.length === 0 ? <p className="reading-comprehension-empty"><CircleHelp size={18}/> No comprehension set has been published for this chapter yet.</p>
      : <div className="reading-question-list">{questions.map((question,index)=>{
        const result=results[question.id]
        const options=Array.isArray(question.options)?question.options:[]
        const matching=options as MatchingOption[]
        return <article className="reading-question-card" key={question.id}>
          <div className="reading-question-meta"><span>QUESTION {index+1}</span><span>{question.skill.replace('_',' ')} · {question.difficulty}</span></div>
          <h3>{question.prompt}</h3>
          {['multiple_choice','true_false'].includes(question.question_type) && <fieldset className="reading-question-options"><legend className="sr-only">Choose one answer</legend>{options.map((option,optionIndex)=><label key={optionIndex}><input type="radio" name={question.id} value={String(option)} checked={answers[question.id]===String(option)} onChange={()=>updateAnswer(question.id,String(option))}/><span>{String(option)}</span></label>)}</fieldset>}
          {['short_answer','fill_blank'].includes(question.question_type) && <label className="reading-answer-field"><span>{question.question_type==='fill_blank'?'Complete the missing word or phrase':'Write your answer'}</span><input value={answers[question.id]||''} onChange={event=>updateAnswer(question.id,event.target.value)} maxLength={500} placeholder={language==='siSwati'?'Bhala imphendvulo yakho…':'Write your answer…'}/></label>}
          {question.question_type==='matching' && <div className="reading-matching-list">{matching.map((pair,pairIndex)=><label key={pairIndex}><span>{pair.left}</span><select value={(()=>{try{return (JSON.parse(answers[question.id]||'{}') as Record<string,string>)[pair.left]||''}catch{return ''}})()} onChange={event=>updateMatch(question.id,pair.left,event.target.value)}><option value="">Choose a match</option>{pair.right_options.map(option=><option key={option}>{option}</option>)}</select></label>)}</div>}
          <div className="reading-question-footer"><button type="button" onClick={()=>void submit(question)} disabled={!online||!!submitting[question.id]}><Send size={14}/>{submitting[question.id]?'Checking…':'Check answer'}</button>{result&&<span className={result.is_correct?'reading-answer-correct':'reading-answer-incorrect'}>{result.is_correct?<CheckCircle2 size={15}/>:<CircleHelp size={15}/>}{result.is_correct?'Correct':'Review this answer'} · Attempt {result.attempt_number}</span>}</div>
          {result&&<div className="reading-answer-feedback"><strong>Answer: {formatAnswer(result.correct_answer)}</strong><p>{result.explanation}</p></div>}
        </article>
      })}</div>}
  </section>
}
