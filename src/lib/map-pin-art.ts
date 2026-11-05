/** Small, crisp SVG map markers: no remote assets or extra Places billing. */
export type MovaPinKind='work'|'home'|'place';
export type MovaPinLook={kind:MovaPinKind;label:string;saved?:boolean;selected?:boolean;color?:string};
const escapeXml=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
 .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export function markerArt({kind,label,saved=false,selected=false,color='#24745c'}:MovaPinLook){
 const work=kind==='work',place=kind==='place';
 const text=escapeXml(String(label).slice(0,16));
 const width=place?42:work?101:Math.min(140,Math.max(69,49+label.length*7.5));
 const height=place?42:49;
 const fill=work?'#183b46':selected?'#173f38':saved?'#fff0df':'#fffefa';
 const border=work?'#183b46':selected?'#e6ab71':saved?'#db9353':'#cfddd1';
 const ink=work||selected?'#ffffff':'#214d3e';
 const accent=work?'#e7bb82':selected?'#f4c995':saved?'#c47b3e':'#318665';
 const svg=place
  ?'<svg xmlns="http://www.w3.org/2000/svg" width="42" height="42" viewBox="0 0 42 42">'+
   '<defs><filter id="s"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".2"/></filter></defs>'+
   '<circle cx="21" cy="20" r="15" fill="#fffefa" stroke="'+escapeXml(color)+'" stroke-width="3" filter="url(#s)"/>'+
   '<circle cx="21" cy="20" r="10" fill="'+escapeXml(color)+'"/>'+
   '<text x="21" y="24" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="800" fill="#fff">'+text+'</text></svg>'
  :'<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+
   '<defs><filter id="s"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#193f35" flood-opacity=".24"/></filter></defs>'+
   '<g filter="url(#s)"><path d="M '+(width/2-6)+' 36 L '+width/2+' 44 L '+(width/2+6)+' 36" fill="'+fill+'" stroke="'+border+'" stroke-width="1.5"/>'+
   '<rect x="3" y="3" width="'+(width-6)+'" height="35" rx="17.5" fill="'+fill+'" stroke="'+border+'" stroke-width="2"/></g>'+
   (work?
    '<rect x="15" y="14" width="15" height="12" rx="2" fill="none" stroke="'+accent+'" stroke-width="1.8"/>'+
    '<path d="M19 14v-3h7v3M15 19h15" stroke="'+accent+'" stroke-width="1.6" fill="none"/>':
    '<path d="M15 21l7-6 7 6v8H15z M20 29v-6h5v6" fill="none" stroke="'+accent+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>')+
   '<text x="'+(work?63:(width+27)/2)+'" y="26" text-anchor="middle" font-family="Arial,sans-serif" font-size="'+(label.length>8?11:12)+'" font-weight="800" letter-spacing=".15" fill="'+ink+'">'+text+'</text>'+
   (saved?'<circle cx="'+(width-8)+'" cy="7" r="8.5" fill="#e29a62" stroke="#fff" stroke-width="1.7"/>'+
    '<path d="M'+(width-12)+' 6 q2 -3 4 0 q2 -3 4 0 q0 3 -4 6 q-4 -3 -4 -6" fill="#fff"/>':'')+
   '</svg>';
 return {url:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg),width,height};
}
