'use strict';

function localFields(date) {
  const pad=n=>String(n).padStart(2,'0');
  return {
    day:`${String(date.getFullYear()).padStart(4,'0')}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`,
    clock:`${pad(date.getHours())}:${pad(date.getMinutes())}`
  };
}

function editTransaction(card,index,back) {
  const previous=card.activity[index];
  const stamp=localFields(previous?new Date(previous.time):new Date());
  const places=decimals(card.currency);
  const formatted=previous?(Math.abs(previous.value)/10**places).toFixed(places):'';
  const form=sheet(previous?'Edit Transaction':'Add Transaction',`
    <div class="entry-card"><span class="thumb">${cardFace(card)}</span>
      <div><b>${escapeHTML(card.name)}</b><span class="small">Sandbox history${card.digits?' · •••• '+card.digits:''}</span></div>
    </div>
    <div class="group">
      ${textField('merchant','Merchant',previous?.name||'',60,'required enterkeyhint="next"')}
      ${textField('amount','Amount ('+card.currency+')',formatted,13,'inputmode="decimal" required')}
      ${selectField('kind','Type',previous?.value>0?'Deposit':'Purchase',['Purchase','Deposit'])}
      ${selectField('method','Method',previous?.method||'Apple Pay',['Apple Pay','Online','In Store','Transfer'])}
    </div>
    <div class="group">
      <label class="row"><span>Date</span><input type="date" name="day" required min="0001-01-01" max="9999-12-31" value="${stamp.day}"></label>
      <label class="row"><span>Time</span><input type="time" name="clock" required step="60" value="${stamp.clock}"></label>
    </div>
    <fieldset class="entry-status"><legend>Status</legend>
      <div class="segments">${['Approved','Declined'].map((state,i)=>`
        <label><input type="radio" name="status" value="${state}" ${Boolean(previous?.declined)===Boolean(i)?'checked':''}>
        <span>${state}</span></label>`).join('')}</div>
    </fieldset>
    <p class="hint">Changes affect simulated history only. The card balance stays the same.</p>
    ${previous?`<button type="button" class="link danger remove-entry">${icon('trash')}Delete Transaction</button>
    <div class="remove-confirm" hidden>
      <p class="hint">Remove this transaction from the card and search results?</p>
      <div class="group"><button type="button" class="row danger">Delete</button><button type="button" class="row keep">Keep Transaction</button></div>
    </div>`:''}`,'Save');
  editing=form;
  form.className='entry-form';
  const fields=form.elements;
  function refresh() {
    fields.method.parentElement.hidden=fields.kind.value==='Deposit';
    form.querySelector('.error').textContent='';
  }
  refresh();
  form.oninput=refresh;
  function commit(item) {
    const activity=card.activity.slice();
    if (previous) activity.splice(index,1);
    if (item) activity.unshift(item);
    activity.sort(newestFirst);
    const updated={...card,activity};
    updateCard(updated,()=>{
      dialog.close();
      if (selected?.id===card.id) {
        const y=scrollY;
        detail(card.id);
        scrollTo(0,y);
      }
      if (item) transactionPage(updated,activity.indexOf(item),back);
      else if (back) back();
      else explore.close();
    });
  }
  if (previous) {
    const remove=form.querySelector('.remove-entry');
    const confirm=form.querySelector('.remove-confirm');
    remove.onclick=()=>{
      remove.hidden=true;
      confirm.hidden=false;
      confirm.querySelector('.keep').focus();
      confirm.scrollIntoView({block:'nearest'});
    };
    confirm.querySelector('.keep').onclick=()=>{
      confirm.hidden=true;
      remove.hidden=false;
      remove.focus();
    };
    confirm.querySelector('.danger').onclick=()=>commit(null);
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const name=fields.merchant.value.trim();
    const amount=parseAmount(fields.amount.value,card.currency);
    if (!name) return report('Enter a merchant name.');
    if (!(amount>0)) return report('Enter a positive amount in '+card.currency+(places?' with up to '+places+' decimal places.':' in whole units.'));
    const day=fields.day.value,clock=fields.clock.value;
    const date=new Date(day+'T'+clock);
    const local=localFields(date);
    if (!Number.isFinite(date.getTime()) || local.day!==day || local.clock!==clock)
      return report('Choose a valid date and time in your local time zone.');
    // Preserve the original instant on edits that leave the local minute unchanged.
    const time=previous && day===stamp.day && clock===stamp.clock ? previous.time : date.getTime();
    commit({name,time,method:fields.method.value,declined:fields.status.value==='Declined',
      value:fields.kind.value==='Deposit'?amount:-amount});
  };
}
