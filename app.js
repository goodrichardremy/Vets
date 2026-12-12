'use strict';
const key = 'marksmen-community-preview-v1';
const aboutPages = {
  'who-we-are':['Who We Are','Marksmen for Vets brings volunteers together to support veterans and currently serving members.'],
  'our-story':['Our Story','Our work focuses on bringing veterans and community members together through practical support.'],
  'our-mission':['Our Mission',''],
  'our-vision':['Our Vision','We envision a community where veterans can find support and stay connected.']
};
const statuses = ['Pending review', 'Contacted', 'Referred to resources', 'Closed'];
const defaults = {
  intro:'Connecting veterans and service members in financial need with community outreach and essential resources.',
  mission:'Our mission is to connect veterans and service members with community support and practical assistance.',
  email:'',phone:'',smsMessage:'Hello, I’d like to learn about veteran community support.',zelle:'',cashapp:'',paypal:''
};
const initialStories = [
  {id:'community',title:'Community outreach',description:'Bringing volunteers together to help veterans connect with local resources.'},
  {id:'essentials',title:'Essential supplies',description:'Collecting everyday essentials to support veterans and their households.'},
  {id:'fellowship',title:'Veteran fellowship',description:'Making space for veterans to meet, share experiences, and build connections.'}
];
function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved) return {...saved,settings:{...defaults,...saved.settings}};
  } catch {}
  return {settings:{...defaults},stories:initialStories.map(story=>({...story})),referrals:[],offers:[]};
}
const $ = id => document.getElementById(id);
function element(tag,text,cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function link(label,href) {
  const anchor = element('a',label,'button');
  anchor.href = href;
  return anchor;
}
function update(callback) {
  const save = () => {
    const data = read();
    callback(data);
    localStorage.setItem(key,JSON.stringify(data));
  };
  return navigator.locks ? navigator.locks.request(key,save) : Promise.resolve().then(save);
}
function attachForm(id,statusId,handler,statusText,onSuccess,prepare) {
  const form = $(id);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const button = form.querySelector('button[type=submit],button:not([type])');
    button.disabled = true;
    try {
      const fields = Object.fromEntries([...new FormData(form)].filter(([,value])=>typeof value==='string').map(([name,value])=>[name,value.trim()]));
      if (prepare) await prepare(fields,form);
      await update(data=>handler(data,fields));
      if (!['settings','about-form'].includes(id)) form.reset();
      onSuccess?.();
      $(statusId).textContent = statusText;
    } catch (error) {
      $(statusId).textContent = error.name === 'QuotaExceededError' ? 'Browser storage is full.' : error.message || 'Unable to save.';
    } finally { button.disabled = false; }
  });
}
function pageContent(data,page) {
  const [title,body] = aboutPages[page];
  return data.pages?.[page] || {title,body:body || data.settings.mission,photos:[]};
}
function photosFor(story) {
  return story.photos ?? (story.id==='community' ? ['assets/community.webp'] : []);
}
function picture(source,alt) {
  const image=element('img');
  image.src=source;
  image.alt=alt;
  image.loading='lazy';
  return image;
}
function renderFooter(data) {
  const footer=$('site-footer');
  const grid=element('div',null,'wrap columns');
  const pages=element('nav',null,'footer-pages');
  pages.setAttribute('aria-label','About Marksmen for Vets');
  pages.append(element('h2','Marksmen for Vets'));
  for (const [key,[title]] of Object.entries(aboutPages)) {
    const anchor=element('a',title);
    anchor.href=key+'.html';
    pages.append(anchor);
  }
  const contact=element('section');
  contact.id='contact';
  contact.append(element('h2','Contact us'));
  const actions=element('div',null,'actions');
  const {phone,email,smsMessage}=data.settings;
  if (phone) actions.append(link('Text us','sms:'+phone+'?body='+encodeURIComponent(smsMessage || defaults.smsMessage)),link('Call us','tel:'+phone));
  if (email) actions.append(link('Email us','mailto:'+encodeURIComponent(email)));
  contact.append(actions.children.length ? actions : element('p','Contact details are being set up.'));
  if (document.body.dataset.page!=='admin') {
    const adminLink=element('a','Admin preview');
    adminLink.href='admin.html';
    contact.append(adminLink);
  }
  grid.append(pages,contact);
  footer.replaceChildren(grid);
}
function publicSite() {
  const data=read(), page=document.body.dataset.page;
  if ($('hero-copy')) $('hero-copy').textContent=data.settings.intro;
  if ($('about-content') && Object.hasOwn(aboutPages,page)) {
    const content=pageContent(data,page);
    document.title=content.title+' | Marksmen for Vets';
    const paragraphs=content.body.trim().split(/\n\s*\n/).filter(Boolean);
    $('about-content').replaceChildren(element('h1',content.title),
      ...paragraphs.map(text=>element('p',text,'about-paragraph')));
    if (content.photos.length) {
      const photos=element('div',null,'about-photos');
      photos.append(...content.photos.map((image,index)=>picture(image,content.title+' photo '+(index+1))));
      $('about-content').append(photos);
    }
  }
  const gallery=$('gallery');
  if (gallery) {
    for (const story of data.stories) {
      const card=element('article',null,'story');
      const images=photosFor(story);
      if(images.length) {
        const photos=element('div',null,'story-photos');
        photos.append(...images.map((image,index)=>picture(image,story.title+' photo '+(index+1))));
        card.append(photos);
      }
      const copy=element('div');
      copy.append(element('h3',story.title),element('p',story.description));
      card.append(copy);
      gallery.append(card);
    }
  }
  const payments = $('payment-options');
  if (payments) {
    for (const [provider,label] of [['zelle','Zelle'],['cashapp','Cash App'],['paypal','PayPal']]) {
      const url = provider==='zelle' ? 'https://www.zellepay.com/get-started' : paymentLink(provider,data.settings[provider]);
      const enabled = provider==='zelle' ? Boolean(data.settings.zelle) : Boolean(url);
      const row=element('article',null,'payment-row');
      const image=element('img');
      image.src='assets/'+provider+'.svg';
      image.alt='';
      const info=element('div');
      info.append(element('strong',label));
      if (enabled && provider==='zelle') info.append(element('p',data.settings.zelle,'payment-meta'),element('p','Use Zelle through your bank or credit union.','payment-meta'));
      if (!enabled) info.append(element('p','Recipient details pending.','payment-meta'));
      row.append(image,info);
      if (enabled) {
        const button=link(provider==='zelle' ? 'Find your bank' : 'Open '+label,url);
        button.target='_blank';
        button.rel='noopener noreferrer';
        row.append(button);
      }
      payments.append(row);
    }
  }
  if ($('referral-form')) attachForm('referral-form','referral-status',(current,fields)=>{
    const {firstName,lastName,address,email,phone,nominee,nomineeAddress,nomineeEmail,nomineePhone,relationship,need,confirmed} = fields;
    if (![firstName,lastName,address,email,phone,nominee,nomineeAddress,nomineeEmail,nomineePhone,relationship,need].every(Boolean) || confirmed!=='yes') {
      throw Error('Complete the nomination fields and confirm the requirements.');
    }
    const nominator = firstName+' '+lastName;
    const normalizeName = name=>name.toLowerCase().replace(/\s+/g,' ');
    if (normalizeName(nominator)===normalizeName(nominee) || email.toLowerCase()===nomineeEmail.toLowerCase()) {
      throw Error('Ask someone who knows you to nominate you.');
    }
    if (/^friends?$/i.test(relationship)) throw Error('Friend nominations are excluded.');
    if (![phone,nomineePhone].every(value=>/^\+?\d{7,15}$/.test(value.replace(/[\s.()-]/g,'')))) throw Error('Enter valid phone numbers.');
    current.referrals.unshift({...fields,nominator,id:crypto.randomUUID(),status:statuses[0]});
  },'Nomination saved in this browser.');
  if ($('supplies-form')) {
    const form=$('supplies-form');
    const updateContact = () => {
      const emailSelected=form.elements.contactMethod.value==='Email';
      for(const [key,enabled] of [['email',emailSelected],['phone',!emailSelected]]) {
        $('offer-'+key).hidden=!enabled;
        form.elements[key].disabled=!enabled;
        form.elements[key].required=enabled;
      }
    };
    form.elements.contactMethod.addEventListener('change',updateContact);
    updateContact();
    attachForm('supplies-form','supplies-status',(current,fields)=>{
      if (!fields.name || !fields.description || !fields.handoff) throw Error('Complete the supply offer fields.');
      if (fields.phone) {
        fields.phone=fields.phone.replace(/[\s.()-]/g,'');
        if (!/^\+?\d{7,15}$/.test(fields.phone)) throw Error('Enter a valid phone number.');
      }
      current.offers.unshift({...fields,id:crypto.randomUUID()});
    },'Supply offer saved in this browser.',updateContact);
  }
}
function paymentLink(provider,value) {
  try {
    const url = new URL(value);
    const allowed = provider === 'paypal' ? ['paypal.me','www.paypal.com'] : ['cash.app'];
    return url.protocol==='https:' && !url.username && !url.password && !url.port && allowed.includes(url.hostname) ? url.href : '';
  } catch { return ''; }
}
async function preparePhotos(fields,form) {
  const files=[...(form.elements.photos.files || [])];
  if(files.length>6) throw Error('Choose up to six photos.');
  fields.photos=[];
  for(const file of files) {
    if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10*1024*1024) {
      throw Error('Choose JPEG, PNG, or WebP photos up to 10 MB each.');
    }
    let bitmap;
    try { bitmap=await createImageBitmap(file); }
    catch { throw Error('A selected photo could not be opened.'); }
    try {
      const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
      fields.photos.push(canvas.toDataURL('image/webp',.76));
    } finally { bitmap.close(); }
  }
}
function setupContentEditor(redraw) {
  const about=$('about-form'), select=about.elements.page;
  const galleryForm=$('gallery-form');
  const cancel=$('cancel-story-edit');
  let storyId=null;
  let kept=[];
  select.replaceChildren(...Object.entries(aboutPages).map(([key,[title]])=>new Option(title,key)));
  function loadPage() {
    const content=pageContent(read(),select.value);
    about.elements.title.value=content.title;
    about.elements.body.value=content.body;
    about.elements.photos.value='';
    kept=[...content.photos];
    renderPagePhotos();
  }
  function renderPagePhotos() {
    $('about-photos').replaceChildren(...kept.map((url,index)=>{
      const card=element('div');
      const remove=element('button','Remove photo '+(index+1));
      remove.type='button';
      remove.addEventListener('click',()=>{
        kept.splice(index,1);
        renderPagePhotos();
      });
      card.append(picture(url,''),remove);
      return card;
    }));
  }
  function resetStory() {
    storyId=null;
    galleryForm.reset();
    galleryForm.querySelector('[type=submit]').textContent='Add story';
    cancel.hidden=true;
  }
  cancel.addEventListener('click',resetStory);
  select.addEventListener('change',loadPage);
  loadPage();
  attachForm('about-form','about-status',(data,fields)=>{
    if (!Object.hasOwn(aboutPages,fields.page) || !fields.title || !fields.body) throw Error('Enter the page title and content.');
    if(fields.photos.length>6) throw Error('Keep up to six photos on each page.');
    (data.pages??={})[fields.page]={title:fields.title,body:fields.body,photos:fields.photos};
  },'Page saved.',loadPage,async(fields,form)=>{
    await preparePhotos(fields,form);
    fields.photos=[...kept,...fields.photos];
  });
  attachForm('gallery-form','gallery-status',(data,fields)=>{
    if(!fields.title||!fields.description) throw Error('Enter a title and a description.');
    if(storyId) {
      const story=data.stories.find(item=>item.id===storyId);
      if(!story) throw Error('This story is no longer available.');
      Object.assign(story,{title:fields.title,description:fields.description});
      if(fields.photos.length) story.photos=fields.photos;
    } else data.stories.push({...fields,id:crypto.randomUUID()});
  },'Impact story saved.',()=>{resetStory();redraw();},preparePhotos);
  return story=>{
    storyId=story.id;
    galleryForm.elements.title.value=story.title;
    galleryForm.elements.description.value=story.description;
    galleryForm.elements.photos.value='';
    galleryForm.querySelector('[type=submit]').textContent='Save story changes';
    cancel.hidden=false;
    galleryForm.elements.title.focus();
  };
}
function admin() {
  const show = () => {
    const data = read();
    $('metrics').replaceChildren(...[
      ['Nominations',data.referrals.length],['Pending review',data.referrals.filter(item=>item.status===statuses[0]).length],['Supply offers',data.offers.length]
    ].map(([label,count])=>{
      const card=element('div',label,'metric');card.append(element('strong',count));return card;
    }));
    $('nominations').replaceChildren(...data.referrals.map(item=>{
      const row=element('article',null,'entry');
      row.append(element('h3',item.nominee),element('p',item.nominator+' · '+item.relationship),element('p',item.need));
      const label=element('label','Outreach status'),choice=element('select');
      choice.replaceChildren(...statuses.map(status=>new Option(status,status)));
      choice.value=item.status;
      choice.addEventListener('change',async()=>{
        await update(latest=>{const referral=latest.referrals.find(record=>record.id===item.id);if(referral)referral.status=choice.value;});
        show();
      });
      label.append(choice);
      const contacts=element('details');
      contacts.append(element('summary','View contact details'));
      contacts.append(element('p',[item.nominator,item.address,item.email,item.phone].filter(Boolean).join(' · ')));
      if (item.nomineeEmail || item.nomineePhone) contacts.append(element('p',[item.nominee,item.nomineeAddress,item.nomineeEmail,item.nomineePhone].filter(Boolean).join(' · ')));
      const actions=element('div',null,'actions referral-actions');
      actions.append(link('Email nominator','mailto:'+encodeURIComponent(item.email)+'?subject='+encodeURIComponent('Veteran support referral')));
      if (item.nomineePhone) actions.append(link('Call nominee','tel:'+item.nomineePhone.replace(/[\s.()-]/g,'')));
      if (item.nomineeEmail) {
        const recipient='mailto:'+encodeURIComponent(item.nomineeEmail);
        actions.append(link('Email nominee',recipient+'?subject='+encodeURIComponent('Veteran support referral')));
        const message='Hello,\n\nYou were referred to our veteran community assistance program. If you would like to continue, please reply to confirm whether you are a veteran or currently serving, and what practical support would help. Please keep identity and service documents out of email. Our team can explain the next steps.\n\nMarksmen for Vets';
        actions.append(link('Draft follow-up questions',recipient+'?subject='+encodeURIComponent('Veteran assistance follow-up')+'&body='+encodeURIComponent(message)));
      }
      row.append(label,contacts,actions);
      return row;
    }));
    if (!data.referrals.length) $('nominations').append(element('p','No nominations saved yet.'));
    $('offers').replaceChildren(...data.offers.map(item=>{
      const row=element('article',null,'entry');
      row.append(element('strong',[item.name,item.organization].filter(Boolean).join(' · ')),
        element('p',[item.category,item.quantity,item.handoff].filter(Boolean).join(' · ')));
      if (item.description) row.append(element('p',item.description));
      if (item.phone && item.contactMethod==='Text') row.append(link('Draft text','sms:'+item.phone));
      else if (item.phone) row.append(link('Call donor','tel:'+item.phone));
      else if (item.email) row.append(link('Draft reply','mailto:'+encodeURIComponent(item.email)));
      return row;
    }));
    if (!data.offers.length) $('offers').append(element('p','No supply offers saved yet.'));
    $('manage-gallery').replaceChildren(...data.stories.map(story=>{
      const row=element('article',null,'entry');
      const edit=element('button','Edit story');
      edit.type='button';
      edit.addEventListener('click',()=>editStory(story));
      row.append(element('strong',story.title),element('p',story.description),edit);
      return row;
    }));
  };
  const settings=read().settings;
  for(const [name,value] of Object.entries(settings)) if($('settings').elements[name]) $('settings').elements[name].value=value;
  const editStory=setupContentEditor(show);
  show();
  attachForm('settings','settings-status',(data,fields)=>{
    const clean = fields.phone.replace(/[\s.()-]/g,'');
    if(clean && !/^\+?\d{7,15}$/.test(clean)) throw Error('Enter a valid contact phone number.');
    for(const provider of ['cashapp','paypal']) if(fields[provider]&&!paymentLink(provider,fields[provider])) throw Error('Enter an HTTPS link from the selected provider.');
    data.settings={...fields,phone:clean};
  },'Site content saved.',()=>renderFooter(read()));
  window.addEventListener('storage',event=>{if(event.key===key)show();});
}
renderFooter(read());
if(document.body.dataset.page==='admin') admin(); else publicSite();
