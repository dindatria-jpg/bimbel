const navToggle = document.querySelector('#nav-toggle');
navToggle.addEventListener('click', () => {
  navToggle.setAttribute('aria-expanded', String(navToggle.getAttribute('aria-expanded') === 'false'));
});
document.querySelectorAll('#nav a').forEach(link => link.addEventListener('click', () => navToggle.setAttribute('aria-expanded', 'false')));
navToggle.closest('header').addEventListener('keydown', event => {
  if (event.key !== 'Escape' || navToggle.getAttribute('aria-expanded') !== 'true') return;
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.focus();
});
document.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-category]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  document.querySelectorAll('[data-program]').forEach(card => {
    card.hidden = button.dataset.category !== 'semua' && button.dataset.category !== card.dataset.program;
  });
}));
const form = document.querySelector('#registration');
let registrationPhone='6287875959229';
let registrationName='Planet Education';
document.querySelectorAll('[data-pick]').forEach(link => link.addEventListener('click', () => {
  form.elements.layanan.value = link.dataset.pick;
}));
form.addEventListener('submit', event => {
  event.preventDefault();
  const { nama, jenjang, layanan, program } = Object.fromEntries(new FormData(form));
  const message = ['Halo '+registrationName+', saya ingin bertanya tentang pendaftaran.', 'Nama: ' + nama.trim(), 'Jenjang: ' + jenjang, 'Layanan: ' + layanan, 'Program: ' + program].join('\n');
  window.open('https://wa.me/'+registrationPhone+'?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
});
const gallery = document.querySelector('#gallery-dialog');
document.querySelectorAll('.photo-button').forEach(button => button.addEventListener('click', () => {
  const thumbnail = button.querySelector('img');
  const full = gallery.querySelector('img');
  full.src = thumbnail.src;
  full.alt = thumbnail.alt;
  gallery.showModal();
}));
gallery.querySelector('button').addEventListener('click', () => gallery.close());
fetch('/api/prices').then(response => response.ok ? response.json() : null).then(prices => {
  if (!Array.isArray(prices)) return;
  const money = value => 'Rp ' + new Intl.NumberFormat('id-ID').format(value);
  const range = (low, high) => low === high ? money(low) : money(low) + ' – ' + money(high);
  document.querySelector('#price-rows').replaceChildren(...prices.map(item => {
    const row = document.createElement('tr');
    const level = document.createElement('th');
    level.scope = 'row';
    level.textContent = item.level;
    row.append(level);
    [range(item.regularMin, item.regularMax), range(item.privateMin, item.privateMax)].forEach(value => {
      row.insertCell().textContent = value;
    });
    return row;
  }));
}).catch(() => {});

fetch('/api/profile').then(response=>response.ok?response.json():null).then(profile=>{
  if(!profile || !/^62\d{8,14}$/.test(profile.phone)) return;
  const address=document.querySelector('#public-address');
  const phone=document.querySelector('#public-phone');
  const changedAddress=address.textContent!==profile.address;
  address.textContent=profile.address;
  phone.href='https://wa.me/'+profile.phone;
  if(profile.phone!==registrationPhone) phone.textContent='+'+profile.phone;
  registrationPhone=profile.phone;
  registrationName=profile.name;
  document.querySelector('.floating').href=phone.href;
  if(changedAddress) {
    const query=encodeURIComponent(profile.name+' '+profile.address);
    document.querySelector('iframe').src='https://maps.google.com/maps?q='+query+'&z=16&output=embed';
    document.querySelector('#kontak a[href*="google.com/maps"]').href='https://www.google.com/maps/search/?api=1&query='+query;
  }
}).catch(()=>{});
