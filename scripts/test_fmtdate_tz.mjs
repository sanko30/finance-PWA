// Проверка fmtDate против старого toISOString().slice(0,10) под TZ=Europe/Moscow
const fmtDate = d => { const p = n => String(n).padStart(2,'0'); return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); };
const oldWay = d => d.toISOString().slice(0,10);

const nightSale = new Date('2026-12-25T21:30:00.000Z'); // = 26 декабря 00:30 МСК
const monthStart = new Date(2026, 11, 1);               // = 1 декабря 00:00 по местному

console.log('TZ =', process.env.TZ);
console.log('Продажа в 00:30 МСК 26 декабря:');
console.log('  fmtDate (новое):     ', fmtDate(nightSale), '| toISOString (старое):', oldWay(nightSale));
console.log('Начало месяца (1 декабря 00:00 местное):');
console.log('  fmtDate (новое):     ', fmtDate(monthStart), '| toISOString (старое):', oldWay(monthStart));
console.log('Вывод:', fmtDate(monthStart) === '2026-12-01' && fmtDate(nightSale) === '2026-12-26' ? 'ИСПРАВЛЕНО — даты совпадают с календарём МСК' : 'ОШИБКА');
