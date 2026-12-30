'use strict';

const app = document.querySelector('#app');
const dialog = document.querySelector('dialog');
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let db, wallet, selected, editing, noticeTimer, writing = false;

function defaults() {
  return {title:'Wallet', bg:'#000000', gap:55, larp:false, cards:featuredCards()};
}

function notice(message) {
  const box = document.querySelector('#notice');
  clearTimeout(noticeTimer);
  box.textContent = message;
  noticeTimer = setTimeout(() => box.textContent = '', 4000);
}

function start() {
  const request = indexedDB.open('wallet-sandbox', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('wallet');
  request.onerror = request.onblocked = storageError;
  request.onsuccess = () => {
    db = request.result;
    db.onversionchange = () => { db.close(); storageError(); };
    const read = db.transaction('wallet').objectStore('wallet').get('current');
    read.onerror = storageError;
    read.onsuccess = () => {
      wallet = read.result || defaults();
      home();
    };
  };
}

function storageError() {
  app.innerHTML = '<div class="blank"><h2>Wallet unavailable</h2><p>Allow website storage and close any other wallet tabs, then try again.</p><button class="link" data-action="reload">Try Again</button></div>';
}

function report(message) {
  if (pay.open && pay.dataset.stage==='saving') {
    pay.dataset.stage='reader';
    pay.querySelector('.pay-target').disabled=false;
    pay.querySelector('.exit-pay').disabled=false;
    pay.querySelector('.pay-status').textContent=message;
    return;
  }
  if (!dialog.open) return notice(message);
  const el = dialog.querySelector('.error');
  el.textContent = message;
  el.scrollIntoView({block:'nearest'});
}

function save(next, done) {
  if (writing) return;
  writing = true;
  const fail = () => {
    writing = false;
    report('Changes could not be saved. Check your device storage and try again.');
  };
  try {
    const tx = db.transaction('wallet','readwrite');
    tx.onabort = fail;
    tx.oncomplete = () => {
      writing = false;
      wallet = next;
      done();
    };
    tx.objectStore('wallet').put(next,'current');
  } catch { fail(); }
}

function updateCard(card, done) {
  const cards = wallet.cards.slice();
  const index = cards.findIndex(c => c.id === card.id);
  if (index < 0) cards.push(card);
  else cards[index] = card;
  save({...wallet,cards},done);
}

function round(action, glyph, label) {
  return `<button type="button" class="round" data-action="${action}" aria-label="${label}" title="${label}">${icon(glyph)}</button>`;
}
function option(action, glyph, label) {
  return `<button type="button" class="option" data-action="${action}">${icon(glyph)}${label}${icon('next')}</button>`;
}
function sheet(title, body, submit = '', back = 'close') {
  editing = null;
  dialog.innerHTML = `<form autocomplete="off">
    <div class="toolbar">
      <button class="link" type="button" data-action="${back}">${submit ? 'Cancel' : 'Close'}</button>
      <h2 id="sheet-title">${title}</h2>
      ${submit ? `<button class="link">${submit}</button>` : '<span class="spacer"></span>'}
    </div>
    <div class="content">${body}<p class="error" role="alert"></p></div>
  </form>`;
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('button').focus({preventScroll:true});
  dialog.scrollTop = 0;
  const form = dialog.querySelector('form');
  form.onsubmit = e => e.preventDefault();
  return form;
}

function applyTheme(w) {
  root.classList.toggle('larp',!!w.larp);
  const [r,g,b] = w.bg.match(/\w\w/g).map(x => parseInt(x,16));
  root.classList.toggle('light', r*.3 + g*.59 + b*.11 > 149);
  root.style.setProperty('--bg',w.bg);
  root.style.setProperty('--gap',w.gap+'px');
  document.querySelector('meta[name=theme-color]').content = w.bg;
}

function piles() {
  return [wallet.cards.filter(c => c.kind === 'Card'),wallet.cards.filter(c => c.kind !== 'Card')].filter(list => list.length);
}

function home() {
  dialog.close();
  selected = null;
  applyTheme(wallet);
  const stacks = piles().map(list => `<section class="pile" aria-label="${list[0].kind === 'Card' ? 'Payment cards' : 'Passes'}">
    ${list.map(c => `<button class="slot" data-action="open" data-id="${c.id}" aria-label="${escapeHTML(c.name)} ${c.digits}">${cardFace(c)}</button>`).join('')}
  </section>`).join('');
  app.className = '';
  app.innerHTML = `<header><div class="wallet-name"><h1>${escapeHTML(wallet.title)}</h1>
    ${wallet.larp?'<button class="mode-tag" data-action="larp">Larp Mode · Sandbox</button>':''}</div><div class="actions">
    ${round('add','add','Add card or pass')}${toolPill('menu','Wallet options')}</div></header>
    ${stacks || `<div class="blank">${icon('stack')}<h2>No Cards or Passes</h2><button class="link" data-action="add">Add a Card or Pass</button></div>`}
    <button class="foot" data-action="about">${icon('flask')}Sandbox Mode</button>`;
}

function cardPositions() {
  const positions = new Map();
  for (const card of document.querySelectorAll('#app [data-id],.departing')) {
    const rect = card.querySelector('.face').getBoundingClientRect();
    positions.set(card.dataset.id,{card,rect,opacity:getComputedStyle(card).opacity});
    if (card.classList.contains('departing')) card.remove();
  }
  return positions;
}

function moveStack(before,id,opening) {
  if (reduced.matches) return;
  const after = cardPositions();
  const stack = opening ? before : after;
  const motion = {duration:515,easing:'cubic-bezier(.19,.91,.26,1.035)'};
  const top = (opening ? after : before).get(id).rect.top;
  let behind = true;
  for (const [key,{card,rect}] of stack) {
    if (key===id) {
      behind=false;
      const start = before.get(key).rect, end = after.get(key).rect;
      const dy = start.top-end.top;
      const scale = start.width/end.width;
      after.get(key).card.animate([
        {transform:`translateY(${dy}px) scale(${scale})`},
        {transform:`translateY(${dy*.45-8}px) scale(1.017)`,offset:.46},
        {transform:'none'}
      ],motion);
      continue;
    }
    if (rect.top>innerHeight+30 || rect.bottom<-30) continue;
    const distance = behind ? top-rect.top+10 : innerHeight-rect.top+48;
    const away = {transform:`translateY(${distance}px) scale(${behind ? .92 : .96})`,opacity:0};
    const rest = {transform:'none',opacity:1};
    if (opening) {
      card.className='departing';
      card.inert=true;
      Object.assign(card.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',zIndex:behind?1:3});
      document.body.append(card);
      rest.opacity=before.get(key).opacity;
      const flight = card.animate([rest,{opacity:rest.opacity,offset:.65},away],{...motion,duration:behind?360:455,fill:'forwards'});
      flight.onfinish=()=>card.remove();
    } else {
      const previous = before.get(key);
      if (previous) {
        away.transform=`translateY(${previous.rect.top-rect.top}px) scale(${previous.rect.width/rect.width})`;
        away.opacity=previous.opacity;
      }
      card.animate([away,{opacity:1,offset:.26},rest],motion);
    }
  }
  app.querySelector('header').animate([{opacity:0,transform:'translateY(-9px)'},{opacity:1,transform:'none'}],{duration:270});
  app.querySelector('.foot').animate([{opacity:0},{opacity:1}],{duration:200,delay:260,fill:'backwards'});
  if (opening) app.querySelector('.card-info').animate([{opacity:0,transform:'translateY(110px)'},{opacity:1,transform:'none'}],
    {...motion,delay:82,fill:'backwards'});
}

let scrollPosition = 0;
function detail(id, origin) {
  dialog.close();
  if (origin) scrollPosition = scrollY;
  selected = wallet.cards.find(c => c.id === id);
  const c = selected;
  const pass = c.kind === 'Pass';
  app.className = 'detail';
  app.innerHTML = `<header>${round('home','close','Done')}
    <div class="actions">${round('info','details','Card details')}${toolPill('options','Card options')}</div></header>
    <button class="hero-card" data-id="${id}" data-action="home" aria-label="Return to wallet" ${pass?'':'aria-description="Double-tap to start the payment simulation."'}>${cardFace(c)}</button>
    <section class="card-info">
    ${pass ? `<h2>${escapeHTML(c.name)}</h2><div class="summary"><b>${escapeHTML(c.holder || 'Pass')}</b><p class="small">${escapeHTML(c.info)}</p></div>` : ''}
    <div class="activity-title"><h3>Latest Transactions</h3><span class="demo-mark">Sandbox</span>${round('new-entry','add','Add transaction')}</div>
    <div class="group ledger">${c.activity.map((a,i)=>activityRow(c,i)).join('') || '<p class="hint">No simulated transactions yet.</p>'}</div>
    ${pass?'':`
    <div class="summary balance"><div><span>${wallet.larp?'Larp Mode · ':''}Sandbox Balance</span><strong>${money(c)}</strong></div>
      <button class="round" data-action="deposit" aria-label="Add money">${icon('add')}</button></div>
    <button class="start-pay" data-action="pay" aria-label="Simulate Apple Pay">${icon('applepay')}</button>
    <button class="link transaction" data-action="simulate">${icon('card')}Simulate Transaction</button>`}
    <button class="foot" data-action="about">${icon('flask')}Sandbox Mode</button></section>`;
  scrollTo(0,0);
  if (origin) moveStack(origin,id,true);
  app.querySelector('button').focus({preventScroll:true});
}

function menu() {
  const primary=defaultCard();
  sheet('Wallet Settings',`<div class="group">
    ${primary?option('default-pay','card','Simulate with '+escapeHTML(primary.name)):''}
    <button type="button" class="option" data-action="larp">${icon('flask')}Larp Mode<span class="mode-state">${wallet.larp?'On':'Off'}</span>${icon('next')}</button>
    ${option('arrange','stack','Reorder Cards')}
    ${option('theme','sliders','Customize Wallet')}
    ${option('about','flask','About Sandbox Mode')}
  </div><p class="hint">Double-tap a payment or transit card to start the Face ID simulation.</p>
    <button class="link danger" style="width:100%" data-action="reset">Reset Wallet</button>`);
}

function larpSettings() {
  const {alternate,larp,...current} = wallet;
  const profile = larp ? current : alternate || {
    ...current, cards:current.cards.map(c=>({...c,activity:[]}))
  };
  const form = sheet('Larp Mode',`
    <div class="group"><label class="row"><b>Larp Mode</b>
      <input type="checkbox" name="roleplay" role="switch" ${larp?'checked':''}></label></div>
    <p class="hint">Use a separate sandbox for role-play. Switch it off to return to your usual wallet. Each keeps its own cards, balances and activity.</p>
    <section ${larp?'':'hidden'}>
      <h3>Sandbox Balances</h3>
      <div class="group">${profile.cards.map((c,i)=>c.kind==='Pass'?'':`
        <label class="row funds">
          <span class="thumb">${cardFace(c)}</span>
          <b>${escapeHTML(c.name)}<span class="small">${c.digits?'•••• '+c.digits+' · ':''}${c.currency}</span></b>
          <input name="balance-${i}" inputmode="decimal" maxlength="13" value="${(c.balance/10**decimals(c.currency)).toFixed(decimals(c.currency))}">
        </label>`).join('') || '<p class="hint">Add a card or transit pass in Larp Mode to set a balance.</p>'}
      </div>
      <p class="hint">Changing a balance here won’t add a transaction.</p>
    </section>`,'Save');
  const toggle=form.elements.roleplay;
  form.oninput=()=>{form.querySelector('.error').textContent='';};
  toggle.onchange=()=>{
    form.querySelector('section').hidden=!toggle.checked;
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if (!toggle.checked) {
      if (!larp) return dialog.close();
      return save({...alternate,larp:false,alternate:current},home);
    }
    const cards=profile.cards.slice();
    for (const [i,c] of cards.entries()) {
      if (c.kind==='Pass') continue;
      const field=form.elements['balance-'+i];
      const balance=parseAmount(field.value,c.currency);
      if (!Number.isFinite(balance)) {
        field.focus();
        return report('Enter a nonnegative amount in '+c.currency+' for '+c.name+'.');
      }
      cards[i]={...c,balance};
    }
    save({...profile,cards,larp:true,alternate:larp?alternate:current},home);
  };
}

function textField(key, label, value, max, attrs = '') {
  return `<label class="row"><span>${label}</span><input name="${key}" maxlength="${max}" value="${escapeHTML(value)}" ${attrs}></label>`;
}
function selectField(key,label,value,values) {
  return `<label class="row"><span>${label}</span><select name="${key}">${values.map(v =>
    `<option${v===value?' selected':''}>${escapeHTML(v)}</option>`).join('')}</select></label>`;
}

function theme() {
  const form = sheet('Customize Wallet',`<div class="group">
    ${textField('title','Title',wallet.title,24,'required')}
    ${textField('bg','Background',wallet.bg,7,'type="color"')}
    <label class="row">Card spacing<input name="gap" type="range" min="48" max="100" value="${wallet.gap}"></label>
  </div><p class="hint">Text switches between light and dark to match your background.</p>`,'Save');
  const read = () => ({...wallet, title:form.elements.title.value.trim(),bg:form.elements.bg.value,gap:+form.elements.gap.value});
  form.oninput = () => {
    applyTheme(read());
    app.querySelector('h1').textContent = read().title;
  };
  form.onsubmit = e => {
    e.preventDefault();
    if (!read().title) return report('Enter a wallet title.');
    save(read(),home);
  };
}

function arrange() {
  const groups = piles().map(list => `<h3>${list[0].kind==='Card'?'Cards':'Passes'}</h3>
    <div class="group">${list.map((c,i) => `<div class="reorder" data-id="${c.id}"><span class="thumb">${cardFace(c)}</span><b>${escapeHTML(c.name)}</b>
    <div class="actions">${['up','down'].map((direction,n) => `<button class="link" type="button" data-action="${direction}" aria-label="Move ${escapeHTML(c.name)} ${direction}" ${i===(n?list.length-1:0)?'disabled':''}>${icon(direction)}</button>`).join('')}</div>
    </div>`).join('')}</div>`).join('');
  sheet('Reorder Cards',groups ? `<p class="hint">The last card in each stack appears in front. You can also touch and hold a card in Wallet, then drag it.</p>${groups}` : '<p class="hint">Add a card to start arranging your wallet.</p>');
}

function reorder(id, target, done) {
  const oldDefault=defaultCard()?.id;
  const lists = piles();
  const list = lists.find(group => group.some(c => c.id === id));
  const index = list.findIndex(c => c.id === id);
  list.splice(target,0,...list.splice(index,1));
  save({...wallet,cards:lists.flat()},()=>{
    done();
    if (!dialog.open && oldDefault!==defaultCard()?.id) defaultAlert();
  });
}

function add() {
  const missing=featuredCards().filter(t=>!wallet.cards.some(c=>c.design===t.design));
  sheet('Add to Wallet',`<div class="group">${option('custom','card','Custom Card')}${option('pass','star','Custom Pass')}
    ${missing.length?option('featured','stack','Add Featured Stack'):''}</div>
    ${missing.length?'<p class="hint">Adds missing featured cards with sample transactions. Your existing cards stay in Wallet.</p>':''}
    <h3>Templates</h3><div class="grid">${[11,12,13,9,10,8,0,1,2,3,4,5].map(i =>
      `<button type="button" data-action="template" data-index="${i}">${cardFace(createCard(templates[i]))}${templates[i].name}</button>`).join('')}</div>
    <p class="hint">For testing only. Use fictional details.</p>`);
  const addStack=dialog.querySelector('[data-action=featured]');
  if (addStack) addStack.onclick=()=>save({...wallet,cards:[...wallet.cards,...missing]},()=>{home();defaultAlert();});
}

function confirmAction(title,message,label,action) {
  sheet(title,`<p class="hint">${escapeHTML(message)}</p><div class="group"><button class="row danger" type="button" data-action="confirm">${label}</button></div>`);
  dialog.querySelector('[data-action=confirm]').onclick = action;
}

function simulate(deposit=false,merchant='',amount) {
  const c = selected;
  const form = sheet('Simulate Transaction',`<div class="group">
    ${selectField('type','Type',deposit?'Deposit':'Purchase',['Purchase','Deposit'])}
    ${textField('merchant','Description',deposit?'Added money':merchant,38,'required')}
    ${textField('amount','Amount ('+c.currency+')',amount===undefined?'':(amount/10**decimals(c.currency)).toFixed(decimals(c.currency)),12,'required inputmode="decimal"')}
  </div><p class="hint">Available · ${money(c)}<br>Only the sandbox balance will change.</p>
  <button class="primary">${deposit?'Add Money':'Continue'}</button>`);
  form.elements.type.onchange=()=>form.querySelector('.primary').textContent=form.elements.type.value==='Deposit'?'Add Money':'Continue';
  form.onsubmit = e => {
    e.preventDefault();
    const name = form.elements.merchant.value.trim();
    const value = parseAmount(form.elements.amount.value,c.currency);
    if (!name || !(value > 0)) return report('Enter a description and a positive amount in '+c.currency+'.');
    const delta = form.elements.type.value==='Purchase' ? -value : value;
    if (delta+c.balance<0) return report('Insufficient sandbox balance. Try a deposit first.');
    if (delta+c.balance>99999999999) return report('Choose a smaller amount.');
    if (delta<0) {
      dialog.close();
      openPay(c,{merchant:name,amount:value});
      return;
    }
    const activity = [{name,value:delta,time:Date.now()},...c.activity].sort(newestFirst);
    updateCard({...c,activity,balance:c.balance+delta},() => {
      detail(c.id);
      sheet('Sandbox Mode',`<div class="blank"><div class="circle">${icon('check')}</div><h2>Simulation Complete</h2><p>${escapeHTML(name)} · ${money(c,delta)}</p><p class="hint">No money moved.</p></div><button class="primary" type="button" data-action="close">Done</button>`);
    });
  };
}

function parseAmount(raw,currency) {
  const d = decimals(currency);
  const parts = raw.trim().replace(',','.').split('.');
  if (parts.length>2 || !/^\d+$/.test(parts[0]) || (parts.length===2 && (!/^\d+$/.test(parts[1]) || parts[1].length>d))) return NaN;
  const value = Number(parts[0]+(parts[1]||'').padEnd(d,'0'));
  return value<=99999999999 ? value : NaN;
}

async function shrinkImage(file,logo) {
  if (!file.type.startsWith('image/') || file.type.includes('svg') || file.size > 20000000) throw Error('Choose a photo under 20 MB.');
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1,(logo?360:1440)/Math.max(image.width,image.height));
    canvas.width = Math.max(1,Math.round(image.width*ratio));
    canvas.height = Math.max(1,Math.round(image.height*ratio));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return canvas.toDataURL(logo?'image/png':'image/jpeg',.9);
  } finally { URL.revokeObjectURL(image.src); }
}

