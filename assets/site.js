/* Märker & Metz – gemeinsames Skript für alle Seiten (auch im WordPress-Theme) */
(function(){
  var d=document, root=d.documentElement;
  var top=d.querySelector('.top');
  var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  function buzz(p){if(!calm&&navigator.vibrate){try{navigator.vibrate(p)}catch(e){}}}
  function head(){return top?top.offsetHeight:0}
  function scrollToY(y){window.scrollTo({top:Math.max(0,Math.round(y)),behavior:calm?'instant':'smooth'})}

  /* Kopfzeile: feine Linie, sobald gescrollt wird */
  function onScroll(){if(top)top.classList.toggle('scrolled',window.scrollY>4)}
  var ticking=false;
  window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(function(){ticking=false;onScroll()})}},{passive:true});
  onScroll();

  /* Links innerhalb der Seite: weich scrollen, ohne #Anker in der Adresse */
  d.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="#"]'); if(!a)return;
    var id=a.getAttribute('href').slice(1); e.preventDefault();
    if(id==='start'){scrollToY(0);return}
    var el=id&&d.getElementById(id); if(el)scrollToY(el.getBoundingClientRect().top+window.scrollY-head()-10);
  });

  /* Seite öffnet oben: falls ein Browser trotzdem springt, beim Laden zurück, solange niemand gescrollt hat */
  var touched=false;
  ['touchstart','wheel','keydown','pointerdown'].forEach(function(t){window.addEventListener(t,function(){touched=true},{once:true,passive:true})});
  window.addEventListener('load',function(){if(!touched&&window.scrollY>0)window.scrollTo(0,0)});

  /* Einblenden und Anrisslinien, sobald ein Bereich ins Bild kommt */
  var targets=[].slice.call(d.querySelectorAll('.fade, .sec-head'));
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -24px 0px'});
    targets.forEach(function(el){io.observe(el)});
  }else{targets.forEach(function(el){el.classList.add('in')})}

  /* Leichte Haptik beim Tippen auf Buttons (nur wo das Gerät es kann) */
  d.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.btn');if(b&&b.type!=='submit'&&!b.hasAttribute('data-next'))buzz(8)});

  /* Projektfilter: Alle, Kitas, Zuhause, Gewerbe (merkt sich die Auswahl als ?art=) */
  var chips=[].slice.call(d.querySelectorAll('[data-filter]'));
  if(chips.length){
    var tiles=[].slice.call(d.querySelectorAll('[data-art]'));
    var apply=function(art,remember){
      chips.forEach(function(c){c.setAttribute('aria-pressed',String(c.dataset.filter===art))});
      tiles.forEach(function(t){t.hidden=art!=='alle'&&t.dataset.art!==art;if(!t.hidden)t.classList.add('in')});
      if(remember&&history.replaceState)history.replaceState(null,'',location.pathname+(art==='alle'?'':'?art='+art));
    };
    chips.forEach(function(c){c.addEventListener('click',function(){apply(c.dataset.filter,true);buzz(6)})});
    var start=new URLSearchParams(location.search).get('art');
    if(start&&chips.some(function(c){return c.dataset.filter===start}))apply(start,false);
  }

  /* Anfrage in drei Schritten */
  var wz=d.getElementById('anfrage');
  if(wz){
    var steps=[].slice.call(wz.querySelectorAll('.wz-step')), step=1;
    var count=wz.querySelector('[data-count]'), back=wz.querySelector('[data-back]'), next=wz.querySelector('[data-next]'), send=wz.querySelector('[data-send]');
    var show=function(n,move){
      step=n; wz.dataset.step=n;
      steps.forEach(function(s){s.classList.toggle('on',+s.dataset.step===n)});
      count.textContent='Schritt '+n+' von 3';
      back.hidden=n===1; next.hidden=n===3; send.hidden=n!==3;
      if(move){
        /* Fokus auf die Überschrift (öffnet keine Tastatur), Formular ins Bild holen */
        var h=steps[n-1].querySelector('h2'); if(h)h.focus({preventScroll:true});
        var r=wz.getBoundingClientRect(); if(r.top<head()||r.top>window.innerHeight*.45)scrollToY(r.top+window.scrollY-head()-10);
      }
    };
    var valid=function(n){
      var s=steps[n-1];
      var radios=s.querySelectorAll('input[type=radio][required]');
      if(radios.length&&![].some.call(radios,function(r){return r.checked})){radios[0].setCustomValidity('Bitte wählen Sie eine Möglichkeit.');radios[0].reportValidity();radios[0].setCustomValidity('');buzz([12,60,12]);return false}
      var bad=[].filter.call(s.querySelectorAll('input:not([type=radio]):not([type=file]),textarea'),function(i){return !i.checkValidity()})[0];
      if(bad){bad.reportValidity();buzz([12,60,12]);return false}
      return true;
    };
    next.addEventListener('click',function(){if(valid(step)){buzz(8);show(step+1,true)}});
    back.addEventListener('click',function(){show(step-1,true)});
    /* Tippen auf eine Kachel führt direkt weiter; mit den Pfeiltasten wird nur gewählt */
    var tapped=false, first=steps[0];
    first.addEventListener('pointerdown',function(){tapped=true});
    first.addEventListener('keydown',function(){tapped=false});
    [].forEach.call(first.querySelectorAll('input[type=radio]'),function(r){
      r.addEventListener('change',function(){buzz(6);if(tapped)setTimeout(function(){if(step===1)show(2,true)},260)});
    });
    /* Vorauswahl über die Adresse, z. B. /kontakt/?thema=kita&produkt=Bücherwagen */
    var q=new URLSearchParams(location.search), thema=q.get('thema'), produkt=q.get('produkt');
    var pre=thema&&wz.querySelector('input[name=thema][value="'+thema.replace(/[^a-z]/g,'')+'"]');
    if(pre)pre.checked=true;
    if(produkt){var ta=wz.querySelector('textarea');if(ta&&!ta.value)ta.value='Interesse an: '+produkt.slice(0,80)+'\n'}
    show(pre?2:1,false);

    var files=wz.querySelector('input[type=file]'), at=wz.querySelector('[data-files]');
    if(files&&at)files.addEventListener('change',function(){var n=files.files.length;at.textContent=n?(n===1?'1 Foto ausgewählt':n+' Fotos ausgewählt'):'Fotos hinzufügen'});

    wz.addEventListener('submit',function(e){
      e.preventDefault();
      if(!valid(3))return;
      var fd=new FormData(wz), sum=wz.querySelector('[data-summary]');
      if(sum){
        var label=function(name){var c=wz.querySelector('input[name='+name+']:checked');return c?c.closest('label').textContent.trim():'–'};
        var rows=[['Thema',label('thema')],['Zeitraum',label('zeitraum')],['Kontakt',fd.get('kontakt')||'–']];
        sum.innerHTML='';
        rows.forEach(function(r){var p=d.createElement('div');var b=d.createElement('b');b.textContent=r[0]+': ';p.appendChild(b);p.appendChild(d.createTextNode(r[1]));sum.appendChild(p)});
      }
      var done=function(){buzz(10);var f=function(){wz.classList.add('sent')};if(d.startViewTransition&&!calm)d.startViewTransition(f);else f();var r=wz.getBoundingClientRect();if(r.top<head())scrollToY(r.top+window.scrollY-head()-10)};
      var url=wz.dataset.endpoint;
      if(!url){done();return}           /* Vorschau: es wird nichts gesendet */
      send.disabled=true;
      fetch(url,{method:'POST',body:fd,credentials:'same-origin'}).then(function(r){if(!r.ok)throw 0;done()}).catch(function(){
        send.disabled=false;
        var err=wz.querySelector('[data-error]');if(err)err.hidden=false;
      });
    });
  }
})();
