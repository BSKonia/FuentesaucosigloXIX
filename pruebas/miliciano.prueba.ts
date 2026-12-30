import { T, prueba } from './juega1800.ts';
prueba('miliciano', 'miliciano que calla', [T('yo-convido'), T('yo-callo'), T('yo-ofrezco'), T('yo-nosé')]);
prueba('miliciano', 'miliciano que huye', [T('yo-callo'), T('yo-ofrezco'), T('yo-corro')]);
prueba('miliciano', 'miliciano que delata', [T('yo-callo'), T('yo-ofrezco'), T('yo-delato')]);