function editor(c,isNew=false) {
  const form = sheet(isNew?'New Card':'Edit Card',`
    <div class="preview">${cardFace(c)}</div>
    <div class="segments">${['Style','Details','Balance'].map((tab,i) => `<button type="button" class="choice" data-tab="${i}" aria-pressed="${i===0}">${tab}</button>`).join('')}</div>
    <section>
      <div class="group">
        ${selectField('design','Design',c.design,['Solid','Gradient','Spectrum','Sapphire','Cash','Pearl','Flight','Fuji','Gold','Black','Platinum','Reserve','Dawn','Graphite'])}
        ${textField('color','Color',c.color,7,'type="color"')}
        ${textField('end','End color',c.end,7,'type="color"')}
        ${textField('ink','Text color',c.ink,7,'type="color"')}
        ${selectField('font','Font',c.font,['System','Rounded','Serif','Mono'])}
        <label class="row">Face text size<input type="range" min="55" max="140" name="scale" value="${c.scale}"></label>
      </div>
      <div class="group">
        ${selectField('logo','Logo',c.logo,['None',...Object.keys(logos)])}
        ${['image','emblem'].map((key,i) => `<div class="row"><input hidden type="file" accept="image/*" id="${key}"><button type="button" class="link" data-photo="${key}">${icon('photo')}${i?'Upload Logo':'Choose Background'}</button><button type="button" class="link danger" data-clear="${key}">Remove</button></div>`).join('')}
      </div>
      <div class="group" id="framing">
        <label class="row">Photo position<input type="range" name="crop" value="${c.crop}"></label>
        <label class="row">Darken photo<input type="range" name="shade" max="90" value="${c.shade}"></label>
      </div>
      <p class="hint">Photos stay on this device. Use artwork without personal or payment information.</p>
    </section>
    <section hidden>
      <div class="group">
        ${textField('name','Card name',c.name,36)}
        ${selectField('kind','Type',c.kind,['Card','Transit','Pass'])}
        ${textField('title','Face text',c.title,28)}
        ${selectField('badge','Top right',c.badge,['None','Balance','Text','Route','Contactless','Mastercard'])}
        ${textField('label','Label',c.label,18)}
        ${selectField('network','Network',c.network,['None','Mastercard','Visa'])}
        ${textField('digits','Last four',c.digits,4,'inputmode="numeric"')}
        ${textField('info','Bottom line',c.info,34)}
        ${textField('holder','Subtitle',c.holder,34)}
      </div>
      <p class="hint">Use fictional details only. For a route, enter two airport codes separated by a space.</p>
    </section>
    <section hidden>
      <div class="group">
        ${selectField('currency','Currency',c.currency,['USD','EUR','GBP','JPY','BGN','CAD','AUD','NZD','CHF','BRL','CNY','DKK','HKD','HUF','INR','KRW','MXN','NOK','PLN','RON','SEK','SGD','TRY','UAH','ZAR','AED','ILS','PHP','THB','CZK','RUB','IDR'])}
        ${textField('amount','Balance',(c.balance/10**decimals(c.currency)).toFixed(decimals(c.currency)),13,'inputmode="decimal"')}
      </div>
      <p class="hint">Choose Balance under Details to show it on the card. ${c.activity.length?'Clear transaction history before changing currency.':''}</p>
    </section>`,isNew?'Add':'Save',isNew?'add':'close');
  editing = form;
  const draft = {...c};
  const fields = form.elements;
  fields.currency.disabled = !!c.activity.length;
  const tab = index => {
    form.querySelectorAll('section').forEach((el,i) => el.hidden = i!==index);
    form.querySelectorAll('[data-tab]').forEach((el,i) => el.setAttribute('aria-pressed',String(i===index)));
  };
  function preview() {
    for (const key of ['color','end','ink','design','name','kind','title','label','badge','network','info','holder','currency','logo','font'])
      draft[key] = fields[key].value.trim();
    for (const key of ['scale','crop','shade']) draft[key] = Number(fields[key].value);
    form.querySelector('#framing').hidden = !draft.image;
    draft.digits = fields.digits.value.replace(/\D/g,'');
    fields.digits.value = draft.digits;
    draft.balance = parseAmount(fields.amount.value,draft.currency);
    fields.label.parentElement.hidden = !['Text','Route'].includes(draft.badge);
    fields.color.parentElement.hidden = !['Solid','Gradient'].includes(draft.design);
    fields.end.parentElement.hidden = draft.design!=='Gradient';
    form.querySelectorAll('[data-clear]').forEach(el => el.hidden = !draft[el.dataset.clear]);
    form.querySelector('.preview').innerHTML = cardFace({...draft,balance:draft.balance || 0});
  }
  form.onclick = e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const {photo,clear,tab:index} = btn.dataset;
    if (photo) form.querySelector('#'+photo).click();
    if (clear) { draft[clear]=''; preview(); }
    if (index!==undefined) tab(Number(index));
  };
  form.oninput = e => {
    const key = e.target.name;
    if (key==='logo') draft.emblem='';
    if (key==='design') {
      draft.image='';
      fields.ink.value = ['Fuji','Pearl','Dawn','Gold','Platinum'].includes(fields.design.value)?'#181618':'#ffffff';
    }
    if (key==='currency' && /^\d+([.,]0+)?$/.test(fields.amount.value))
      fields.amount.value=Number(fields.amount.value.replace(',','.')).toFixed(decimals(fields.currency.value));
    preview();
  };
  form.onchange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const submit = form.querySelector('.toolbar button:last-child');
    submit.disabled = true;
    form.querySelector('.error').textContent='Loading photo…';
    try {
      draft[e.target.id] = await shrinkImage(file,e.target.id==='emblem');
      form.querySelector('.error').textContent='';
      preview();
    } catch {
      if (editing===form) report('Choose a valid photo under 20 MB.');
    } finally { submit.disabled = false; e.target.value=''; }
  };
  form.onsubmit = e => {
    e.preventDefault();
    preview();
    if (!draft.name) { tab(1);return report('Enter a card name.'); }
    if (draft.digits && draft.digits.length!==4) { tab(1);return report('Use four fictional digits or leave the field blank.'); }
    if (!Number.isFinite(draft.balance)) { tab(2);return report('Enter a nonnegative amount in '+draft.currency+'.'); }
    updateCard(draft,() => isNew ? home() : detail(c.id));
  };
  preview();
}

