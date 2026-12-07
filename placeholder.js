// Écrans des étapes suivantes (Calendrier, DA, Présentation).
import { h, icon } from './util.js';

const INFO = {
  calendar: { icon: 'calendar', title: 'Le <em>calendrier</em> arrive bientôt', text: 'Vue mensuelle par marque et filtre par statut : c’est l’étape 3.' },
  da: { icon: 'palette', title: 'La <em class="mk">DA</em> de la marque', text: 'Charte, palette, typos et moodboard : c’est la prochaine étape.' },
  present: { icon: 'present', title: 'Mode <em>présentation</em>', text: 'Le faux profil plein écran pour tes clients et l’export PNG : c’est l’étape 4.' },
};

export function renderPlaceholder(view, key) {
  const i = INFO[key];
  view.replaceChildren(h('div', { class: 'placeholder-card glass' },
    h('div', { style: { display: 'grid', placeItems: 'center', marginBottom: '18px' } }, icon(i.icon)),
    h('h1', { class: 'h1', style: { fontSize: '38px' }, html: i.title }),
    h('p', {}, i.text)));
}
