'use strict';

const explore = document.querySelector('#explore');

function toolPill(action,label) {
  return `<div class="tool-pill">${round('search','search','Search in Wallet')}${round(action,'more',label)}</div>`;
}

function defaultCard() {
  return wallet.cards.filter(c=>c.kind==='Card').at(-1);
}

function defaultAlert() {
  const card=defaultCard();
  if (!card) return;
  explore.className='default-alert';
  explore.setAttribute('aria-label','Default card changed');
  explore.innerHTML=`<h2 tabindex="-1" autofocus>“${escapeHTML(card.name)}” Is Your Default Card</h2>
    <p>Wallet will select this card for sandbox payments started from Wallet Settings.</p>
    <button class="primary">OK</button>`;
  explore.querySelector('button').onclick=()=>explore.close();
  explore.showModal();
}

function cardInfo(card) {
  const active=card.id===defaultCard()?.id;
  sheet('Card Details',`<div class="group">
    <div class="row"><span class="thumb">${cardFace(card)}</span><b>${escapeHTML(card.name)}
    <span class="small">${card.digits?'•••• '+card.digits+' · ':''}${active?'Default Card':card.kind}</span></b></div>
    ${card.kind==='Pass'?'':`<div class="row">Sandbox balance<b class="right">${money(card)}</b></div>`}</div>
    <div class="group">${option('edit','edit','Edit Card')}
    ${!active && card.kind==='Card'?option('front','stack','Make Default Card'):''}
    ${card.kind==='Pass'?'':option('pay','card','Simulate Apple Pay')}</div>
    <p class="hint">Only fictional details are used in this sandbox.</p>`);
}

function displayDate(time) {
  const today=new Date();
  const day=new Date(time);
  if (day.toDateString()===today.toDateString()) return 'Today';
  today.setDate(today.getDate()-1);
  if (day.toDateString()===today.toDateString()) return 'Yesterday';
  return day.toLocaleDateString(undefined,{dateStyle:'short'});
}

const newestFirst=(a,b)=>b.time-a.time;

function activityRow(card,index,includeCard=false) {
  const item=card.activity[index];
  const value=money(card,Math.abs(item.value));
  return `<button type="button" class="entry${item.declined?' declined':''}" data-action="activity" data-card="${card.id}" data-index="${index}">
    <span class="merchant"><b>${escapeHTML(item.name)}</b>
    <span>${item.declined?'Declined':item.value>0?'Deposit':escapeHTML(item.method||'Apple Pay')} · ${item.example?'Sample':'Simulated'}</span>
    <span>${displayDate(item.time)}${includeCard?' — '+escapeHTML(card.name):''}</span></span>
    <span class="amount">${item.value>0?'+':''}${value}</span>${icon('next')}</button>`;
}

function transactionPage(card,index,back) {
  const item=card.activity[index];
  const total=money(card,Math.abs(item.value));
  const declined=!!item.declined;
  const stamp=new Date(item.time).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'});
  explore.className='full-view receipt';
  explore.setAttribute('aria-label','Simulated transaction details');
  explore.innerHTML=`<header>${round('go-back','back','Back')}<span class="demo-mark">${item.example?'Sandbox · Sample':'Sandbox · Simulated'}</span>
    <button class="edit-entry" aria-label="Edit transaction">Edit</button></header>
    <section class="receipt-head"><h2 tabindex="-1" class="${total.length>11?'long':''}">${total}</h2>
      <p>${escapeHTML(item.name)}</p><p>${stamp}</p></section>
    <div class="group">
      <div class="row"><div><b class="${declined?'decline-text':''}">Status: ${declined?'Declined':'Approved'}</b>
      <span class="small">${escapeHTML(card.name)} · ${item.value>0?'Deposit':escapeHTML(item.method||'Apple Pay')}</span></div></div>
      <div class="row"><b>${declined?'Attempted amount':item.value>0?'Deposit':'Total'}</b><strong>${total}</strong></div>
    </div>
    <button class="receipt-link" data-action="view-card">View ${escapeHTML(card.name)}</button>
    <p class="subnote">${declined?'This attempt didn’t affect the sandbox balance.':'This is a simulated transaction. No money moved.'}</p>
    <button class="receipt-link" data-action="find-merchant">Search for This Merchant</button>
    <p class="subnote">See matching transactions across your wallet.</p>`;
  explore.querySelector('[data-action=go-back]').onclick=()=>back?back():explore.close();
  explore.querySelector('.edit-entry').onclick=()=>editTransaction(card,Number(index),back);
  explore.querySelector('[data-action=view-card]').onclick=()=>{
    explore.close();
    if (selected?.id!==card.id) detail(card.id,selected?null:cardPositions());
    else scrollTo(0,0);
  };
  explore.querySelector('[data-action=find-merchant]').onclick=()=>searchWallet(item.name,'Transactions');
  if (!explore.open) explore.showModal();
  explore.scrollTop=0;
  explore.querySelector('h2').focus({preventScroll:true});
}

