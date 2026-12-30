'use strict';

const pay = document.querySelector('#pay');

// The card moves after tap one. WebKit skips click events on the empty space it leaves.
let firstTap;
document.addEventListener('pointerup',event=>{
  if (!firstTap || !event.isPrimary || event.button!==0 || writing || pay.open || dialog.open || pull?.moved) return;
  if (performance.now()-firstTap.time>340 || selected?.id!==firstTap.id ||
      Math.hypot(event.clientX-firstTap.x,event.clientY-firstTap.y)>=36) return;
  clearTimeout(firstTap.timer);
  firstTap=null;
  openPay(selected,{autoScan:true});
},true);
document.addEventListener('click',event=>{
  if (pay.open && !pay.contains(event.target)) {
    event.stopPropagation();
    return;
  }
  if (firstTap) clearTimeout(firstTap.timer);
  firstTap=null;
  if (!event.detail || !app.contains(event.target) || writing || pay.open || dialog.open) return;
  const button=event.target.closest('.slot,.hero-card');
  if (!button || wallet.cards.find(c=>c.id===button.dataset.id)?.kind==='Pass') return;
  firstTap={time:performance.now(),x:event.clientX,y:event.clientY,id:button.dataset.id};
  if (button.classList.contains('hero-card')) {
    event.stopPropagation();
    firstTap.timer=setTimeout(()=>{
      firstTap=null;
      if (button.isConnected && !pay.open && !dialog.open) button.click();
    },340);
  }
},true);

function openPay(card, {merchant='Coffee Shop',amount,autoScan=false}={}) {
  dialog.close();
  const unit = 10**decimals(card.currency);
  const price = amount ?? Math.min(card.balance || Infinity, unit===1 ? 450 : 4.5*unit);
  const others = wallet.cards.filter(c => c.kind!=='Pass' && c.id!==card.id).reverse();
  pay.dataset.stage='ready';
  pay.innerHTML = `<div class="pay-screen">
    <div class="pay-bar">
      <h2 id="pay-title" aria-label="Apple Pay simulation">${icon('applepay')}</h2>
      <span class="sandbox-label">${icon('flask')}Sandbox</span>
      <button class="round exit-pay" aria-label="Cancel simulation">${icon('close')}</button>
    </div>
    <div class="pay-body">
      <div class="pay-card" role="img" aria-label="${escapeHTML(card.name)} ${card.digits}">${cardFace(card)}</div>
      <button class="purchase" aria-label="Edit purchase">
        <span>${escapeHTML(merchant)} ${icon('edit')}</span>
        <strong>${money(card,price)}</strong>
      </button>
      <div class="pay-center">
        <button class="pay-target">
          <span class="scan" aria-hidden="true">
            ${icon('face')}${icon('approved')}<span class="reader">${icon('phone')}</span>
          </span>
          <span class="pay-status" aria-live="polite">Tap to Simulate Face ID</span>
        </button>
        <p class="pay-note">Animation only · Camera off</p>
      </div>
    </div>
    <div class="other-cards">
      ${others.length?`<button class="switch-card" aria-expanded="false"><span>Other Cards ${icon('up')}</span>
      <span class="peeks" aria-hidden="true">${others.slice(0,3).reverse().map(c=>`<span>${cardFace(c)}</span>`).join('')}</span></button>
      <div class="pay-list" hidden>${others.map((c,i)=>`<button class="row" data-card="${i}"><span class="thumb">${cardFace(c)}</span><b>${escapeHTML(c.name)}<span class="small">${c.digits?'•••• '+c.digits+' · ':''}${money(c)}</span></b>${icon('next')}</button>`).join('')}</div>`:''}
    </div>
  </div>`;
  if (!pay.open) pay.showModal();
  pay.scrollTop=0;
  const target=pay.querySelector('.pay-target');
  const status=pay.querySelector('.pay-status');
  const note=pay.querySelector('.pay-note');
  const exit=pay.querySelector('.exit-pay');
  const purchase=pay.querySelector('.purchase');
  const toggle=pay.querySelector('.switch-card');
  pay.querySelector('#pay-title').tabIndex=-1;
  pay.querySelector('#pay-title').focus({preventScroll:true});
  exit.onclick=()=>pay.close();
  purchase.onclick=()=>{
    pay.close();
    if (card.id!==selected.id) detail(card.id);
    simulate(false,merchant,price);
  };
  if (toggle) {
    toggle.onclick=()=>{
      const list=pay.querySelector('.pay-list');
      list.hidden=!list.hidden;
      toggle.setAttribute('aria-expanded',String(!list.hidden));
      pay.dataset.stage=list.hidden?(price>card.balance?'empty':'ready'):'choosing';
      pay.scrollTop=0;
    };
    pay.querySelectorAll('[data-card]').forEach(button=>{
      button.onclick=()=>{
        const other=others[button.dataset.card];
        openPay(other,{merchant,amount:other.currency===card.currency?price:undefined});
      };
    });
  }
  function showFunding() {
    status.textContent='Add Money';
    note.textContent='Insufficient sandbox balance · '+money(card);
    target.onclick=()=>{
      pay.close();
      if (card.id!==selected.id) detail(card.id);
      simulate(true);
    };
    pay.dataset.stage='empty';
  }
  if (price>card.balance && !autoScan) return showFunding();
  function stage(key,text,caption) {
    pay.dataset.stage=key;
    status.textContent=text;
    note.textContent=caption;
  }
  target.onclick=async ()=>{
    if (pay.dataset.stage==='done') return pay.close();
    if (pay.dataset.stage==='ready') {
      purchase.disabled=true;
      if (toggle) toggle.disabled=true;
      stage('scanning','Face ID','Simulating · Camera off');
      await new Promise(resolve=>setTimeout(resolve,reduced.matches?280:1370));
      if (!pay.open || !target.isConnected) return;
      stage('verified','Face ID','Simulation complete');
      await new Promise(resolve=>setTimeout(resolve,reduced.matches?180:610));
      if (!pay.open || !target.isConnected) return;
      if (autoScan) purchase.disabled=false;
      if (price>card.balance) {
        if (toggle) toggle.disabled=false;
        return showFunding();
      }
      stage('reader','Hold Near Reader','Tap here to simulate the reader');
      return;
    }
    if (pay.dataset.stage!=='reader' || writing) return;
    stage('saving','Processing…','Sandbox only');
    purchase.disabled=true;
    target.disabled=true;
    exit.disabled=true;
    const activity=[{name:merchant,value:-price,time:Date.now()},...card.activity].sort(newestFirst);
    updateCard({...card,activity,balance:card.balance-price},()=>{
      detail(card.id);
      stage('done','Done','Simulated payment · No money moved');
      exit.disabled=false;
      exit.setAttribute('aria-label','Close simulation');
      target.disabled=false;
      target.focus({preventScroll:true});
    });
  };
  if (autoScan) target.click();
}

