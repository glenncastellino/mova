'use client';
import {ArrowRight,LoaderCircle,MessageCircle,Sparkles,X} from 'lucide-react';
import {useEffect,useRef} from 'react';

export type Advice={mode:'ai'|'rules';summary:string;insights:string[];questions:string[];notice?:string;confidence?:string;evidence?:Array<{name:string;value:string;source:string;confidence:string}>};
export type ChatEntry={question:string;answer:Advice|null};

export default function AskMovaChat({open,onToggle,history,busy,question,onQuestion,onAsk}:{open:boolean;onToggle:()=>void;history:ChatEntry[];busy:boolean;question:string;onQuestion:(v:string)=>void;onAsk:(prompt:string)=>void}){
  const logEnd=useRef<HTMLDivElement|null>(null);
  const launcher=useRef<HTMLButtonElement|null>(null);
  const chatInput=useRef<HTMLInputElement|null>(null);
  const previouslyOpen=useRef(false);
  useEffect(()=>{
    if(open)chatInput.current?.focus();
    else if(previouslyOpen.current)launcher.current?.focus();
    previouslyOpen.current=open;
  },[open]);
  useEffect(()=>{
    if(open)logEnd.current?.scrollIntoView({block:'end',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  },[open,history.length,busy]);
  return <div className="mova-chat-container">
    {open&&<section className="mova-chat-panel" id="mova-chat-panel" aria-label="Ask Mova chat" onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();onToggle()}}}>
      <header className="mova-chat-head"><div className="mova-chat-mark"><Sparkles size={19}/></div><div><strong>Ask Mova</strong><small>Advice for your relocation plan</small></div><button type="button" className="mova-chat-close" onClick={onToggle} aria-label="Minimize Ask Mova"><X size={20}/></button></header>
      <div className="mova-chat-messages" role="log" aria-label="Chat messages" aria-live="polite">
        {!history.length&&<div className="mova-chat-welcome"><Sparkles size={22}/><strong>Let's figure out your move.</strong><p>Ask about the costs, timing or homes in your current plan.</p><div className="mova-chat-suggestions">{['Can I afford this home?','How can I reduce temporary stay costs?','What should I verify before signing?'].map(q=><button key={q} type="button" disabled={busy} onClick={()=>onAsk(q)}>{q}</button>)}</div></div>}
        {history.map((entry,i)=><div className="mova-chat-exchange" key={i}><div className="mova-chat-user">{entry.question}</div>{entry.answer?<div className="mova-chat-answer"><div className="mova-chat-source">{entry.answer.mode==='ai'?'AI response':'Rules-based guidance'}</div><p>{entry.answer.summary}</p>{entry.answer.insights.map((text,j)=><p key={j} className="mova-chat-insight">{text}</p>)}{entry.answer.evidence?.length?<details><summary>Sources and confidence</summary>{entry.answer.evidence.map((e,k)=><p key={k}>{e.name}: {e.value} · {e.source} · {e.confidence}</p>)}</details>:null}{entry.answer.notice&&<small>{entry.answer.notice}</small>}</div>:<div className="mova-chat-thinking"><LoaderCircle className="spin" size={16}/> Thinking through your plan…</div>}</div>)}
        <div ref={logEnd}/>
      </div>
      <form className="mova-chat-input" onSubmit={e=>{e.preventDefault();if(question.trim()&&!busy)onAsk(question)}}>
        <input ref={chatInput} aria-label="Message Ask Mova" value={question} maxLength={350} placeholder="Ask about your move…" onChange={e=>onQuestion(e.target.value)}/>
        <button type="submit" disabled={busy||!question.trim()} aria-label="Send message">{busy?<LoaderCircle size={17} className="spin"/>:<ArrowRight size={19}/>}</button>
      </form>
      <p className="mova-chat-disclosure">Answers use your current plan and may be estimates. A configured AI provider receives your planning summary, including approximate income and addresses. Verify important decisions.</p>
    </section>}
    <button ref={launcher} type="button" className="mova-chat-launcher" aria-controls="mova-chat-panel" aria-expanded={open} onClick={onToggle}><MessageCircle size={20}/><span>{open?'Close chat':'Ask Mova'}</span></button>
  </div>;
}
