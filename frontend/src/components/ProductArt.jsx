import React, { useId } from 'react';
import { category } from '../utils/format';

const palettes = {
  Audio: ['#dce6d8','#9db5a1','#35594a','#e2c696'],
  Lighting: ['#f2dfc9','#ddb99b','#a64c31','#f5cb85'],
  Tech: ['#dce2ec','#a9b7cb','#425772','#d6dce4'],
  Stationery: ['#e8ddc5','#c8ae82','#98623b','#f7e4ba'],
  Home: ['#e7dfd7','#cbb4a7','#a86d57','#edc6a4'],
  Other: ['#e0e5da','#b7c4ac','#687c60','#e2d1a7']
};
export function ProductArt({ name, className = '' }) {
  const kind = category(name);
  const [bg, mid, dark, light] = palettes[kind];
  const id = useId().replace(/:/g, '');
  const fill = suffix => 'url(#' + id + suffix + ')';
  let object;
  if (kind === 'Audio') object = <>
    <path d="M92 137q-5-83 65-91 69-7 76 87" stroke={dark} strokeWidth="17" strokeLinecap="round" fill="none"/>
    <path d="M92 133q-3-80 65-88 65-5 73 85" stroke={fill('obj')} strokeWidth="12" strokeLinecap="round" fill="none"/>
    <g transform="rotate(-13 97 148)"><rect x="79" y="115" width="39" height="65" rx="19" fill={fill('obj')}/><rect x="89" y="122" width="24" height="50" rx="12" fill={dark}/></g>
    <g transform="rotate(13 223 148)"><rect x="203" y="115" width="39" height="65" rx="19" fill={fill('obj')}/><rect x="212" y="122" width="24" height="50" rx="12" fill={dark}/></g>
  </>;
  else if (kind === 'Lighting') object = <>
    <ellipse cx="161" cy="176" rx="51" ry="10" fill={dark}/><ellipse cx="161" cy="171" rx="51" ry="9" fill={fill('obj')}/>
    <path d="M160 169V99l27-29" stroke={dark} strokeWidth="8" strokeLinecap="round" fill="none"/>
    <path d="M160 169V99l27-29" stroke={light} strokeWidth="3" strokeLinecap="round" fill="none"/>
    <path d="M154 77q14-41 50-31 29 9 34 43-38 16-84-12z" fill={fill('obj')}/>
    <ellipse cx="196" cy="83" rx="43" ry="10" transform="rotate(15 196 83)" fill={light}/>
  </>;
  else if (kind === 'Tech') object = <>
    <g transform="rotate(-10 160 120)"><rect x="62" y="76" width="197" height="92" rx="13" fill={dark}/>
    <rect x="62" y="70" width="197" height="92" rx="13" fill={fill('obj')}/>
    {Array.from({length: 4}, (_,r) => Array.from({length: 10}, (_,c) => <rect key={r+'-'+c} x={75+c*17.5} y={82+r*14} width="13" height="10" rx="2" fill={r%2 ? '#e4e7e9' : '#f3f0e6'} opacity=".88"/>))}
    <rect x="112" y="140" width="91" height="9" rx="3" fill="#f1eee5"/></g>
  </>;
  else if (kind === 'Stationery') object = <>
    <g transform="rotate(-12 160 120)"><rect x="102" y="42" width="117" height="145" rx="7" fill={dark}/>
    <rect x="98" y="37" width="117" height="145" rx="7" fill={fill('obj')}/>
    <path d="M110 39v141" stroke={light} strokeWidth="3"/><path d="M128 72h62m-62 8h44" stroke={light} strokeWidth="3" opacity=".7"/>
    <rect x="107" y="179" width="105" height="5" rx="2" fill="#f0dfbd"/></g>
    <path d="m221 74 9 2-23 101-7 10-1-13z" fill={dark}/>
  </>;
  else if (kind === 'Home') object = <>
    <path d="M203 85q42-5 41 31-1 28-42 27" stroke={dark} strokeWidth="13" fill="none"/>
    <path d="M104 81h104l-8 72q-3 24-43 24t-44-24z" fill={fill('obj')}/>
    <ellipse cx="156" cy="81" rx="52" ry="12" fill={light}/><ellipse cx="156" cy="82" rx="43" ry="8" fill={dark}/>
  </>;
  else object = <>
    <path d="m89 89 71-34 72 34-71 37z" fill={light}/><path d="m89 89 72 37v58l-72-37z" fill={fill('obj')}/>
    <path d="m161 126 71-37v58l-71 37z" fill={dark}/><path d="m125 72 71 36v16l-13 7v-16l-71-36z" fill="#f0dfba" opacity=".85"/>
  </>;
  return <svg className={className} viewBox="0 0 320 220" role="img" aria-label={kind + ' illustration'}>
    <defs><linearGradient id={id+'bg'} x2="1" y2="1"><stop stopColor={bg}/><stop offset="1" stopColor={mid}/></linearGradient>
      <linearGradient id={id+'obj'} x2=".85" y2="1"><stop stopColor={light}/><stop offset=".5" stopColor={mid}/><stop offset="1" stopColor={dark}/></linearGradient>
      <filter id={id+'blur'}><feGaussianBlur stdDeviation="5"/></filter></defs>
    <path d="M0 0h320v220H0z" fill={fill('bg')}/>
    <path d="m0 171 320-17v66H0z" fill={mid} opacity=".38"/>
    <ellipse cx="161" cy="182" rx="82" ry="10" fill={dark} opacity=".25" filter={fill('blur')}/>
    {object}
  </svg>;
}
