(() => {
  const groups = document.querySelectorAll('.service-capabilities');
  if (!groups.length) return;

  const mobile = matchMedia('(max-width: 760px)');
  for (const group of groups) {
    const items = [...group.querySelectorAll('.service-capabilities__column:not([hidden])')].map(column => {
      const heading = column.querySelector('h3');
      const list = column.querySelector('ul');
      const title = heading.textContent;
      const button = document.createElement('button');
      const panel = document.createElement('div');
      button.type = 'button';
      button.className = 'service-capabilities__toggle';
      button.textContent = title;
      panel.className = 'service-capabilities__panel';
      panel.id = `${heading.id}-list`;
      list.before(panel);
      panel.append(list);
      button.setAttribute('aria-controls', panel.id);

      function setExpanded(expanded) {
        button.setAttribute('aria-expanded', String(expanded));
        panel.toggleAttribute('data-expanded', expanded);
        panel.inert = !expanded;
      }

      button.addEventListener('click', () => setExpanded(button.getAttribute('aria-expanded') !== 'true'));
      return { heading, panel, title, button, setExpanded };
    });

    function updateLayout() {
      group.toggleAttribute('data-accordion', mobile.matches);
      for (const { heading, panel, title, button, setExpanded } of items) {
        if (mobile.matches) {
          heading.replaceChildren(button);
          setExpanded(false);
        } else {
          heading.textContent = title;
          panel.inert = false;
        }
      }
    }

    mobile.addEventListener('change', updateLayout);
    if (mobile.matches) updateLayout();
  }
})();