pay.addEventListener('cancel',e=>{
  if (pay.dataset.stage==='saving') e.preventDefault();
});
pay.addEventListener('close',()=>{
  if (!pay.open) pay.replaceChildren();
});

let pull;
app.addEventListener('pointerdown',e=>{
  const card=e.target.closest('.hero-card');
  if (!card || !e.isPrimary || e.button!==0 || writing) return;
  pull={card,id:e.pointerId,y:e.clientY,start:performance.now()};
  card.setPointerCapture(e.pointerId);
  if (selected.kind!=='Pass') pull.timer=setTimeout(()=>{
    if (!card.isConnected || pull?.id!==e.pointerId || pull.moved || writing) return;
    pull=null;
    openPay(selected,{autoScan:true});
  },700);
});
app.addEventListener('pointermove',e=>{
  if (pull?.id!==e.pointerId) return;
  const dy=Math.max(0,e.clientY-pull.y);
  if (!pull.moved && dy<7) return;
  pull.moved=true;
  const progress=Math.min(1,dy/200);
  if (!reduced.matches) {
    pull.card.style.transform=`translateY(${dy*.88}px) scale(${1-progress*.065})`;
    app.querySelector('.card-info').style.transform=`translateY(${dy}px)`;
  }
  app.querySelector('.card-info').style.opacity=1-progress*.85;
});

function endPull(e) {
  if (pull?.id!==e.pointerId) return;
  const {card,y,start,moved,timer}=pull;
  clearTimeout(timer);
  pull=null;
  if (!moved) return;
  const dy=e.clientY-y;
  if (e.type==='pointerup' && (dy>83 || (dy>32 && dy/(performance.now()-start)>.55))) {
    card.click();
    return;
  }
  const info=app.querySelector('.card-info');
  for (const node of [card,info]) {
    const {transform,opacity}=node.style;
    node.style.transform='';
    node.style.opacity='';
    if (!reduced.matches) node.animate([{transform:transform||'none',opacity:opacity||1},{transform:'none',opacity:1}],{duration:320,easing:'cubic-bezier(.2,.82,.22,1.08)'});
  }
  if (e.type==='pointerup') {
    const suppress=event=>event.stopPropagation();
    card.addEventListener('click',suppress,{once:true});
    setTimeout(()=>card.removeEventListener('click',suppress),300);
  }
}
app.addEventListener('pointerup',endPull);
app.addEventListener('pointercancel',endPull);