document.addEventListener('click', e => {
  const button = e.target.closest('[data-action]');
  if (!button || writing) return;
  const {action,id,index} = button.dataset;
  const c = selected;
  switch (action) {
    case 'reload': location.reload(); break;
    case 'close': dialog.close(); break;
    case 'menu': menu(); break;
    case 'larp': larpSettings(); break;
    case 'theme': theme(); break;
    case 'arrange': arrange(); break;
    case 'up': case 'down': {
      const row = button.closest('[data-id]');
      const target = Array.from(row.parentElement.children).indexOf(row)+(action==='up'?-1:1);
      const y = dialog.scrollTop;
      reorder(row.dataset.id,target,() => {
        home();
        arrange();
        dialog.scrollTop = y;
        const newRow = dialog.querySelector('[data-id="'+row.dataset.id+'"]');
        newRow.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
      });
      break;
    }
    case 'open': detail(id,cardPositions());break;
    case 'search': searchWallet();break;
    case 'info': cardInfo(c);break;
    case 'default-pay': {
      const card=defaultCard();
      detail(card.id,cardPositions());
      openPay(card);
      break;
    }
    case 'home': {
      const origin = cardPositions();
      home();
      scrollTo(0,scrollPosition);
      const target = app.querySelector('[data-id="'+c.id+'"]');
      moveStack(origin,c.id,false);
      target.focus({preventScroll:true});
      break;
    }
    case 'about':
      sheet('Sandbox Mode',`<div class="blank">${icon('flask')}<h2>For practice only</h2>
        <p>This independent wallet can’t pay, scan, or issue valid passes. All balances and activity are simulated.</p>
        <p class="hint">Use fictional information. Your cards and images are saved only in this browser or Home Screen app. Clearing its data removes them.</p></div>
        <div class="group"><div class="row">${icon('stack')}On iPhone, open in Safari and choose Share → Add to Home Screen. Turn on Open as Web App if shown.</div></div>`);
      break;
    case 'reset': confirmAction('Reset Wallet?',wallet.larp?'Replace only your Larp Mode cards and activity with the original samples?':'Replace your regular cards and activity with the original samples?','Reset Wallet',
      ()=>save({...defaults(),larp:!!wallet.larp,alternate:wallet.alternate},home));break;
    case 'add': add();break;
    case 'custom': editor(createCard(templates[6]),true);break;
    case 'pass': editor(createCard(templates[7]),true);break;
    case 'template': editor(createCard(templates[index]),true);break;
    case 'edit': editor(c);break;
    case 'simulate': simulate();break;
    case 'pay': openPay(c);break;
    case 'deposit': simulate(true);break;
    case 'activity': transactionPage(c,index);break;
    case 'new-entry': editTransaction(c);break;
    case 'options':
      sheet('Card Options',`<div class="group">${option('edit','edit','Edit Card')}${option('front','stack',c.kind==='Card'?'Make Default Card':'Move to Front')}${option('duplicate','card','Duplicate Card')}</div>
        <div class="group">${option('new-entry','add','Add Transaction')}</div>
        ${c.kind==='Pass'?'':`<div class="group">${option('pay','card','Simulate Apple Pay')}${option('simulate','flask','Simulate Transaction')}${option('deposit','add','Add Money')}</div>`}
        <div class="group">${c.activity.length?'<button type="button" class="row danger" data-action="clear">Clear History</button>':''}
        <button type="button" class="row danger" data-action="delete">Remove Card</button></div>`);
      break;
    case 'front':
      if (c.id===defaultCard()?.id) {home();defaultAlert();}
      else reorder(c.id,wallet.cards.length,home);
      break;
    case 'duplicate': editor({...c,id:crypto.randomUUID(),activity:[],name:c.name.slice(0,29)+' Copy'},true);break;
    case 'clear': confirmAction('Clear History?','The sandbox balance will stay the same.','Clear History',()=>updateCard({...c,activity:[]},()=>detail(c.id)));break;
    case 'delete': confirmAction('Remove Card?','Remove '+c.name+' and all its activity from this device?','Remove Card',()=>save({...wallet,cards:wallet.cards.filter(item=>item.id!==c.id)},home));break;
  }
});

