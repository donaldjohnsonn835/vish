'use strict';
const KEY = 'caseveyra_html_cart_v1';
const bySlug = Object.fromEntries(CATALOG.map(p => [p.slug,p]));
const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const n = document.createElement(tag); if(cls)n.className=cls; if(txt!==undefined)n.textContent=txt; return n; };
const money = cents => '$' + (cents/100).toFixed(2);
const clampQty = n => Math.max(1,Math.min(9999,Math.floor(Number(n)||1)));
const pctFor = q => q>=200?30:q>=50?20:q>=10?10:0;
function cleanRows(rows){
  if(!Array.isArray(rows))return [];
  const merged=new Map(); for(const r of rows){
    if(!r||!bySlug[r.slug])continue; const p=bySlug[r.slug];
    let model=p.models.includes(r.model)?r.model:(p.models[0]||''); const qty=clampQty(r.qty);
    const k=p.slug+'|'+model; const prev=merged.get(k); merged.set(k,{slug:p.slug,model,qty:clampQty(qty+(prev?prev.qty:0))});
  } return [...merged.values()];
}
function stored(){try{return cleanRows(JSON.parse(localStorage.getItem(KEY)||'[]'));}catch{return [];}}
let cart=stored();
function save(){try{localStorage.setItem(KEY,JSON.stringify(cart));}catch{} updateCount();}
function totals(rows){const qty=rows.reduce((s,r)=>s+r.qty,0), subtotal=rows.reduce((s,r)=>s+r.qty*bySlug[r.slug].cents,0), pct=pctFor(qty), discount=Math.round(subtotal*pct/100);return {qty,subtotal,pct,discount,total:subtotal-discount};}
function corporateError(rows){const q=rows.filter(r=>r.slug==='corporate-logo').reduce((s,r)=>s+r.qty,0);return q>0&&q<25?'Corporate logo covers require at least 25 pieces across all models.':'';}
function updateCount(){document.querySelectorAll('[data-cart-count]').forEach(x=>x.textContent=totals(cart).qty);}
function notice(msg){document.querySelector('.cart-notice')?.remove();const box=el('div','cart-notice');box.setAttribute('role','status');box.append(el('span','',msg));const a=el('a','','View cart');a.href='cart.html';box.append(a);const close=el('button','','×');close.type='button';close.setAttribute('aria-label','Close notification');close.addEventListener('click',()=>box.remove());box.append(close);document.body.append(box);setTimeout(()=>box.remove(),5000);}
function readChoice(slug){const p=bySlug[slug], m=document.querySelector(`[data-model-for="${slug}"]`), q=document.querySelector(`[data-qty-for="${slug}"] input`);return {slug,model:m?m.value:(p.models[0]||''),qty:q?clampQty(q.value):p.min};}
function setupShop(){
  document.querySelectorAll('[data-qty-for]').forEach(stepper=>{const input=stepper.querySelector('input');if(!input)return;stepper.querySelectorAll('[data-step]').forEach(btn=>btn.addEventListener('click',()=>input.value=clampQty(Number(input.value)+Number(btn.dataset.step))));input.addEventListener('change',()=>input.value=clampQty(input.value));});
  document.querySelectorAll('[data-add-cart]').forEach(btn=>btn.addEventListener('click',()=>{const row=readChoice(btn.dataset.slug);cart=cleanRows([...cart,row]);save();notice(`${row.qty} × ${bySlug[row.slug].name} added.`); }));
  document.querySelectorAll('[data-buy-now]').forEach(a=>a.addEventListener('click',ev=>{ev.preventDefault();const r=readChoice(a.dataset.buyNow); location.href='checkout.html?'+new URLSearchParams({product:r.slug,model:r.model,qty:r.qty});}));
}
function cartRowsRender(){
  if(!$('cartItems'))return;
  const draw=()=>{
   const list=$('cartItems');list.replaceChildren();cart.forEach((r,i)=>{const p=bySlug[r.slug], li=el('li','cart-item'), img=el('img');img.src=p.img;img.alt=p.name;li.append(img);
    const mid=el('div','cart-item-mid');const title=el('a','product-title-link',p.name);title.href='product-'+p.slug+'.html';mid.append(title,el('span','muted',money(p.cents)+' each'));
    if(p.models.length){const sel=el('select');sel.setAttribute('aria-label','iPhone model for '+p.name);p.models.forEach(m=>{const o=el('option','',m);o.value=m;o.selected=m===r.model;sel.append(o);});sel.addEventListener('change',()=>{cart[i].model=sel.value;cart=cleanRows(cart);save();draw();});mid.append(sel);}
    const step=el('div','qty-stepper qty-stepper-sm');const minus=el('button','qty-btn','−'),plus=el('button','qty-btn','+');minus.type=plus.type='button';minus.setAttribute('aria-label','Decrease quantity');plus.setAttribute('aria-label','Increase quantity');minus.disabled=r.qty<=1;plus.disabled=r.qty>=9999;minus.onclick=()=>{r.qty=clampQty(r.qty-1);save();draw();};plus.onclick=()=>{r.qty=clampQty(r.qty+1);save();draw();};step.append(minus,el('span','qty-val',r.qty),plus);mid.append(step);li.append(mid);
    const right=el('div','cart-item-right');right.append(el('strong','',money(p.cents*r.qty)));const rm=el('button','cart-remove','Remove');rm.type='button';rm.onclick=()=>{cart.splice(i,1);save();draw();};right.append(rm);li.append(right);list.append(li);
   });const t=totals(cart);$('cartEmpty').hidden=cart.length>0;$('cartClear').hidden=!cart.length;$('cartSubtotal').textContent=money(t.subtotal);$('cartDiscount').textContent=t.pct?`−${money(t.discount)} (${t.pct}%)`:'—';$('cartTotal').textContent=money(t.total);
   const next=t.qty<10?10:t.qty<50?50:t.qty<200?200:0;$('cartHint').textContent=next?`Add ${next-t.qty} more to unlock ${pctFor(next)}% off!`:'You unlocked the maximum 30% bulk discount!';const error=corporateError(cart);$('cartError').textContent=error;$('cartError').hidden=!error;const checkout=$('cartCheckout');checkout.setAttribute('aria-disabled',String(!cart.length||!!error));checkout.tabIndex=cart.length&&!error?0:-1;
  };
  $('cartClear').onclick=()=>{cart=[];save();draw();}; $('cartCheckout').addEventListener('click',ev=>{if(!cart.length||corporateError(cart))ev.preventDefault();});draw();
}
function makeSummary(rows, target){target.replaceChildren();for(const r of rows){const p=bySlug[r.slug];const line=el('div','summary-product');const img=el('img');img.src=p.img;img.alt=p.name;const text=el('div');text.append(el('strong','',p.name),el('span','muted',`${r.model?r.model+' · ':''}${r.qty} × ${money(p.cents)}`),el('strong','',money(p.cents*r.qty)));line.append(img,text);target.append(line);}}
function checkout(){
 const form=$('checkoutForm');if(!form)return;
 const params=new URLSearchParams(location.search), cartMode=params.get('cart')==='1';let live=false, busy=false;
 const product=$('f-product'), model=$('f-model'), qty=$('f-qty'), btn=$('placeOrderBtn'), mode=$('checkoutMode'), error=$('checkoutError'), radio=()=>form.querySelector('input[name="payment"]:checked')?.value;
 const selected=bySlug[params.get('product')]||CATALOG[0];product.value=selected.slug;qty.value=clampQty(params.get('qty')||selected.min);if(selected.models.includes(params.get('model')))model.value=params.get('model');
 $('directOrder').hidden=cartMode; $('cartOrder').hidden=!cartMode;
 if(cartMode){$('directOrder').disabled=true; makeSummary(cart,$('checkoutCartLines'));}
 const rows=()=>cartMode?cart:cleanRows([{slug:product.value,model:model.value,qty:qty.value}]);
 function sync(){const p=bySlug[product.value];model.disabled=cartMode||!p.models.length;model.closest('.field').hidden=!p.models.length;$('productHint').textContent=p.slug==='corporate-logo'?'Minimum order: 25 corporate covers.':'';const rs=rows(), t=totals(rs);makeSummary(rs,$('summaryProducts'));$('sumSubtotal').textContent=money(t.subtotal);$('sumDiscount').textContent=t.pct?`−${money(t.discount)} (${t.pct}%)`:'—';$('sumTotal').textContent=money(t.total);$('payNotice').hidden=radio()!=='online';btn.disabled=busy||radio()!=='cod'||!rs.length||!!corporateError(rs);const problem=!rs.length?'Your cart is empty. Add an item before checking out.':corporateError(rs);error.hidden=!problem;error.textContent=problem;}
 product.addEventListener('change',()=>{const p=bySlug[product.value];qty.value=p.min;sync();});model.addEventListener('change',sync);qty.addEventListener('input',sync);qty.addEventListener('change',()=>{qty.value=clampQty(qty.value);sync();});form.querySelectorAll('input[name="payment"]').forEach(r=>r.addEventListener('change',sync));
 if(location.protocol!=='file:')fetch('api/status',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(data?.ordering===true){live=true;mode.classList.add('live');mode.textContent='Cash on Delivery order requests are enabled. Your request will be reviewed before dispatch.';btn.textContent='Place Order — Pay on Delivery';}}).catch(()=>{});
 const showResult=(heading,message,id,rs)=>{for(const section of document.querySelectorAll('#main > section'))section.hidden=true;const result=$('orderResult');result.hidden=false;$('resultHeading').textContent=heading;$('resultMessage').textContent=message;$('resultNumber').textContent=id;$('resultNumber').hidden=!id;makeSummary(rs,$('resultSummary'));$('resultSummary').append(el('p','price','Total (COD): '+money(totals(rs).total)));form.reset();window.scrollTo(0,0);};
 form.addEventListener('submit',async ev=>{ev.preventDefault();if(busy||radio()!=='cod')return;const rs=rows(), issue=corporateError(rs);if(!rs.length||issue){sync();return;}if(!form.reportValidity())return;
   if(!live){showResult('Order preview complete','This was a local preview. No order was submitted, no personal information was retained, and no payment is due.','',rs);return;}
   busy=true;sync();const data=new FormData(form);const delivery=Object.fromEntries(['name','phone','street','city','state','zip','notes'].map(k=>[k,String(data.get(k)||'').trim()]));
   try {const resp=await fetch('api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:rs,delivery,payment:'cod'})});const result=await resp.json();if(!resp.ok||!result.orderId)throw new Error(result.error||'Order could not be submitted.');if(cartMode){cart=[];save();}showResult('Order request received','Your COD order request was recorded. The store will confirm availability, shipping and delivery details before dispatch.',result.orderId,rs);}
   catch(e){busy=false;sync();error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'center'});}
 });sync();
}

function searchCatalog(){
 const message=$('shopSearchMessage'), status=$('shopSearchStatus');if(!message||!status)return;
 const q=(new URLSearchParams(location.search).get('q')||'').trim().slice(0,120);if(!q)return;
 document.querySelectorAll('.store-search input[name="q"]').forEach(input=>input.value=q);
 const terms=q.toLowerCase().split(/\s+/).filter(Boolean);let found=0;
 document.querySelectorAll('.product-grid .product-card[id]').forEach(card=>{const p=bySlug[card.id];if(!p)return;const haystack=[p.name,p.slug.replace(/-/g,' '),p.description,...p.models].join(' ').toLowerCase();const match=terms.every(t=>haystack.includes(t));card.hidden=!match;if(match)found++;});
 message.textContent=found?`${found} product${found===1?'':'s'} found for “${q}”.`:`No products found for “${q}”. Try another search.`;status.hidden=false;
}
document.addEventListener('DOMContentLoaded',()=>{const nav=$('mainNav'),toggle=$('navToggle');if(nav&&toggle){toggle.onclick=()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close menu':'Open menu');};nav.addEventListener('click',ev=>{if(ev.target.closest('a')){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open menu');}});} updateCount();setupShop();searchCatalog();cartRowsRender();checkout();});