function searchWallet(query='',category='') {
  explore.className='full-view wallet-search';
  explore.setAttribute('aria-label','Search in Wallet');
  explore.innerHTML=`<div class="results"></div>
    <div class="search-bar">
      <label>${icon('search')}<input type="search" enterkeyhint="search" aria-label="Search in Wallet" placeholder="Search in Wallet" autocomplete="off"></label>
      ${round('exit-search','close','Close search')}
    </div>`;
  const input=explore.querySelector('input');
  const results=explore.querySelector('.results');
  input.value=query;
  const cards=wallet.cards;
  const history=cards.slice().reverse().flatMap(c=>c.activity.map((a,i)=>({a,i,c}))).sort((a,b)=>b.a.time-a.a.time);
  function refresh() {
    const term=input.value.trim().toLocaleLowerCase();
    const matches=text=>text.toLocaleLowerCase().includes(term);
    const found=cards.filter(c=>matches([c.name,c.title,c.digits,c.kind,c.info,c.holder,c.label].join(' ')));
    const recent=history.filter(({c,a})=>{
      if (category==='Orders' && (a.declined || a.value>=0)) return false;
      return matches([a.name,c.name,money(c,Math.abs(a.value)),a.declined?'declined':'approved',displayDate(a.time),a.value>0?'deposit':a.method||'Apple Pay'].join(' '));
    });
    const start=!term&&!category;
    const showCards=!start && !['Transactions','Orders'].includes(category);
    const showActivity=category!=='Payment Cards';
    const items=found.filter(c=>!category || (c.kind==='Card')===(category==='Payment Cards'));
    results.innerHTML=`<div class="search-head"><h2>${start?'Suggestions':category||'Results'}</h2>
      ${category?'<button class="link" data-filter="">Show All</button>':'<span class="demo-mark">Sandbox</span>'}</div>
      ${start?`<div class="suggestions">${['Payment Cards','Transactions','Orders'].map(label=>`<button data-filter="${label}">${icon('search')}${label}</button>`).join('')}</div>`:''}
      ${showCards&&items.length?`<div class="group">${items.map(c=>`<button class="row" data-result="${c.id}">
        <span class="thumb">${cardFace(c)}</span><b>${escapeHTML(c.name)}<span class="small">${c.digits?'•••• '+c.digits:c.kind}</span></b>${icon('next')}</button>`).join('')}</div>`:''}
      ${showActivity&&recent.length?`<div class="search-head"><h3>${start?'Recent':category==='Orders'?'Simulated Purchases':category?'History':'Transactions'}</h3>
        ${start?'<button class="link" data-filter="Transactions">See All</button>':''}</div>
        <div class="group ledger">${recent.slice(0,start?5:recent.length).map(({c,i})=>activityRow(c,i,true)).join('')}</div>`:''}
      ${(!showCards||!items.length)&&(!showActivity||!recent.length)?`<p class="hint" role="status">${start?'No recent transactions.':'No matches found.'}</p>`:''}`;
    explore.scrollTop=0;
  }
  input.oninput=refresh;
  results.onclick=e=>{
    const button=e.target.closest('button');
    if (!button) return;
    e.stopPropagation();
    const {filter,result,card,index}=button.dataset;
    if (filter!==undefined) {
      category=filter;
      refresh();
      input.focus();
    } else if (result) {
      explore.close();
      detail(result,selected?null:cardPositions());
    } else if (card) {
      const y=explore.scrollTop;
      transactionPage(cards.find(c=>c.id===card),index,()=>{
        searchWallet(input.value,category);
        explore.scrollTop=y;
      });
    }
  };
  explore.querySelector('[data-action=exit-search]').onclick=()=>explore.close();
  refresh();
  if (!explore.open) explore.showModal();
  input.focus({preventScroll:true});
}
explore.addEventListener('close',()=>{if (!explore.open) explore.replaceChildren();});
