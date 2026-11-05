'use client';
import {Banknote,CalendarClock,House,MapPin,Plane,Truck} from 'lucide-react';

export type ResultsSection = 'flights'|'moving'|'housing'|'landing'|'local'|'money';
export const resultsSections = [
  {id:'flights',name:'Flights',detail:'Your route and fares',icon:Plane},
  {id:'moving',name:'Moving',detail:'Movers, packing and estimates',icon:Truck},
  {id:'housing',name:'Rentals',detail:'Homes and move-in dates',icon:House},
  {id:'landing',name:'Bridge stay',detail:'Hotels and storage if needed',icon:CalendarClock},
  {id:'local',name:'Nearby',detail:'Life around your address',icon:MapPin},
  {id:'money',name:'Money',detail:'Budget and affordability',icon:Banknote},
] as const;

export default function ResultsNavigation({active,onChange}:{active:ResultsSection;onChange:(section:ResultsSection)=>void}){
  return <>
    <aside className="results-sidebar" aria-label="Relocation plan sections">
      <div className="results-sidebar-heading">YOUR MOVE PLAN</div>
      <nav aria-label="Results sections" className="results-sidebar-list">
        {resultsSections.map(({id,name,detail,icon:Icon},index)=><button
          type="button" key={id} className={'results-tab'+(active===id?' is-active':'')}
          onClick={()=>onChange(id)} aria-current={active===id?'page':undefined}
        ><span className="results-tab-icon"><Icon size={20}/></span><span className="results-tab-text"><strong>{name}</strong><small>{detail}</small></span><span className="results-tab-order">{String(index+1).padStart(2,'0')}</span></button>)}
      </nav>
      <p className="results-sidebar-foot">Choose a section to focus on one part of your move at a time.</p>
    </aside>
    <nav className="results-mobile-selector" aria-label="Move plan sections">
      <div className="results-mobile-scroll">
        {resultsSections.map(({id,name,icon:Icon})=><button
          type="button" key={id}
          className={'results-mobile-tab'+(active===id?' is-active':'')}
          aria-current={active===id?'page':undefined}
          onClick={()=>onChange(id)}
        ><Icon size={16} aria-hidden="true"/><span>{name}</span></button>)}
      </div>
    </nav>
  </>;
}
