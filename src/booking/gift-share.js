// Let the buyer choose a recipient in their own email or messaging app.
export async function shareGift({button,modal,showDialog,post,access}){
  button.disabled=true;
  let token;
  try{
    ({token}=await post('share',access));
  }catch(error){
    showDialog('<h2>Sharing unavailable</h2><p role="alert"></p>');
    modal.querySelector('[role="alert"]').textContent=error.message;
    return;
  }finally{button.disabled=false;}
  // The fragment stays out of HTTP request paths, logs and link previews.
  const url=new URL('/giftcheck',location.origin);
  url.hash='gift='+token;
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  const title='A Bad Ideas Ventures digital gift check';
  const text='You received a digital gift check! Open it here';
  const body=encodeURIComponent(text+'\n'+url.href);
  showDialog(`<h2>Share gift check</h2>
    <p>Anyone with this link can see the gift check, message and code. Send it privately to the recipient.</p>
    ${local?'<p class="gc-local">Local preview · This link only opens on this computer.</p>':''}
    <div class="gc-share-options">
      <a href="mailto:?subject=${encodeURIComponent(title)}&amp;body=${body}">Email</a>
      <a href="https://wa.me/?text=${body}" target="_blank" rel="noreferrer noopener">WhatsApp</a>
      <button type="button" data-copy>Copy link</button>
      <button type="button" data-native>${navigator.share?'More apps':'Messenger'}</button>
    </div>
    <p class="gc-share-help" role="status">${navigator.share?'Choose More apps for Messenger if installed.':'For Messenger, copy the link and paste it in a private chat.'}</p>
    <input aria-label="Gift check link" class="gc-link" readonly hidden>
    <button type="button" class="gc-disable">Disable link</button>`);
  const find=selector=>modal.querySelector(selector);
  const help=find('[role="status"]'), input=find('input');
  const copy=async messenger=>{
    try{
      await navigator.clipboard.writeText(url.href);
      help.textContent=messenger?'Link copied. Paste it in a private Messenger chat.':'Link copied.';
    }catch{
      input.hidden=false;input.value=url.href;input.select();
      help.textContent='Copy the selected link and paste it in a private message.';
    }
  };
  find('[data-copy]').onclick=()=>copy(false);
  find('[data-native]').onclick=async()=>{
    if(!navigator.share)return copy(true);
    try{await navigator.share({title,text,url:url.href});}
    catch(error){if(error.name!=='AbortError')help.textContent='Use Copy link to share in your preferred app.';}
  };
  find('.gc-disable').onclick=async e=>{
    const disable=e.currentTarget;
    if(!confirm('Disable this link for everyone? Existing downloads and the gift check itself remain valid.'))return;
    disable.disabled=true;
    try{
      await post('unshare',access);
      modal.close();
      showDialog('<h2>Link disabled</h2><p>The previous link will no longer open. Choose Share gift check again to create a new link.</p>');
    }catch(error){help.textContent=error.message;disable.disabled=false;}
  };
}
