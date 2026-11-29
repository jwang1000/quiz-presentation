// Minimal hash router: #/present, #/host, #/join (default).
// Hash routing means GitHub Pages never needs to resolve sub-paths.

const ROUTES = ['present', 'host', 'join'];
const DEFAULT_ROUTE = 'join';

function parse() {
  const name = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return ROUTES.includes(name) ? name : DEFAULT_ROUTE;
}

export const router = $state({ route: parse() });

window.addEventListener('hashchange', () => {
  router.route = parse();
});

export function navigate(name) {
  window.location.hash = `/${name}`;
}
