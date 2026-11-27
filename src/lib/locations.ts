export type MapView = { name: string; center: [number, number]; zoom: number };
export type MapLocation = { slug: string; name: string; aliases: string[]; bounds: [[number, number], [number, number]]; capital: MapView };

export const locations: MapLocation[] = [
  { slug: "lagos", name: "Lagos State", aliases: ["lagos", "lagos state", "lagos nigeria", "lagos state nigeria"], capital: { name: "Ikeja", center: [6.601627, 3.3515981], zoom: 12 }, bounds: [[6.366684, 2.7059846], [6.6967964, 4.3509056]] },
  { slug: "ogun", name: "Ogun State", aliases: ["ogun", "ogun state"], capital: { name: "Abeokuta", center: [7.1475, 3.3619], zoom: 10 }, bounds: [[6.4, 2.7], [7.9, 4.5]] },
  { slug: "osun", name: "Osun State", aliases: ["osun", "osun state"], capital: { name: "Osogbo", center: [7.7827, 4.5418], zoom: 10 }, bounds: [[7.0, 4.0], [8.2, 5.1]] },
  { slug: "ondo", name: "Ondo State", aliases: ["ondo", "ondo state"], capital: { name: "Akure", center: [7.2571, 5.2058], zoom: 10 }, bounds: [[5.7, 4.2], [8.0, 6.1]] },
  { slug: "ekiti", name: "Ekiti State", aliases: ["ekiti", "ekiti state"], capital: { name: "Ado-Ekiti", center: [7.621, 5.221], zoom: 10 }, bounds: [[7.3, 4.8], [8.1, 5.9]] },
  { slug: "oyo", name: "Oyo State", aliases: ["oyo", "oyo state"], capital: { name: "Ibadan", center: [7.3775, 3.947], zoom: 10 }, bounds: [[7.0, 2.7], [9.2, 5.0]] },
];

export function findLocation(query: string) {
  const normalize = (value: string) => value.trim().toLowerCase().replace(/[-\s]+/g, " ");
  const normalized = normalize(query);
  return locations.find((location) => normalize(location.capital.name) === normalized || location.aliases.some((alias) => normalize(alias) === normalized));
}

export const mapTiles = {
  url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
};
