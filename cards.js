'use strict';

const escapeHTML = value => String(value).replace(/[&<>"']/g, ch =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);

function icon(name) {
  const box = {chip:'20 16',mastercard:'256 159',visa:'24 8',applepay:'512 211'}[name] || '24 24';
  return `<svg class="icon icon-${name}" viewBox="0 0 ${box}" fill="currentColor" aria-hidden="true"><use href="./icons.svg#${name}" width="100%" height="100%"></use></svg>`;
}

const logos=Object.fromEntries(['Apple','Chase','Delta','Metro','Star','Plane','Train'].map(name=>[name,icon(name.toLowerCase())]));
const mastercard=icon('mastercard');

const templates = [
  {name:'Apple Cash', title:'Cash', logo:'Apple', design:'Cash', badge:'Balance', balance:12850, network:'Visa', digits:'0542'},
  {name:'Apple Card', title:'', logo:'Apple', design:'Pearl', ink:'#323236', badge:'Mastercard', digits:'8091'},
  {name:'Chase Sapphire', title:'CHASE', logo:'Chase', design:'Sapphire', badge:'Text', label:'SAPPHIRE', network:'Visa', digits:'3164'},
  {name:'Revolut', title:'Revolut', design:'Spectrum', badge:'Contactless', network:'Mastercard', digits:'4829', balance:248000},
  {name:'Delta Air Lines', title:'DELTA', logo:'Delta', design:'Flight', badge:'Route', label:'SFO JFK', kind:'Pass', info:'DL 418 · Seat 12A', holder:'Boarding pass'},
  {name:'Tokyo Metro', title:'Tokyo Metro', logo:'Metro', design:'Fuji', ink:'#092442', badge:'Balance', kind:'Transit', currency:'JPY', balance:2480},
  {name:'My Card', title:'My Card', design:'Gradient', badge:'Contactless', digits:'1234', network:'Visa'},
  {name:'Membership', title:'Membership', design:'Solid', logo:'Star', kind:'Pass', info:'Member since 2026', color:'#005743'},
  {name:'Apple Card',title:'',logo:'Apple',design:'Dawn',ink:'#535359',digits:'8091',balance:275000},
  {name:'Bilt',title:'BILT',design:'Graphite',ink:'#cdccce',digits:'3476',network:'Mastercard',balance:120000},
  {name:'Sapphire Reserve',title:'SAPPHIRE',logo:'Chase',design:'Reserve',network:'Visa',digits:'3164',balance:380000},
  ...['Platinum','Black','Gold'].map((design,i)=>({
    name:'Amex '+design,title:'AMERICAN EXPRESS',design,
    ink:i===1?'#e4d7c3':'#181618',badge:'Contactless',holder:['A MORGAN','ANA TORRES','C FROST'][i],
    digits:['3612','0835','7997'][i],balance:[357000,894000,487500][i]
  }))
];

function featuredCards() {
  const examples=[
    [['Blue Bottle Coffee',1175],['City Books',2340]],
    [['Corner Market',4865],['Greenway Cafe',925]],
    [['Delta Air Lines',34500],['Union Square',2650]],
    [['Grand Hotel',38500],['The Garden',6250]],
    [['Emirates',1842000,true],['Emirates',1842000,true],['Four Seasons Maui',734000],['Cartier',1265000],['NetJets',2680000],['Le Bernardin',117500]],
    [['Nobu Malibu',128640],['Whole Foods Market',21487],['Blue Bottle Coffee',1175],['Carbone',94200],['Uber',8619],['Erewhon',16352]]
  ];
  return templates.slice(8).map((t,index)=>{
    const card=createCard(t);
    card.activity=examples[index].map(([name,value,declined],i)=>{
      const date=new Date();
      date.setDate(date.getDate()-1-Math.floor(i/2));
      date.setHours(17-i,21+i*4,0,0);
      return {name,value:-value,time:+date,declined:!!declined,example:true};
    });
    return card;
  });
}

function createCard(template) {
  return {
    id:crypto.randomUUID(), kind:'Card', color:'#3943cf', end:'#00c4ad', ink:'#ffffff',
    logo:'None', network:'None', badge:'None', label:'', holder:'', info:'', digits:'',
    image:'', emblem:'', font:'System', scale:100, crop:50, shade:0,
    balance:0, currency:'USD', activity:[], ...template
  };
}

function decimals(currency) {
  return new Intl.NumberFormat('en-US', {style:'currency', currency}).resolvedOptions().maximumFractionDigits;
}
function money(card, amount = card.balance) {
  return new Intl.NumberFormat('en-US', {style:'currency', currency:card.currency, currencyDisplay:'narrowSymbol'})
    .format(amount / 10 ** decimals(card.currency));
}

function artwork() {
  let seed = 127;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const dots = Array.from({length:1850}, () => {
    const x = rand()*360, y = rand()*226;
    return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l.6 .5" stroke="hsl(${Math.floor(x+y+rand()*120)},90%,75%)" opacity="${(.15+rand()*.75).toFixed(2)}"/>`;
  }).join('');
  const silk = Array.from({length:74}, (_,i) =>
    `<path d="M-20 ${42+i*2.7} C115 ${300-i*1.6} 195 ${202-i*4.4} 385 ${29+i*2.25}"/>`).join('');
  const rays = Array.from({length:90}, (_,i) =>
    `<path d="M${i*6-80} -10 L${184+i*1.2} 245"/>`).join('');
  return {
    Cash:`<svg viewBox="0 0 360 226" stroke-width="1.1" stroke-linecap="round">${dots}</svg>`,
    Spectrum:`<svg viewBox="0 0 360 226" fill="none" stroke="white" stroke-opacity=".46" stroke-width=".54">${silk}</svg>`,
    Sapphire:`<svg viewBox="0 0 360 226" fill="none" stroke="white" stroke-opacity=".19" stroke-width=".55">${rays}</svg>`
  };
}
const art = artwork();

function badge(card) {
  switch (card.badge) {
    case 'Balance': return money(card);
    case 'Contactless': return icon('contactless');
    case 'Mastercard': return mastercard;
    case 'Text': return escapeHTML(card.label);
    case 'Route': return card.label.trim().split(/\s+/,2).map(escapeHTML).join(icon('plane'));
    default: return '';
  }
}

function cardFace(c) {
  const metal=['Gold','Black','Platinum'].includes(c.design);
  const logo = c.emblem ? `<img alt="" src="${c.emblem}">` : logos[c.logo] || '';
  const network = c.network === 'Mastercard' ? mastercard : c.network === 'Visa' ? icon('visa') : '';
  const digits = c.digits ? `<span class="digits">•••• <span>${c.digits}</span></span>` : '';
  return `<span aria-hidden="true" class="face ${metal?'metal ':''}${c.design} ${c.font}" style="color:${c.ink};--color:${c.color};--end:${c.end};--scale:${c.scale/100}">
    ${metal&&!c.image?'<span class="engraving"></span>':''}
    ${c.image ? `<img class="art" alt="" style="object-position:${c.crop}% ${c.crop}%;filter:brightness(${100-c.shade}%)" src="${c.image}">` : art[c.design] || ''}
    ${metal?`<span class="foil-chip">${icon('chip')}</span>
      <span class="foil-id">${c.badge==='Contactless'?icon('contactless'):''}${c.digits}</span>
      <span class="foil-stamp">SANDBOX</span>`:''}
    <span class="top">
      <span class="brand ${c.logo}">${logo}<span>${escapeHTML(c.title)}</span>${c.design==='Graphite'&&!logo?icon('brick'):''}</span>
      <span class="badge ${c.badge}">${badge(c)}</span>
    </span>
    <span class="bottom">
      <span class="caption">${metal?'':digits}${escapeHTML(c.info)}<span>${escapeHTML(c.holder)}</span></span>
      <span class="network">${network}</span>
    </span>
  </span>`;
}