dialog.addEventListener('close',() => {
  if (dialog.open) return;
  editing = null;
  applyTheme(wallet);
  if (!selected) app.querySelector('h1').textContent = wallet.title;
});
dialog.addEventListener('click', e => {
  if (e.target===dialog && !editing) dialog.close();
});
document.addEventListener('keydown', e => {
  if (e.key==='Escape' && selected && !document.querySelector('dialog[open]')) app.querySelector('[data-action=home]').click();
});

let drag;
app.addEventListener('pointerdown', e => {
  const slot = e.target.closest('.slot');
  if (!slot || !e.isPrimary || e.button!==0 || writing) return;
  const siblings = Array.from(slot.parentElement.children);
  drag = {slot,siblings,x:e.clientX,y:e.clientY,id:e.pointerId,from:siblings.indexOf(slot)};
  drag.target = drag.from;
  drag.timer = setTimeout(() => {
    if (!slot.isConnected || drag?.id!==e.pointerId) return;
    slot.setPointerCapture(e.pointerId);
    slot.classList.add('lift');
    drag.active = true;
    drag.timer=setTimeout(()=>{
      if (!drag || drag.moved || !slot.isConnected || writing) return;
      drag=null;
      slot.classList.remove('lift');
      siblings.forEach(s=>s.style.transform='');
      detail(slot.dataset.id,cardPositions());
      if (selected.kind!=='Pass') openPay(selected,{autoScan:true});
    },380);
  },320);
});
app.addEventListener('touchmove',e => { if (drag?.active) e.preventDefault(); },{passive:false});
app.addEventListener('contextmenu',e => { if (e.target.closest('.slot')) e.preventDefault(); });
app.addEventListener('pointermove',e => {
  if (!drag || drag.id!==e.pointerId) return;
  const {slot,x,y,from,siblings,active} = drag;
  const dy = e.clientY-y;
  if (!active) {
    if (Math.hypot(dy,e.clientX-x)>9) { clearTimeout(drag.timer); drag=null; }
    return;
  }
  if (Math.hypot(dy,e.clientX-x)>12) drag.moved=true;
  drag.target = Math.max(0,Math.min(siblings.length-1,from+Math.round(dy/wallet.gap)));
  slot.style.transform = `translate(${(e.clientX-x)*.28}px,${dy}px)`;
  siblings.forEach((s,i) => {
    if (s===slot) return;
    const offset = i>from && i<=drag.target ? -1 : i<from && i>=drag.target ? 1 : 0;
    s.style.transform = `translateY(${offset*wallet.gap}px)`;
  });
});
function release(e) {
  if (!drag || e.pointerId!==drag.id) return;
  const {timer,slot,siblings,from,target,active} = drag;
  drag = null;
  clearTimeout(timer);
  if (!active) return;
  slot.classList.remove('lift');
  siblings.forEach(s => s.style.transform='');
  const block = event => event.stopPropagation();
  app.addEventListener('click',block,{capture:true,once:true});
  setTimeout(()=>app.removeEventListener('click',block,true),300);
  if (e.type==='pointerup' && target!==from) reorder(slot.dataset.id,target,home);
}
window.addEventListener('pointerup',release);
window.addEventListener('pointercancel',release);

try { start(); } catch { storageError(); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() =>
  notice('Offline access is unavailable in this browser.'));
