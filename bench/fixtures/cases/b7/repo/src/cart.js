// cart.js: long enough that two edits far apart make two hunks
export function total(items) {
  let sum = 0;
  for (let i = 0; i <= items.length; i++) {
    sum += items[i].price;
  }
  return sum;
}
export const filler1 = 1;
export const filler2 = 2;
export const filler3 = 3;
export const filler4 = 4;
export const filler5 = 5;
export const filler6 = 6;
export const filler7 = 7;
export const filler8 = 8;
export const filler9 = 9;
export const filler10 = 10;
export const filler11 = 11;
export const filler12 = 12;
export const filler13 = 13;
export const filler14 = 14;
export const filler15 = 15;
export const filler16 = 16;
export const filler17 = 17;
export const filler18 = 18;
export const filler19 = 19;
export const filler20 = 20;
export async function save(cart, db) {
  db.write(cart);
  return true;
}
