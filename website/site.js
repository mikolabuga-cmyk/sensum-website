const navigation = document.querySelector('#primary-nav');
const toggle = document.querySelector('.menu-toggle');
const mobileMenu = document.querySelector('#mobile-menu');
const mobileLinks = mobileMenu.querySelector('.mobile-menu__links');
const headerActions = toggle.parentElement;
const menus = [...navigation.querySelectorAll('details')];
const mobile = window.matchMedia('(max-width: 760px)');
const supportsModal = typeof mobileMenu.showModal === 'function';

// Previews use a base URL for assets. Resolve section links against the actual page.
if (document.querySelector('base[href]')) {
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    link.href = new URL(link.getAttribute('href'), window.location.href).href;
  }
}

function closePanels() {
  menus.forEach(menu => { menu.open = false; });
}

function syncNavigation() {
  const useMobileMenu = mobile.matches && supportsModal;
  const moveFocus = mobileMenu.open && !useMobileMenu;
  if (moveFocus) mobileMenu.close();
  toggle.hidden = !useMobileMenu;
  toggle.setAttribute('aria-expanded', String(mobileMenu.open));
  if (useMobileMenu) mobileLinks.append(navigation);
  else headerActions.before(navigation);
  if (moveFocus) navigation.querySelector('.nav-link')?.focus({ preventScroll: true });
}

toggle.addEventListener('click', () => {
  if (!mobile.matches || mobileMenu.open) return;
  closePanels();
  toggle.focus({ preventScroll: true });
  mobileMenu.showModal();
  toggle.setAttribute('aria-expanded', 'true');
});

mobileMenu.addEventListener('click', event => {
  if (event.target.closest('a, .mobile-menu__close')) mobileMenu.close();
});

mobileMenu.addEventListener('close', () => {
  if (!mobileMenu.open) toggle.setAttribute('aria-expanded', 'false');
});

document.addEventListener('click', event => {
  if (!mobile.matches && !navigation.contains(event.target)) closePanels();
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || mobileMenu.open) return;
  const openPanel = menus.find(menu => menu.open);
  if (openPanel) {
    openPanel.open = false;
    openPanel.querySelector('summary').focus();
  }
});

mobile.addEventListener('change', syncNavigation);
syncNavigation();
